// The court view (see js/pages/courtView.js). Sizes are in feet, like the set diagram.
// A player's token (the simplified second avatar): a disc with the jersey number.
export const COURT_TOKEN = { radiusFeet: 1.84, defenseRadiusFeet: 1.84, strokeFeet: 0.18, labelGapFeet: 0.15, ringGapFeet: 0.5 };
// The head on top of a token: the card avatar's head (look, age, heat and expression), sizeFeet wide. Offset is the gap between the disc and the head (negative: it overlaps the disc), defenseScale shrinks a defender's.
export const COURT_HEAD = { sizeFeet: 4.3, offsetFeet: -0.92, defenseScale: 1 };
// The ring around a hot or cold player's token.
export const COURT_HEAT_COLORS = { hot: "#ff7a1a", cold: "#5aa9ff" };
// A defender who stands closer to his man than this many feet is drawn this far away (toward the rim) so he does not hide behind him. Only the drawing
// moves; the engine keeps the real distance.
export const COURT_DEFENDER_MIN_DRAW_FEET = 4.5;
// How much sideways a too-close defender is pushed (0: straight toward the rim, 1: as much sideways as toward the rim); the figures are tall, so beside is better than behind.
export const COURT_DEFENDER_SIDE_PUSH = 1.2;
// The room each drawn figure needs around it, half the width and half the height in feet (the figures are tall, so beside is cheaper than behind), the
// margin kept from the side lines, and how many rounds of moving apart at most. Only the drawing moves; the engine keeps the real places.
export const COURT_SPREAD_FEET = [4.8, 6.8];
export const COURT_EDGE_MARGIN_FEET = 2;
export const COURT_SPREAD_ROUNDS = 12;
// Two figures on the court are never closer than this (a last hard pass after the soft spread, see spreadFigures).
export const COURT_MIN_GAP_FEET = 1.6;
// The shadow under a figure, as a share of the figure's radius (half width, half height).
export const COURT_SHADOW = { widthFactor: 0.8, heightFactor: 0.22 };
// The ball: a small orange disc next to the ball handler's token.
export const COURT_BALL = { radiusFeet: 0.75, offsetXFeet: 1.8, offsetYFeet: -1.5 };
// Extra feet above the court in the picture, so the heads and names of the players at the top (and the inbounder behind the baseline) are not cut off.
export const COURT_TOP_ROOM_FEET = 9;
// The picture is wider and taller than the court itself (Ola): there is room out of bounds for the benches and the coaches on the right side line, for the inbounder, and
// for the officials. Feet like the players' (x sideways from the middle, y down in the picture: the court's side lines are at +-25, its attacked baseline at y 32). The half court
// view goes from halfTop to halfBottom (up to the half court line and a bit beyond, where the benches are); the full court from the far baseline (with COURT_TOP_ROOM_FEET) to halfBottom.
export const COURT_VIEW = { minX: -31, maxX: 38.5, halfTop: -21, halfBottom: 41 };

// The full court (Ola): the court view shows the whole possession, from the outlet or the break to the set. The length of the court in feet, and
// the picture of it (a frame whose players are further from the baseline than FULL_COURT_MIN_Y feet is drawn on the full court).
export const COURT_LENGTH_FEET = 94;
export const COURT_FULL_MIN_Y_FEET = 36;
// The way to the set is shown in this many steps after the start (the players move in a straight line to their places; each player's speed and
// quickness give his time, see getRaceSeconds), and each step is shown this many milliseconds in a replay.
export const COURT_PHASE_STEPS = 4;
// In a fast break the defender runs to a spot goal-side of his runner (not to his place in the set): the gap is this many feet plus the open feet the engine gave the runner, and he
// gets there in this share of his race time (the defense hustles back; the picture must not show a runner clear of everyone when the engine says someone is with him).
export const COURT_TRANSITION_GAP_FEET = 3.5;
export const COURT_TRANSITION_HUSTLE_SHARE = 0.6;
export const COURT_PHASE_STEP_MILLISECONDS = 600;
// The pictures on the full court (the run to the other end after the ball changes team, Ola: "way too quick") are shown twice as long, with no extra actions: each step this long, and each
// figure takes this long to move on to the next one (a steady run, so it does not stop between the steps).
export const COURT_TRANSITION_STEP_MILLISECONDS = 1200;
// A timeout or a substitution between two pictures (the huddle, the substitute walking on): how long it is shown before the play goes on.
export const COURT_STOPPAGE_STEP_MILLISECONDS = 2600;
export const COURT_TRANSITION_GLIDE_MS = 1500;
// The most a figure moves in a second when he walks on to the next picture, on average (feet); a longer way takes longer than the time above (the referees too).
export const COURT_RUN_FEET_PER_SECOND = 24;
// At most this many frames before the last one are played one after the other when the court moves on (a longer jump shows only the last).
export const COURT_PLAYED_FRAMES = 6;
// The width of the full court in pixels at most (it is tall, so it is narrower than the half court).
export const COURT_FULL_MAX_WIDTH_PX = 300;
// In a replay a step of one possession plays at most this many pictures (the whole possession).
export const COURT_REPLAY_FRAMES = 30;
// Watch mode (the engine plays, the live view): the time between two lines of the play by play.
export const WATCH_MILLISECONDS_PER_LINE = 2000;

