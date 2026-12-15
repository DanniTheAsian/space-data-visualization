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
  borderHover: "#7d849b", // grey outline on a hovered state on the map

  // Text
  text: "#e5e7eb",
  textSoft: "#c8c8d8",
  textMuted: "#aeb4ca",
  onPrimary: "#ffffff",

  // Primary (purple): buttons, sliders, selected items
  primary: "#8b3dff",
  primaryHover: "#9d5cff",
  // Muted purple for selected buttons, behind white text: 7.7:1 and 8.9:1,
  // meets WCAG AAA. Less saturated than primary so it is easy on the eyes.
  primaryStrong: "#5e40a0",
  primaryStrongHover: "#55388f",
  primaryStrongBorder: "#8a74c0",
  primaryLight: "#c77dff",
  primaryPale: "#e9d5ff", // almost white purple: selected state on the map
  primaryText: "#d08cff",
  primaryVivid: "#cc66ff", // bright, saturated purple for charts next to the amber
  primaryBorder: "#7a4fd6",
  primarySoft: "#34205a",
  primarySoftHover: "#4a2c80",
  onPrimarySoft: "#f1e6ff",

  // Accent (amber): charts, sighting popup, word cloud, selections
  accent: "#ffbf00",
  accentSoft: "#ffd966",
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
