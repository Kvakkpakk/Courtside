// The court3 renderer (js/court3/render3.js, floor3.js, player3.js): sizes of what is drawn, in feet on the court, and the colours of the lines. Drawing only; no engine rule.

// The round avatar is drawn in its own units (220 wide, 318 tall, the feet at about 200); one unit is this many feet. 0.0253 makes the head 4.3 ft wide.
export const FIGURE_FEET_PER_UNIT = 0.0253;
// Where the soles are in the avatar's box (units from the top of the box at -108): the figure's place on the court is the spot under his feet.
export const FIGURE_SOLE_UNIT = 200;
export const FIGURE_BOX = { x: -110, y: -108, width: 220, height: 318 };
// The court as drawn: the room around the lines (feet) so the benches and the walking substitutes fit, and the head room above the far sideline for the tallest head.
export const COURT3_VIEW = { marginX: 6, marginTop: 10, marginBottom: 5 };
export const COURT3_LENGTH_FEET = 94;
export const COURT3_HALF_WIDTH_FEET = 25;
export const COURT3_LINE_FEET = 0.28;
export const COURT3_HOOP = { rimX: 5.25, boardX: 4, boardHalfFeet: 3, rimRadius: 0.75, color: "#e8531a", boardColor: "#f2f4f8" };
// The ball's height in the half court. Heights are shares of the rim's lift in
// the picture (0 the floor, 1 the rim). In this view a ball in front of the basket is drawn lower, so a ball that is lower than the ring seems to be in its net. A shot therefore leaves his hand at
// `releaseHeight` (his hand), rises in front of the net to `peak` (over the ring) while it is still `entryFeet` in front of the rim, and the last `entryShare` of the flight is the drop into
// the ring from there. After the rim it falls to the floor in `dropMs` (straight down for a made shot). The ball is drawn in front of the net until it is within `entryFeet` of the rim.
export const COURT3_SHOT_FLIGHT = { releaseHeight: 0.315, entryFeet: 1.0, entryShare: 0.2, dropMs: 450 };
// The arc of each shot. Each shot draws an ENTRY ANGLE (the angle the ball comes down into the ring at) from the
// range of its kind, deterministically from the shot's id (not the engine's rolls: the arc is only for the picture). From the angle and the distance a real parabola gives the peak above the rim
// (release 7 ft, rim 10 ft; NBA tracking: most jumpers enter at 35-55 degrees, about 45 is best; a three peaks about 15-16.6 ft), and `lift` makes it higher in the picture.
// The peak is a share of the rim's height (1 the rim), never under `minPeak` (a ball that low would be in the net's picture) or over `maxPeak` (the top of the view).
export const COURT3_SHOT_ARCS = { three: [42, 52], mid: [44, 56], rim: [50, 70], post: [50, 62] };
// The men who go up for a rebound. A jump lifts the figure by up to
// `maxFeet` picture feet (the ball is caught at the top, `riseMs` after take-off), less the farther from the rim the ball is taken (`nearFeet` to `farFeet`, down to `minFeet`); the matchup goes up
// `rivalShare` as high. Picture only.
// `runFeet`, `arriveShare`, `catchGapFeet`, `catchSteps`: he runs toward the ring at a pace of `runFeet` feet a second (peak 1.5 times
// that in the ease), arrives after `arriveShare` of the time to the catch, and catches at the furthest of `catchSteps` spots along his run that keeps `catchGapFeet` (1.2, the planner's own floor for a matchup pair) from every other man all the way.
export const COURT3_REBOUND_JUMP = { riseMs: 280, fallMs: 280, maxFeet: 1.8, minFeet: 0.4, nearFeet: 3, farFeet: 10, rivalShare: 0.85, holdMs: 400, standMs: 900, walkClearFeet: 2.2, walkDetourMax: 1.15, ringClearShare: 0.04, lobGrazeFeet: 0.03, standMaxFeet: 14, blendMs: 500, blendFeetPerSecond: 2.5, clearFeet: 3.0, glassFeet: 1.7, runFeet: 12, arriveShare: 0.85, catchGapFeet: 1.2, catchSteps: 10, lobTries: [{ rise: 1.6, power: 0.6 }, { rise: 2, power: 0.6 }, { rise: 2.6, power: 0.8 }, { rise: 3.4, power: 1 }] };
// The stances on the boards: from the ball's touch of the rim to the catch, the men the engine called `box` (`boxers` of the boardRun event) stand
// with their arms out wide and the `crash` ones (`crashers`) reach up; the man who takes the ball keeps his own pose. Poses of data/player/roundPoseConfig.js and avatarBody.js.
// Contact on the boards: each man who boxes out leans into the nearest man of the other side within `pairFeet` at the rim, closing up to `leanFeet` of the gap but never to less than
// `contactGapFeet` between them, ramping in and out over `rampMs` at the ends of the window (rim to catch). The pair drifts `shoveFeet` at most toward the weaker, by how much stronger the other is
// (strength times weight, `pushes` of createGameRecord; none given: no shove).
export const COURT3_BOARD_CONTACT = { pairFeet: 4, leanFeet: 0.5, contactGapFeet: 1.0, shoveFeet: 0.6, rampMs: 250, shoveClearFeet: 1.2 };
export const COURT3_BOARD_STANCE = { box: "armsWide", crash: "cheer" };
// The dribble: a handler who is on the move (at least `minFeetPerSecond`, for at least `minMs`) bounces the ball, one bounce every `periodMs`, down `floorFeet` from his hand to the floor;
// the bounce eases in and out over `edgeMs` at the ends of the run (the pick-up). When his heading turns `crossoverDegrees` or more the ball goes to the other hand across one bounce.
export const COURT3_DRIBBLE = { periodMs: 500, floorFeet: 1.5, minFeetPerSecond: 2.5, minMs: 300, edgeMs: 150, crossoverDegrees: 50, turnMinFeet: 1, turnStepMs: 100 };
// The block: the shooter's ball rises `rise` (rim units) over his release height for `contactMs` until the blocker's hand meets it (the blocker is at the top of his jump then, `jumpShare`
// of the shooter's height, with his hands up from `leadMs` before to `holdMs` after), then it is swatted to where it comes down and is free after `freeShare` of that way.
export const COURT3_BLOCK = { contactMs: 140, rise: 0.12, jumpShare: 1.1, pose: "contest", leadMs: 300, holdMs: 250, freeShare: 0.2 };
// The steal on the ball: in the last `swipeMs` of the segment the thief's hands are out (`pose`, `holdMs` longer) and the ball is knocked out of the handler's hand, hopping `hop` high.
export const COURT3_STEAL = { swipeMs: 500, hop: 0.25, pose: "reach", holdMs: 100 };
// A loose ball that a man picks up: it bounces `hops` times (each lower) and rolls to him, slowing, and rises into his hand over the last `riseShare` of the time it lies.
export const COURT3_LOOSE_BALL = { hops: 2, hopHeight: 0.2, riseShare: 0.3 };
// The contest: the man who guards a shot that is open `maxFeet` or less has his hands up (`pose`) from `leadMs` before the ball leaves to `holdMs` after it; when it is open `jumpFeet` or less he also jumps, `jumpShare` of the shooter's height and `lateMs` after him.
export const COURT3_CONTEST = { pose: "contest", maxFeet: 6, leadMs: 300, holdMs: 250, jumpFeet: 3, jumpShare: 0.7, lateMs: 60 };
// The shooter's jump: picture feet of lift by the shot's kind, the ball leaves his hand at the top; `riseMs` up to the release, `fallMs` down after it.
export const COURT3_SHOT_JUMP = { riseMs: 240, fallMs: 300, fadeShare: 0.3, feet: { three: 0.9, mid: 1.2, post: 0.8, rim: 1.7, dunk: 3.2, freeThrow: 0 } };
// The free throws: after the free-throw frame each throw takes `setMs` of standing and `flightMs` of flight; after one that is not the last the ball drops under the ring and the mate walks to it at `walkFeet` feet a second (`catchMs` at least, the drop included), he holds it `holdMs`, and he passes it back in `passMs` while he walks back to his place.
export const COURT3_FREE_THROW = { setMs: 900, flightMs: 950, catchMs: 1000, walkFeet: 9, holdMs: 300, passMs: 450, hops: 2.5, hopHeight: 0.22 };
// The hoop's motion after a ball: the net swings `netSwingFeet` at its foot and stretches `netStretch`, ringing out over `netMs` at `netOmega` radians a millisecond; a hit dips the ring `ringDipFeet` over `ringMs`.
// `strength`: how hard each kind of shot hits the net and the ring (a glass miss only touches the ring).
export const COURT3_HOOP_SHAKE = { netMs: 900, netOmega: 0.022, netSwingFeet: 0.5, netStretch: 0.12, ringMs: 420, ringOmega: 0.03, ringDipFeet: 0.22, strength: { swish: { net: 1, ring: 0 }, bank: { net: 0.8, ring: 0.15 }, rimIn: { net: 0.8, ring: 0.7 }, frontRim: { net: 0, ring: 1 }, backRim: { net: 0, ring: 1 }, glass: { net: 0, ring: 0.3 } } };
export const COURT3_ARC_SHAPE = { releaseFeet: 7, rimFeet: 10, lift: 1.9, minPeak: 1.55, maxPeak: 2.4 };
export const COURT3_BALL = { radius: 0.75, color: "#e07a2c", seam: "#5a2a0a", hand: { x: 1.9, y: -2.3 } };
// Which figures hide the ball: a ball no more than `lowAbove` (rim units) over hand height is drawn in the figures' order by its place down the
// picture, `inFrontFeet` in front of the man who holds it; a higher one (a shot) is over all of them.
export const COURT3_BALL_LAYER = { lowAbove: 0.3, inFrontFeet: 0.05 };
export const COURT3_CENTER_RADIUS_FEET = 6;

