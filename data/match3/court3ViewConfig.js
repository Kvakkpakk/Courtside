// The court3 renderer (27 Dec; js/court3/render3.js, floor3.js, player3.js): sizes of what is drawn, in feet on the court, and the colours of the lines. Drawing only; no engine rule.

// The round avatar is drawn in its own units (220 wide, 318 tall, the feet at about 200); one unit is this many feet. 0.0253 makes the head as wide as the old court head (4.3 ft).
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
export const COURT3_BALL = { radius: 0.75, color: "#e07a2c", seam: "#5a2a0a", hand: { x: 1.9, y: -2.3 } };
export const COURT3_CENTER_RADIUS_FEET = 6;

// The turn of the court (Ola, 25 Dec: the camera turns 180 degrees on a change of possession, right after it and before the first pass; the court clock stands still for it unless the change already
// has dead time, like a made basket). The turn takes this many court milliseconds.
export const COURT3_TURN_MS = 900;
// Whether the full court turns 180 degrees when the ball changes team, so the attack always runs to the right on the screen (Ola, 25 Dec). Off from 30 Dec (Ola 08:06): the court stays as it is, home attacks
// the right basket all game (the engine never switches ends) and the away team the left one, and the benches stay on their sideline.
export const COURT3_TURN_WITH_POSSESSION = false;

// The overlap push (docs/planned/questions.md "figure size option 2"): the engine keeps realistic body spacing, and the drawn figures are a little bigger than a body, so two figures
// whose spots are nearer than COURT3_SPACING.minDistanceFeet are nudged apart in the drawing only, each at most COURT3_SPACING.maxShiftFeet from his true spot, in COURT3_SPACING.passes passes.
export const COURT3_SPACING = { minDistanceFeet: 1.6, maxShiftFeet: 1, passes: 3 };

// The people round the court (docs/planned/court-model-v3-build-plan.md, Ola 25 Dec: benches, coaches and referees stand in the world, never mirrored). The engine has no positions for them,
// so the coaches stand still (provisional; their reactions are a later piece): each team's coach at the middle of his bench on the bench sideline (the sign of the
// engine's y is COURT3_BENCH.y); the three referees walk with the play (COURT3_CREW below). Heights in feet; the benches' x are those of the substitutions' walks (courtReaderConfig SUB_BENCH_X).
export const COURT3_BENCH = { y: -28, length: 30, depth: 2.4, slats: 4, seats: 8 };
// The bench players sit (31 Dec, Ola): the men off the court sit in the seats (js/court3/benchSeats3.js; at the start in the order of the roster, and a man who goes off takes the seat of the man who comes on); the seated figure shows only the upper `shownShare` of
// his picture (the legs are behind the bench).
// The bench is drawn from above (floor3.js): four slats on two dark supports. The men off the court are on it (31 Dec, Ola): each the whole figure in the warm-up top, drawn in front of the bench
// (the layers: the bench is on the floor), his feet `feetFeet` below the bench's front edge. Each seat has a look: "stand" (a man standing at the bench's outer end), "sit", "sitTowel" (a towel in the team's trim colour over the shoulder) or "sit" (tilted `leanDegrees`). A man keeps the look of his seat.
export const COURT3_SEATED = { feetFeet: 0.4, looks: ["stand", "sit", "sitTowel", "sit", "sit", "sitTowel", "sit", "sit"] };
export const COURT3_BENCH_X = { home: 16, away: 78 };
// The coach stands at the inner end of his bench (towards the middle of the court) (31 Dec: behind it the seated men hid him): this far past the bench's end, at the bench's row.
export const COURT3_COACH_BESIDE = 5;
// The coach is drawn in front of the bench men (31 Dec, Ola): in the order of the figures down the picture he counts this many feet further down than the spot he stands at.
export const COURT3_COACH_FRONT_FEET = 4;
export const COURT3_COACH_Y = -28;
// The three referees (29 Dec, Ola; three-person mechanics, js/court3/referees3.js): the lead on the baseline of the basket attacked, leadAcross feet from the middle line of the floor on the strong
// side (the ball's side), leadOut feet out of bounds; the trail on the strong sideline, trailFromBaseline feet from that baseline; the center on the other sideline, centerFromBaseline feet from
// it (the free-throw line extended); sideOut feet out of bounds. They walk along the outside of the lines (a ring round the floor) at most `speed` feet a second (a little below the runners' top speed), the strong side changes when the ball is more than
// `deadBand` feet over to the other side, the end changes when the middle of the ten and the ball is more than `endBand` feet past the middle line. `stepSeconds` is the track's step. At the tip-off (29 Dec, Ola; the tossing official stands at the division line with the ball, the other two on opposite sidelines at their 28-foot marks, Referee magazine Oct 2021): the lead `tipMarkFromBaseline` feet from the baseline he will work, the trail the same from the other baseline, the center at the division line; the end and side they take after the tip are read from the play up to `tipLookSeconds` ahead. First guesses.
export const COURT3_CREW = { leadAcross: 9, leadOut: 4, trailFromBaseline: 29, centerFromBaseline: 19, sideOut: 4, speed: 17, deadBand: 6, endBand: 4, stepSeconds: 0.1, tipMarkFromBaseline: 28, tipLookSeconds: 12 };
// How far out of bounds a referee is drawn in each view (30 Dec, Ola: in the half court they can be way closer). The crew's walk (COURT3_CREW leadOut and sideOut, 4 ft) keeps them clear of the lines in the full
// court, where a baseline is crossed by the width of the figure. In the half court the baseline is across the top of the picture (only the feet count) and the sidelines run up the picture (the width counts),
// so `lead` is smaller and `side` somewhat smaller. Feet from the line; the views shift the referees from the walk's places (people3.js getPersonSpot).
export const COURT3_CREW_OUT_VIEW = { full: { lead: 4, side: 4 }, half: { lead: 0.2, side: 2.5 } };
export const COURT3_PERSON_FEET = 8;
// How far a coach's picture is moved down so that his lowest point is on the bench men's feet line (a share of the picture's height, set by eye against the bench men's shoe bottoms, 30 Dec).
export const COURT3_PERSON_SOLE_SHARE = 0.059;

