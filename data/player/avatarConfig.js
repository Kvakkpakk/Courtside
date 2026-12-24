// Hair styles, shoes, eyes, mouths, headwear and wristbands are parts in js/shared/avatarParts.js: the look picks from the ids there.
// Options for the look of a player (Ola's avatar design). A player's look is a recipe of these choices, made once when the player is created.
// The card avatar is drawn from the recipe by js/shared/avatar.js. Colors are hex strings.

export const SKIN_TONES = [
  { id: "light", skin: "#f0c9a4", shade: "#c99a74" },
  { id: "fair", skin: "#e2a87c", shade: "#b87d57" },
  { id: "tan", skin: "#c98a5c", shade: "#9c6440" },
  { id: "brown", skin: "#a86a45", shade: "#7d4a2e" },
  { id: "dark", skin: "#7a4a30", shade: "#573320" },
  { id: "deep", skin: "#5a3523", shade: "#3d2316" },
];

export const HAIR_COLORS = ["#2b2232", "#1a1a1a", "#4a3224", "#7a5230", "#b8893a", "#c8c8c8", "#a8402a"];

export const HEADWEAR_CHANCE = 0; // removed 24 Dec (Ola): the MVP items need the head and arms free
// Hair ties and scrunchies: styles with a tie use this color. Most players have the plain dark tie (null), some a colored one.
export const HAIR_TIE_COLORED_CHANCE = 0.2;
export const HAIR_TIE_COLORS = ["#e24b4a", "#f2c230", "#ffffff", "#24467a", "#e86aa8", "#1d9e75", "#a06ad8"];
export const WRISTBAND_CHANCE = 0.1;
export const WRISTBAND_COLORS = ["#ffffff", "#e24b4a", "#24467a", "#f2c230", "#1d1d1d"];
export const HEADWEAR_COLORS = ["#e24b4a", "#ffffff", "#24467a", "#f2c230", "#1d1d1d"];

// The jersey and shorts colors of each side. Teams do not have colors of their own yet.
export const SIDE_KITS = {
  home: { jersey: "#3b82c4", shorts: "#24467a", trim: "#ffffff", pattern: "solid", numberColor: "#ffffff" },
  away: { jersey: "#d85a30", shorts: "#7a2a14", trim: "#ffffff", pattern: "solid", numberColor: "#ffffff" },
};

// Shoe colors: upper, sole and accent are picked on their own from these lists, so there are thousands of pairs. Plain white and black are
// listed twice so they stay the most common.
export const SHOE_UPPER_COLORS = ["#ffffff", "#ffffff", "#1d1d1d", "#1d1d1d", "#e24b4a", "#24467a", "#3b82c4", "#f2c230", "#f58a38", "#1d9e75", "#9be83a", "#e86aa8", "#a06ad8", "#8a8f98", "#d9c7a0", "#f4efe0", "#17a2a2", "#7a1f2b", "#8fd0f0", "#c8e04a"];
export const SHOE_SOLE_COLORS = ["#ffffff", "#ffffff", "#1d1d1d", "#e24b4a", "#c9a06a", "#f2c230", "#24467a", "#8a8f98", "#f4efe0", "#9be83a", "#f58a38"];
export const SHOE_ACCENT_COLORS = ["#ffffff", "#1d1d1d", "#e24b4a", "#24467a", "#3b82c4", "#f2c230", "#f58a38", "#1d9e75", "#9be83a", "#e86aa8", "#a06ad8", "#8a8f98", "#17a2a2", "#c9a06a", "#7a1f2b"];

// Faces: every player has a neutral default; some have an intense default (angled brows) as a trait.
export const INTENSE_DEFAULT_CHANCE = 0.25;

export const MAX_JERSEY_NUMBER = 99;

// Weights per name region (the region of the player's name), in the order of SKIN_TONES and HAIR_COLORS. A higher weight means a more
// common look in that region. No weight is zero, so every look can still turn up anywhere. A region missing here uses the default.
export const DEFAULT_SKIN_WEIGHTS = [20, 22, 22, 16, 12, 8];
export const REGION_SKIN_WEIGHTS = {
  northAmerica: [20, 20, 18, 16, 14, 12],
  westCentralAfrica: [1, 1, 2, 12, 40, 44],
  eastSouthernAfrica: [1, 2, 6, 25, 40, 26],
  balkans: [35, 40, 20, 4, 1, 1],
  baltics: [55, 38, 5, 1, 1, 1],
  westernEurope: [40, 38, 14, 5, 2, 1],
  iberiaLatinAmerica: [18, 25, 30, 17, 7, 3],
  easternEurope: [48, 38, 10, 2, 1, 1],
  caucasusTurkeyCentralAsia: [22, 38, 32, 6, 1, 1],
  nordic: [55, 33, 7, 3, 1, 1],
  eastSoutheastAsia: [8, 40, 42, 8, 1, 1],
  oceania: [15, 25, 30, 18, 8, 4],
  middleEastSouthAsia: [3, 12, 35, 35, 12, 3],
};