// The turn of the court (the camera turns 180 degrees on a change of possession, right after it and before the first pass; the court clock stands still for it unless the change already
// has dead time, like a made basket). The turn takes this many court milliseconds.
export const COURT3_TURN_MS = 900;
// Whether the full court turns 180 degrees when the ball changes team, so the attack always runs to the right on the screen. Off: the court stays as it is, home attacks
// the right basket all game (the engine never switches ends) and the away team the left one, and the benches stay on their sideline.
export const COURT3_TURN_WITH_POSSESSION = false;

// The overlap push (docs/planned/questions.md "figure size option 2"): the engine keeps realistic body spacing, and the drawn figures are a little bigger than a body, so two figures
// whose spots are nearer than COURT3_SPACING.minDistanceFeet are nudged apart in the drawing only, each at most COURT3_SPACING.maxShiftFeet from his true spot, in COURT3_SPACING.passes passes.
export const COURT3_SPACING = { minDistanceFeet: 1.6, maxShiftFeet: 1, passes: 3 };

// The people round the court (docs/planned/court-model-v3-build-plan.md: benches, coaches and referees stand in the world, never mirrored). The engine has no positions for them,
// so the coaches stand still (provisional; their reactions are a later piece): each team's coach at the middle of his bench on the bench sideline (the sign of the
// engine's y is COURT3_BENCH.y); the three referees walk with the play (COURT3_CREW below). Heights in feet; the benches' x are those of the substitutions' walks (courtReaderConfig SUB_BENCH_X).
export const COURT3_BENCH = { y: -28, length: 30, depth: 2.4, slats: 4, seats: 8 };
// The bench players sit: the men off the court sit in the seats (js/court3/benchSeats3.js; at the start in the order of the roster, and a man who goes off takes the seat of the man who comes on); the seated figure shows only the upper `shownShare` of
// his picture (the legs are behind the bench).
// The bench is drawn from above (floor3.js): four slats on two dark supports. The men off the court are on it: each the whole figure in the warm-up top, drawn in front of the bench
// (the layers: the bench is on the floor), his feet `feetFeet` below the bench's front edge. Each seat has a look: "stand" (a man standing at the bench's outer end), "sit", "sitTowel" (a towel in the team's trim colour over the shoulder) or "sit" (tilted `leanDegrees`). A man keeps the look of his seat.
export const COURT3_SEATED = { feetFeet: 0.4, looks: ["stand", "sit", "sitTowel", "sit", "sit", "sitTowel", "sit", "sit"] };
export const COURT3_BENCH_X = { home: 16, away: 78 };
// The coach stands at the inner end of his bench (towards the middle of the court): this far past the bench's end, at the bench's row.
export const COURT3_COACH_BESIDE = 5;
// The coach is drawn in front of the bench men: in the order of the figures down the picture he counts this many feet further down than the spot he stands at.
export const COURT3_COACH_FRONT_FEET = 4;
export const COURT3_COACH_Y = -28;
// The three referees: the lead on the baseline of the basket attacked, leadAcross feet from the middle line of the floor on the strong
// side (the ball's side), leadOut feet out of bounds; the trail on the strong sideline, trailFromBaseline feet from that baseline; the center on the other sideline, centerFromBaseline feet from
// it (the free-throw line extended); sideOut feet out of bounds. They walk along the outside of the lines (a ring round the floor) at most `speed` feet a second (a little below the runners' top speed), the strong side changes when the ball is more than
// `deadBand` feet over to the other side, the end changes when the middle of the ten and the ball is more than `endBand` feet past the middle line. `stepSeconds` is the track's step. At the tip-off: the lead `tipMarkFromBaseline` feet from the baseline he will work, the trail the same from the other baseline, the center at the division line; the end and side they take after the tip are read from the play up to `tipLookSeconds` ahead. First guesses.
export const COURT3_CREW = { leadAcross: 9, leadOut: 4, trailFromBaseline: 29, centerFromBaseline: 19, sideOut: 4, speed: 17, deadBand: 6, endBand: 4, stepSeconds: 0.1, tipMarkFromBaseline: 28, tipLookSeconds: 12 };
// How far out of bounds a referee is drawn in each view. The crew's walk (COURT3_CREW leadOut and sideOut, 4 ft) keeps them clear of the lines in the full
// court, where a baseline is crossed by the width of the figure. In the half court the baseline is across the top of the picture (only the feet count) and the sidelines run up the picture (the width counts),
// so `lead` is smaller and `side` somewhat smaller. Feet from the line; the views shift the referees from the walk's places (people3.js getPersonSpot).
export const COURT3_CREW_OUT_VIEW = { full: { lead: 4, side: 4 }, half: { lead: 0.2, side: 2.5 } };
export const COURT3_PERSON_FEET = 8;
// How far a coach's picture is moved down so that his lowest point is on the bench men's feet line (a share of the picture's height, set by eye against the bench men's shoe bottoms).
export const COURT3_PERSON_SOLE_SHARE = 0.059;

