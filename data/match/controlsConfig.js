// The controls of the game screen. Every number here can later move to a Settings screen.

// Where the controls are kept in the browser.
export const CONTROLS_STORAGE_KEY = "courtsideControls";

// The shortcut key of every kind of option, the player can change them (the keys are per kind of option, so he learns them once).
// A pass has one key per slot of his lineup (pass1 is the first player of the lineup, the point guard), so a key always passes
// to the same slot.
export const DEFAULT_KEYS = {
  // The ball handler's pick
  shoot: "s",
  drive: "d",
  driveLeft: "a",
  driveRight: "f",
  isolation: "i",
  pickAndRoll: "p",
  lowPost: "l",
  highPost: "h",
  pass1: "1",
  pass2: "2",
  pass3: "3",
  pass4: "4",
  pass5: "5",
  // Defense calls
  stay: "s",
  gamble: "g",
  double: "d",
  scheme: "q",
  drop: "w",
  hedge: "e",
  switch: "r",
  trap: "t",
  box: "b",
  leak: "l",
  // The stance of a defender off the ball
  home: "w",
  gap: "e",
  sag: "r",
  // The offensive rebound: crash or get back
  crash: "c",
  retreat: "v",
  // Play by play: the lines come one at a time on a click; this key shows all of them at once.
  skip: "x",
};

// The keys that must be different from each other, because they can be on the screen at the same time.
export const KEY_GROUPS = [
  ["shoot", "drive", "driveLeft", "driveRight", "isolation", "pickAndRoll", "lowPost", "highPost", "pass1", "pass2", "pass3", "pass4", "pass5", "skip"],
  ["stay", "gamble", "skip"],
  ["stay", "double", "skip"],
  ["scheme", "drop", "hedge", "switch", "trap", "skip"],
  ["box", "leak", "skip"],
  ["home", "gap", "sag", "skip"],
  ["crash", "retreat", "skip"],
];

// Labels in the settings.
export const KEY_LABELS = {
  shoot: "Shoot",
  drive: "Drive (the center lane, or the only one)",
  driveLeft: "Drive left",
  driveRight: "Drive right",
  isolation: "Isolation",
  pickAndRoll: "Pick and roll",
  lowPost: "Low post",
  highPost: "High post",
  pass1: "Pass to slot 1",
  pass2: "Pass to slot 2",
  pass3: "Pass to slot 3",
  pass4: "Pass to slot 4",
  pass5: "Pass to slot 5",
  stay: "Stay (no gamble, no double)",
  gamble: "Gamble",
  double: "Leave your man and double",
  scheme: "Play the scheme",
  drop: "Drop back",
  hedge: "Hedge and recover",
  switch: "Switch",
  trap: "Trap the ball",
  box: "Box out",
  leak: "Leak out",
  home: "Stay tight on your man (off the ball)",
  gap: "Play the gap (off the ball)",
  sag: "Sag off your man (off the ball)",
  crash: "Crash the boards",
  retreat: "Get back on defense",
  skip: "Show all the new lines at once",
};

// How the keys are grouped on the Settings screen.
export const KEY_SECTIONS = [
  { title: "The ball handler's pick", types: ["shoot", "drive", "driveLeft", "driveRight", "isolation", "pickAndRoll", "lowPost", "highPost", "pass1", "pass2", "pass3", "pass4", "pass5"] },
  { title: "Defense calls", types: ["stay", "gamble", "double", "scheme", "drop", "hedge", "switch", "trap", "home", "gap", "sag", "box", "leak"] },
  { title: "Offensive rebound", types: ["crash", "retreat"] },
  { title: "Play by play", types: ["skip"] },
];

// On by default (Ola): the shot lines of the play by play say how open the shooter was and his chance to score it.
export const DEFAULT_SHOW_SHOT_QUALITY = true;
// The names on the court: only the ball handler ("ball", the default) or every player on offense ("offense"), and whether the position (PG, SG...) is written with the name.
export const DEFAULT_COURT_NAMES = "ball";
export const DEFAULT_COURT_POSITIONS = false;

// Off by default (Ola): a confirm step before a call counts, and an undo for the last call (for misclicks).
export const DEFAULT_CONFIRM = false;
export const DEFAULT_UNDO = false;