// Order of HAIR_COLORS: black-purple, black, dark brown, brown, blond, grey, red.
export const DEFAULT_HAIR_WEIGHTS = [30, 30, 22, 12, 3, 1, 2];
export const REGION_HAIR_WEIGHTS = {
  northAmerica: [16, 16, 22, 22, 14, 2, 8],
  westCentralAfrica: [48, 46, 4, 1, 1, 1, 1],
  eastSouthernAfrica: [48, 46, 4, 1, 1, 1, 1],
  balkans: [20, 20, 30, 20, 6, 1, 3],
  baltics: [6, 6, 20, 28, 30, 2, 8],
  westernEurope: [14, 14, 26, 26, 12, 2, 6],
  easternEurope: [12, 12, 26, 28, 16, 2, 4],
  nordic: [6, 6, 20, 28, 30, 2, 8],
  eastSoutheastAsia: [48, 46, 4, 1, 1, 1, 1],
  middleEastSouthAsia: [46, 44, 7, 1, 1, 1, 1],
};

// Facial hair, marks, eyewear, ears, earrings and the mouthguard (chances are for each player).
export const FACIAL_HAIR_CHANCE = 0.3;
export const MARK_CHANCES = { freckles: 0.1, moleCheek: 0.05, moleChin: 0.03, scarBrow: 0.03, scarCheek: 0.03 };
export const EYEWEAR_CHANCE = 0; // removed 24 Dec (Ola): the MVP items need the head and arms free
export const EYEWEAR_FRAME_COLORS = ["#1d1d1d", "#1d1d1d", "#e24b4a", "#24467a", "#f2c230", "#8a8f98", "#1d9e75"];
export const EYEWEAR_TINTS = [null, null, "#f2a03a", "#3b82c4", "#1d1d1d", "#f2c230", "#a06ad8"];
export const EARRING_CHANCE = 0.07;
export const EARRING_COLORS = ["#f2c230", "#e8e8f0", "#1d1d1d", "#e24b4a", "#3b82c4"];
export const MOUTHGUARD_CHANCE = 0.12;
export const MOUTHGUARD_CHEWS_CHANCE = 0.3;
export const MOUTHGUARD_COLORS = ["#ffffff", "#3b82c4", "#e24b4a", "#1d9e75", "#f2c230", "#e86aa8", "#1d1d1d"];

// Jersey cut, arm gear, towel and build. The build is a placeholder until players have a weight.
export const JERSEY_CUT_WEIGHTS = { tank: 60, shooting: 15, undershirt: 25 };
export const UNDERSHIRT_COLORS = ["#ffffff", "#1d1d1d", "#8a8f98", "#24467a", "#e24b4a"];
export const SHOOTING_SLEEVE_CHANCE = 0; // removed 24 Dec (Ola): the MVP items need the head and arms free
export const ARM_SLEEVE_CHANCE = 0; // removed 24 Dec (Ola): the MVP items need the head and arms free
export const ELBOW_PAD_CHANCE = 0.04;
export const GEAR_COLORS = ["#ffffff", "#1d1d1d", "#e24b4a", "#24467a", "#f2c230", "#8a8f98", "#1d9e75"];
export const TOWEL_CHANCE = 0.1;
export const TOWEL_COLORS = ["#ffffff", "#f4efe0", "#e3ebf5", "#f2c230", "#e24b4a"];
export const BUILD_WEIGHTS = { lean: 25, average: 45, strong: 22, heavy: 8 };

// Age (Ola's design): hair and facial hair go grey and hair recedes with age. The look keeps the base color and a personal onset; the avatar
// is drawn for an age (options.age), so players change over the seasons without a new look. Ages are in years.
export const GREY_COLOR = "#c8c8c8";
export const GREY_ONSET_MIN = 34; // the earliest typical age for first grey hair on the head
export const GREY_ONSET_SPREAD = 16; // people differ by up to this many years
export const GREY_PREMATURE_CHANCE = 0.08; // some go grey early
export const GREY_PREMATURE_YEARS = 12;
export const GREY_SPAN = 28; // years from first grey to fully grey
export const BEARD_GREY_YEARS_EARLIER = 5; // facial hair greys earlier and a bit faster
export const BEARD_GREY_SPEED = 1.3;
export const BALDING_CHANCE = 0.4; // share of people who go bald
export const BALDING_ONSET_MIN = 28;
export const BALDING_ONSET_SPREAD = 20;
export const BALDING_SPAN = 18; // years from first thinning to as bald as they get
export const BALDING_SHAVES_CHANCE = 0.5; // some shave the head once the hair is mostly gone
// Hair styles that do not recede (long, protective or braided styles).
export const BALDING_RESISTANT_STYLES = ["bigAfro", "shortAfro", "twistOut", "longTwists", "boxBraids", "fulani", "longLocs", "locsTiedUp", "shortLocs", "dutchBraids", "singleBraid", "longLoose", "halfUp", "ponytail", "bantuKnots", "puffs", "cornrows", "cornrowsPatterned", "shortTwists"];

// Each accessory a player already has (headwear, hair tie, wristband, earrings, eyewear, mouthguard, arm gear, towel) multiplies the chance of the next one by this (Ola).
export const ACCESSORY_REPEAT_FACTOR = 0.4;

// How thick the dark outline around the body is, as a fraction of the first design (1). The cards and posters keep 1; the court tokens are smaller and
// have a thinner outline (Ola, 24 Dec).
export const OUTLINE_SCALE = 1;
export const COURT_OUTLINE_SCALE = 0.7;
