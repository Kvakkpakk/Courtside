// The bands of the colors of the ratings on the game page, from the lowest rating up: a rating gets the color of the last band whose "from"
// it reaches. The colors themselves are the player's choice (Settings; presets in data/appearanceConfig.js). Edit the cutoffs here only.
export const STAT_COLOR_BANDS = [{ from: 0 }, { from: 40 }, { from: 50 }, { from: 60 }, { from: 70 }, { from: 80 }];
