
import { useState, useEffect } from "react";

const MIN_YEAR = 1900;
const MAX_YEAR = 2025;

export default function YearSlider({ year, onChange }) {
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;

    // Stop when reaching the final year
    if (year >= MAX_YEAR) {
      setIsPlaying(false);
      return;
    }

    const timer = setTimeout(() => {
      onChange(year + 1);
    }, 800); // 800 milliseconds per year

    return () => clearTimeout(timer);
  }, [isPlaying, year, onChange]);

  const handlePlay = () => {
    // Restart from MIN_YEAR if at the end
    if (year >= MAX_YEAR) {
      onChange(MIN_YEAR);
    }

    setIsPlaying(true);
  };

  const handleSliderChange = (e) => {
    setIsPlaying(false);
    onChange(Number(e.target.value));
  };

  return (
    <div className="year-slider">
      <label htmlFor="year">
        Year: <strong>{year}</strong>
      </label>

      <input
        id="year"
        type="range"
        min={MIN_YEAR}
        max={MAX_YEAR}
        value={year}
        onChange={handleSliderChange}
      />

      <div className="slider-controls">
        <button
          onClick={handlePlay}
          disabled={isPlaying}
        >
          ▶ Play
        </button>

        <button
          onClick={() => setIsPlaying(false)}
          disabled={!isPlaying}
        >
          ⏸ Pause
        </button>
      </div>
    </div>
  );
}
