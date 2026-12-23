import { APPEARANCE_STORAGE_KEY, THEME_COLORS, STAT_SCHEMES, DEFAULT_STAT_SCHEME } from "../../data/appearanceConfig.js";
import { STAT_COLOR_BANDS } from "../../data/match/statColorConfig.js";

// The player's colors: { theme: {id: color}, statScheme, statColors: [color or null per band] }. Anything not saved is the default.

export function getDefaultAppearance() {
  return { theme: {}, statScheme: DEFAULT_STAT_SCHEME, statColors: null };
}

function isColor(value) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
}

export function loadAppearance() {
  const appearance = getDefaultAppearance();
  try {
    const saved = JSON.parse(localStorage.getItem(APPEARANCE_STORAGE_KEY));
    if (saved !== null && typeof saved === "object") {
      for (const entry of THEME_COLORS) {
        if (saved.theme !== undefined && isColor(saved.theme[entry.id])) {
          appearance.theme[entry.id] = saved.theme[entry.id];
        }
      }
      if (STAT_SCHEMES[saved.statScheme] !== undefined) {
        appearance.statScheme = saved.statScheme;
      }
      if (Array.isArray(saved.statColors) && saved.statColors.length === STAT_COLOR_BANDS.length) {
        appearance.statColors = saved.statColors.map(function (color) {
          return isColor(color) ? color : null;
        });
      }
    }
  } catch (error) {
    // A browser without storage, or a broken value: the defaults are used.
  }
  return appearance;
}

export function saveAppearance(appearance) {
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appearance));
  } catch (error) {
    // The colors just are not kept.
  }
}

// The color of every band of the ratings: the player's own colors, or those of the preset.
export function getStatColors(appearance) {
  return appearance.statColors !== null ? appearance.statColors : STAT_SCHEMES[appearance.statScheme].colors;
}

// Sets the theme colors on the page.
export function applyAppearance(appearance) {
  const style = document.documentElement.style;
  for (const entry of THEME_COLORS) {
    if (appearance.theme[entry.id] !== undefined) {
      style.setProperty(entry.variable, appearance.theme[entry.id]);
    } else {
      style.removeProperty(entry.variable);
    }
  }
}
