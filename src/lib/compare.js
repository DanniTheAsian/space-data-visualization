import { COLORS } from "../theme";

// Colours for the two compared years, used by every chart
export const FROM_COLOR = COLORS.primaryLight;
export const TO_COLOR = COLORS.accent;

// "+12" / "−3" with a sign, or "±0"
export function formatSigned(value, digits = 0) {
  if (value == null || !Number.isFinite(value)) return "–";
  const text = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  if (Math.abs(value) < 0.5 * 10 ** -digits) return `±${text}`;
  return value > 0 ? `+${text}` : `−${text}`;
}

// Change between two counts, e.g. "+120 (+15%)"
export function countChange(from, to) {
  const diff = to - from;
  if (from === 0) return formatSigned(diff);
  return `${formatSigned(diff)} (${formatSigned((diff / from) * 100)}%)`;
}

// Change between two percentages in percentage points, e.g. "+6.7 pp"
export function pointChange(from, to) {
  if (from == null || to == null) return "–";
  return `${formatSigned(to - from, 1)} pp`;
}

// Arrow showing the direction of a change
export function changeArrow(from, to) {
  if (from == null || to == null || from === to) return "";
  return to > from ? "▲ " : "▼ ";
}