// The vertical half court (the half court is drawn upright, the attack runs up the screen, the basket at the top; the full court above stays for the runs from end to end;
// docs/planned/questions.md). The view is the half the attack is at, in the court's own feet turned a quarter: across the court is the screen's x, the distance from the attacked baseline
// is the screen's y. Room round it (feet): behind the baseline for the heads at the basket, beside the sidelines, and below the last place a figure may stand in the picture.
// `shownFeet`: the picture ends this far from the attacked baseline (a figure's place, plus marginBottom for his feet and
// head); anyone (or the ball) farther out makes the stretch a full-court stretch. Measured over 8 games: the farthest of the ten and the ball from the attacked baseline while the half court was
// shown was 28 ft at the median, 34.7 at the 90th percentile; 40 ft cuts 7.1% of the half court's time over to the full court. First guess.
export const COURT3_HALF_VIEW = { marginSide: 6, marginTop: 8.2, marginBottom: 3, shownFeet: 40 };

// The raised hoop of the half court (the far basket is drawn raised so that the players do not stand on top of it): the
// hoop is high above the floor, so the picture raises it by `lift` feet and the players stand in front of it. In the upright half court, in feet from the attacked baseline (down is
// into the court): the padded base stands `baseBehind` behind the baseline with the pole up to the board; the board (glass, white frame, the orange square) is `boardY` feet out, drawn
// `lift` higher; the arm, the rim (an ellipse) and the net hang from it.
export const COURT3_RAISED_HOOP = { lift: 7.3, boardY: 3.1, boardHalfWidth: 5.8, boardHalfHeight: 3.4, baseBehind: 3.2, rimRx: 1.6, rimRy: 0.55, netWidth: 3, netDepth: 2.6, ringStroke: 0.42 };

