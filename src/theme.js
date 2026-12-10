// All colors for the app live here. Change a value and it updates everywhere.
//
// In CSS:  color: var(--color-text-muted);      (camelCase becomes kebab-case)
// In JSX:  import { COLORS } from "../theme";   COLORS.textMuted
export const COLORS = {
  // Surfaces
  bg: "#11141b",
  panel: "#161923",
  card: "#1b2030",
  raised: "#25293d",
  hover: "#393451",
  border: "#41445c",
  borderStrong: "#555c73",

  // Text
  text: "#e5e7eb",
  textSoft: "#c8c8d8",
  textMuted: "#aeb4ca",
  onPrimary: "#ffffff",

  // Primary (purple): buttons, sliders, selected items
  primary: "#7548b8",
  primaryHover: "#8960c7",
  primaryLight: "#b794f4",
  primaryText: "#c4a2ff",
  primaryBorder: "#65558d",
  primarySoft: "#302744",
  primarySoftHover: "#46355f",
  onPrimarySoft: "#eee4ff",

  // Accent (cyan): charts, sighting popup, word cloud
  accent: "#00e5ff",
  accentSoft: "#8cdcf5",
  onAccent: "#000000",
  highlight: "#ff7a1a",
  warm: "#fff27a",
  error: "#ff4fd8",

  // Navigation
  nav: "#008000",
  navActive: "#006400",
  navText: "#ffffff",

  // UFO shapes: map icons, filters and shape chart
  shapeFireball: "#ff7a1a",
  shapeLight: "#fff27a",
  shapeTriangle: "#39ff14",
  shapeDisk: "#00e5ff",
  shapeCircle: "#ff4fd8",
  shapeDefault: "#e2e8f0",

};

export const SHAPE_COLORS = {
  fireball: COLORS.shapeFireball,
  light: COLORS.shapeLight,
  triangle: COLORS.shapeTriangle,
  disk: COLORS.shapeDisk,
  circle: COLORS.shapeCircle,
};

// Expose every color to CSS as --color-<name>.
for (const [name, value] of Object.entries(COLORS)) {
  const cssName = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  document.documentElement.style.setProperty(`--color-${cssName}`, value);
}
