// The court view (see js/pages/courtView.js). Sizes are in feet, like the set diagram.
// A player's token (the simplified second avatar): a disc with the jersey number.
export const COURT_TOKEN = { radiusFeet: 2.3, defenseRadiusFeet: 1.9, strokeFeet: 0.35, labelGapFeet: 0.15, ringGapFeet: 0.5 };
// The head on top of a token: the card avatar's head (look, age, heat and expression), sizeFeet wide. Offset is the gap between the disc and the head (negative: it overlaps the disc), defenseScale shrinks a defender's.
export const COURT_HEAD = { sizeFeet: 5.4, offsetFeet: -1.15, defenseScale: 0.85 };
// The ring around a hot or cold player's token.
export const COURT_HEAT_COLORS = { hot: "#ff7a1a", cold: "#5aa9ff" };
// A defender who stands closer to his man than this many feet is drawn this far away (toward the rim) so he does not hide behind him. Only the drawing
// moves; the engine keeps the real distance.
export const COURT_DEFENDER_MIN_DRAW_FEET = 3.6;
// The ball: a small orange disc next to the ball handler's token.
export const COURT_BALL = { radiusFeet: 0.9, offsetXFeet: 2.2, offsetYFeet: -1.8 };
// Extra feet above the half court in the picture, so the heads and names of the players at the top are not cut off.
export const COURT_TOP_ROOM_FEET = 9;

// The full court (Ola): the court view shows the whole possession, from the outlet or the break to the set. The length of the court in feet, and
// the picture of it (a frame whose players are further from the baseline than FULL_COURT_MIN_Y feet is drawn on the full court).
export const COURT_LENGTH_FEET = 94;
export const COURT_FULL_MIN_Y_FEET = 36;
// The way to the set is shown in this many steps after the start (the players move in a straight line to their places; each player's speed and
// quickness give his time, see getRaceSeconds), and each step is shown this many milliseconds in a replay.
export const COURT_PHASE_STEPS = 4;
export const COURT_PHASE_STEP_MILLISECONDS = 260;
// At most this many frames before the last one are played one after the other when the court moves on (a longer jump shows only the last).
export const COURT_PLAYED_FRAMES = 6;
// The width of the full court in pixels at most (it is tall, so it is narrower than the half court).
export const COURT_FULL_MAX_WIDTH_PX = 300;
// In a replay a step of one possession plays at most this many pictures (the whole possession).
export const COURT_REPLAY_FRAMES = 30;
// Watch mode (the engine plays, the live view): the time between two lines of the play by play.
export const WATCH_MILLISECONDS_PER_LINE = 900;