// Which view shows a moment. The half court shows play at one end; the full court shows play that
// crosses the floor or stands apart from the possession. A stretch ending in one of these events is a full-court stretch (the tip-off, the walk to the start and the break between periods,
// a timeout, the bring-up and the break), and so is an inbound whose longest run is at least COURT3_FULL_INBOUND_FEET. Everything else (the half-court offence, shots, free throws, fouls) is
// half court. A stretch with no event of its own (a substitution walk) keeps the view of the one before it. A stretch shorter than COURT3_VIEW_MIN_MS does not change the view (no flicker).
export const COURT3_FULL_EVENT_TYPES = ["periodStart", "tip", "periodEnd", "timeout", "advance"];
export const COURT3_FULL_INBOUND_FEET = 30;
export const COURT3_VIEW_MIN_MS = 3000;

// The move between the two views (piece 3; a turn of 90 degrees, COURT3_VIEW_TURN_DEGREES): the view fades out while it turns and the new one fades in turning to its place, in COURT3_VIEW_MOVE_MS.
//. The play goes on while it happens, both views are drawn. A forced view (the setting) changes at once.
export const COURT3_VIEW_MOVE_MS = 700;
export const COURT3_VIEW_TURN_DEGREES = 90;

// The side layout of the game page: a column of `columnPx` at the left with the scoreboard, the menu
// buttons and the replay controls, and the court at its right using the whole height, on a window at least `minWidthPx` wide and `minHeightPx` high (the column's content needs about 680 px of
// height at the usual text size); else the scoreboard is a row on top and the controls are under the court. First guesses.
export const COURT3_SIDE_LAYOUT = { columnPx: 210, minWidthPx: 1100, minHeightPx: 780, sideLines: 14 };
// sideLines: how many of the latest play by play lines the left column holds when the setting puts them there (the column clips what does not fit).

