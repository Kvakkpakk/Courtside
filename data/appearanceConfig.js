// Colors of the game that the player can change on the Settings page (Ola). The theme colors are CSS variables set on the page; the stat
// colors are the bands of statColorConfig.js, with a preset to pick from. Defaults here are the ones in css/variables.css.
export const APPEARANCE_STORAGE_KEY = "courtside.appearance";

// variable: the CSS variable. The three zone colors also color the energy bars (high, medium, low) and the shot zones.
export const THEME_COLORS = [
  { id: "bg", variable: "--color-custom-bg", label: "Background", default: "#111315" },
  { id: "text", variable: "--color-custom-text", label: "Text", default: "#f6efe5" },
  { id: "surface", variable: "--color-custom-surface", label: "Panels", default: "#1d2022" },
  { id: "accent", variable: "--color-custom-accent", label: "Accent (buttons, highlights)", default: "#f58a38" },
  { id: "three", variable: "--color-zone-three", label: "Three-point zone, energy high", default: "#1d9e75" },
  { id: "mid", variable: "--color-zone-mid", label: "Mid-range zone", default: "#7f77dd" },
  { id: "inside", variable: "--color-zone-inside", label: "Inside zone, energy low", default: "#d85a30" },
];

// Presets for the colors of the ratings, one color per band of STAT_COLOR_BANDS (null: no color).
export const STAT_SCHEMES = {
  redGreen: { label: "Red to green", colors: ["#ee5d52", "#ee9a62", null, "#b5d66a", "#5fc86f", "#34e0a1"] },
  blueOrange: { label: "Orange to blue (colour-blind friendly)", colors: ["#f08a24", "#f3b45c", null, "#8cc4f2", "#52a6f0", "#3b94ff"] },
};
export const DEFAULT_STAT_SCHEME = "redGreen";
