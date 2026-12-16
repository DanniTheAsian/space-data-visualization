
import { COLORS } from "../theme";
import cloud from "d3-cloud";
import { useEffect, useMemo, useState } from "react";

const WIDTH = 400;
const HEIGHT = 350;
const TOP_N = 30;

const colors = [
  COLORS.accent,
  COLORS.shapeTriangle,
  COLORS.shapeCircle,
  COLORS.warm,
  COLORS.primaryVivid,
];

const stopWords = new Set([
  "the", "and", "was", "were", "with", "that",
  "this", "from", "they", "there", "have", "had",
  "for", "but", "not", "are", "into", "over",
  "about", "then", "when", "while", "saw",
  "seen", "very", "just", "like", "one",
  "two", "three", "its", "our", "out",
  "you", "all", "can", "did", "sky",
  "his", "her", "them", "their", "what",
  "which", "who", "would", "could",
  "been", "after", "before", "some", "more",
  "than", "also", "these", "those", "into",
  "onto", "upon", "through", "around",
  "near", "above", "below", "where",
  "looked", "looking", "noticed",
  "really", "quite", "much", "many",
  "something", "anything", "everything",
  "nothing", "thing", "things", "seemed",
  "seems", "seem", "time", "first",
  "last", "minutes", "seconds"
]);

export default function WordCloud({ year }) {
  const [sightings, setSightings] = useState([]);
  const [layout, setLayout] = useState([]);
  const [mode, setMode] = useState("words");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load NUFORC data once
  useEffect(() => {
    const controller = new AbortController();

    async function loadData() {
      try {
        setLoading(true);
        setError(null);

        const response = await fetch(
          `${import.meta.env.BASE_URL}data/nuforc-results.json`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        const results = Array.isArray(data)
          ? data
          : data.results ?? [];

        if (!Array.isArray(results)) {
          throw new Error("Invalid NUFORC data format");
        }

        setSightings(results);

        console.log("Total NUFORC sightings:", results.length);
      } catch (err) {
        if (err.name !== "AbortError") {
          console.error("NUFORC loading error:", err);
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => controller.abort();
  }, []);

  // Calculate frequencies for selected year and mode
  const { words, count } = useMemo(() => {
    if (year == null || !sightings.length) {
      return { words: [], count: 0 };
    }

    const frequencies = new Map();
    let count = 0;

    sightings.forEach((sighting) => {
      const date = String(sighting.occurredAt ?? "");

      const match = date.match(/\b(?:19|20)\d{2}\b/);

      if (Number(match?.[0]) !== Number(year)) {
        return;
      }

      count++;

      const summary = String(sighting.summary ?? "");

      const tokens = summary
        .toLowerCase()
        .match(/[a-z]+/g) ?? [];

      if (mode === "words") {
        // Unigrams
        tokens.forEach((word) => {
          if (word.length < 3 || stopWords.has(word)) {
            return;
          }

          frequencies.set(
            word,
            (frequencies.get(word) ?? 0) + 1
          );
        });
      } else {
        // Bigrams: preserve original word order
        for (let i = 0; i < tokens.length - 1; i++) {
          const first = tokens[i];
          const second = tokens[i + 1];

          if (
            first.length < 3 ||
            second.length < 3 ||
            stopWords.has(first) ||
            stopWords.has(second)
          ) {
            continue;
          }

          const phrase = `${first} ${second}`;

          frequencies.set(
            phrase,
            (frequencies.get(phrase) ?? 0) + 1
          );
        }
      }
    });

    const words = [...frequencies.entries()]
      .map(([text, value]) => ({ text, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, TOP_N);

    return { words, count };
  }, [sightings, year, mode]);

  // Generate D3 layout
  useEffect(() => {
    if (!words.length) {
      setLayout([]);
      return;
    }

    let active = true;

    const max = words[0].value;
    const min = words[words.length - 1].value;

const generator = cloud()
  .size([WIDTH, HEIGHT])
  .words(words.map((word) => ({ ...word })))
  .padding(4)
  .rotate(() => {
    const random = Math.random();

    if (random < 0.65) return 0;
    if (random < 0.825) return 90;
    return -90;
  })
  .font("Arial")
  .fontWeight("bold")
  .fontSize((word) => {
    const normalized =
      max === min
        ? 0.5
        : (word.value - min) / (max - min);

    const scaled = Math.pow(normalized, 1.8);

    const minFont = mode === "phrases" ? 9 : 11;
    const maxFont = mode === "phrases" ? 38 : 65;

    return minFont + scaled * (maxFont - minFont);
  })
  .on("end", (result) => {
    if (active) {
      setLayout(result);
    }
  });
    setLayout([]);
    generator.start();

    return () => {
      active = false;
      generator.stop();
    };
  }, [words, mode]);

  const topWord = words[0];

  return (
    <div className="wordcloud">
      <h2>UFO Word Analysis — {year}</h2>

      <div
        style={{
          display: "flex",
          gap: "8px",
          marginBottom: "12px",
        }}
      >
        <button
          onClick={() => setMode("words")}
          style={{
            background:
              mode === "words" ? COLORS.accent : "transparent",
            color: mode === "words" ? COLORS.onAccent : COLORS.onPrimary,
            border: `1px solid ${COLORS.accent}`,
            borderRadius: "6px",
            padding: "8px 12px",
            cursor: "pointer",
          }}
        >
          Words
        </button>

        <button
          onClick={() => setMode("phrases")}
          style={{
            background:
              mode === "phrases" ? COLORS.accent : "transparent",
            color: mode === "phrases" ? COLORS.onAccent : COLORS.onPrimary,
            border: `1px solid ${COLORS.accent}`,
            borderRadius: "6px",
            padding: "8px 12px",
            cursor: "pointer",
          }}
        >
          Phrases
        </button>
      </div>

      {loading && <p>Loading NUFORC data...</p>}

      {error && (
        <p style={{ color: COLORS.error }}>
          Error: {error}
        </p>
      )}

      {!loading && !error && (
        <>
          <p>{count.toLocaleString()} sightings</p>

          {topWord && (
            <p>
              Most frequent {mode === "words" ? "word" : "phrase"}:{" "}
              <strong>{topWord.text}</strong>
              {" "}({topWord.value.toLocaleString()} occurrences)
            </p>
          )}

          {count === 0 && (
            <p>No sightings found for {year}.</p>
          )}

          {count > 0 && words.length === 0 && (
            <p>No matching words or phrases found.</p>
          )}

          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            width="100%"
            role="img"
            aria-label={`UFO ${mode} cloud for ${year}`}
          >
            <g transform={`translate(${WIDTH / 2},${HEIGHT / 2})`}>
              {layout.map((word, index) => (
                <text
                  key={word.text}
                  textAnchor="middle"
                  transform={`translate(${word.x},${word.y}) rotate(${word.rotate})`}
                  fontSize={word.size}
                  fontFamily="Arial"
                  fontWeight="bold"
                  fill={colors[index % colors.length]}
                >
                  <title>
                    {word.text}: {word.value} occurrences
                  </title>
                  {word.text}
                </text>
              ))}
            </g>
          </svg>
        </>
      )}
    </div>
  );
}
