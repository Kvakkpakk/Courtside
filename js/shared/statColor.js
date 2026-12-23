import { STAT_COLOR_BANDS } from "../../data/match/statColorConfig.js";
import { loadAppearance, getStatColors } from "./appearance.js";

// The color of a rating (see statColorConfig.js and the player's colors), or "" when it has none. colors: from getStatColors; read the
// player's choice again with getCurrentStatColors() when the page redraws.
export function getCurrentStatColors() {
  return getStatColors(loadAppearance());
}

export function getStatColor(rating, colors) {
  const used = colors === undefined ? getCurrentStatColors() : colors;
  let color = null;
  for (let index = 0; index < STAT_COLOR_BANDS.length; index += 1) {
    if (rating >= STAT_COLOR_BANDS[index].from) {
      color = used[index];
    }
  }
  return color === null ? "" : color;
}
