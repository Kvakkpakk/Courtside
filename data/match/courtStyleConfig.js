// The courts of the teams (Ola): every team has its own court, made from the team's identity (see js/generation/court.js). The home team's court is the one played on.

// The wood: the color of the floor and of the lines between the boards.
export const COURT_FLOOR_TONES = [
  { name: "maple", floor: "#d9b27a", plank: "#c79e65" },
  { name: "honey", floor: "#c9965f", plank: "#b8844f" },
  { name: "oak", floor: "#b9834f", plank: "#a5703f" },
  { name: "walnut", floor: "#8e5f3b", plank: "#7b4f2f" },
  { name: "ash", floor: "#cdb99a", plank: "#b9a380" },
  { name: "cherry", floor: "#a9654a", plank: "#945640" },
];
// The width of one board in feet.
export const COURT_PLANK_WIDTHS = [2.5, 3.5, 4.5];

// What the painted key is painted in, by weight: the team's jersey color, its trim color, a dark navy, or the wood stained darker.
export const COURT_KEY_WEIGHTS = { team: 5, trim: 2, dark: 1, stain: 2 };
export const COURT_DARK_KEY = "#1d2a4a";
// How much darker the stained key is than the floor (a share of the floor color, 0 to 1).
export const COURT_STAIN_SHARE = 0.78;

// What lies outside the lines, by weight: dark floor, the team's jersey color, or its trim color.
export const COURT_OUTSIDE_WEIGHTS = { dark: 4, team: 3, trim: 1 };
export const COURT_DARK_OUTSIDE = "#23272c";

// The color of the lines, by weight.
export const COURT_LINE_COLORS = [["#f4efe6", 6], ["#ffffff", 2], ["#ffe7a0", 1]];

// The chance that the free throw circle is filled in the key's color (otherwise only its outline).
export const COURT_FREE_THROW_FILL_CHANCE = 0.5;
export const COURT_FREE_THROW_RADIUS_FEET = 6;

// The court of a team with no court of its own (and for a court that is shown without a team).
export const DEFAULT_COURT = { floor: "#c9965f", plank: "#b8844f", plankFeet: 3.5, key: "#9c4a32", outside: "#23272c", lines: "#f4efe6", freeThrowFill: false };