// The inbound as it is drawn (see createInboundPhase in js/match/courtPhase.js): where the offense stands at the throw-in, in feet of the offense's own court (y up from the
// basket it attacks, so its own end is near 94). Each spot is [x, y]; with mirror the x is turned to the side of the inbounder. Baseline: the inbounder behind the
// baseline of his own basket after a made basket (out of bounds: y 96.5, the baseline is at 94), the receivers at the free throw line extended, a runner up the court. Sideline: the inbounder at the sideline in his own end.
export const COURT_INBOUND_SPOTS = {
  baseline: { mirror: false, inbounder: [0, 96.5], handler: [-9, 80], second: [9, 80], runner: [13, 54], others: [[-17, 66], [17, 66]] },
  sideline: { mirror: true, inbounder: [27.5, 62], handler: [14, 54], second: [-5, 56], runner: [-9, 34], others: [[-17, 64], [4, 72]] },
};
// A quick advance: the receiver is already this far up the court when he gets the ball. A pressed man's defender stands this far goal-side of him.
export const COURT_INBOUND_QUICK_FEET = 6;
export const COURT_PRESS_GAP_FEET = 3.5;

// The referees (js/pages/courtView.js, getRefereePlaces), in feet like the players. They do not stand on the court (Ola, 24 Dec): the lead stands behind the baseline (leadX from the
// middle, behindBaseline feet outside it), the center and the trail stand outside the side line on the side away from the benches (sideX), level with the play, at least minGap apart.
export const REFEREE_SPOTS = { leadX: 14, behindBaseline: 3.2, sideX: 28.5, minGap: 9, centerBehind: 4, centerMin: 14, trailAhead: 9, trailMin: 24, halfCourtMaxY: 38 };

// The hoop (Ola, "draw everything"): the backboard is 4 feet from the baseline, 6 feet wide; the rim has this radius (a bit bigger than real so it reads).
export const COURT_HOOP = { backboardY: 4, backboardWidth: 6, rimRadius: 1.1, backboardColor: "#f4efe6", rimColor: "#e8531a", design: "raised", nearDesign: "top", lift: { raised: 6.5, ring: 4.5 } };

// The ball and the players in motion (js/pages/courtAnimation.js). Times in milliseconds, heights in feet (the picture is seen from above; a flight is drawn as a rise
// and a growing ball). Played when the court moves on by one event; a bigger jump shows the end picture only.
export const COURT_MOTION = {
  passMs: 420, passFeetPerSecond: 55, passMinFeet: 6, passArcFeet: 3, passScale: 1.35,
  // The arc of a pass: passArcShare of its length, at least passArcMinFeet, at most passArcMaxFeet and passArcMaxShare of the length (passArcFeet is the arc that gives the full passScale).
  passArcShare: 0.12, passArcMinFeet: 0.5, passArcMaxFeet: 4, passArcMaxShare: 0.2,
  shotMs: 720, shotShare: { three: 1, mid: 0.85, rim: 0.45, post: 0.5 }, shotArcFeet: 9, rimShotArcFeet: 4, shotScale: 1.6,
  netMs: 260, netDropFeet: 1.6,
  missBounceMs: 460, missBounceFeet: [5, 9], missBounceArcFeet: 2.5,
  reboundMs: 480, reboundArcFeet: 2.2,
  blockMs: 300, blockAwayFeet: 7,
  stealMs: 260, stealCloseMs: 480, stealPastMs: 200, stealPastFeet: 3.5, stealContactFeet: 1.6, interceptMs: 520,
  jumpMs: 380, jumpFeet: 2.2,
  shooterJumpFeet: { three: 1.4, mid: 1.8, rim: 2.4, post: 1.6 },
  samples: 14,
};
// The court shows an event moving when it is at most this many events after the one shown before (a bigger jump shows the picture only).
export const COURT_MOTION_MAX_EVENTS = 4;

