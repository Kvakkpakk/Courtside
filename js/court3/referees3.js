import { COURT3_LENGTH_FEET, COURT3_HALF_WIDTH_FEET, COURT3_CREW, COURT3_BENCH } from "../../data/match3/court3ViewConfig.js";

// The three referees on the court3 view (29 Dec, Ola: one of them is on the baseline of the basket, at the short line; they go back and forth with the play). Three-person mechanics (FIBA and NFHS
// manuals, the NBA has the same three jobs as lead, slot and trail): the lead on the baseline of the basket attacked, the trail on the sideline level with the top of the three-point line on the same
// (strong) side, the center on the other sideline at the free-throw line extended. When the play crosses the floor the trail becomes the new lead and the lead the new trail, the center stays; when
// the ball goes over to the other side the lead crosses the baseline, the trail becomes center and the center trail. Not movers of the engine (questions.md, 25 Dec): the track is made from the
// record's ball and ten, for drawing only. The benches, the bench players and the coaches stand along one sideline (COURT3_BENCH.y), so the referees keep to the other one (30 Dec, Ola): trail and center
// both work on the free sideline whichever side the ball is on, and the strong side only moves the lead across the baseline. `end` is "right" (the attack runs to x = 94) or "left"; `side` is 1 or -1 (the sign of y).

// The sideline without the benches (the benches stand at COURT3_BENCH.y, the coaches beyond them): the sign of its y, and the places where the referees walk.
const FREE = -Math.sign(COURT3_BENCH.y);
const Y_FREE = FREE * (COURT3_HALF_WIDTH_FEET + COURT3_CREW.sideOut);

// The three places [lead, trail, center] of a crew at this end on this strong side, in the world's feet. The lead stands on the baseline on the strong side; the trail and the center both on the free sideline.
export function getCrewSpots(end, side) {
  const toX = function (fromBaseline) { return end === "right" ? COURT3_LENGTH_FEET - fromBaseline : fromBaseline; };
  return [
    { x: toX(-COURT3_CREW.leadOut), y: side * COURT3_CREW.leadAcross },
    { x: toX(COURT3_CREW.trailFromBaseline), y: Y_FREE },
    { x: toX(COURT3_CREW.centerFromBaseline), y: Y_FREE },
  ];
}

// The referees walk on the outside of the lines, never on the floor and never along the bench sideline: they walk along a path (not a loop) outside the lines: up the left baseline, along the free sideline,
// down the right baseline, at most COURT3_CREW.speed feet a second. `s` is the way along the path from its start, the left baseline's end at the bench side.
const X_LEFT = -COURT3_CREW.leadOut;
const X_RIGHT = COURT3_LENGTH_FEET + COURT3_CREW.leadOut;
const Y_BENCH_END = -Y_FREE;
const PATH_W = X_RIGHT - X_LEFT;
const PATH_H = Math.abs(Y_FREE - Y_BENCH_END);

export function getRingPoint(s) {
  const along = Math.max(0, Math.min(2 * PATH_H + PATH_W, s));
  if (along < PATH_H) { return { x: X_LEFT, y: Y_BENCH_END + FREE * along }; }
  if (along < PATH_H + PATH_W) { return { x: X_LEFT + (along - PATH_H), y: Y_FREE }; }
  return { x: X_RIGHT, y: Y_FREE - FREE * (along - PATH_H - PATH_W) };
}

export function getRingWay(point) {
  const near = function (a, b) { return Math.abs(a - b) < 0.01; };
  if (near(point.y, Y_FREE)) { return PATH_H + (point.x - X_LEFT); }
  if (near(point.x, X_LEFT)) { return FREE * (point.y - Y_BENCH_END); }
  return PATH_H + PATH_W + FREE * (Y_FREE - point.y);
}

// The three places [lead, trail, center] at the opening tip-off (29 Dec, Ola; the official who tosses stands at the division line with the ball, the other two stand on opposite sides of the court at
// their 28-foot marks, Referee magazine Oct 2021; the NBA lets the crew chief, referee or umpire toss and shows no diagram). `end` and `side` are those the play takes after the tip (the lead is
// the one who runs ahead to the baseline, so he starts at the mark nearer that end on the far side, the trail at the mark of the other end on the strong side, the center at the division line).
export function getTipSpots(end, side) {
  const fromAttacked = function (feet) { return end === "right" ? COURT3_LENGTH_FEET - feet : feet; };
  return [
    { x: fromAttacked(COURT3_CREW.tipMarkFromBaseline), y: Y_FREE },
    { x: fromAttacked(COURT3_LENGTH_FEET - COURT3_CREW.tipMarkFromBaseline), y: Y_FREE },
    { x: COURT3_LENGTH_FEET / 2, y: Y_FREE },
  ];
}

