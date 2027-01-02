import { UNITS_PER_SECOND } from "../data/match3/timeConfig.js";
// Checks of the three referees (js/court3/referees3.js): built moments for where they stand and how they rotate, and whole games for the walk (never faster than the cap, never on the
// floor, rarely close to each other). Run with: node tools/court3CrewCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam } from "../js/match3/team/matchTeam.js";
import { runGame } from "../js/match3/flow/runGame.js";
import { createGameRecord } from "../js/court3/gameRecord.js";
import { getCrewSpots, getTipSpots, startCrew, stepCrew, createCrewTrack3 } from "../js/court3/referees3.js";
import { COURT3_CREW, COURT3_LENGTH_FEET, COURT3_HALF_WIDTH_FEET } from "../data/match3/court3ViewConfig.js";

let failures = 0;
function check(name, pass) {
  console.log((pass ? "ok   " : "FAIL ") + name);
  if (!pass) { failures++; }
}
let state = 4242;
Math.random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Built: where the three stand. The benches stand at y < 0 (COURT3_BENCH.y), so the referees keep to the sideline at y > 0.
{
  const [lead, trail, center] = getCrewSpots("right", 1);
  check("crew: the lead is on the baseline of the basket attacked, the trail and the center on the sideline without the benches, at the top of the arc and at the free-throw line extended",
    lead.x > COURT3_LENGTH_FEET && Math.abs(lead.y) < COURT3_HALF_WIDTH_FEET && trail.y > COURT3_HALF_WIDTH_FEET && center.y > COURT3_HALF_WIDTH_FEET && Math.abs(trail.x - (COURT3_LENGTH_FEET - COURT3_CREW.trailFromBaseline)) < 0.01 && Math.abs(center.x - (COURT3_LENGTH_FEET - COURT3_CREW.centerFromBaseline)) < 0.01);
  const [leadLeft, trailLeft, centerLeft] = getCrewSpots("left", -1);
  check("crew: at the other end and on the other side the lead is across the baseline, the trail and the center on the same sideline as before", leadLeft.x < 0 && leadLeft.y < 0 && trailLeft.y > COURT3_HALF_WIDTH_FEET && centerLeft.y > COURT3_HALF_WIDTH_FEET && trailLeft.x === COURT3_CREW.trailFromBaseline);
}

// Built: the opening tip-off. One stands at the division line, the other two on the sideline at their 28-foot marks; none on the floor.
{
  const [lead, trail, center] = getTipSpots("left", 1);
  const half = COURT3_LENGTH_FEET / 2;
  check("tip-off: the center is at the division line, the lead and the trail at the 28-foot marks of the two baselines, all on the sideline without the benches",
    Math.abs(center.x - half) < 0.01 && Math.abs(lead.x - COURT3_CREW.tipMarkFromBaseline) < 0.01 && Math.abs(trail.x - (COURT3_LENGTH_FEET - COURT3_CREW.tipMarkFromBaseline)) < 0.01 && [lead, trail, center].every(function (place) { return place.y > COURT3_HALF_WIDTH_FEET; }));
  const [rightLead] = getTipSpots("right", -1);
  check("tip-off: the lead starts at the mark of the baseline the play runs to", Math.abs(rightLead.x - (COURT3_LENGTH_FEET - COURT3_CREW.tipMarkFromBaseline)) < 0.01);
}

// Built: the rotation. The ball on the strong side (y 4) at the right end changes nothing; over in the other side beyond the dead band, the lead crosses and the trail and the center swap jobs.
{
  const crew = startCrew("right", 1);
  stepCrew(crew, 75, 4, 0.1);
  const same = crew.roles.join() === "0,1,2" && crew.side === 1;
  stepCrew(crew, 75, -COURT3_CREW.deadBand + 1, 0.1);
  const inBand = crew.roles.join() === "0,1,2" && crew.side === 1;
  stepCrew(crew, 75, -COURT3_CREW.deadBand - 1, 0.1);
  check("crew: the strong side changes only past the dead band, and then only the lead moves (across the baseline); the trail and the center stay as they are", same && inBand && crew.side === -1 && crew.roles.join() === "0,1,2");
  for (let i = 0; i < 400; i++) { stepCrew(crew, 75, -8, 0.1); }
  const spots = getCrewSpots("right", -1);
  check("crew: and they get to their new places (the lead across the baseline)", crew.roles.every(function (person, job) { return Math.hypot(crew.at[person].x - spots[job].x, crew.at[person].y - spots[job].y) < 0.1; }));
}