// The whistle on a foul: how long it shows above the nearest referee (ms), and the shake of the fouled player.
export const COURT_WHISTLE = { ms: 1400, riseFeet: 1.2, size: 1.3, shakeFeet: 0.7, shakeMs: 360 };
// The free throws (Ola): the shooter at the line, the others in the lane spaces and behind the arc, in feet (x, y up from the baseline). The defenders take the spaces
// by the basket first; the shooter's teammates the next ones.
export const COURT_FREE_THROW = {
  shooter: [0, 19],
  opponents: [[-6.5, 6], [6.5, 6], [-13, 24], [13, 24], [0, 32]],
  teammates: [[-6.5, 14], [6.5, 14], [-18, 31], [18, 31]],
  attemptMs: 950, returnMs: 260, arcFeet: 6,
};
// The benches (Ola): on a real court both benches are on the same side line, near half court, with the coach standing in front of his bench. In the picture that is the right side line
// (feet up from the baseline of the basket that is attacked): the home bench lower, the away bench above it. The coach stands at coachX, just out of bounds; the players who are not on
// the court sit on the bench at seatX in two columns (seatColumnFeet to each side), smaller than the players on the court (seatScale), seatSpacingFeet between the rows, centered on the bench's y;
// the bench itself is benchHalfWidthFeet to each side of seatX. A timeout gathers the team in a huddle in front of its bench (centerX, radiusFeet); a substitute walks from his seat to the court and the other back.
// The benches (Ola, 24 Dec) are on the same side line, one in each half of the court as in the NBA: the home team (it attacks the near basket) sits in the far half, the away team in the near half.
// The players on the bench are as big as on the court.
export const COURT_BENCH = { coachX: 27.4, seatX: 32.4, seatScale: 1, seatSpacingFeet: 6.4, seatColumnFeet: 2.9, benchHalfWidthFeet: 5.8, benchColor: "#4a4f5c", chairBackColor: "#2b2e37", chairFeet: 4.4, home: { y: 67 }, away: { y: 27 } };
export const COURT_HUDDLE = { radiusFeet: 4.2, centerX: 18.5 };

// The jump ball (Ola): the two jumpers in the center circle (the winner of the tip first), the others around the circle (angles in degrees, radius in feet), the winner's
// team on the first set of angles. The ball goes up tossLift feet (as a growing ball, see flight) and is tapped tapFeet toward the winner's side.
export const COURT_TIP = { centerY: 47, jumpers: [-1.7, 1.7], ringFeet: 8.5, winnerAngles: [45, 135, 225, 315], loserAngles: [90, 270, 0, 180], scale: 2.6, tapFeet: 6, ms: 900, tapMs: 380, jumpFeet: 3 };

// Movement between two pictures (Ola: draw the drives, cuts, screens and the help): the path of the one who moves, with the others following. Each is the share of the time the
// move takes (ms) and how a path bends. driveBulge: how far (as a share of the distance) the driver bends around his defender; cutFakeFeet: the step away before a cut; screenGapFeet: how
// close to the screener the one who uses the screen passes (and the defender who is screened goes behind); trail/help/rotate: the share of the time a defender waits before he follows.
export const COURT_MOVE = {
  driveMs: 620, driveBulge: 0.3, cutMs: 560, cutFakeFeet: 2.6, screenMs: 640, screenGapFeet: 2.2, pickMs: 700,
  trailDelay: 0.14, helpDelay: 0.3, rotateDelay: 0.5, screenedDelay: 0.22,
  lungeMs: 460, lungeMaxFeet: 4, minMoveFeet: 1.2,
};

// The camera between the half court and the full court (js/pages/courtView.js, setCamera): how long the move takes, and how long it waits for the players to arrive when it comes in.
export const COURT_CAMERA = { moveMs: 900, waitMs: 850, turnHoldMs: 450, turnMs: 1300, afterTurnMs: 300 };

// Everything on the court moves slower (Ola, 24 Dec: "way too quick, hard to follow"): every duration of the motions above is this many times longer than first written, and the
// figures take COURT_MOVE_SECONDS to walk to a new place (css/game.css reads it from the court as --court-move).
export const COURT_SLOWDOWN = 2.3;
export const COURT_MOVE_SECONDS = 0.8;
for (const group of [COURT_MOTION, COURT_WHISTLE, COURT_FREE_THROW, COURT_TIP, COURT_MOVE]) {
  for (const key of Object.keys(group)) {
    if (/ms$/i.test(key) && typeof group[key] === "number") {
      group[key] = Math.round(group[key] * COURT_SLOWDOWN);
    }
  }
}

// true: both teams attack the far basket (the picture always faces the same way) and a line above the court says who attacks; false: each team attacks its own basket (the home team the near one).
export const COURT_ONE_WAY = true;

// true: when the ball goes to the other team the camera turns half a circle while it moves out to the full court (the court is the same before and after, so the team that attacks always
// attacks the far basket and nobody jumps); needs COURT_ONE_WAY. turnHoldMs: the wait before the turn, to see the ball with the new team; turnMs: how long the turn takes (COURT_CAMERA).
export const COURT_TURN = true;

// The court drawn in layers (Ola, 25 Dec; js/court/courtRender.js): the floor as one picture, every figure as a layer of its own, the camera as one CSS transform. Much cheaper than redrawing
// one big svg for every frame (measured in tools/courtBudget.mjs). The world is painted at the scale of the closest shot, but not above this many pixels a foot.
// A page address with ?layers=off draws the court as one svg (for comparing on a device, see courtBench.html in the repo root).
export const COURT_LAYERS = globalThis.location === undefined || new URLSearchParams(globalThis.location.search).get("layers") !== "off";
export const COURT_LAYERS_MAX_PIXELS_PER_FOOT = 16;