// The start of a crew: persons 0, 1, 2 are lead, trail, center on the strong side `side` at `end`. `roles[job]` is the person who has the job (0 lead, 1 trail, 2 center); `ways[person]` his way
// along the ring and `at[person]` his place.
export function startCrew(end, side, spots) {
  const ways = (spots === undefined ? getCrewSpots(end, side) : spots).map(getRingWay);
  return { end, side, roles: [0, 1, 2], ways, at: ways.map(getRingPoint) };
}

// One step of `seconds`: the middle of the ten and the ball is at `meanX`, the ball at `ballY` (null: unknown). The end and the strong side change with their dead bands, the roles
// rotate with them, and every person walks along the ring toward his place at most COURT3_CREW.speed feet a second. Changes and returns `crew`.
export function stepCrew(crew, meanX, ballY, seconds) {
  const past = crew.end === "right" ? COURT3_LENGTH_FEET / 2 - meanX : meanX - COURT3_LENGTH_FEET / 2;
  if (past > COURT3_CREW.endBand) {
    crew.end = crew.end === "right" ? "left" : "right";
    crew.roles = [crew.roles[1], crew.roles[0], crew.roles[2]];
    crew.side = ballY === null || Math.abs(ballY) < 0.01 ? crew.side : Math.sign(ballY);
  } else if (ballY !== null && ballY * crew.side < -COURT3_CREW.deadBand) {
    crew.side = -crew.side;
  }
  const spots = getCrewSpots(crew.end, crew.side);
  const reach = COURT3_CREW.speed * seconds;
  crew.roles.forEach(function (person, job) {
    const toGo = getRingWay(spots[job]) - crew.ways[person];
    crew.ways[person] += Math.sign(toGo) * Math.min(Math.abs(toGo), reach);
    crew.at[person] = getRingPoint(crew.ways[person]);
  });
  return crew;
}

// The middle of the ten and the ball (the same as the end the half court shows, viewSpans3.js getHalfAngle) and the ball's side.
function readPlay(sample) {
  const xs = sample.players.map(function (player) { return player.x; });
  const ball = sample.ball !== null && sample.ball !== undefined && typeof sample.ball.x === "number" ? sample.ball : null;
  if (ball !== null) { xs.push(ball.x); }
  return { meanX: xs.reduce(function (sum, x) { return sum + x; }, 0) / Math.max(1, xs.length), ballY: ball === null ? null : ball.y };
}

// The whole game's track of the crew from a record (gameRecord.js): `at(ms)` gives the three places of persons 0, 1, 2 (referees[0..2] of the setup) at that record time. Made once, then read
// for every drawn moment, so a jump in the clock (a seek) shows the same places as playing through.
// The end and the strong side the play takes after the tip: the first moment (within tipLookSeconds) the middle of the ten and the ball is more than the end band from the middle line.
export function readTipPlay(record) {
  const stepMs = COURT3_CREW.stepSeconds * 1000;
  let ballY = null;
  for (let ms = 0; ms <= COURT3_CREW.tipLookSeconds * 1000; ms += stepMs) {
    const play = readPlay(record.sample(ms));
    ballY = play.ballY === null ? ballY : play.ballY;
    if (Math.abs(play.meanX - COURT3_LENGTH_FEET / 2) > COURT3_CREW.endBand) {
      return { end: play.meanX > COURT3_LENGTH_FEET / 2 ? "right" : "left", side: ballY !== null && ballY < 0 ? -1 : 1 };
    }
  }
  return { end: "right", side: ballY !== null && ballY < 0 ? -1 : 1 };
}

export function createCrewTrack3(record) {
  const stepMs = COURT3_CREW.stepSeconds * 1000;
  const first = readPlay(record.sample(0));
  const tip = readTipPlay(record);
  const crew = startCrew(tip.end, tip.side, getTipSpots(tip.end, tip.side));
  const steps = [crew.at.map(function (place) { return { ...place }; })];
  let lastBallY = first.ballY;
  for (let ms = stepMs; ms <= record.duration + stepMs; ms += stepMs) {
    const play = readPlay(record.sample(ms));
    lastBallY = play.ballY === null ? lastBallY : play.ballY;
    stepCrew(crew, play.meanX, lastBallY, COURT3_CREW.stepSeconds);
    steps.push(crew.at.map(function (place) { return { ...place }; }));
  }
  return {
    steps,
    at(ms) {
      const position = Math.max(0, ms) / stepMs;
      const i = Math.min(steps.length - 1, Math.floor(position));
      const j = Math.min(steps.length - 1, i + 1);
      const share = position - i;
      return steps[i].map(function (place, person) { return { x: place.x + (steps[j][person].x - place.x) * share, y: place.y + (steps[j][person].y - place.y) * share }; });
    },
  };
}
