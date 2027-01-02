import { RACE_TOP_SPEED } from "../match/raceConfig.js";
import { COURT_LENGTH_FEET } from "./courtGeometryConfig.js";
// The hex grid the figures stand on. One figure to a hex. A hex is about one body wide: two men in hexes next to each
// other have 0 ft between them, and the gap between two men is the hexes between them times this width.
export const HEX_WIDTH_FEET = 1.5;
// The defender-distance bands (NBA tracking: very tight 0-2 ft, tight 2-4, open 4-6, wide open 6 and more) by the hexes between the two men: 0 is contact, then one hex to a band.
export const HEX_GAP_BANDS = ["contact", "veryTight", "tight", "open", "wideOpen"];
// Hexes between two men at which the last band (wide open) starts.
export const HEX_WIDE_OPEN_BETWEEN = 4;
// The path finder looks this many ticks ahead; a figure that cannot reach his hex in that time gets as near as he can (1 tick: the time a man of the reference speed takes to cross one hex).
// A man with a first stop gives it up when he has not got there in three times its distance (in ticks, after his reaction) plus this many ticks (the way to it is shut), and goes on to his goal.
export const HEX_FIRST_STOP_PATIENCE_TICKS = 8;
export const HEX_PATH_HORIZON_TICKS = 40;
// A man takes at most one hex per tick, so the fastest possible man (the race top speed) crosses a hex in one tick: a tick is this many feet of the court per second of top speed.
export const HEX_TOP_SPEED_FEET = RACE_TOP_SPEED;
// A defender who guards a moving man (a `follow` request) aims again at this interval at the stance against where the man stands then, so he trails his man by up to one interval, as a man
// who reads his man does. (A tick is a little under 0.07 s.)
export const DEFENDER_READ_SECONDS = 1;
// The hook of a measuring tool: a function set in `watch` is called with every plan `planChoreography` makes (tools/hexInvariantCheck.mjs checks the plans with it). The game leaves it empty.
export const HEX_HOOK = { watch: null };
// The court point where the middle of hex (0, 0) lies: the centre of the court, so that turning the floor to the other basket (the 180 degree turn of flipFrame about this point) maps every hex
// middle onto a hex middle.
export const HEX_ORIGIN = { x: 0, y: COURT_LENGTH_FEET / 2 };