// Built: the play crosses the floor. The trail becomes the new lead, the lead the new trail, the center stays center; the end changes only past the dead band.
{
  const crew = startCrew("right", 1);
  stepCrew(crew, COURT3_LENGTH_FEET / 2 - COURT3_CREW.endBand + 1, 0, 0.1);
  const held = crew.end === "right";
  stepCrew(crew, COURT3_LENGTH_FEET / 2 - COURT3_CREW.endBand - 1, 3, 0.1);
  check("crew: the end changes only past the dead band, and then the trail is the lead, the lead the trail, the center the center", held && crew.end === "left" && crew.roles.join() === "1,0,2" && crew.side === 1);
  for (let i = 0; i < 600; i++) { stepCrew(crew, 20, 3, 0.1); }
  check("crew: after the run the new lead stands on the baseline of the new end", crew.at[1].x < 0);
}

// Built: the cap. One step never takes a person further than the cap allows, however far his place is.
{
  const crew = startCrew("right", 1);
  const before = crew.at.map(function (place) { return { ...place }; });
  stepCrew(crew, 10, 3, 0.1);
  check("crew: one step of 0.1 s moves nobody more than the cap", crew.at.every(function (place, person) { return Math.hypot(place.x - before[person].x, place.y - before[person].y) <= COURT3_CREW.speed * 0.1 + 0.001; }));
}

// Whole games: the walk.
{
  const league = generateLeague(6);
  const roster = function (id) { return league.players.filter(function (p) { return p.teamId === id; }); };
  let fastest = 0, onFloor = 0, steps = 0, close = 0, tipWrong = 0, onBenchSide = 0;
  for (let i = 0; i < 3; i++) {
    const result = runGame({ rules: { quarterUnits: 240 * UNITS_PER_SECOND }, seed: 300 + i, teams: { home: createMatchTeam(roster(1 + i).slice(0, 5)), away: createMatchTeam(roster(4 + i).slice(0, 5)) }, benches: { home: roster(1 + i).slice(5, 10), away: roster(4 + i).slice(5, 10) } });
    const record = createGameRecord(result.log);
    const track = createCrewTrack3(record);
    const tipAt = track.at(0);
    if (!(Math.abs(tipAt[2].x - COURT3_LENGTH_FEET / 2) < 0.01 && tipAt.every(function (place) { return place.y > COURT3_HALF_WIDTH_FEET; }))) { tipWrong += 1; }
    track.steps.forEach(function (step, index) {
      steps += 1;
      step.forEach(function (place, person) {
        if (place.x > 0 && place.x < COURT3_LENGTH_FEET && Math.abs(place.y) < COURT3_HALF_WIDTH_FEET) { onFloor += 1; }
        if (place.x > -0.5 && place.x < COURT3_LENGTH_FEET + 0.5 && place.y < -COURT3_HALF_WIDTH_FEET) { onBenchSide += 1; }
        if (index > 0) { fastest = Math.max(fastest, Math.hypot(place.x - track.steps[index - 1][person].x, place.y - track.steps[index - 1][person].y) / COURT3_CREW.stepSeconds); }
      });
      for (let a = 0; a < 3; a++) { for (let b = a + 1; b < 3; b++) { if (Math.hypot(step[a].x - step[b].x, step[a].y - step[b].y) < 3) { close += 1; break; } } }
    });
  }
  check("crew: in three whole games nobody is faster than the cap (" + fastest.toFixed(1) + " of " + COURT3_CREW.speed + " ft/s)", fastest <= COURT3_CREW.speed + 0.01);
  check("crew: in every game the record's first moment has one at the division line and all on the free sideline (" + tipWrong + " wrong)", tipWrong === 0);
  check("crew: and nobody is ever on the sideline with the benches, the bench players and the coaches (" + onBenchSide + " of " + steps * 3 + " places)", onBenchSide === 0);
  check("crew: and nobody is ever on the floor (" + onFloor + " of " + steps * 3 + " places)", onFloor === 0);
  // One lane round the floor: two who pass each other are on top of each other for a moment (accepted); this guards against it growing.
  check("crew: two of them are within 3 ft of each other in under 0.5% of the steps (" + close + " of " + steps + ")", close < 0.005 * steps);
}
console.log(failures === 0 ? "\nAll court3 crew checks passed." : "\n" + failures + " check(s) FAILED.");
process.exit(failures === 0 ? 0 : 1);
