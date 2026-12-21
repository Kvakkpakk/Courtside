// How a set is drawn as a half court (see js/match/setDiagram.js). All sizes are in feet.
// The picture uses the same x and y as zones.js: x sideways from the middle, y up from the baseline.

// The picture is 52 feet wide and 34 feet deep. The baseline is 32 feet down, with a margin above the top of the arc.
export const DIAGRAM_MIN_X_FEET = -26;
export const DIAGRAM_WIDTH_FEET = 52;
export const DIAGRAM_HEIGHT_FEET = 34;
export const DIAGRAM_BASELINE_Y_FEET = 32;
export const DIAGRAM_BASELINE_HALF_WIDTH_FEET = 25;

// The key (the painted area) and the three-point line.
export const KEY_WIDTH_FEET = 16;
export const KEY_LENGTH_FEET = 19;
export const HOOP_Y_FEET = 5.25;
export const THREE_POINT_RADIUS_FEET = 23.75;
export const THREE_POINT_CORNER_X_FEET = 22;

// The size of a player's dot.
export const PLAYER_RADIUS_FEET = 2.8;

// The class that gives a dot its colour, by the shot type of its zone (the colours are in css/variables.css).
export const SHOT_TYPE_CLASSES = {
  threePoint: "three",
  midRange: "mid",
  inside: "inside",
};

// The text for each shot type in a family name, such as "3-1-1" (three-point, mid-range, inside).
export const SHOT_TYPE_ORDER = ["threePoint", "midRange", "inside"];
