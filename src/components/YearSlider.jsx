
import { useState, useEffect, useRef } from "react";

import { LAST_YEAR } from "../lib/period";

const MIN_YEAR = 1900;
const MAX_YEAR = LAST_YEAR;
const BASE_INTERVAL = 800;

const SPEEDS = [
  { label: "0.25×", value: 0.25 },
  { label: "0.5×", value: 0.5 },
  { label: "1×", value: 1 },
  { label: "2×", value: 2 },
];

export default function YearSlider({ year, onChange }) {
  const [direction, setDirection] = useState("paused");
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isExpanded, setIsExpanded] = useState(false);

  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const intervalMs = BASE_INTERVAL / playbackSpeed;
  const isPlaying = direction !== "paused";

  // Automatically move forward or backward
  useEffect(() => {
    if (!isPlaying) return;

    if (
      (direction === "forward" && year >= MAX_YEAR) ||
      (direction === "reverse" && year <= MIN_YEAR)
    ) {
      setDirection("paused");
      return;
    }

    const timer = setTimeout(() => {
      const nextYear =
        direction === "forward" ? year + 1 : year - 1;

      onChangeRef.current(nextYear);
    }, intervalMs);

    return () => clearTimeout(timer);
  }, [direction, year, intervalMs, isPlaying]);

  // Compact Play/Pause button
  const togglePlayback = () => {
    if (isPlaying) {
      setDirection("paused");
      return;
    }

    if (year >= MAX_YEAR) {
      onChange(MIN_YEAR);
    }

    setDirection("forward");
  };

  // Reverse playback
  const handleReverse = () => {
    if (year <= MIN_YEAR) {
      onChange(MAX_YEAR);
    }

    setDirection("reverse");
  };

  // Manual slider control
  const handleSliderChange = (e) => {
    setDirection("paused");
    onChange(Number(e.target.value));
  };

  return (
    <div className="year-slider">

      {/* Always visible compact controls */}
      <div className="slider-top">
        <label htmlFor="year">
          Year: <strong>{year}</strong>
        </label>

        <div className="slider-quick-actions">
          <button
            type="button"
            className="mini-play-button"
            onClick={togglePlayback}
          >
            {isPlaying ? "⏸ Pause" : "▶ Play"}
          </button>

          <button
            type="button"
            className="slider-settings-button"
            aria-expanded={isExpanded}
            aria-controls="playback-options"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            ⚙ {isExpanded ? "Less" : "More"}
          </button>
        </div>
      </div>

      {/* Year slider is always visible */}
      <input
        id="year"
        type="range"
        min={MIN_YEAR}
        max={MAX_YEAR}
        value={year}
        onChange={handleSliderChange}
      />

      {/* Expandable advanced controls */}
      <div
        id="playback-options"
        className={
          isExpanded
            ? "advanced-controls is-open"
            : "advanced-controls"
        }
        aria-hidden={!isExpanded}
      >

        {/* Reverse playback */}
        <div className="reverse-control">
          <button
            type="button"
            className="reverse-button"
            onClick={handleReverse}
            disabled={direction === "reverse"}
          >
            ◀ Reverse
          </button>

          <span>
            {direction === "reverse"
              ? "Playing backwards"
              : direction === "forward"
              ? "Playing forwards"
              : "Paused"}
          </span>
        </div>

        {/* Speed selection */}
        <div className="playback-speed">
          <label>Playback speed</label>

          <div
            className="speed-buttons"
            role="group"
            aria-label="Playback speed"
          >
            {SPEEDS.map((speed) => (
              <button
                key={speed.value}
                type="button"
                className={
                  playbackSpeed === speed.value
                    ? "speed-button active"
                    : "speed-button"
                }
                aria-pressed={
                  playbackSpeed === speed.value
                }
                onClick={() =>
                  setPlaybackSpeed(speed.value)
                }
              >
                {speed.label}
              </button>
            ))}
          </div>
        </div>

        {/* Progress until next year */}
        <div className="year-progress">
          <div className="progress-label">
            <span>
              {direction === "reverse"
                ? "Previous year update"
                : "Next year update"}
            </span>

            <span>
              {isPlaying
                ? `${(intervalMs / 1000).toFixed(2)}s / year`
                : "Paused"}
            </span>
          </div>

          <div className="progress-track">
            {isPlaying && (
              <div
                key={`${year}-${playbackSpeed}-${direction}`}
                className="progress-fill"
                style={{
                  animationDuration: `${intervalMs}ms`,
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
