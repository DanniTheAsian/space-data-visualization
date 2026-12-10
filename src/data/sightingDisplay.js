// Shared display-only constants for sighting shape labels and US state names.
// No dataset, scientific calculation, or enrichment logic lives here.

// The project's one authoritative shape -> human label mapping. Shared by
// DashboardControls.jsx's shape-filter picker and the sighting detail panel,
// so there is exactly one place this mapping is maintained.
export const SHAPE_OPTIONS = [
  ["sphere", "Sphere"],
  ["disk", "Disk"],
  ["triangle", "Triangle"],
  ["cigar", "Cigar"],
  ["orb", "Orb"],
  ["light", "Light"],
  ["oval", "Oval"],
  ["changing", "Changing"],
  ["cone", "Cone"],
  ["cross", "Cross"],
  ["cube", "Cube"],
  ["chevron", "Chevron"],
  ["cylinder", "Cylinder"],
  ["diamond", "Diamond"],
  ["egg", "Egg"],
  ["fireball", "Fireball"],
  ["flash", "Flash"],
  ["formation", "Formation"],
  ["other", "Other"],
  ["rectangle", "Rectangle"],
  ["star", "Star"],
  ["circle", "Circle"],
  ["teardrop", "Teardrop"],
  ["unknown", "Unknown"],
];

const SHAPE_LABELS = Object.fromEntries(SHAPE_OPTIONS);

function titleCaseFallback(value) {
  return String(value)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

// Normalizes a raw shape value (inconsistent casing depending on source --
// lowercase from the base dataset, Title Case from NUFORC's own join) into
// its human-readable display label. Falls back to a plain title-case of the
// raw value only for a shape not in the authoritative list above -- a safety
// net, not the primary mechanism.
export function formatShapeLabel(rawShape) {
  const key = String(rawShape ?? "").trim().toLowerCase();
  if (!key) return "Unknown";
  return SHAPE_LABELS[key] ?? titleCaseFallback(key);
}

// Static, hand-copied from public/data/us-locations.json's `states` array --
// US states never change, so this avoids a network fetch (and loading
// flicker on an otherwise fully synchronous header) purely for a cosmetic
// subheading.
export const US_STATE_NAMES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia",
  FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
  IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana",
  ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan",
  MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota",
  OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
  RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
  TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia",
  WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};
