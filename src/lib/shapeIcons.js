import { COLORS, SHAPE_COLORS } from "../theme";

// Load the SVGs from src/assets (e.g. 16-fireball.svg -> fireball)
const svgFiles = import.meta.glob("../assets/[0-9][0-9]-*.svg", {
  query: "?raw",
  import: "default",
  eager: true,
});

export const shapeSvgs = Object.fromEntries(
  Object.entries(svgFiles).map(([path, svg]) => [
    path.split("/").pop().replace(/^\d+-/, "").replace(/\.svg$/, ""),
    svg,
  ])
);

export function shapeColor(shape) {
  const key = String(shape || "unknown").trim().toLowerCase();
  return SHAPE_COLORS[key] || COLORS.shapeDefault;
}

const urlCache = new Map();

// Colored icon as an image URL; shapes without an icon use the "unknown" icon
export function shapeIconUrl(shape) {
  const normalized = String(shape || "unknown").trim().toLowerCase();
  const key = shapeSvgs[normalized] ? normalized : "unknown";

  if (!urlCache.has(key)) {
    const svg = shapeSvgs[key].replaceAll("#1e293b", shapeColor(key));
    urlCache.set(key, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`);
  }

  return urlCache.get(key);
}
