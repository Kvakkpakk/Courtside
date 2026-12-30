import { CONTROLS_STORAGE_KEY, DEFAULT_KEYS, KEY_GROUPS, KEY_LABELS, DEFAULT_CONFIRM, DEFAULT_UNDO, DEFAULT_SHOW_SHOT_QUALITY, DEFAULT_COURT_NAMES, DEFAULT_COURT_POSITIONS, DEFAULT_COURT_VIEW, DEFAULT_DOCK_PANELS, DEFAULT_LINES_PLACE, DEFAULT_HIDE_SIDE_COLUMN } from "../../data/match/controlsConfig.js";

// The player's controls for the game screen: the shortcut key of every kind of option, and the confirm and undo settings.

function getDefaults() {
  return { keys: { ...DEFAULT_KEYS }, confirm: DEFAULT_CONFIRM, undo: DEFAULT_UNDO, showShotQuality: DEFAULT_SHOW_SHOT_QUALITY, courtNames: DEFAULT_COURT_NAMES, courtPositions: DEFAULT_COURT_POSITIONS, courtView: DEFAULT_COURT_VIEW, dockPanels: DEFAULT_DOCK_PANELS, linesPlace: DEFAULT_LINES_PLACE, hideSideColumn: DEFAULT_HIDE_SIDE_COLUMN };
}

// The saved controls, with the defaults for anything not saved.
export function loadControls() {
  const controls = getDefaults();
  try {
    const saved = JSON.parse(localStorage.getItem(CONTROLS_STORAGE_KEY));
    if (saved !== null && typeof saved === "object") {
      for (const type of Object.keys(DEFAULT_KEYS)) {
        if (saved.keys !== undefined && typeof saved.keys[type] === "string" && saved.keys[type].length === 1) {
          controls.keys[type] = saved.keys[type];
        }
      }
      controls.confirm = saved.confirm === true;
      controls.undo = saved.undo === true;
      controls.showShotQuality = saved.showShotQuality !== false;
      controls.courtNames = saved.courtNames === "offense" ? "offense" : DEFAULT_COURT_NAMES;
      controls.courtPositions = saved.courtPositions === true;
      controls.courtView = saved.courtView === "full" || saved.courtView === "half" ? saved.courtView : DEFAULT_COURT_VIEW;
      controls.dockPanels = saved.dockPanels === true;
      controls.linesPlace = saved.linesPlace === "side" ? "side" : DEFAULT_LINES_PLACE;
      controls.hideSideColumn = saved.hideSideColumn === true;
    }
  } catch (error) {
    // A browser without storage, or a broken value: the defaults are used.
  }
  return controls;
}

export function saveControls(controls) {
  try {
    localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(controls));
  } catch (error) {
    // The controls just are not kept.
  }
}

// The kind of an option, which is what its shortcut key belongs to. A pass is by the slot of the receiver in the lineup
// (slotOf(playerId) is 1 to 5), so a number key always passes to the same slot.
export function getKeyType(option, slotOf) {
  if (option.type === "pass") {
    return "pass" + slotOf(option.receiverId);
  }
  if (option.type === "drive" && option.side === "left") {
    return "driveLeft";
  }
  if (option.type === "drive" && option.side === "right") {
    return "driveRight";
  }
  return option.type;
}

// Gives a kind of option a new key. A key must differ from the keys of the options that can be on the screen with it.
// Returns { ok: true } or { ok: false, message }.
export function setKey(controls, type, key) {
  if (key.length !== 1 || key === " ") {
    return { ok: false, message: "A key must be one character." };
  }
  const lower = key.toLowerCase();
  for (const group of KEY_GROUPS) {
    if (!group.includes(type)) {
      continue;
    }
    for (const other of group) {
      if (other !== type && controls.keys[other] === lower) {
        return { ok: false, message: "That key is already used by \"" + KEY_LABELS[other] + "\"." };
      }
    }
  }
  controls.keys[type] = lower;
  return { ok: true };
}

export function resetKeys(controls) {
  controls.keys = { ...DEFAULT_KEYS };
}

// The index of the option the pressed key chooses, or -1. options: the prompt's options. slotOf: see getKeyType.
// The first option with a key wins when two options have the same kind.
export function findOptionByKey(controls, options, slotOf, pressed) {
  const lower = pressed.toLowerCase();
  for (const option of options) {
    if (controls.keys[getKeyType(option, slotOf)] === lower) {
      return option.index;
    }
  }
  return -1;
}