// The space layer drawn over the half court when the setting is on: a cell is tinted in the colour of the side that controls it; it is at its strongest when the nearest
// figure is `contestFeet` nearer than the other side's, and fades to nothing where the sides are level.
export const COURT3_SPACE_VIEW = { maxOpacity: 0.5, contestFeet: 5 };

// The dunk: a made rim shot by a man with the dunk rating (the shot event's `dunk`) jumps higher to the ring (the top of the jump at the ball's arrival), lifts the ball overhead (`overheadFeet` over his hands, in the first `raiseShare` of the flight) and carries it for `carryShare` of the flight and then puts it down through the ring, both hands over his head, and shakes the net and ring harder than any other made shot.
export const COURT3_DUNK = { maxFeet: 6, pose: "crown", holdMs: 250, net: 1.2, ring: 1.6, overheadFeet: 4.6, raiseShare: 0.15, riseShare: 0.6, carryShare: 0.7, clearFeet: 1.2, clearShare: 0.2, lobMs: 1100, lobArc: 0.5, standFeet: 2.6, settleMs: 500 };
// The chance of a made shot off the glass by the shot's kind (a finger roll off the board for a lay-up from the side;); it needs the shooter to be to one side of the rim.
export const COURT3_SHOT_BANK = { mid: 0.2, post: 0.2, rim: 0.5, sideways: 0.3 };
// The shooting foul: from `leadMs` before the release (the contact comes in the jump, not after the ball has gone) the shooter is driven `feet` away from the man who fouled him (up in `riseMs`, held, back in `fallMs`) with his arms wide,
// unless another man stands within `clearFeet` of where he would be; the referee nearest to the foul signals (`signalPose`) from `signalLeadMs` after the release for `signalHoldMs`.
export const COURT3_FOUL_SHOW = { feet: 2, leadMs: 400, riseMs: 600, holdMs: 300, fallMs: 900, clearFeet: 2.6, maxSpeed: 14, stepMs: 50, pose: "knocked", signalPose: "whistle", signalLeadMs: 200, signalHoldMs: 1800 };

// The passes by kind: heights are shares of the rim's height above the floor, the ball leaves his hand at `COURT3_SHOT_FLIGHT.releaseHeight`. A chest pass is flat; an entry pass goes over
// the defence in a low arc (`entryPeak`); a lob goes high (`lobPeak`) and the man who gets it jumps `lobCatchFeet` to take it; a bounce pass hits the floor at `bounceAt` of the way and comes up into his hands (the same way down and up: the ball keeps its direction); every completed pass spins (back
// spin, one turn each `spinTurnMs`, whole turns, so it is not turned in the catcher's hands).
export const COURT3_PASS_ARC = { entryPeak: 0.62, lobPeak: 1.15, lobCatchFeet: 1.7, bounceAt: 0.5, spinTurnMs: 800 };