// The vertical half court (29 Dec, Ola: the half court is drawn upright, the attack runs up the screen, the basket at the top; the full court above stays for the runs from end to end;
// docs/planned/questions.md). The view is the half the attack is at, in the court's own feet turned a quarter: across the court is the screen's x, the distance from the attacked baseline
// is the screen's y. Room round it (feet): behind the baseline for the heads at the basket, beside the sidelines, and below the last place a figure may stand in the picture.
// `shownFeet` (30 Dec, Ola: the part nearest the middle line is not used, zoom in): the picture ends this far from the attacked baseline (a figure's place, plus marginBottom for his feet and
// head); anyone (or the ball) farther out makes the stretch a full-court stretch. Measured over 8 games: the farthest of the ten and the ball from the attacked baseline while the half court was
// shown was 28 ft at the median, 34.7 at the 90th percentile; 40 ft cuts 7.1% of the half court's time over to the full court. First guess.
export const COURT3_HALF_VIEW = { marginSide: 6, marginTop: 7, marginBottom: 3, shownFeet: 40 };

// The raised hoop of the half court (the far basket design of 24 Dec, carried from the v2 court's "raised" design, Ola: "it is weird that the players stand on top of the basket"): the
// hoop is high above the floor, so the picture raises it by `lift` feet and the players stand in front of it. In the upright half court, in feet from the attacked baseline (down is
// into the court): the padded base stands `baseBehind` behind the baseline with the pole up to the board; the board (glass, white frame, the orange square) is `boardY` feet out, drawn
// `lift` higher; the arm, the rim (an ellipse) and the net hang from it.
export const COURT3_RAISED_HOOP = { lift: 6.5, boardY: 4, boardHalfWidth: 3.3, boardHalfHeight: 1.9, baseBehind: 3.2, rimRx: 1.6, rimRy: 0.55, netWidth: 3, netDepth: 2.6 };

// Which view shows a moment (Ola, 29 Dec; questions.md "vertical half court", option A: the engine's own phases decide). The half court shows play at one end; the full court shows play that
// crosses the floor or stands apart from the possession. A stretch ending in one of these events is a full-court stretch (the tip-off, the walk to the start and the break between periods,
// a timeout, the bring-up and the break), and so is an inbound whose longest run is at least COURT3_FULL_INBOUND_FEET. Everything else (the half-court offence, shots, free throws, fouls) is
// half court. A stretch with no event of its own (a substitution walk) keeps the view of the one before it. A stretch shorter than COURT3_VIEW_MIN_MS does not change the view (no flicker).
export const COURT3_FULL_EVENT_TYPES = ["periodStart", "tip", "periodEnd", "timeout", "advance"];
export const COURT3_FULL_INBOUND_FEET = 30;
export const COURT3_VIEW_MIN_MS = 3000;

// The move between the two views (piece 3; since 30 Dec a turn of 90 degrees, COURT3_VIEW_TURN_DEGREES): the old view fades out while it turns and the new one fades in turning to its place, in COURT3_VIEW_MOVE_MS (the old zoom, COURT3_VIEW_MOVE_ZOOM, is no longer used).
// (the old one leaves that much smaller). The play goes on while it happens, both views are drawn. A forced view (the setting) changes at once.
export const COURT3_VIEW_MOVE_MS = 700;
export const COURT3_VIEW_TURN_DEGREES = 90;
export const COURT3_VIEW_MOVE_ZOOM = 0.06;

// The side layout of the game page (30 Dec, Ola "everything in the scoreboard to a side"; js/pages/gameView3.js applyLayout): a column of `columnPx` at the left with the scoreboard, the menu
// buttons and the replay controls, and the court at its right using the whole height, on a window at least `minWidthPx` wide and `minHeightPx` high (the column's content needs about 680 px of
// height at the usual text size); else the scoreboard is a row on top and the controls are under the court. First guesses.
export const COURT3_SIDE_LAYOUT = { columnPx: 210, minWidthPx: 1100, minHeightPx: 780, sideLines: 14 };
// sideLines: how many of the latest play by play lines the left column holds when the setting puts them there (the column clips what does not fit).
