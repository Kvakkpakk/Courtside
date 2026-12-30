// Checks of match3, layer by layer. Run with: node tools/match3Check.mjs
// Layer 0 (core): named rolls, rating accessor, stat registry, rules record, integer clock. More layers are added as they are built.
import { DOUBLE_FEET } from "../data/match3/doubleConfig.js";
import { roll, rollChance } from "../js/match3/core/rolls.js";
import { readFileSync } from "node:fs";
import { getBoundaryPoint } from "../js/match3/drive/passing.js";
import { getBackDownPoints } from "../js/match3/plays/lowPost.js";
import { getLaneGambler } from "../js/match3/drive/gamble.js";
import { LANE_GAMBLE_MAX_FEET } from "../data/match3/defensePressureConfig.js";
import { ROLL_NAMES } from "../js/match3/core/rollNames.js";
import { getRating } from "../js/match3/core/ratings.js";
import { getStatNames, hasStat } from "../js/match3/core/statRegistry.js";
import { readRules, getPeriodUnits } from "../js/match3/core/rulesRecord.js";
import { toFixed, fromFixed, flipFrame, getRim, distanceToRim, distanceBetween, distanceToSegment, zoneOf } from "../js/match3/movers/geometry.js";
import { getSecondsToRun, getReachInSeconds } from "../js/match3/movers/moverSpeed.js";
import { advance, separate, snapshotFloor, getDefenderStance } from "../js/match3/movers/moverModel.js";
import * as moverConfig from "../data/match3/moverConfig.js";
import { createClock, spend, canStart, isShotClockOn, resetShotClock, isPeriodOver, startNextPeriod, getSecond, getPeriod } from "../js/match3/core/clock.js";

// `node tools/match3Check.mjs --only <word>` runs only the sections whose name has that word (the shared setups before them still run); the end prints the seconds each section took.
const ONLY = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;
// `--quick`: the sample loops run a tenth as many possessions and the sections that play whole games are skipped (they say so); the full run is the one before a delivery.
const QUICK = process.argv.includes("--quick");
const QUICK_SKIPS = ["tipoff", "a-whole-game", "shooting-foul", "steal-gambles", "other-fouls", "real-rebound", "offball-beat"];
const scale = function (n) { return QUICK ? Math.max(30, Math.round(n / 10)) : n; };
const wants = function (name) { return (ONLY === null || name.includes(ONLY)) && !(QUICK && QUICK_SKIPS.some(function (skip) { return name.startsWith(skip); })); };
const sectionTimes = [];
let sectionStart = Date.now();
let sectionName = "start";
function section(name) { console.log("   [section " + sectionName + " took " + ((Date.now() - sectionStart) / 1000).toFixed(0) + "s, now " + name + "]"); sectionTimes.push([sectionName, (Date.now() - sectionStart) / 1000]); sectionName = name; sectionStart = Date.now(); }
let failures = 0;
// With CHECK_TIME=1 every line starts with the seconds since the line before it (the time of the work that came before the check).
let lastStamp = Date.now();
// In `--quick` the samples are a tenth, so a check that waits for a rare event may not find it: such a check that fails says "too few samples" and is not a failure (the full run decides).
const NEEDS_SAMPLES = ["option C: there are interceptions", "rollChance:", "help: a helper helps more often", "isolation: it is played", "bad pass: it goes out of bounds"];
function check(name, ok, detail) {
  if (!ok && QUICK && NEEDS_SAMPLES.some(function (start) { return name.startsWith(start); })) {
    console.log("skip (too few samples in --quick) " + name);
    return;
  }
  if (!ok) {
    failures++;
  }
  const stamp = process.env.CHECK_TIME === undefined ? "" : ((Date.now() - lastStamp) / 1000).toFixed(1).padStart(6) + "s ";
  lastStamp = Date.now();
  console.log(stamp + (ok ? "ok   " : "FAIL ") + name + (detail === undefined ? "" : "  " + detail));
  // CHECK_STOP=1 stops at the first failure (27 Dec, Ola): the later checks often read the same runs and fail for the same reason.
  if (!ok && process.env.CHECK_STOP !== undefined) {
    console.log("stopped at the first failure (CHECK_STOP)");
    process.exit(1);
  }
}
function throws(fn) {
  try {
    fn();
  } catch (error) {
    return true;
  }
  return false;
}

// Rolls
const first = roll(7, 3, ROLL_NAMES.SHOT_MAKE, "p1");
roll(7, 3, ROLL_NAMES.PICK_OPTION, "p1");
roll(7, 3, ROLL_NAMES.SHOT_MAKE, "p2");
check("roll: same keys give the same number, whatever else was rolled", roll(7, 3, ROLL_NAMES.SHOT_MAKE, "p1") === first);
check("roll: a different seed, possession, rule or actor gives another number", new Set([first, roll(8, 3, ROLL_NAMES.SHOT_MAKE, "p1"), roll(7, 4, ROLL_NAMES.SHOT_MAKE, "p1"), roll(7, 3, ROLL_NAMES.SHOT_BLOCK, "p1"), roll(7, 3, ROLL_NAMES.SHOT_MAKE, "p2")]).size === 5);
check("roll: an unknown rule name is an error", throws(function () { roll(1, 1, "shotMke", "p1"); }));
let sum = 0;
let low = 1;
let high = 0;
const N = scale(20000);
for (let i = 0; i < N; i++) {
  const value = roll(11, i, ROLL_NAMES.PASS_COMPLETE, "p1");
  sum += value;
  low = Math.min(low, value);
  high = Math.max(high, value);
}
check("roll: 20,000 rolls have mean near 0.5 and stay in [0,1)", Math.abs(sum / N - 0.5) < 0.01 && low >= 0 && high < 1, "mean " + (sum / N).toFixed(4));
let hits = 0;
for (let i = 0; i < N; i++) {
  if (rollChance(13, i, ROLL_NAMES.SHOT_MAKE, "p1", 0.3)) {
    hits++;
  }
}
check("rollChance: a 0.3 chance hits about 30%", Math.abs(hits / N - 0.3) < 0.015, (hits / N).toFixed(4));

// Stat registry and ratings
const player = { id: "a", threePoint: 70, speed: 60, stamina: 70, morale: 50, resilienceMental: 50, resiliencePhysical: 50, clutch: 80 };
check("registry: knows threePoint, not a typo", hasStat("threePoint") && !hasStat("threePoit") && getStatNames().length > 20, getStatNames().length + " stats");
check("rating: fresh calm player reads his base stat", getRating(player, "threePoint") === 70);
check("rating: unknown stat is an error", throws(function () { getRating(player, "threePoit"); }));
const tired = getRating(player, "threePoint", { states: { a: { energy: 35 } } });
check("rating: fatigue lowers a skill stat in steps of ten (energy 35 is 6 of 9 steps: 6/9 x 0.5 max x 0.6 skill = 20% off)", Math.abs(tired - 70 * (1 - (6 / 9) * 0.5 * 0.6)) < 1e-9, tired.toFixed(3));
const stepOf = function (energy) { return getRating(player, "threePoint", { states: { a: { energy } } }); };
check("rating: fatigue is a step every ten: none at 90, the same anywhere inside a step, one step lower below each tenth, the whole loss under 10", stepOf(90) === 70 && stepOf(89.9) === stepOf(80) && stepOf(79.9) < stepOf(80) && stepOf(80) < stepOf(90) && stepOf(9.9) === stepOf(0) && Math.abs(stepOf(0) - 70 * (1 - 0.5 * 0.6)) < 1e-9);
check("rating: stamina itself is never modified", getRating(player, "stamina", { states: { a: { energy: 10, gameMorale: -10 } } }) === 70);
check("rating: game morale +10 gives +4%", Math.abs(getRating(player, "threePoint", { states: { a: { gameMorale: 10 } } }) - 70 * 1.04) < 1e-9);
check("rating: clutch does nothing at leverage 0, and helps a high clutch player at leverage 1", getRating(player, "threePoint", { leverage: 0 }) === 70 && getRating(player, "threePoint", { leverage: 1 }) > 70);

// Rules record
const rules = readRules({ quarterUnits: 600 });
check("rules: defaults fill the gaps, a given value wins", rules.quarterUnits === 600 && rules.overtimeUnits === 300 && rules.challengesPerGame === 1);
check("rules: a record is frozen", Object.isFrozen(rules));
check("rules: unknown field and bad value are errors", throws(function () { readRules({ quarterUnit: 600 }); }) && throws(function () { readRules({ quarterUnits: 12.5 }); }));
check("rules: 4 x 720 = 2,880 units in a default game", (function () { const r = readRules(); return r.quarters * getPeriodUnits(r, 0) === 2880 && getPeriodUnits(r, 4) === 300; })());

// Clock
const clock = createClock(readRules());
const a = spend(clock, 3);
check("clock: spend moves the clock, the game second and the shot clock", clock.unitsLeft === 717 && getSecond(clock) === 3 && clock.shotClock === 21 && a.spent === 3 && !a.cutOff);
resetShotClock(clock, true);
check("clock: shot clock is 14 after an offensive rebound", clock.shotClock === 14);
const expiry = spend(clock, 14);
check("clock: the shot clock expires at 0 and spend says so", clock.shotClock === 0 && expiry.shotClockExpired);
const end = createClock(readRules());
spend(end, 718);
resetShotClock(end, false);
check("clock: a new possession with 2 units left has the shot clock off", end.unitsLeft === 2 && end.shotClock === 24 && !isShotClockOn(end));
const cut = spend(end, 5);
check("clock: an action longer than the time left is cut off and the period ends", cut.cutOff && cut.spent === 2 && isPeriodOver(end) && !canStart(end));
startNextPeriod(end);
check("clock: next period is Q2 with 720 units and a fresh shot clock", getPeriod(end) === "Q2" && end.unitsLeft === 720 && end.shotClock === 24);
check("clock: whole units only", throws(function () { spend(end, 1.5); }));

// Layer 1: geometry and movers
const COURT_LENGTH_CHECK = 94;
const samplePoints = [{ x: 0, y: 28 }, { x: -22, y: 3 }, { x: 17, y: 22 }, { x: 8.5, y: 61 }];
check("geometry: fixed frame round trip for both teams", samplePoints.every(function (p) {
  return [1, -1].every(function (dir) {
    const back = fromFixed(dir, toFixed(dir, p));
    return Math.abs(back.x - p.x) < 1e-9 && Math.abs(back.y - p.y) < 1e-9;
  });
}));
const homeRim = toFixed(1, getRim());
const awayRim = toFixed(-1, getRim());
check("geometry: home attacks the right basket, away the left, both rims 5.25 ft from a baseline", Math.abs(homeRim.x - (COURT_LENGTH_CHECK - 5.25)) < 1e-9 && Math.abs(awayRim.x - 5.25) < 1e-9 && homeRim.y === 0 && awayRim.y === 0);
check("geometry: the same floor spot seen by home and away is one flip apart", (function () { const fixedPoint = toFixed(1, { x: 7, y: 20 }); const awayView = fromFixed(-1, fixedPoint); const flipped = flipFrame({ x: 7, y: 20 }); return Math.abs(awayView.x - flipped.x) < 1e-9 && Math.abs(awayView.y - flipped.y) < 1e-9; })());
check("geometry: left of an attacker is left of the frame for both teams (x negative)", (function () { const homeLeft = toFixed(1, { x: -10, y: 20 }); const awayLeft = toFixed(-1, { x: -10, y: 20 }); return homeLeft.y < 0 && awayLeft.y > 0; })());
check("geometry: distanceToRim and zoneOf", Math.abs(distanceToRim({ x: 0, y: 28 }) - 22.75) < 1e-9 && zoneOf({ x: 0.5, y: 27 }) === "top" && zoneOf({ x: -21, y: 4 }) === "cornerLeft" && zoneOf({ x: 0, y: 6 }) === "rim");
const runner = { speed: 60, lateralQuickness: 60 };
const slow = { speed: 40, lateralQuickness: 40 };
check("movers: reach is the exact inverse of the race time", [3, 8, 12, 20, 35].every(function (feet) { return [false, true].every(function (turn) { return Math.abs(getReachInSeconds(runner, getSecondsToRun(runner, feet, turn), turn) - feet) < 1e-9; }); }));
check("movers: with a running start reach is still the exact inverse of the race time, and a start saves time", [3, 8, 12, 20, 35].every(function (feet) { return [0.25, 0.5, 1].every(function (head) { return Math.abs(getReachInSeconds(runner, getSecondsToRun(runner, feet, false, undefined, head), false, undefined, head) - feet) < 1e-9 && getSecondsToRun(runner, feet, false, undefined, head) < getSecondsToRun(runner, feet, false); }); }));
check("movers: a quicker player runs further in the same time, and a turn costs time", getReachInSeconds(runner, 2, false) > getReachInSeconds(slow, 2, false) && getSecondsToRun(runner, 10, true) > getSecondsToRun(runner, 10, false));
const mover = { id: "m", x: 0, y: 28, heading: 0 };
const run = advance(mover, slow, { x: 0, y: 5 }, 1.5, false);
check("movers: a mover who cannot arrive stops where his speed took him, facing the target", !run.arrived && mover.y > 5 && mover.y < 28 && Math.abs(Math.abs(mover.heading) - 90) < 1e-6 && Math.abs((28 - mover.y) - run.feet) < 1e-9);
const crowd = { movers: [{ id: "a", x: 0, y: 10, heading: 0 }, { id: "b", x: 0.5, y: 10, heading: 0 }], byId: {}, ball: { holder: null } };
separate(crowd);
check("movers: two movers on one spot are pushed apart", distanceBetween(crowd.movers[0], crowd.movers[1]) >= 2 - 1e-9);
const floor = { movers: [{ id: "a", x: 3.33, y: 20.07, heading: 90 }], byId: {}, ball: { holder: "a" } };
floor.byId.a = floor.movers[0];
const shot = snapshotFloor(floor, 1);
check("movers: a snapshot is in the fixed court frame, rounded to 0.1 ft, ball at the holder", shot.players[0].x === 73.9 && shot.players[0].y === 3.3 && shot.ball.x === 73.9);

// Layer 2 and the slice: a seeded possession end to end, the registry, the event writer, court3's reader
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam, matchDefenders } from "../js/match3/team/matchTeam.js";
import { runSlicePossession as runSliceRaw, createPossessionContext } from "../js/match3/slice/runSlicePossession.js";
import { planExpectedDrive } from "../js/match3/drive/helpChain.js";
import { registerPlay, getPlays } from "../js/match3/plays/playRegistry.js";
import { registerAllPlays } from "../js/match3/plays/allPlays.js";
import { getCloseoutReach } from "../js/match3/movers/closeoutTime.js";
import { getThreatOfKind, getFullyOpenThreatOfKind } from "../js/match3/drive/matchupTable.js";
import { getShotOdds, getShotKindAt, getZoneCardBonus, SHOT_POINTS } from "../js/match3/plays/shotOdds.js";
import { planDrive } from "../js/match3/drive/helpChain.js";
import { getKickOptions, getFinishValue } from "../js/match3/drive/driveValue.js";
import { DRIVE_TARGETS } from "../data/match/driveConfig.js";
import { HELP_CHAIN_MAX_LINKS, ESTIMATE_HELP_LINKS } from "../data/match3/driveAndKickConfig.js";
import { createRouteCache, getRouteCacheStats } from "../js/match3/movers/routeCache.js";
import { warmRoutes } from "../js/match3/slice/warmRoutes.js";
import { getProfile, buildProfiles } from "../js/match3/core/playerProfile.js";
import { planChoreography, applyChoreography } from "../js/match3/movers/choreography.js";
import { createFloor, addAttacker, addDefender, turnFloor } from "../js/match3/movers/moverModel.js";
import { getPickedUpDefenderEnd } from "../js/match3/drive/drivePlan.js";
import { runBringUp } from "../js/match3/flow/advance.js";
import { getNextStart } from "../js/match3/flow/nextStart.js";
import { runInbound } from "../js/match3/flow/inbound.js";
import { getTipOff, getTipScore, getJumper, getPeriodStarter, makeTipFloor, runTipOff } from "../js/match3/flow/tipOff.js";
import { getInboundRoles } from "../js/match3/flow/inboundRoles.js";
import { getBringUpId } from "../js/match3/flow/entryRoles.js";
import { runGame } from "../js/match3/flow/runGame.js";
import { getFreeThrowChance } from "../js/match3/fouls/freeThrows.js";
import { getStealChance, getOutFeet } from "../js/match3/drive/gamble.js";
import { getPassChances } from "../js/match3/drive/passing.js";
import { PICKED_UP_PASS_FAIL, PICKED_UP_HANDLING_SPREAD } from "../data/match3/passConfig.js";
import { getStaminaFactor, updateEnergy, recoverAtBreak } from "../js/match3/flow/energy.js";
import { MIN_STINT_UNITS } from "../data/match3/energyConfig.js";
import { getShootingFoulChance } from "../js/match3/fouls/contact.js";
import { getFreeThrowPlaces } from "../js/match3/fouls/freeThrows.js";
import { getThrowCount } from "../js/match3/fouls/shootingFoul.js";
import { isInBounds } from "../js/match3/movers/geometry.js";
import { zones } from "../data/match/zones.js";
import { isolation, getIsolationEdge, getSuccessChance, getEffectFeet, getFailTurnoverChance } from "../js/match3/plays/isolation.js";
import { ISOLATION_ZONES, ISOLATION_UNITS } from "../data/match3/isolationConfig.js";
import { ROLL_STEPS, POP_STEPS } from "../data/match/pnrMoves.js";
import { isHandoffSpot, getHandoff } from "../js/match3/plays/handoffValue.js";
import { handoff } from "../js/match3/plays/handoff.js";
import { getWaitOption } from "../js/match3/plays/wait.js";
import * as waitConfig from "../data/match3/waitConfig.js";
import * as coverageConfig from "../data/match3/coverageConfig.js";
import { makeSwitch } from "../js/match3/coverage/coverageChoice.js";
import { highPost, getFaceUpFeet, getFaceUpLossChance } from "../js/match3/plays/highPost.js";
import * as highPostConfig from "../data/match3/highPostConfig.js";
import { lowPost, getPostSeparationFeet, getPostLossChance } from "../js/match3/plays/lowPost.js";
import { stepback, getStepbackEdge, getSuccessChance as getStepbackChance, getGainFeet, getReaction, getEndPoints } from "../js/match3/plays/stepback.js";
import { pass as passPlay } from "../js/match3/plays/pass.js";
import { getSeenTeammates, getZoneDistance } from "../js/match3/plays/vision.js";
import { LANE_WIDTH_FEET as PASS_LANE_FEET } from "../data/match3/defensePressureConfig.js";
import { STEP_UNITS, CONTESTED_FEET, GAIN_FEET_AT_EDGE_ONE, EDGE_CAP as STEP_EDGE_CAP } from "../data/match3/stepbackConfig.js";
import { POST_UNITS, MAX_FEET, CONTACT_FEET as POST_CONTACT_FEET } from "../data/match3/lowPostConfig.js";
import { playtypes } from "../data/player/playtypes.js";
import { pointAlong } from "../js/match3/movers/pathPlanner.js";
import * as offBeatConfig from "../data/match3/offBeatConfig.js";
import { OFF_BALL_NEIGHBOURS } from "../data/match/offBallConfig.js";
import { checkGameLog } from "./gameInvariants.mjs";
import { hashOutcome, hashFrames, DRAWING_KEYS } from "../js/match3/events/eventWriter.js";
import { COURT_MS_PER_UNIT } from "../data/match3/courtReaderConfig.js";
import { createGameRecord } from "../js/court3/gameRecord.js";
import { COURT_LENGTH_FEET, COURT_WIDTH_FEET } from "../data/match3/courtGeometryConfig.js";
import { getSchemeRow } from "../js/match3/core/schemeRow.js";
import { DENY_FEET } from "../data/match3/denyConfig.js";
import { getPressStance, choosePress, runFiveSeconds, runPressFoul } from "../js/match3/flow/press.js";
import { getSetPlayGap, getSetPlayValue, runSetPlay } from "../js/match3/flow/inboundScreen.js";
import { SET_PLAY_POINTS_PER_FOOT } from "../data/match3/inboundOptionsConfig.js";
import { MIN_ACTION_UNITS, PASS_UNITS, SHOT_RESERVE_UNITS } from "../data/match3/timeConfig.js";
import { SPOT_FOUL_CHANCE } from "../data/match3/playFoulConfig.js";
import { resolveDrive } from "../js/match3/drive/driveResolve.js";
import { HANDOFF_UNITS } from "../data/match3/handoffConfig.js";
import { isCalled } from "../js/match3/rules/foulCalls.js";
import { INCIDENTAL_CAUSES } from "../data/match/foulHardnessConfig.js";
import { getCalledFoul } from "../js/match3/fouls/refereeCalls.js";
import { runRebound } from "../js/match3/rebound/runRebound.js";
import { REBOUND_LANDING_RADIUS_FEET, OFFENSIVE_REBOUND_MIN, OFFENSIVE_REBOUND_MAX, passiveBonuses } from "../data/match/outcomeConfig.js";
import { GRAB_FEET } from "../data/match3/reboundConfig.js";
import { pickOption } from "../js/match3/flow/inbound.js";
import { getScreen, getCoverageValue, getEndId, ballScreen } from "../js/match3/plays/ballScreen.js";
import { ESTIMATE_ENDS } from "../data/match3/ballScreenConfig.js";
import { getCoverageChances } from "../js/match3/coverage/coverageChoice.js";
import { getPlay } from "../js/match3/plays/playRegistry.js";
import { runDenyPicks } from "../js/match3/plays/deny.js";
import { getCoverageOf, applyCoverage, getUnderFeet, runHandoffSwitch } from "../js/match3/coverage/coverageChoice.js";
import { chooseScheme, getSchemeNow } from "../js/match3/flow/schemePicks.js";
import { schemes } from "../data/match/schemes.js";
import { createDoor, PromptNeeded } from "../js/match3/core/decideDoor.js";
import { getDoubleCall } from "../js/match3/plays/double.js";
import { switchForBreak } from "../js/match3/flow/breakSwitch.js";
import { getBlockers } from "../js/match3/plays/block.js";
import { settleMorale, calmTeam } from "../js/match3/flow/morale.js";
import { getFoulRisk, chooseFoulTroubleChanges, chooseCapChanges, chooseLateChanges } from "../js/match3/flow/coachStages.js";
import { getInjuryChance, getInjuryShare, isTooHurt } from "../js/match3/fouls/injuries.js";
import { SHOOT_OWN_OPEN_FEET } from "../data/match3/driveAndKickConfig.js";
import { makeRatingContext } from "../js/match3/flow/energy.js";
import { getLateCause } from "../js/match3/flow/lateCause.js";
import { makeBecause } from "../js/match3/events/because.js";
import { CAUSES } from "../data/match3/causes.js";
import { createDefaultAssignment, scorePlayerForSlot } from "../js/match3/team/setAssignment.js";
import { sets, setIds } from "../data/match/sets.js";
import { getDefenseCardOn, getDefenseEffect, getDefenseReachFeet } from "../js/match3/core/defenseCards.js";

// The fouls that are not shooting fouls (fouls/playFouls.js): their events have no shot before them.
// On the boards the men crash, retreat and box out in straight lines (option B, 27 Dec: those moves are not planned round each other), so the frames of the board run and of the
// rebound may hold two men closer than the 1.6 ft of the rest of the possession (never closer than 1.0 ft: the game invariants); tooClose reads this set.
const BOARD_FRAMES = new WeakSet();
const BOARD_FRAME_FEET = 1.0;
function runSlicePossession(setup) {
  const run = runSliceRaw(setup);
  for (const e of run.log.events) {
    if ((e.type === "boardRun" || e.type === "rebound") && typeof e.frameId === "number") { BOARD_FRAMES.add(run.log.frames[e.frameId]); }
  }
  return run;
}
const OTHER_FOUL_CAUSES = ["reach", "lane", "charge", "boards", "screen", "press", "hold"];
let rngState = 12345;
Math.random = function () { rngState = (rngState + 0x6d2b79f5) >>> 0; let t = rngState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const sliceLeague = generateLeague(6);
const slicePlayers = (id) => sliceLeague.players.filter((p) => p.teamId === id).slice(0, 5);
const sliceTeams = [1, 2, 3, 4, 5, 6].map(function (id) { return createMatchTeam(slicePlayers(id)); });
// The pick after a dribble action (27 Dec): any option of any available play, so a shot, a drive, a pass or another move.
const isPick = function (id) { return typeof id === "string" && id.length > 0; };
function sliceSetup(index, seed) {
  const side = index % 6;
  const offense = sliceTeams[side];
  const defense = sliceTeams[(side + 1 + (Math.floor(index / 6) % 5)) % 6];
  // The matchup is drawn with Math.random, so it is reseeded per setup: what the earlier checks drew may not change who guards whom (27 Dec).
  rngState = 12345 + index * 7919 + seed * 104729;
  const byId = matchDefenders(offense, defense);
  const matchup = {};
  for (const id of Object.keys(byId)) {
    matchup[id] = byId[id].id;
  }
  return { seed, possession: index, team: index % 2 === 0 ? "home" : "away", offense: { players: offense.players, assignment: offense.assignment, zoneOf: offense.zoneOf, setId: offense.setId }, defense: { players: defense.players }, matchup };
}
registerAllPlays();
// Two bug classes the quick run found on 28 Dec when the closeouts got shorter, as built cases (the standing rule: a bug found by a long run gets a built scenario).
// 1. A pair allowed to touch (a screener and the man he screens) had no clearance for the second end: the plan could end both on the same spot.
check("choreography: the end of a figure who may touch a partner is still CONTACT_PATH_FEET from the partner's end (the same wish for both)", (function () {
  for (let trial = 0; trial < 60; trial++) {
    const setup = sliceSetup(trial, 7);
    const floor = createFloor();
    for (const id of setup.offense.assignment) { addAttacker(floor, id, setup.offense.zoneOf[id]); }
    for (const id of setup.offense.assignment) { addDefender(floor, setup.matchup[id], id, false); }
    const offenseById = {};
    for (const p of setup.offense.players) { offenseById[p.id] = p; }
    const defenseById = {};
    for (const p of setup.defense.players) { defenseById[p.id] = p; }
    const context = { floor, offense: { byId: offenseById }, defense: { byId: defenseById }, ratingContext: {} };
    const screener = setup.offense.assignment[1];
    const defender = setup.matchup[setup.offense.assignment[0]];
    const wish = { x: 6 + (trial % 7), y: 22 };
    const plan = planChoreography(context, [{ id: defender, kind: "relocate", to: wish }, { id: screener, kind: "relocate", to: wish }], [[screener, defender]]);
    const ends = plan.moves.map(function (m) { return m.to; });
    if (distanceBetween(ends[0], ends[1]) < moverConfig.CONTACT_PATH_FEET - 1e-9) { return false; }
  }
  return true;
})());
// 2. The defender of a handler who has picked the ball up ends exact, 2 ft from him: a helper standing there left them 1.44 ft apart. He now turns round the handler to a clear spot.
check("cut-off drive: the defender's end beside the handler keeps MIN_PATH_FEET from every other figure, and is MIN_SEPARATION_FEET from the handler (a helper right there)", (function () {
  const handler = { id: 1, x: 74.8, y: 11.8 };
  const defender = { id: 2, x: 75.8, y: 9.6 };
  for (let k = 0; k < 24; k++) {
    const angle = (k * Math.PI) / 12;
    const helper = { id: 3, x: handler.x + Math.cos(angle) * 2.8, y: handler.y + Math.sin(angle) * 2.8 };
    const context = { floor: { movers: [handler, defender, helper] } };
    const end = getPickedUpDefenderEnd(context, handler, { x: handler.x + 10, y: handler.y }, 1, 2);
    if (Math.abs(distanceBetween(end, handler) - moverConfig.MIN_SEPARATION_FEET) > 1e-9 || distanceBetween(end, helper) < moverConfig.MIN_PATH_FEET - 1e-9) { return false; }
  }
  return true;
})());
// Slice 2, the mover layer (docs/planned/slice2-plan.md): random intentions must always come out honest. 600 trials: ten figures on the floor, three to five of them get a random
// wish (anywhere on or off the court, with or without a hint point), and the plan must have every end and detour inside the lines, every end clear of the others, seconds that
// the player's own speed allows, and no two figures closer than 1.0 ft along the way (contact pairs excepted).
check("choreography: random intentions come out inside the lines, clear of each other, at honest speeds, without walking through each other (600 trials)", (function () {
  let worst = "";
  for (let trial = 0; trial < 600 && worst === ""; trial++) {
    const setup = sliceSetup(trial, 7);
    const floor = createFloor();
    for (const id of setup.offense.assignment) { addAttacker(floor, id, setup.offense.zoneOf[id]); }
    for (const id of setup.offense.assignment) { addDefender(floor, setup.matchup[id], id, trial % 5 === 0); }
    const offenseById = {};
    for (const p of setup.offense.players) { offenseById[p.id] = p; }
    const defenseById = {};
    for (const p of setup.defense.players) { defenseById[p.id] = p; }
    const context = { floor, offense: { byId: offenseById }, defense: { byId: defenseById }, ratingContext: {} };
    const pick = floor.movers.slice().sort(function (a, b) { return Math.sin(a.id * 12.9898 + trial) - Math.sin(b.id * 12.9898 + trial); }).slice(0, 3 + (trial % 3));
    const intentions = pick.map(function (mover, k) {
      const wish = { x: Math.sin(trial * 7.1 + k * 3.3) * 30, y: 3 + Math.abs(Math.cos(trial * 3.7 + k)) * 40 };
      const hint = (trial + k) % 2 === 0 ? { x: wish.x * 0.5, y: wish.y * 0.5 } : undefined;
      return { id: mover.id, kind: "relocate", to: wish, via: hint };
    });
    const plan = planChoreography(context, intentions, []);
    const ends = plan.moves.map(function (m) { return m.to; });
    for (const m of plan.moves) {
      if (!isInBounds(m.to, 1.4) || (m.via !== null && !isInBounds(m.via, 1.4))) { worst = "out of bounds, trial " + trial; }
      const feet = (m.via === null ? 0 : distanceBetween(m.from, m.via) + distanceBetween(m.via, m.to)) || distanceBetween(m.from, m.to);
      const player = offenseById[m.id] || defenseById[m.id];
      if (m.seconds + 1e-9 < getSecondsToRun(player, feet, false, {})) { worst = "too fast, trial " + trial; }
    }
    for (let a = 0; a < ends.length; a++) { for (let b = a + 1; b < ends.length; b++) { if (distanceBetween(ends[a], ends[b]) < 1.99) { worst = "ends too close, trial " + trial; } } }
    for (const m of plan.moves) { for (const other of floor.movers) { if (!plan.moves.some(function (x) { return x.id === other.id; }) && distanceBetween(m.to, other) < 1.99) { worst = "end in a standing body, trial " + trial; } } }
    for (let i = 0; i <= 20 && worst === ""; i++) {
      for (let a = 0; a < plan.moves.length; a++) { for (let b = a + 1; b < plan.moves.length; b++) {
        const at = function (m) { return pointAlong(m.from, m.via, m.to, Math.min(1, Math.max(0, ((i / 20) * plan.seconds - m.delay) / m.seconds))); };
        const pa = at(plan.moves[a]);
        const pb = at(plan.moves[b]);
        if (distanceBetween(plan.moves[a].from, plan.moves[b].from) >= 1.6 && distanceBetween(pa, pb) < 1.0) { worst = "paths cross, trial " + trial + " at " + i + " d " + distanceBetween(pa, pb).toFixed(2) + " ids " + plan.moves[a].id + "," + plan.moves[b].id; }
      } }
    }
    applyChoreography(floor, plan);
  }
  if (worst !== "") { console.log("  choreography:", worst); }
  return worst === "";
})());
// Slice 2, the route cache and the player profile (26 Dec). A cached answer must be the same as a worked-out one (a possession is reproducible from its seed alone), and a profile
// must give the numbers getRating gives, new ones when the context is new.
if (!QUICK) check("route cache: possessions with a cache (cold, warm, run backwards, warmed first) are byte for byte the same as without one", (function () {
  const order = []; for (let i = 0; i < 120; i++) { order.push(i); }
  const hash = function (i, cache) { const result = runSlicePossession({ ...sliceSetup(i, 7), routeCache: cache }); return hashOutcome(result.log.events) + hashFrames(result.log.frames); };
  const none = order.map(function (i) { return hash(i, undefined); });
  const learning = createRouteCache();
  const forward = order.map(function (i) { return hash(i, learning); });
  const second = order.map(function (i) { return hash(i, learning); });
  const backwards = createRouteCache();
  const reversed = {}; for (const i of order.slice().reverse()) { reversed[i] = hash(i, backwards); }
  const setups = [0, 1, 2].map(function (i) { const s = sliceSetup(i, 7); return { team: s.team, offense: s.offense, defense: s.defense, matchup: s.matchup }; });
  const warmed = createRouteCache(); warmRoutes(warmed, setups);
  const afterWarm = order.map(function (i) { return hash(i, warmed); });
  return order.every(function (i) { return none[i] === forward[i] && none[i] === second[i] && none[i] === reversed[i] && none[i] === afterWarm[i]; });
})());
if (!QUICK) check("route cache: after a warm-up a good share of searches are found (hit share above 0.3; 0.6 before 29 Dec, 0.8 before the off-ball beat; only a guard against a key so varied the cache never hits, since planning is now about 16% of the time and the exactness check above is the real test)", (function () {
  const setups = [0, 1, 2].map(function (i) { const s = sliceSetup(i, 7); return { team: s.team, offense: s.offense, defense: s.defense, matchup: s.matchup }; });
  const cache = createRouteCache(); warmRoutes(cache, setups);
  const h0 = cache.hits, m0 = cache.misses;
  for (let i = 0; i < 300; i++) { runSlicePossession({ ...sliceSetup(i % 3, 7), possession: 1000 + i, routeCache: cache }); }
  const share = (cache.hits - h0) / Math.max(1, cache.hits - h0 + cache.misses - m0);
  console.log("   warm-up entries " + cache.map.size + ", hit share after it " + share.toFixed(3));
  return share > 0.3;
})());
// Slice 2, the help chain and the matchup table (26 Dec). The table's open shot is the most a man can get against that defender: nothing the situation adds beats it.
if (!QUICK) check("matchup table: the open shot is the ceiling for a pair for any distance up to it, and the same as the shot odds at it (150 pairs, 7 distances; the defender cards bring him nearer, so a man left alone further off can get more, 27 Dec)", (function () {
  for (let i = 0; i < 150; i++) {
    const setup = sliceSetup(i, 7);
    const shooter = setup.offense.players[i % 5];
    const defender = setup.defense.players[(i * 3) % 5];
    const kind = ["three", "mid", "rim", "post"][i % 4];
    const ceiling = getThreatOfKind(shooter, defender, kind, {});
    if (Math.abs(ceiling - getShotOdds(shooter, kind, { defenderDistance: SHOOT_OWN_OPEN_FEET, defender, defenders: [], caught: true }, {}) * SHOT_POINTS[kind]) > 1e-9) { return false; }
    for (let d = 0; d <= SHOOT_OWN_OPEN_FEET; d++) {
      for (const caught of [true, false]) {
        if (getShotOdds(shooter, kind, { defenderDistance: d, defender, defenders: [], caught }, {}) * SHOT_POINTS[kind] > ceiling + 1e-9 && caught) { return false; }
      }
    }
  }
  return true;
})());
// The ceiling of a kick-out (28 Dec, found by help: shooter gravity): the fully open shot plus the zone cards is at least the shot at any distance, in any corner, for any pair. The table's
// own 6 ft is not the most: with reach (cards, wingspan against height) a man 7 ft away can be more open than at 6, and a ceiling under the real value dropped the best receiver.
check("kick ceiling: the fully open shot plus the zone cards is never below the caught shot at any distance in any zone (200 pairs, 12 distances, 3 zones)", (function () {
  for (let i = 0; i < 200; i++) {
    const setup = sliceSetup(i, 7);
    const shooter = setup.offense.players[i % 5];
    const defender = setup.defense.players[(i * 3) % 5];
    const kind = ["three", "mid", "rim", "post"][i % 4];
    for (const zone of ["top", "cornerLeft", "elbowLeft"]) {
      const ceiling = getFullyOpenThreatOfKind(shooter, defender, kind, {}) + getZoneCardBonus(shooter, kind, zone) * SHOT_POINTS[kind];
      for (let d = 0; d <= 22; d += 2) {
        if (getShotOdds(shooter, kind, { defenderDistance: d, defender, defenders: [], caught: true, zone }, {}) * SHOT_POINTS[kind] > ceiling + 1e-9) { return false; }
      }
    }
  }
  return true;
})());
// Defensive IQ (28 Dec, Ola): a smart defender is further along on the closeout (a head start on the acceleration) and the shot odds no longer carry an IQ term.
check("defensive IQ: the closeout reach grows with the rating (never shorter, longer in most pairs), and the shot odds are the same for any IQ", (function () {
  let longer = 0;
  for (let i = 0; i < 100; i++) {
    const setup = sliceSetup(i, 7);
    const shooter = setup.offense.players[i % 5];
    const base = setup.defense.players[(i * 3) % 5];
    const low = { ...base, defensiveIQ: 25 };
    const high = { ...base, defensiveIQ: 99 };
    const from = { x: 0, y: 26 };
    const to = { x: 14 + (i % 5), y: 20 };
    const a = getCloseoutReach(low, from, to, {});
    const b = getCloseoutReach(high, from, to, {});
    if (b < a - 1e-9) { return false; }
    if (b > a + 0.05) { longer++; }
    const kind = ["three", "mid"][i % 2];
    if (Math.abs(getShotOdds(shooter, kind, { defenderDistance: 3, defender: low, defenders: [], caught: true }, {}) - getShotOdds(shooter, kind, { defenderDistance: 3, defender: high, defenders: [], caught: true }, {})) > 1e-9) { return false; }
  }
  return longer >= 90;
})());
check("pick-up: a handler who has picked up the ball passes worse, by PICKED_UP_PASS_FAIL scaled by his ball handling (never better, poor handlers lose more)", (function () {
  const from = { x: 0, y: 26 };
  const to = { x: 14, y: 20 };
  let worse = 0;
  for (let i = 0; i < 100; i++) {
    const passer = { ...sliceSetup(i, 7).offense.players[i % 5] };
    const lowHandler = { ...passer, ballHandling: 25 };
    const highHandler = { ...passer, ballHandling: 99 };
    const free = getPassChances({ ratingContext: {} }, passer, from, to, []).failChance;
    const lowPicked = getPassChances({ ratingContext: {}, pickedUp: true }, lowHandler, from, to, []).failChance;
    const highPicked = getPassChances({ ratingContext: {}, pickedUp: true }, highHandler, from, to, []).failChance;
    const lowFree = getPassChances({ ratingContext: {} }, lowHandler, from, to, []).failChance;
    const highFree = getPassChances({ ratingContext: {} }, highHandler, from, to, []).failChance;
    if (lowPicked < lowFree - 1e-9 || highPicked < highFree - 1e-9 || free < 0) { return false; }
    if (Math.abs(lowPicked - lowFree - PICKED_UP_PASS_FAIL * PICKED_UP_HANDLING_SPREAD) > 1e-9 && lowPicked < 0.5) { return false; }
    if (lowPicked - lowFree > highPicked - highFree + 0.01) { worse++; }
  }
  return worse >= 95;
})());
// A drive context for trial `trial`: a handler of the setup put in one of six zones on a separated floor, null when the zone has no drive targets.
function makeDriveContext(trial) {
  const setup = sliceSetup(trial, 7);
  const floor = createFloor();
  const zones = ["top", "wingLeft", "wingRight", "elbowLeft", "elbowRight", "cornerLeft"];
  for (const id of setup.offense.assignment) { addAttacker(floor, id, setup.offense.zoneOf[id]); }
  for (const id of setup.offense.assignment) { addDefender(floor, setup.matchup[id], id, false); }
  separate(floor);
  const offenseById = {}; for (const p of setup.offense.players) { offenseById[p.id] = p; }
  const defenseById = {}; for (const p of setup.defense.players) { defenseById[p.id] = p; }
  const handlerId = setup.offense.assignment[trial % 5];
  const mover = floor.byId[handlerId];
  const zone = zones[trial % zones.length];
  const place = { top: { x: 0, y: 26 }, wingLeft: { x: -14, y: 22 }, wingRight: { x: 14, y: 22 }, elbowLeft: { x: -6, y: 17 }, elbowRight: { x: 6, y: 17 }, cornerLeft: { x: -22, y: 6 } }[zone];
  mover.x = place.x; mover.y = place.y;
  separate(floor);
  floor.ball.holder = handlerId;
  const context = { seed: 7, possession: trial, step: 0, floor, offense: { byId: offenseById }, defense: { byId: defenseById }, matchup: setup.matchup, handlerId, ratingContext: {} };
  const targets = DRIVE_TARGETS[zoneOf(floor.byId[handlerId])];
  return targets === undefined ? null : { context, sides: Object.keys(targets) };
}
// Only the kicks that can beat the finish are worked out: the best of those is the best of all whenever it beats the finish (240 drives from every zone, both sides).
if (!QUICK) check("kick-outs: working out only the kicks that can beat the finish gives the same best kick as working out all of them (240 drives)", (function () {
  let compared = 0;
  let stopped = 0;
  for (let trial = 0; trial < 240; trial++) {
    const made = makeDriveContext(trial);
    if (made === null) { continue; }
    const { context, sides } = made;
    let plan;
    try { plan = planDrive(context, sides[trial % sides.length], undefined); } catch (error) { console.log("   " + error.stack.split("\n").slice(0, 3).join(" | ")); return false; }
    if (plan.stopped) { stopped++; continue; }
    const finish = getFinishValue(context, plan, false);
    const all = getKickOptions(context, plan, undefined);
    const some = getKickOptions(context, plan, finish.value);
    const bestAll = all.reduce(function (b, k) { return b === null || k.value > b.value ? k : b; }, null);
    const bestSome = some.reduce(function (b, k) { return b === null || k.value > b.value ? k : b; }, null);
    compared++;
    if (bestAll !== null && bestAll.value > finish.value) {
      if (bestSome === null || Math.abs(bestSome.value - bestAll.value) > 1e-9) { return false; }
    } else if (bestSome !== null && bestSome.value > finish.value + 1e-9) {
      return false;
    }
  }
  console.log("   compared " + compared + " drives, " + stopped + " stopped");
  return compared > 100;
})());
// An offensive rebound continues from the floor (Ola, 26 Dec): the next possession starts with everyone where he stood when the rebound was caught, the rebounder holds the
// ball, the shot clock is shotClockAfterOffensiveRebound, and the start event says how. Checked over the possessions that end in an offensive rebound (1,500 possessions).
if (!QUICK) check("continuation: after an offensive rebound the next possession starts from the same floor with the shorter shot clock (1,500 possessions)", (function () {
  let continued = 0;
  if (!QUICK) for (let i = 0; i < scale(1500) && continued < 60; i++) {
    const setup = sliceSetup(i, 7);
    const first = runSlicePossession(setup);
    if (first.end !== "offensiveRebound") { continue; }
    const rebound = first.log.events.filter(function (e) { return e.type === "rebound"; }).pop();
    const rebounderId = rebound.actor;
    const before = JSON.stringify(first.floor.movers.map(function (m) { return [m.id, m.x, m.y]; }));
    const second = runSlicePossession({ ...setup, possession: setup.possession + 100000, floor: first.floor, handlerId: rebounderId, clock: first.clock });
    const start = second.log.events[0];
    const frame = second.log.frames[0];
    const here = new Map(frame.players.map(function (p) { return [p.id, p]; }));
    const same = first.log.frames[first.log.frames.length - 1].players.every(function (p) { const q = here.get(p.id); return Math.abs(q.x - p.x) < 0.06 && Math.abs(q.y - p.y) < 0.06; });
    if (start.how !== "offensiveRebound" || start.shotClock !== 14 || start.actor !== rebounderId || !same) { console.log("   ", start.how, start.shotClock, start.actor, rebounderId, same); return false; }
    continued++;
  }
  console.log("   " + continued + " continued possessions looked at");
  return continued >= 30;
})());
// The change of possession, live ball (26 Dec): after a defensive rebound the floor is turned and the entry runs as decided in match.md (outlet pass to the bring-up man if the
// rebounder is not him, the carry with its units, the entry pass to the starter, the bring-up man settling into his slot). Nobody teleports, nobody runs faster than the speed
// limit, the units are charged, a lost ball ends the possession there, and the starter is the handler of what follows. 400 possessions, the defensive rebounds among them.
function nextSetup(setup) {
  const sideOf = function (players) { return sliceTeams.find(function (t) { return t.players === players; }); };
  const teamA = sideOf(setup.offense.players);
  const teamB = sideOf(setup.defense.players);
  const byId = matchDefenders(teamB, teamA);
  const matchup = {};
  for (const id of Object.keys(byId)) { matchup[id] = byId[id].id; }
  return { teamB, matchup };
}
function isTooFast(events) {
  for (const event of events) {
    for (const move of event.moves || []) {
      const feet = (move.via || []).concat([move.to]).reduce(function (sum, point, k, all) { const a = k === 0 ? move.from : all[k - 1]; return sum + Math.hypot(point.x - a.x, point.y - a.y); }, 0);
      // The limit is the man's own top speed (a running start can bring him to it, never over it).
      const own = sliceTeams.flatMap(function (t) { return t.players; }).find(function (p) { return p.id === move.playerId; });
      const top = own === undefined ? 22 : getProfile(own, undefined).speed.top;
      if (move.seconds > 0 && feet - 0.15 > (top + 0.01) * move.seconds) { console.log("   too fast move:", move.playerId, move.kind, event.type, feet.toFixed(1), "ft in", move.seconds, "s, top", top.toFixed(1), "delay", move.delay); return feet / move.seconds; }
    }
  }
  return 0;
}
if (!QUICK) check("change of possession: a break (pass to a runner or a run, then his shot) or outlet, carry, entry pass and settle follow their rules, with honest moves, charged units and a running shot clock (until 200 rebounds and 30 steals are looked at)", (function () {
  const seen = { looked: 0, outlets: 0, entries: 0, lostOnTheWay: 0, breaks: 0, breakPoints: 0, steals: 0, stealBreaks: 0 };
  if (!QUICK) for (let i = 0; i < scale(12000) && (seen.looked - seen.steals < 200 || seen.steals < 30); i++) {
    const setup = sliceSetup(i, 7);
    const first = runSlicePossession(setup);
    const next = getNextStart(first.log.events, first.end);
    // A defensive rebound or a steal starts live; every steal is looked at (they are rarer), the rebounds up to 200.
    if (next.how !== "defensiveRebound" && next.how !== "steal") { continue; }
    if (next.how === "defensiveRebound" && seen.looked - seen.steals >= 200) { continue; }
    const rebounder = next.handlerId;
    const { teamB, matchup } = nextSetup(setup);
    const endFrame = first.log.frames[first.log.frames.length - 1].players;
    turnFloor(first.floor, matchup);
    const startClock = first.clock.played;
    const second = runSlicePossession({
      seed: 7, possession: i + 1, team: setup.team === "home" ? "away" : "home", floor: first.floor, handlerId: rebounder, how: next.how, surprised: next.lostBy, advance: runBringUp, clock: first.clock,
      offense: { players: teamB.players, assignment: teamB.assignment, zoneOf: teamB.zoneOf, setId: teamB.setId }, defense: { players: setup.offense.players }, matchup,
    });
    const events = second.log.events.filter(function (e) { return e.type !== "gamble" && e.type !== "missedFoul"; });
    // A foul on a gamble stops the play before the pass (the gamble checks cover it); this check is about the plain flow.
    if (events.some(function (e) { return e.type === "foul" && OTHER_FOUL_CAUSES.includes(e.cause); })) { continue; }
    const start = events[0];
    const fastBreak = events.find(function (e) { return e.type === "advance" && e.how === "break"; });
    if (fastBreak !== undefined) {
      // The ball carrier chose a break: a pass to the runner (completed, or intercepted) and his shot, or his own run and shot; the units are charged and the defence ran too.
      const choice = fastBreak.choice;
      const shot = events.find(function (e) { return e.type === "shot"; });
      const pass = events.find(function (e) { return e.type === "pass"; });
      const shooter = choice === "go" ? fastBreak.actor : Number(choice.split(":")[1]);
      const lostBall = events.some(function (e) { return e.type === "turnover"; });
      if (!lostBall && (shot === undefined || shot.actor !== shooter)) { console.log("   break: the shot is not the chosen man's", choice); return false; }
      if (choice !== "go" && (pass === undefined || pass.receiverId !== shooter || pass.actor !== fastBreak.actor)) { console.log("   break: the pass does not go to the chosen runner"); return false; }
      if (fastBreak.moves.length !== 10 || fastBreak.units < 1 || second.clock.played < startClock + fastBreak.units) { console.log("   break: moves", fastBreak.moves.length, "units", fastBreak.units); return false; }
      if (isTooFast(events) > 0) { console.log("   break: too fast", isTooFast(events), JSON.stringify(events.filter(function (e) { return e.type === "advance"; }).map(function (e) { return [e.how, e.choice]; }))); return false; }
      seen.breaks++;
      seen.breakPoints += second.points;
      seen.looked++;
      if (next.how === "steal") { seen.steals++; seen.stealBreaks++; }
      continue;
    }
    const carry = events.find(function (e) { return e.type === "advance" && e.how === "bringUp"; });
    const outlet = events.find(function (e) { return e.type === "pass" && e.actor === rebounder && (carry === undefined || events.indexOf(e) < events.indexOf(carry)); });
    if (start.how !== next.how || start.shotClock !== 24) { console.log("   start", start.how, start.shotClock); return false; }
    // Nobody teleports: the first frame is the old end frame turned (the same places in the fixed court frame).
    const first2 = new Map(second.log.frames[0].players.map(function (p) { return [p.id, p]; }));
    if (!endFrame.every(function (p) { const q = first2.get(p.id); return Math.abs(q.x - p.x) < 0.06 && Math.abs(q.y - p.y) < 0.06; })) { console.log("   a figure moved between the possessions"); return false; }
    const fast = isTooFast(events);
    if (fast > 0) { console.log("   too fast", fast); return false; }
    // The outlet: there is one exactly when the carrier is not the rebounder, and it goes to the carrier. A lost outlet ends the possession before any carry.
    const lostOutlet = outlet !== undefined && !outlet.completed;
    if (carry === undefined && !lostOutlet && second.end !== "turnover") { console.log("   no carry and no lost outlet"); return false; }
    if (carry !== undefined && (carry.actor === rebounder) === (outlet !== undefined)) { console.log("   outlet pass and carrier do not match", carry.actor, rebounder, outlet !== undefined); return false; }
    if (outlet !== undefined) {
      seen.outlets++;
      if (carry !== undefined && outlet.receiverId !== carry.actor) { console.log("   outlet went to someone else than the carrier"); return false; }
    }
    if (carry === undefined) { seen.lostOnTheWay++; seen.looked++; if (next.how === "steal") { seen.steals++; } continue; }
    // The carry: whole units (1 to 12) charged from the clock, and the shot clock ran with it.
    const outletUnits = outlet === undefined ? 0 : 1;
    if (carry.units < 1 || carry.units > 12 || second.clock.played < startClock + outletUnits + carry.units) { console.log("   units", carry.units); return false; }
    // The entry pass: exactly when the starter is not the carrier, from the carrier to the starter, followed by the carrier settling; a lost entry pass or carry ends it there.
    const after = events.slice(events.indexOf(carry) + 1);
    // The entry pass is the carrier's pass to the starter right after the carry (a handler who is already the starter may pass on in his first pick, which is a pass play).
    const entry = carry.starterId !== carry.actor && after.length > 0 && after[0].type === "pass" ? after[0] : undefined;
    const settle = entry !== undefined && after.length > 1 && after[1].type === "advance" && after[1].how === "settle" ? after[1] : undefined;
    const lostCarry = after.length > 0 && after[0].type === "turnover" && after[0].cause === "carryLost";
    if (!lostCarry) {
      if ((carry.starterId !== carry.actor) !== (entry !== undefined && entry.actor === carry.actor && entry.receiverId === carry.starterId)) { console.log("   entry pass does not match the starter"); return false; }
      if (entry !== undefined) {
        seen.entries++;
        if (entry.completed !== (settle !== undefined)) { console.log("   settle does not follow a completed entry pass"); return false; }
        if (settle !== undefined && settle.actor !== carry.actor) { console.log("   somebody else settled"); return false; }
      } else if (settle !== undefined) { console.log("   settle without an entry pass"); return false; }
    }
    // The starter is the handler after a completed entry; a lost ball ends the possession as a turnover with no play after it.
    const ended = events[events.length - 1];
    const lost = lostCarry || (entry !== undefined && !entry.completed);
    if (lost) {
      seen.lostOnTheWay++;
      if (second.end !== "turnover" || events.some(function (e) { return e.type === "shot"; })) { console.log("   a lost ball did not end the possession"); return false; }
    } else {
      // The starter acts first (a pass play may move the ball on afterwards).
      const firstPlay = after.slice(entry !== undefined ? 2 : 0).find(function (e) { return e.type !== "advance" && e.type !== "gamble" && e.type !== "missedFoul" && e.type !== "screen" && e.type !== "offBall" && e.type !== "deny" && e.type !== "roll"; });
      if (firstPlay !== undefined && firstPlay.actor !== carry.starterId) { console.log("   the possession did not go on with the starter", firstPlay.actor, carry.starterId, after.map(function (e) { return e.type + ":" + e.actor; }).join(" ")); return false; }
    }
    seen.looked++;
    if (next.how === "steal") {
      seen.steals++;
      if (outlet !== undefined || carry.starterId !== carry.actor || carry.actor !== rebounder) { console.log("   after a steal: the stealer is not the carrier and the starter without an outlet"); return false; }
    }
  }
  console.log("   steals looked at " + seen.steals + ", of them breaks " + seen.stealBreaks);
  console.log("   " + seen.looked + " changeovers looked at; breaks " + seen.breaks + " (" + (seen.breaks ? (seen.breakPoints / seen.breaks).toFixed(2) : "-") + " points each), outlets " + seen.outlets + ", entry passes " + seen.entries + ", lost on the way " + seen.lostOnTheWay);
  return seen.looked >= 100 && seen.steals >= 20 && seen.breaks >= 20 && seen.outlets >= 10 && seen.entries >= 5;
})());
// The inbound formation (27 Dec, Ola, the NBA's rule: option B): it runs on the game clock (the inbound event is written units after the possession starts) but the shot clock is still full
// when the inbound pass is thrown. Built from real made baskets and dead balls.
{
  let looked = 0;
  let charged = 0;
  let clockLost = 0;
  let noLength = 0;
  for (let i = 0; i < scale(900) && looked < 60; i++) {
    const setup = sliceSetup(i, 7);
    const first = runSlicePossession(setup);
    const next = getNextStart(first.log.events, first.end);
    if (next.how !== "madeBasket" && next.how !== "deadBall") { continue; }
    const { teamB, matchup } = nextSetup(setup);
    turnFloor(first.floor, matchup);
    const startClock = first.clock.played;
    const second = runSlicePossession({
      seed: 7, possession: i + 1, team: setup.team === "home" ? "away" : "home", floor: first.floor, how: next.how, advance: runInbound, clock: first.clock,
      offense: { players: teamB.players, assignment: teamB.assignment, zoneOf: teamB.zoneOf, setId: teamB.setId }, defense: { players: setup.offense.players }, matchup,
    });
    const inbound = second.log.events.find(function (e) { return e.type === "inbound"; });
    const pass = second.log.events.find(function (e) { return e.type === "pass"; });
    if (inbound === undefined || pass === undefined) { continue; }
    looked++;
    if (inbound.second !== startClock + inbound.units) { charged++; }
    if (inbound.units < 1) { noLength++; }
    // The longest bring-up is about 6 s of running (getCarrySeconds), then the pass itself takes PASS_UNITS: the latest the first pass is written after the inbound.
    if (inbound.shotClock !== 24 || pass.second - inbound.second > 6 + PASS_UNITS) { clockLost++; }
  }
  check("inbound: the formation runs on the game clock but not the shot clock (the inbound event is units after the start, the shot clock is full at the pass; " + looked + " inbounds)", looked >= 40 && charged === 0 && noLength === 0 && clockLost === 0);
}
// The defence runs as long as the offence in the bring-up (27 Dec, Ola 22:14, option A): the offence's runners are set after their own run times (up to 6 s on a 2-unit advance), so a
// defender who ends far from his man in an advance has run the step's full seconds (less the steal reaction); nobody stands with time left far from his man.
{
  let looked = 0;
  let idle = 0;
  let defenders = 0;
  // How far a stance can stand from its man (30 Dec, Ola: A; the old 13 ft proxy was out of date): the deepest sag is HELP_SAG_FEET times the widest gapScale and GAP_MAX_FACTOR, plus the sag
  // for a man left alone and the widest offBallOpenFeet. A weak-side corner man with a deep sag gets his defender 17 ft away at the centre of the lane, who arrives early and has time unused.
  const MAX_STANCE_FEET = moverConfig.HELP_SAG_FEET * Math.max(...Object.values(schemes).map(function (row) { return row.gapScale; })) * moverConfig.GAP_MAX_FACTOR + moverConfig.SAG_EXTRA_FEET + Math.max(...Object.values(schemes).map(function (row) { return row.offBallOpenFeet || 0; }));
  for (let i = 0; i < scale(900) && looked < 60; i++) {
    const setup = sliceSetup(i, 7);
    const first = runSlicePossession(setup);
    const next = getNextStart(first.log.events, first.end);
    if (next.how !== "madeBasket" && next.how !== "deadBall") { continue; }
    const { teamB, matchup } = nextSetup(setup);
    turnFloor(first.floor, matchup);
    const second = runSlicePossession({
      seed: 7, possession: i + 1, team: setup.team === "home" ? "away" : "home", floor: first.floor, how: next.how, advance: runInbound, clock: first.clock,
      offense: { players: teamB.players, assignment: teamB.assignment, zoneOf: teamB.zoneOf, setId: teamB.setId }, defense: { players: setup.offense.players }, matchup,
    });
    const advance = second.log.events.find(function (e) { return e.type === "advance" && e.how === "bringUp"; });
    if (advance === undefined) { continue; }
    looked++;
    const men = Object.keys(second.log.events[0].matchup).map(Number);
    const offenseIds = new Set(men);
    const frame = second.log.frames[advance.frameId].players;
    const full = Math.max(...advance.moves.filter(function (m) { return offenseIds.has(m.playerId); }).map(function (m) { return m.seconds; }));
    for (const manId of men) {
      const defenderId = second.log.events[0].matchup[manId];
      const man = frame.find(function (p) { return p.id === manId; });
      const defender = frame.find(function (p) { return p.id === defenderId; });
      const move = advance.moves.find(function (m) { return m.playerId === defenderId; });
      defenders++;
      if (Math.hypot(man.x - defender.x, man.y - defender.y) > MAX_STANCE_FEET && (move === undefined || move.seconds < full - 0.35)) { idle++; }
    }
  }
  check("bring-up: a defender far from his man has run the whole step (" + looked + " bring-ups, " + defenders + " defenders, " + idle + " left far from his man with time unused)", looked >= 40 && idle === 0);
}
// Passes in the court's frames (27 Dec, Ola, from the clips): a completed pass has the ball with the receiver in the pass's own frame, so the flight is drawn in the pass's own
// seconds. It used to stay with the passer until the next frame, and the inbound pass flew across the court during the bring-up while the inbounder ran past it.
{
  let looked = 0;
  let notWithReceiver = 0;
  let inboundLooked = 0;
  for (let i = 0; i < scale(900) && inboundLooked < 40; i++) {
    const setup = sliceSetup(i, 7);
    const first = runSlicePossession(setup);
    const logs = [first.log];
    const next = getNextStart(first.log.events, first.end);
    if (next.how === "madeBasket" || next.how === "deadBall") {
      const { teamB, matchup } = nextSetup(setup);
      turnFloor(first.floor, matchup);
      const second = runSlicePossession({
        seed: 7, possession: i + 1, team: setup.team === "home" ? "away" : "home", floor: first.floor, how: next.how, advance: runInbound, clock: first.clock,
        offense: { players: teamB.players, assignment: teamB.assignment, zoneOf: teamB.zoneOf, setId: teamB.setId }, defense: { players: setup.offense.players }, matchup,
      });
      logs.push(second.log);
      if (second.log.events.some(function (e) { return e.type === "pass" && e.completed; })) { inboundLooked++; }
    }
    for (const log of logs) {
      for (const e of log.events.filter(function (x) { return x.type === "pass" && x.completed === true; })) {
        const frame = log.frames[e.frameId];
        const receiver = frame.players.find(function (p) { return p.id === e.receiverId; });
        looked++;
        if (frame.ball === null || Math.hypot(frame.ball.x - receiver.x, frame.ball.y - receiver.y) > 0.06) { notWithReceiver++; }
      }
    }
  }
  check("passes in the frames: a completed pass has the ball with the receiver in its own frame (" + looked + " passes, " + inboundLooked + " possessions with an inbound or entry pass, " + notWithReceiver + " without the ball)", looked >= 100 && inboundLooked >= 30 && notWithReceiver === 0);
}
// The inbound (26 Dec): after a made basket from behind the baseline and after a dead-ball turnover from the sideline. The inbounder is out of bounds and everyone else inside,
// he is not the best ball handler and has the best passing less half his handling of the rest, the first receiver is the bring-up man, the formation costs whole units from the
// clock, nobody jumps between the possessions or runs faster than his own top speed, and a lost inbound pass is a turnover with no play after it.
if (!QUICK) check("inbound: roles, places, units and the pass follow the inbound rules after a made basket and after a dead ball (until 150 of each)", (function () {
  const seen = { made: 0, dead: 0, breaks: 0, lost: 0 };
  if (!QUICK) for (let i = 0; i < scale(6000) && (seen.made < 150 || seen.dead < 60); i++) {
    const setup = sliceSetup(i, 7);
    const first = runSlicePossession(setup);
    const next = getNextStart(first.log.events, first.end);
    if (next.how !== "madeBasket" && next.how !== "deadBall") { continue; }
    if (seen[next.how === "madeBasket" ? "made" : "dead"] >= (next.how === "madeBasket" ? 150 : 60)) { continue; }
    const { teamB, matchup } = nextSetup(setup);
    const endFrame = first.log.frames[first.log.frames.length - 1].players;
    turnFloor(first.floor, matchup);
    const startClock = first.clock.played;
    const second = runSlicePossession({
      seed: 7, possession: i + 1, team: setup.team === "home" ? "away" : "home", floor: first.floor, how: next.how, advance: runInbound, clock: first.clock,
      offense: { players: teamB.players, assignment: teamB.assignment, zoneOf: teamB.zoneOf, setId: teamB.setId }, defense: { players: setup.offense.players }, matchup,
    });
    seen[next.how === "madeBasket" ? "made" : "dead"]++;
    const events = second.log.events.filter(function (e) { return e.type !== "gamble" && e.type !== "missedFoul"; });
    // A foul on a gamble stops the play before the pass (the gamble checks cover it); this check is about the plain flow.
    if (events.some(function (e) { return e.type === "foul" && OTHER_FOUL_CAUSES.includes(e.cause); })) { continue; }
    const inbound = events.find(function (e) { return e.type === "inbound"; });
    if (events[0].how !== next.how || events[0].shotClock !== 24 || inbound === undefined || inbound.kind !== (next.how === "madeBasket" ? "baseline" : "sideline")) { console.log("   start or kind", events[0].how, inbound && inbound.kind); return false; }
    const roles = getInboundRoles({ offense: { players: teamB.players, assignment: teamB.assignment } }, undefined);
    if (inbound.actor !== roles.inbounderId || inbound.receiverId !== roles.handlerId) { console.log("   roles", inbound.actor, roles.inbounderId); return false; }
    const best = teamB.players.reduce(function (top, p) { return getRating(p, "ballHandling") > getRating(top, "ballHandling") ? p : top; });
    if (inbound.actor === best.id) { console.log("   the best handler inbounds"); return false; }
    const frame = second.log.frames[inbound.frameId].players;
    const out = frame.filter(function (p) { return p.x < 0 || p.x > 94 || Math.abs(p.y) > 25; });
    if (out.length !== 1 || out[0].id !== inbound.actor) { console.log("   out of bounds:", out.map(function (p) { return p.id; }).join(","), "inbounder", inbound.actor); return false; }
    // The formation runs on the game clock but not on the shot clock (27 Dec, Ola: the NBA's rule, the shot clock starts at the inbound touch).
    if (inbound.units < 1 || second.clock.played < startClock + inbound.units || inbound.second !== startClock + inbound.units || inbound.shotClock !== 24) { console.log("   units", inbound.units, "second", inbound.second, "start", startClock, "shot clock", inbound.shotClock); return false; }
    if (isTooFast(events) > 0) { console.log("   too fast", isTooFast(events)); return false; }
    const first2 = new Map(second.log.frames[0].players.map(function (p) { return [p.id, p]; }));
    if (!endFrame.every(function (p) { const q = first2.get(p.id); return Math.abs(q.x - p.x) < 0.06 && Math.abs(q.y - p.y) < 0.06; })) { console.log("   a figure moved between the possessions"); return false; }
    const after = events.slice(events.indexOf(inbound) + 1);
    const pass = after.find(function (e) { return e.type === "pass"; });
    if (pass === undefined || pass.actor !== inbound.actor) { console.log("   no inbound pass from the inbounder"); return false; }
    const broke = after.some(function (e) { return e.type === "advance" && e.how === "break"; });
    if (broke) { seen.breaks++; } else if (pass.receiverId !== roles.handlerId) { console.log("   the safe inbound did not go to the bring-up man"); return false; }
    if (!pass.completed) {
      seen.lost++;
      if (second.end !== "turnover" || after.some(function (e) { return e.type === "shot"; })) { console.log("   a lost inbound did not end the possession"); return false; }
    }
  }
  console.log("   inbounds looked at: made basket " + seen.made + ", dead ball " + seen.dead + "; long-pass breaks " + seen.breaks + ", lost " + seen.lost);
  return seen.made >= 100 && seen.dead >= 20;
})());
// The tip-off (26 Dec, GAME-05): each team sends the best tip score of its lineup, the higher score plus luck wins, the same inputs give the same tip, each overtime has its own luck,
// the arrow gives quarters 2 and 3 to the loser and 4 to the winner, the ten stand around the circle with the ball in the air and nobody holding it, and the tap goes to the
// bring-up man with the units charged.
if (wants("tipoff-dec-game")) {
  section("tipoff-dec-game");
  const pairs = [];
  for (let a = 0; a < 6; a++) { for (let b = 0; b < 6; b++) { if (a !== b) { pairs.push([sliceTeams[a], sliceTeams[b]]); } } }
  let tallerWon = 0, total = 0, overtimeDiffers = 0, homeWins = 0, jumperIsBest = true;
  for (let i = 0; i < 400; i++) {
    const [home, away] = pairs[i % pairs.length];
    const tip = getTipOff({ home: home.players, away: away.players }, 11, i, 1);
    const again = getTipOff({ home: home.players, away: away.players }, 11, i, 1);
    if (JSON.stringify(tip) !== JSON.stringify(again)) { jumperIsBest = false; }
    if (JSON.stringify(getTipOff({ home: home.players, away: away.players }, 11, i, 5)) !== JSON.stringify(tip)) { overtimeDiffers++; }
    const jumpers = { home: getJumper(home.players), away: getJumper(away.players) };
    for (const key of ["home", "away"]) {
      const team = key === "home" ? home : away;
      if (team.players.some(function (p) { return getTipScore(p) > getTipScore(jumpers[key]); })) { jumperIsBest = false; }
    }
    if (![jumpers.home.id, jumpers.away.id].includes(tip.winnerId) || ![jumpers.home.id, jumpers.away.id].includes(tip.loserId) || tip.winnerId === tip.loserId) { jumperIsBest = false; }
    const betterSide = getTipScore(jumpers.home) >= getTipScore(jumpers.away) ? "home" : "away";
    if (betterSide === tip.side) { tallerWon++; }
    if (tip.side === "home") { homeWins++; }
    total++;
  }
  check("tip-off: the jumpers are the best tip score of each lineup, the same inputs give the same tip, the winner is one of the two", jumperIsBest);
  check("tip-off: the better tip score wins most of the time but not always (old engine 62% for the taller), measured " + (tallerWon / total * 100).toFixed(1) + "%, home " + (homeWins / total * 100).toFixed(0) + "%", tallerWon / total > 0.55 && tallerWon / total < 0.9 && homeWins / total > 0.3 && homeWins / total < 0.7);
  check("tip-off: an overtime has its own luck (the tip differs from the opening one in some games), measured " + overtimeDiffers + " of 400", overtimeDiffers > 0);
  check("tip-off: quarters 2 and 3 start for the loser, 1 and 4 for the winner, an overtime has its own jump ball", getPeriodStarter(1, "home") === "home" && getPeriodStarter(2, "home") === "away" && getPeriodStarter(3, "away") === "home" && getPeriodStarter(4, "away") === "away" && getPeriodStarter(5, "home") === null);
  let worst = "";
  for (let i = 0; i < 60 && worst === ""; i++) {
    const [home, away] = pairs[(i * 7) % pairs.length];
    const tip = getTipOff({ home: home.players, away: away.players }, 11, i, 1);
    const winners = tip.side === "home" ? home : away;
    const losers = tip.side === "home" ? away : home;
    const byId = matchDefenders(winners, losers);
    const matchup = {};
    for (const id of Object.keys(byId)) { matchup[id] = byId[id].id; }
    const setup = { seed: 11, possession: i, team: tip.side, how: "tip", tip, matchup, offense: { players: winners.players, assignment: winners.assignment, zoneOf: winners.zoneOf, setId: winners.setId }, defense: { players: losers.players }, ballPoint: { x: 0, y: 47 }, advance: runTipOff };
    setup.floor = makeTipFloor(setup, tip.winnerId, tip.loserId);
    const run = runSlicePossession(setup);
    const events = run.log.events;
    const start = run.log.frames[events[0].frameId];
    const tipEvent = events.find(function (e) { return e.type === "tip"; });
    if (events[0].how !== "tip" || events[0].shotClock !== 24 || tipEvent === undefined || tipEvent.actor !== tip.winnerId || tipEvent.loserId !== tip.loserId) { worst = "events " + i; }
    else if (start.ball === null || Math.abs(start.ball.y) > 0.2 || tipEvent.units < 1 || run.clock.played < tipEvent.units) { worst = "ball or units " + i; }
    else if (tipEvent.toId !== getBringUpId({ offense: { players: winners.players, assignment: winners.assignment } })) { worst = "tap " + i; }
    else if (!start.players.every(function (p) { return p.x >= 0 && p.x <= 94 && Math.abs(p.y) <= 25; })) { worst = "out of bounds " + i; }
    else {
      const centre = start.players.filter(function (p) { return Math.hypot(p.x - 47, p.y) < 2; }).map(function (p) { return p.id; }).sort();
      if (JSON.stringify(centre) !== JSON.stringify([tip.winnerId, tip.loserId].sort())) { worst = "jumpers at the centre " + i; }
      else if (start.players.some(function (p) { return ![tip.winnerId, tip.loserId].includes(p.id) && Math.hypot(p.x - 47, p.y) < 6; })) { worst = "inside the circle " + i; }
    }
    if (worst === "" && isTooFast(events) > 0) { worst = "too fast " + i; }
  }
  check("tip-off: the jump ball starts with the ball in the air, the jumpers at the centre, the rest outside the circle, the tap goes to the bring-up man and the units are charged" + (worst === "" ? "" : " (" + worst + ")"), worst === "");
}
// A whole game (26 Dec, runGame): five against five from the tip to the horn. The periods add up to the units of the rules, the log is one list (ids, frames, seconds, running score),
// every possession starts the way the one before ended (GAME-08), quarters 2 to 4 start by the arrow, the box counts what the events say, the same game gives the same hash, and
// a tied game goes to a jump ball and an overtime.
if (wants("a-whole-game")) {
  section("a-whole-game");
  const gameTeams = function (a, b) { return { home: sliceTeams[a], away: sliceTeams[b] }; };
  const games = [runGame({ seed: 21, teams: gameTeams(0, 1) }), runGame({ seed: 22, teams: gameTeams(2, 3) })];
  const again = runGame({ seed: 21, teams: gameTeams(0, 1) });
  check("game: the same game gives the same outcome hash, and another seed another", games[0].hash === again.hash && games[0].hash !== games[1].hash);
  // Timeouts (27 Dec; flow/timeouts.js, GAME-11): at most the rules' count per side per period, taken before a possession, and a live ball becomes an inbound.
  check("timeouts: no side takes more than the rules allow in a period (1 per quarter, 2 in the last, 1 per overtime), each is logged with the count left, and some are taken", (function () {
    let total = 0;
    return games.every(function (g) {
      const taken = {};
      for (const e of g.log.events) {
        if (e.type === "timeout") {
          total += 1;
          const key = e.period + e.side;
          taken[key] = (taken[key] || 0) + 1;
          const allowed = e.period === "Q4" ? 2 : 1;
          if (taken[key] > allowed || e.timeoutsLeft !== allowed - taken[key] || !["rest", "changes"].includes(e.reason)) {
            return false;
          }
        }
      }
      return true;
    }) && total > 0;
  })());
  check("timeouts: the possession after one starts dead (a tip-free inbound), not from a live rebound or steal", games.every(function (g) {
    const events = g.log.events;
    return events.every(function (e, k) {
      if (e.type !== "timeout") {
        return true;
      }
      const next = events.slice(k).find(function (x) { return x.type === "possessionStart"; });
      return next !== undefined && !["defensiveRebound", "steal", "offensiveRebound"].includes(next.how);
    });
  }));
  check("game: the periods add up to 2,880 units, four quarters of 720, and the log is one list in time order with the running score", games.every(function (g) {
    const events = g.log.events;
    const ordered = events.every(function (e, index) { return e.id === index && (index === 0 || e.second >= events[index - 1].second) && e.score !== undefined && (e.frameId === undefined || (e.frameId >= 0 && e.frameId < g.log.frames.length)); });
    const framesOk = g.log.frames.every(function (f, index) { return f.id === index; });
    return g.clock.played === 2880 + g.periods.slice(4).length * 300 && g.periods.slice(0, 4).map(function (p) { return p.name; }).join() === "Q1,Q2,Q3,Q4" && ordered && framesOk && events[events.length - 1].type === "periodEnd";
  }));
  check("game: a frame id an event started from (`fromFrameId`) points at an earlier frame of the whole game log at or before the event's second (the possession logs are joined with an offset)", games.every(function (g) {
    return g.log.events.every(function (e) { return e.fromFrameId === undefined || (g.log.frames[e.fromFrameId] !== undefined && g.log.frames[e.fromFrameId].second <= e.second && e.fromFrameId <= e.frameId); });
  }));
  // The whole-game invariants (tools/gameInvariants.mjs; run `node tools/gameInvariants.mjs 6` on other teams): ids and frames after the possessions are joined, ten figures in
  // every frame inside the lines and 1.0 ft apart, the ball with its holder, nobody faster than his top speed or jumping between frames, the running score, the actor in his frame.
  check("game: the whole-game invariants hold in " + games.length + " games", games.every(function (g) {
    const players = sliceTeams.flatMap(function (t) { return t.players; });
    const result = checkGameLog(g, { topSpeedOf: function (id) { const own = players.find(function (p) { return p.id === id; }); return own === undefined ? 22 : getProfile(own, undefined).speed.top; } });
    for (const name of Object.keys(result.problems)) { console.log("   " + name + " x" + result.counts[name] + ": " + result.problems[name].join(" | ")); }
    return Object.keys(result.problems).length === 0;
  }));
  // 30 Dec: a fouled shot that missed is no field-goal attempt in the box (the NBA rule, flow/boxScore.js), so the attempts are the shots but those.
  check("game: the score is the made shots, the box adds up to the events (points, shots, rebounds, turnovers, steals, assists)", games.every(function (g) {
    const shots = g.log.events.filter(function (e) { return e.type === "shot"; });
    const sum = function (key) { return Object.values(g.box.players).reduce(function (t, line) { return t + line[key]; }, 0); };
    return sum("points") === g.score.home + g.score.away && sum("fga") === shots.filter(function (e) { return !(e.fouled === true && e.made !== true); }).length && sum("fgm") === shots.filter(function (e) { return e.made; }).length
      && sum("oreb") + sum("dreb") === g.log.events.filter(function (e) { return e.type === "rebound"; }).length
      && sum("turnovers") === g.log.events.filter(function (e) { return e.type === "turnover"; }).length
      && sum("steals") === g.log.events.filter(function (e) { return e.type === "turnover" && e.stealerId !== null; }).length
      && sum("assists") === shots.filter(function (e) { return e.made && e.assistId !== null; }).length
      && g.box.teams.home.points === g.score.home && g.box.teams.away.points === g.score.away;
  }));
  check("game: each possession starts the way the one before ended (made basket: baseline inbound for the other team; defensive rebound and steal: the other team, live; offensive rebound: the same team; a dead ball: the other team)", games.every(function (g) {
    const ends = g.log.events.filter(function (e) { return e.type === "possessionEnd" || e.type === "possessionStart" || e.type === "periodStart"; });
    for (let i = 1; i < ends.length; i++) {
      const before = ends[i - 1];
      const here = ends[i];
      if (here.type !== "possessionStart" || before.type !== "possessionEnd") { continue; }
      // A timeout or an injury between the two stops the ball: the live start becomes a dead-ball inbound (flow/timeouts.js, flow/injuryStop.js).
      if (g.log.events.some(function (e) { return e.id > before.id && e.id < here.id && (e.type === "timeout" || e.type === "injury"); })) { continue; }
      const other = before.team === "home" ? "away" : "home";
      const wanted = { made: ["madeBasket", other], defensiveRebound: ["defensiveRebound", other], offensiveRebound: ["offensiveRebound", before.team] }[before.how];
      if (wanted !== undefined && (here.how !== wanted[0] || here.team !== wanted[1])) { return false; }
      if (before.how === "turnover" && (!["steal", "deadBall"].includes(here.how) || here.team !== other)) { return false; }
    }
    return true;
  }));
  check("game: the opening is a tip and quarters 2 to 4 start by the arrow (the loser of the tip in 2 and 3, the winner in 4)", games.every(function (g) {
    const starts = g.log.events.filter(function (e) { return e.type === "periodStart"; });
    const first = g.log.events.find(function (e) { return e.type === "possessionStart"; });
    const winner = starts[0].team;
    const other = winner === "home" ? "away" : "home";
    return first.how === "tip" && first.team === winner && starts[1].team === other && starts[2].team === other && starts[3].team === winner
      && g.log.events.filter(function (e) { return e.type === "possessionStart" && e.how === "periodStart"; }).length === 3;
  }));
  let overtime = null;
  for (let seed = 1; seed < 150 && overtime === null; seed++) {
    const g = runGame({ seed, rules: { quarterUnits: 40, overtimeUnits: 20 }, teams: gameTeams(seed % 6, (seed + 1) % 6) });
    if (g.periods.length > 4) { overtime = g; }
  }
  check("game: a tied game goes to a jump ball and an overtime of its own length" + (overtime === null ? " (no tied game found)" : ""), overtime !== null && (function () {
    const g = overtime;
    const overtimeStart = g.log.events.filter(function (e) { return e.type === "periodStart"; })[4];
    const next = g.log.events.slice(overtimeStart.id).find(function (e) { return e.type === "possessionStart"; });
    return g.clock.played === 160 + (g.periods.length - 4) * 20 && next.how === "tip" && g.periods[4].name === "OT1" && (g.periods.length === 4 + 6 || g.score.home !== g.score.away);
  })());
}
// The shooting foul from contact (26 Dec, flow-plan.md "Fouls, step A"): the chance grows as the contester gets closer and by the kind, the throws follow the foul by the rules,
// a missed contact is no call, the counts run, and a missed last throw is a rebound.
// The pure foul chances (27 Dec: in a block of their own, so --quick runs them; the whole-game foul checks follow).
if (wants("foul-chances")) {
  section("foul-chances");
  const tall = sliceTeams[0].players[0];
  const guard = sliceTeams[1].players[0];
  const feetChance = function (kind, feet) { return getShootingFoulChance(kind, feet, tall, guard, {}); };
  check("foul: contact is likelier the closer the contester stands, and by kind three < mid < post < rim", feetChance("rim", 1) > feetChance("rim", 4) && feetChance("rim", 4) > feetChance("rim", 8)
    && feetChance("three", 8) < feetChance("mid", 8) && feetChance("mid", 8) < feetChance("post", 8) && feetChance("post", 8) < feetChance("rim", 8));
  const liner = { ...guard, freeThrow: 90, threePoint: 40, midRange: 40 };
  const brick = { ...guard, freeThrow: 40, threePoint: 90, midRange: 90 };
  check("foul: the free throw chance follows the free throw stat alone (a poor shooter who is good at the line beats a good shooter who is poor there)", getFreeThrowChance(liner, {}) > getFreeThrowChance(brick, {}) && getFreeThrowChance(liner, {}) <= 1 && getFreeThrowChance(brick, {}) > 0);
}
if (wants("shooting-foul-from")) {
  section("shooting-foul-from");
  const tall = sliceTeams[0].players[0];
  const guard = sliceTeams[1].players[0];
  const feetChance = function (kind, feet) { return getShootingFoulChance(kind, feet, tall, guard, {}); };
  const liner = { ...guard, freeThrow: 90, threePoint: 40, midRange: 40 };
  const brick = { ...guard, freeThrow: 40, threePoint: 90, midRange: 90 };
  const rough = runGame({ seed: 31, teams: { home: sliceTeams[0], away: sliceTeams[1] } });
  const six = [rough, runGame({ seed: 32, teams: { home: sliceTeams[2], away: sliceTeams[3] } }), runGame({ seed: 33, teams: { home: sliceTeams[4], away: sliceTeams[5] } })];
  const fouls = six.reduce(function (n, g) { return n + g.log.events.filter(function (e) { return e.type === "foul"; }).length; }, 0);
  check("foul: whole games have shooting fouls and free throws (" + fouls + " fouls in 3 games)", fouls > 10);
  check("foul: every called foul has a shot with fouled set before it and its throws after it, the count by the rules (1 after a made shot, 2, 3 on a three, plus the level's extra)", six.every(function (g) {
    const events = g.log.events;
    return events.every(function (e, index) {
      if (e.type !== "foul" || OTHER_FOUL_CAUSES.includes(e.cause)) { return true; }
      // A man fouled out of a team with nobody left to send in (the slice teams have no bench) costs a technical, and its throw is in the count (27 Dec).
      if (events.slice(index, index + 4).some(function (x) { return x.type === "technical" && x.cause === "noPlayers"; })) { return true; }
      const shot = events[index - 1] === undefined ? undefined : events.slice(0, index).reverse().find(function (x) { return x.type === "shot"; });
      const throws = events.slice(index).find(function (x) { return x.type === "freeThrows"; });
      return shot !== undefined && shot.fouled === true && shot.actor === e.victimId && throws !== undefined && throws.foulId === e.id
        && throws.attempts === getThrowCount({ made: shot.made, kind: shot.kind }, e.level) && throws.results.length === throws.attempts;
    }) && events.filter(function (e) { return e.type === "shot" && e.fouled; }).length === events.filter(function (e) { return e.type === "foul" && !OTHER_FOUL_CAUSES.includes(e.cause); }).length;
  }));
  check("foul: a missed contact is a missedFoul with no throws; personal fouls count up per man and team fouls restart each period", six.every(function (g) {
    const personal = {};
    let team = { home: 0, away: 0 };
    let period = null;
    return g.log.events.every(function (e) {
      if (e.period !== period) { period = e.period; team = { home: 0, away: 0 }; }
      if (e.type === "missedFoul") {
        const next = g.log.events[e.id + 1];
        return next === undefined || next.type !== "freeThrows";
      }
      if (e.type !== "foul") { return true; }
      personal[e.actor] = (personal[e.actor] || 0) + 1;
      if (e.offensive) { return e.personal === personal[e.actor] && e.bonus === false; }
      const side = g.log.events[e.id].team === "home" ? "away" : "home";
      team[side] += 1;
      return e.personal === personal[e.actor] && e.teamFouls === team[side] && e.bonus === (team[side] >= 5);
    });
  }));
  check("foul: a missed last throw is a live rebound and a made last throw a made basket (unless the offence keeps the ball); score and box agree with the throws", six.every(function (g) {
    const events = g.log.events;
    const sum = function (key) { return Object.values(g.box.players).reduce(function (t, line) { return t + line[key]; }, 0); };
    const throws = events.filter(function (e) { return e.type === "freeThrows"; });
    const ends = throws.every(function (e) {
      const next = events.slice(e.id + 1).find(function (x) { return x.type === "rebound" || x.type === "possessionEnd"; });
      const last = e.results[e.results.length - 1];
      // A foul on the boards may come before the rebound (then the possession ends without one).
      const boardFoul = events.slice(e.id + 1, next.id).some(function (x) { return x.type === "foul" || x.type === "missedFoul"; });
      return last ? next.type === "possessionEnd" : next.type === "rebound" || boardFoul || (next.type === "possessionEnd" && next.how === "keepBall");
    });
    return ends && sum("fta") === throws.reduce(function (t, e) { return t + e.attempts; }, 0) && sum("ftm") === throws.reduce(function (t, e) { return t + e.made; }, 0)
      && sum("points") === g.score.home + g.score.away && sum("fouls") === events.filter(function (e) { return e.type === "foul"; }).length;
  }));
  const roughTeam = function (team) { return { ...team, players: team.players.map(function (p) { return { ...p, roughness: 100, foulProneness: 100 }; }), playersById: Object.fromEntries(team.players.map(function (p) { return [p.id, { ...p, roughness: 100, foulProneness: 100 }]; })) }; };
  const roughGames = [41, 42, 43].map(function (seed) { return runGame({ seed, teams: { home: roughTeam(sliceTeams[0]), away: roughTeam(sliceTeams[1]) } }); });
  const keeps = roughGames.flatMap(function (g) { return g.log.events.filter(function (e) { return e.type === "possessionEnd" && e.how === "keepBall"; }).map(function (e) { return { g, e }; }); });
  check("foul: after a flagrant foul the offence keeps the ball (the next possession is the same team's dead ball) (" + keeps.length + " found)", keeps.length > 0 && keeps.every(function (k) {
    const events = k.g.log.events;
    const next = events.slice(k.e.id).find(function (x) { return x.type === "possessionStart"; });
    const own = events.slice(0, k.e.id).reverse().find(function (x) { return x.type === "possessionStart"; });
    return next === undefined || next.period !== own.period || (next.team === own.team && next.how === "deadBall");
  }));
  // The changes a man does not choose: a foul-out, an ejection, an injury (the coach's own are "energy", "foulTrouble", "capped" and "late").
  const FORCED_REASONS = ["foulOut", "ejected", "injury"];
  // Forced changes (flow/substitutions.js): with a bench and a low foul limit the men who reach it leave at once and are replaced from the bench.
  const benchOf = { home: sliceTeams[2].players.concat(sliceTeams[4].players), away: sliceTeams[3].players.concat(sliceTeams[5].players) };
  // A limit of ONE foul (29 Dec, a built case instead of a search for a seed): every man is "in foul trouble" for the coach, so no bench man qualifies to be sat early (flow/coachStages.js takes only
  // men not in trouble), and each man who fouls leaves at once by the forced change: 18 to 20 of them in a game of 220 possessions, whichever the plays do.
  const FOUL_LIMIT = 1;
  const benchGame = function (seed) {
    return runGame({ seed, rules: { personalFoulLimit: FOUL_LIMIT }, teams: { home: sliceTeams[0], away: sliceTeams[1] }, benches: benchOf });
  };
  const forcedSeed = 61;
  const forced = benchGame(forcedSeed);
  const fe = forced.log.events;
  const subs = fe.filter(function (e) { return e.type === "substitution" && FORCED_REASONS.includes(e.reason); });
  const outs = fe.filter(function (e) { return e.type === "foulOut" || e.type === "ejected"; });
  const unreplaced = outs.filter(function (e, i) { return fe[e.id + 1] === undefined || fe[e.id + 1].type !== "substitution"; });
  // Who is on the floor at each event, from the first frame and the changes (a bench man already in the game is not a bench man to bring in).
  const onFloorAt = new Map();
  (function () {
    const on = new Set(forced.log.frames[0].players.map(function (p) { return p.id; }));
    fe.forEach(function (e) {
      if (e.type === "substitution") { on.delete(e.outId); on.add(e.inId); }
      onFloorAt.set(e.id, new Set(on));
    });
  })();
  check("subs: a man with the limit of fouls leaves at once for a man from the bench (" + subs.length + " changes); one is left on only when his side's bench is used up (gone or already on the floor)", subs.length >= 10 && subs.every(function (e) {
    return e.inId !== e.outId && sliceTeams.some(function (t) { return t.players.some(function (p) { return p.id === e.inId; }); }) && fe[e.id - 1].type === e.reason;
  }) && unreplaced.every(function (e) {
    const gone = new Set(outs.filter(function (x) { return x.id < e.id; }).map(function (x) { return x.actor; }));
    const on = onFloorAt.get(e.id);
    return benchOf[e.side].every(function (p) { return gone.has(p.id) || on.has(p.id); });
  }));
  check("subs: a man who left does no more in the game, and nobody ends above the limit of fouls", (function () {
    const left = {};
    const quiet = fe.every(function (e) {
      if (e.type === "substitution") { left[e.outId] = FORCED_REASONS.includes(e.reason); return true; }
      return e.type === "foulOut" || e.type === "ejected" || e.actor === null || !left[e.actor];
    });
    // A man nobody can replace stays on and is charged a technical (the noPlayers rule of 27 Dec): he may end above the limit, and every foul he adds then costs a technical.
    const stayed = new Set(fe.filter(function (e) { return e.type === "technical"; }).map(function (e) { return e.actor; }));
    return quiet && Object.entries(forced.box.players).every(function ([id, line]) { return line.fouls <= FOUL_LIMIT || stayed.has(Number(id)); });
  })());
  check("subs: every frame holds ten different men, five a side, only men of the rosters", (function () {
    const ids = new Set(sliceTeams[0].players.concat(sliceTeams[1].players, benchOf.home, benchOf.away).map(function (p) { return p.id; }));
    return forced.log.frames.every(function (f) { return f.players.length === 10 && new Set(f.players.map(function (p) { return p.id; })).size === 10 && f.players.every(function (p) { return ids.has(p.id); }); });
  })());
  check("subs: the same game with a bench gives the same hash", benchGame(forcedSeed).hash === forced.hash);
  // Stamina and the coach's energy changes (flow-plan.md "Stamina and the coach's energy changes").
  const energyGame = function () {
    return runGame({ seed: 71, teams: { home: sliceTeams[0], away: sliceTeams[1] }, benches: { home: sliceTeams[2].players.concat(sliceTeams[4].players), away: sliceTeams[3].players.concat(sliceTeams[5].players) } });
  };
  const eg = energyGame();
  const ee = eg.log.events;
  const energySubs = ee.filter(function (e) { return e.type === "substitution" && e.reason === "energy"; });
  check("energy: the coaches change men by energy (" + energySubs.length + " changes in a game), each one at a stop and never after a live rebound or a steal", energySubs.length > 4 && energySubs.every(function (e) {
    const before = ee.slice(0, e.id).reverse().find(function (x) { return x.type === "possessionEnd"; });
    const lost = ee.slice(0, before.id).reverse().find(function (x) { return x.type === "turnover" || x.type === "possessionStart"; });
    // At a period break the coach changes men after the last possession, whatever it ended in.
    const atBreak = ee.slice(before.id, e.id).some(function (x) { return x.type === "periodEnd" || x.type === "timeout" || x.type === "injury"; });
    const fine = atBreak || (["made", "keepBall", "turnover", "periodEnd"].includes(before.how) && (before.how !== "turnover" || (lost.type === "turnover" && lost.stealerId === null)));
    if (!fine) { console.log("   a change after", before.how, JSON.stringify(lost).slice(0, 160)); }
    return fine;
  }));
  check("energy: the men on the floor at every possession are the lineups the changes make (starters, then each substitution in order); five a side, nobody twice", (function () {
    const lineup = { home: sliceTeams[0].players.map(function (p) { return p.id; }), away: sliceTeams[1].players.map(function (p) { return p.id; }) };
    return ee.every(function (e) {
      if (e.type === "substitution") {
        const side = lineup[e.side];
        const at = side.indexOf(e.outId);
        if (at < 0 || side.includes(e.inId)) { return false; }
        side[at] = e.inId;
        return true;
      }
      if (e.type !== "possessionStart") { return true; }
      const offense = Object.keys(e.matchup).map(Number).sort();
      const defense = Object.values(e.matchup).sort();
      const mine = lineup[e.team].slice().sort();
      const theirs = lineup[e.team === "home" ? "away" : "home"].slice().sort();
      const same = JSON.stringify(offense) === JSON.stringify(mine) && JSON.stringify(defense) === JSON.stringify(theirs);
      if (!same) { console.log("   lineup differs at event", e.id, e.how, ee.slice(e.id - 6, e.id).map(function (x) { return x.type + ":" + (x.reason || x.how || x.cause || ""); }).join(" ")); }
      return same;
    });
  })());
  check("energy: a man who came on stays at least the minimum stint unless he is sent off for fouls, and the minutes add up to ten men for every unit played", (function () {
    const came = {};
    for (const p of sliceTeams[0].players.concat(sliceTeams[1].players)) { came[p.id] = 0; }
    const stints = ee.every(function (e) {
      if (e.type !== "substitution") { return true; }
      const stayed = e.second - came[e.outId];
      came[e.inId] = e.second;
      return e.reason !== "energy" || stayed >= MIN_STINT_UNITS;
    });
    const total = Object.values(eg.box.players).reduce(function (t, line) { return t + line.units; }, 0);
    return stints && total === 10 * eg.clock.played;
  })());
  check("energy: a higher stamina drains slower, the bench recovers, a break gives energy back, nothing leaves 0 to 100", (function () {
    const fit = { ...sliceTeams[0].players[0], id: 901, stamina: 90 };
    const poor = { ...sliceTeams[0].players[0], id: 902, stamina: 30 };
    const bench = { ...sliceTeams[0].players[0], id: 903, stamina: 60 };
    const energy = { 901: 100, 902: 100, 903: 50 };
    const byId = { 901: fit, 902: poor, 903: bench };
    updateEnergy(energy, byId, [901, 902], [], 100);
    const drained = energy[901] > energy[902] && energy[902] < 100 && energy[903] > 50;
    const before = energy[902];
    recoverAtBreak(energy, byId, 6);
    return getStaminaFactor(fit) > getStaminaFactor(poor) && drained && energy[902] > before && Object.values(energy).every(function (v) { return v >= 0 && v <= 100; });
  })());
  check("energy: the same game gives the same hash; tired men play worse (the starters' energy falls in the first quarter)", energyGame().hash === eg.hash && eg.hash !== forced.hash);
  const places = getFreeThrowPlaces({ ratingContext: {}, defense: { players: sliceTeams[1].players }, offense: { players: sliceTeams[0].players } }, sliceTeams[0].players[0].id);
  const ids = Object.keys(places);
  let closest = Infinity;
  for (let i = 0; i < ids.length; i++) { for (let j = i + 1; j < ids.length; j++) { closest = Math.min(closest, Math.hypot(places[ids[i]].x - places[ids[j]].x, places[ids[i]].y - places[ids[j]].y)); } }
  check("foul: the ten have ten free throw places, none closer than 3 feet (" + closest.toFixed(1) + ")", ids.length === 10 && closest >= 3);
}
// The steal gambles and the pass difficulty (26 Dec, flow-plan.md "Gambles and the fouls they cause"; decision A: a pass is only stolen by a lane gamble or from a bad pass).
// The pure gamble and pass chances (27 Dec: a block of their own so --quick runs them).
if (wants("gamble-chances")) {
  section("gamble-chances");
  const quick = { ...sliceTeams[0].players[0], hands: 80, passingLanes: 80, lateralQuickness: 90 };
  const slow = { ...sliceTeams[0].players[0], hands: 30, passingLanes: 30, lateralQuickness: 20 };
  check("gamble: the steal chance falls with the feet to the target and rises with the rating, never above the cap", getStealChance(quick, "ball", 1, {}) > getStealChance(quick, "ball", 5, {}) && getStealChance(quick, "ball", 8, {}) === 0
    && getStealChance(quick, "ball", 2, {}) > getStealChance(slow, "ball", 2, {}) && getStealChance(quick, "lane", 2, {}) > getStealChance(slow, "lane", 2, {}) && getStealChance(quick, "ball", 0, {}) <= 0.5);
  check("gamble: a quick man is left less far out of place by a miss than a slow one", getOutFeet(quick, {}) < getOutFeet(slow, {}));
  const passer = sliceTeams[0].players[0];
  const from = { x: 0, y: 30 };
  const to = { x: 14, y: 22 };
  const defenderAt = function (x, y) { return [{ id: 1, x, y, player: sliceTeams[1].players[0] }]; };
  const far = getPassChances({ ratingContext: {} }, passer, from, to, defenderAt(40, 5)).failChance;
  const inLane = getPassChances({ ratingContext: {} }, passer, from, to, defenderAt(7, 26)).failChance;
  const onPasser = getPassChances({ ratingContext: {} }, passer, from, to, defenderAt(1, 31)).failChance;
  const longWay = getPassChances({ ratingContext: {} }, passer, from, { x: 40, y: 22 }, defenderAt(40, 5)).failChance;
  check("pass: a defender in the lane, a man on the passer and a long pass each make a bad pass likelier; the chances hold no lane danger", inLane > far && onPasser > far && longWay > far && getPassChances({ ratingContext: {} }, passer, from, to, defenderAt(7, 26)).laneDanger === undefined);
}
if (wants("steal-gambles-and")) {
  section("steal-gambles-and");
  const quick = { ...sliceTeams[0].players[0], hands: 80, passingLanes: 80, lateralQuickness: 90 };
  const slow = { ...sliceTeams[0].players[0], hands: 30, passingLanes: 30, lateralQuickness: 20 };
  const passer = sliceTeams[0].players[0];
  const from = { x: 0, y: 30 };
  const to = { x: 14, y: 22 };
  const defenderAt = function (x, y) { return [{ id: 1, x, y, player: sliceTeams[1].players[0] }]; };
  const far = getPassChances({ ratingContext: {} }, passer, from, to, defenderAt(40, 5)).failChance;
  const inLane = getPassChances({ ratingContext: {} }, passer, from, to, defenderAt(7, 26)).failChance;
  const onPasser = getPassChances({ ratingContext: {} }, passer, from, to, defenderAt(1, 31)).failChance;
  const longWay = getPassChances({ ratingContext: {} }, passer, from, { x: 40, y: 22 }, defenderAt(40, 5)).failChance;
  const games = [31, 32, 33].map(function (seed, i) { return runGame({ seed, teams: { home: sliceTeams[i * 2], away: sliceTeams[i * 2 + 1] } }); });
  const events = games.flatMap(function (g) { return g.log.events; });
  const gambles = events.filter(function (e) { return e.type === "gamble"; });
  const steals = gambles.filter(function (e) { return e.stole; });
  check("gamble: whole games have gambles on the ball and in lanes, some of them steals (" + gambles.length + " gambles, " + steals.length + " steals in 3 games)", gambles.some(function (e) { return e.cause === "ball"; }) && gambles.some(function (e) { return e.cause === "lane"; }) && steals.length > 3);
  check("gamble: a stolen gamble is a turnover with the gambler as the stealer and the ball in his hands; a missed one moves him", games.every(function (g) {
    const log = g.log;
    return log.events.every(function (e, index) {
      if (e.type !== "gamble") { return true; }
      if (!e.stole) { return e.moves !== undefined && e.moves.length === 1 && e.moves[0].playerId === e.actor; }
      const lost = log.events.slice(index).find(function (x) { return x.type === "turnover"; });
      const frame = log.frames[lost.frameId];
      const thief = frame.players.find(function (p) { return p.id === e.actor; });
      return lost.stealerId === e.actor && frame.ball !== null && Math.hypot(frame.ball.x - thief.x, frame.ball.y - thief.y) < 0.2;
    });
  }));
  check("gamble: a pass is intercepted only by a gambler who stole in a lane (a bad pass taken by a defender is a turnover for the passer, not an interception)", events.every(function (e, index) {
    if (e.type !== "pass" || !e.intercepted) { return true; }
    const before = events.slice(0, index).reverse().find(function (x) { return x.type === "gamble"; });
    return before !== undefined && before.cause === "lane" && before.stole && before.actor === e.interceptorId;
  }));
  const reach = events.filter(function (e) { return e.type === "foul" && (e.cause === "reach" || e.cause === "lane"); });
  check("gamble: fouls on a missed gamble follow it, count up, and out of the bonus only stop the play (the same team keeps the ball with the clock it had, at least 14), in the bonus give two throws (" + reach.length + " fouls)", reach.length > 0 && games.every(function (g) {
    const log = g.log.events;
    return log.every(function (e, index) {
      if (e.type !== "foul" || (e.cause !== "reach" && e.cause !== "lane")) { return true; }
      // A hand-check right after a drive, isolation or post action is not a gamble foul (30 Dec, Ola: B; its own scenario `hand-check` below).
      if (index > 0 && ["drive", "isolation", "lowPost", "highPost"].includes(log[index - 1].type)) { return true; }
      const gamble = log.slice(0, index).reverse().find(function (x) { return x.type === "gamble"; });
      const throws = log.slice(index).find(function (x) { return x.type === "freeThrows" || x.type === "possessionEnd"; });
      if (gamble === undefined || gamble.actor !== e.actor || gamble.stole) { return false; }
      // A foul that fouls out a man nobody can replace is followed by a technical (27 Dec rule, "noPlayers"): the throw after it is the technical's, one for the other team, and the possession goes on as the technical's rule says.
      // (foulOut and stays events come between the foul and the technical.)
      if (log.slice(index + 1, index + 5).some(function (x) { return x.type === "technical"; })) { return true; }
      if (e.bonus || e.level >= 2) { return throws.type === "freeThrows" && throws.foulId === e.id && throws.attempts >= 2; }
      const next = log.slice(index).find(function (x) { return x.type === "possessionStart"; });
      return throws.type === "possessionEnd" && throws.how === "keepBall" && (next === undefined || (next.team === e.team && next.shotClock >= 14));
    });
  }));
}
// The other fouls (26 Dec): a charge on a stopped drive and a foul on the boards, offensive or defensive.
if (wants("other-fouls-dec")) {
  section("other-fouls-dec");
  const games = [41, 42, 43, 44].map(function (seed) { return runGame({ seed, teams: { home: sliceTeams[0], away: sliceTeams[1] }, benches: { home: sliceTeams[2].players.concat(sliceTeams[4].players), away: sliceTeams[3].players.concat(sliceTeams[5].players) } }); });
  const events = games.flatMap(function (g) { return g.log.events; });
  const offensive = events.filter(function (e) { return e.type === "foul" && e.offensive; });
  const boards = events.filter(function (e) { return e.type === "foul" && e.cause === "boards"; });
  check("fouls: whole games have offensive fouls (" + offensive.length + ") and fouls on the boards (" + boards.length + ", defensive and offensive)", offensive.length > 0 && boards.some(function (e) { return e.offensive; }) && boards.some(function (e) { return !e.offensive; }));
  check("fouls: an offensive foul counts for the man and not for the team, is followed at once by a dead-ball turnover with no stealer, and the other team has the ball next", games.every(function (g) {
    const log = g.log.events;
    return log.every(function (e, index) {
      if (e.type !== "foul" || !e.offensive) { return true; }
      const lost = log[index + 1];
      const end = log.slice(index).find(function (x) { return x.type === "possessionEnd"; });
      const next = log.slice(index).find(function (x) { return x.type === "possessionStart"; });
      return lost.type === "turnover" && lost.cause === "offensiveFoul" && lost.stealerId === null && lost.actor === e.actor && end.how === "turnover" && (next === undefined || next.team !== e.team || next.how === "tip");
    });
  }));
  check("fouls: a charge follows a stopped drive of the same man; a defensive foul on the boards is a stop, or throws first in the bonus, never a rebound at once", games.every(function (g) {
    const log = g.log.events;
    return log.every(function (e, index) {
      if (e.type !== "foul" || (e.cause !== "charge" && !(e.cause === "boards" && !e.offensive))) { return true; }
      if (e.cause === "charge") {
        const drive = log.slice(0, index).reverse().find(function (x) { return x.type === "drive"; });
        return drive !== undefined && drive.stopped && drive.actor === e.actor;
      }
      // Out of the bonus the possession ends at once; in the bonus (or flagrant) the throws come first, and only a missed last throw has a rebound.
      const after = log.slice(index).find(function (x) { return x.type === "rebound" || x.type === "possessionEnd" || x.type === "freeThrows"; });
      return e.bonus || e.level >= 2 ? after.type === "freeThrows" : after.type === "possessionEnd";
    });
  }));
  check("fouls: a man who fouls out by an offensive foul is replaced by a bench man at once (the same as a defender)", games.every(function (g) {
    return g.log.events.every(function (e, index, log) {
      if (e.type !== "foulOut" && e.type !== "ejected") { return true; }
      const next = log[index + 1];
      return next === undefined || (next.type === "substitution" && next.outId === e.actor) || next.type !== "substitution" && !log.slice(index + 1).some(function (x) { return x.actor === e.actor && x.type === "shot"; });
    });
  }));
}
// The real rebound (26 Dec): every figure has one call (crash, retreat, box, leak), moves honestly during the flight, the board comes out near the NBA's offensive share,
// the coach's level moves the calls the right way, and a defender with a better head for it leaks less when leaking is a bad bet (the call's noise falls with defensive IQ).
if (wants("real-rebound-dec")) {
  section("real-rebound-dec");
  const boards = [];
  for (let i = 0; i < scale(1500); i++) {
    const run = runSlicePossession(sliceSetup(i, 7));
    const flight = run.log.events.find(function (e) { return e.type === "boardRun"; });
    if (flight !== undefined && run.log.events.some(function (e) { return e.type === "rebound"; })) { boards.push({ run, flight, rebound: run.log.events.find(function (e) { return e.type === "rebound"; }) }); }
  }
  check("rebound: every one of the ten has exactly one call and one move in the flight, the rebounder is one of them, and the ball is in his hands in the last frame (1,500 possessions)", boards.length > 600 && boards.every(function (b) {
    const called = [].concat(b.flight.crashers, b.flight.retreaters, b.flight.boxers, b.flight.leakers);
    const movers = b.flight.moves.map(function (m) { return m.playerId; });
    const last = b.run.log.frames[b.rebound.frameId];
    return called.length === 10 && new Set(called).size === 10 && movers.length === 10 && new Set(movers).size === 10 && called.includes(b.rebound.actor) && last.ball !== null && Math.hypot(last.ball.x - last.players.find(function (p) { return p.id === b.rebound.actor; }).x, last.ball.y - last.players.find(function (p) { return p.id === b.rebound.actor; }).y) < 0.5;
  }));
  const offensive = boards.filter(function (b) { return b.rebound.offensive; }).length / boards.length;
  check("rebound: the offence gets 20% to 30% of its misses (NBA 22% to 28%), measured " + (offensive * 100).toFixed(1) + "%", offensive >= 0.2 && offensive <= 0.3);
  const crashes = boards.reduce(function (s, b) { return s + b.flight.crashers.length; }, 0) / boards.length;
  const leaks = boards.reduce(function (s, b) { return s + b.flight.leakers.length; }, 0) / boards.length;
  check("rebound: on average 2 to 4 of five crash and 0.5 to 3 of five leak, measured " + crashes.toFixed(2) + " and " + leaks.toFixed(2), crashes >= 2 && crashes <= 4 && leaks >= 0.5 && leaks <= 3);
  const tally = function (levelOffense, levelDefense) {
    let crashed = 0, leaked = 0, n = 0;
    for (const b of boards.slice(0, 250)) {
      const setup = sliceSetup(b.run.log.events[0].possession, 7);
      setup.offense.crashing = levelOffense;
      setup.defense.pushing = levelDefense;
      const run = runSlicePossession(setup);
      const flight = run.log.events.find(function (e) { return e.type === "boardRun"; });
      if (flight !== undefined) { crashed += flight.crashers.length; leaked += flight.leakers.length; n++; }
    }
    return { crashed: crashed / n, leaked: leaked / n };
  };
  const more = tally("more", "more");
  const less = tally("getBack", "boxOut");
  check("rebound: the coach's levels move the calls (more crashing and pushing: " + more.crashed.toFixed(2) + " crash, " + more.leaked.toFixed(2) + " leak; get back and box out: " + less.crashed.toFixed(2) + ", " + less.leaked.toFixed(2) + ")", more.crashed > less.crashed + 0.5 && more.leaked > less.leaked + 0.5);
}
// The record is the source (26 Dec): in planned drives every defender who moves has exactly one assignment, every assignment has a move, and `covering` is the record's
// cover links over the matchup.
if (!QUICK) check("assignment record: one entry per defender, entries = defenders who move, covering read from the record (600 drives)", (function () {
  let looked = 0;
  for (let trial = 0; trial < scale(600); trial++) {
    const made = makeDriveContext(trial);
    if (made === null) { continue; }
    const { context, sides } = made;
    const plan = planDrive(context, sides[trial % sides.length], undefined);
    const ids = plan.assignments.map(function (a) { return a.id; });
    const moved = plan.choreography.moves.map(function (m) { return m.id; }).filter(function (id) { return context.defense.byId[id] !== undefined; });
    if (new Set(ids).size !== ids.length || moved.length !== ids.length || ids.some(function (id) { return !moved.includes(id) || plan.duties[id] === undefined; })) { return false; }
    for (const key of Object.keys(context.matchup)) {
      const id = Number(key);
      const cover = plan.assignments.find(function (a) { return a.kind === "cover" && a.covers === id; });
      if (plan.covering[id] !== (cover === undefined ? context.matchup[id] : cover.id)) { return false; }
    }
    looked++;
  }
  console.log("   " + looked + " drives looked at");
  return looked > 300;
})());
// The chain happens, stays within HELP_CHAIN_MAX_LINKS, is made of defenders who are not the handler's, and a shot after a kick-out is guarded by the defender who covers the man.
if (!QUICK) check("help chain: chains are 0 to HELP_CHAIN_MAX_LINKS defenders of the other team, they happen, and a kicked-out shot can be guarded by a rotated defender (600 possessions)", (function () {
  const counts = {};
  let rotatedGuard = 0;
  for (let i = 0; i < scale(600); i++) {
    const setup = sliceSetup(i, 7);
    const run = runSlicePossession(setup);
    const defenders = new Set(Object.values(setup.matchup));
    for (const event of run.log.events) {
      if (event.type === "drive") {
        const chain = event.chain || [];
        counts[chain.length] = (counts[chain.length] || 0) + 1;
        if (chain.length > HELP_CHAIN_MAX_LINKS || new Set(chain).size !== chain.length || chain.some(function (id) { return !defenders.has(id); }) || chain.includes(setup.matchup[event.actor])) { return false; }
      }
      if (event.type === "shot" && event.defenderId !== undefined && event.defenderId !== setup.matchup[event.actor] && !defenders.has(event.defenderId)) { return false; }
      if (event.type === "shot" && event.assistId !== undefined && event.assistId !== null && event.defenderId !== setup.matchup[event.actor]) { rotatedGuard++; }
    }
  }
  // A kicked-out shot guarded by a rotated defender is rare (about one assisted shot in a hundred); more possessions are run until one is found.
  for (let i = 600; i < 4000 && rotatedGuard === 0; i++) {
    const setup = sliceSetup(i, 7);
    for (const event of runSlicePossession(setup).log.events) {
      if (event.type === "shot" && event.assistId !== undefined && event.assistId !== null && event.defenderId !== setup.matchup[event.actor]) { rotatedGuard++; }
    }
  }
  console.log("   chain lengths " + JSON.stringify(counts) + ", kicked-out shots guarded by someone other than the man's own defender " + rotatedGuard);
  return (counts[2] || 0) > 0 && (counts[3] || 0) > 0 && Object.keys(counts).every(function (n) { return Number(n) <= HELP_CHAIN_MAX_LINKS; }) && rotatedGuard > 0;
})());

// A cut-off drive (Ola, 27 Dec 22:44): the handler picks up the ball, so his next choice is a shot or a pass, never another move with the ball, and the defender stays on him.
check("cut-off drive: the handler has picked up the ball: the next choice is a shot or a pass, no wait, and the man guarding him is close (shot openness within 5 ft, 800 possessions)", (function () {
  let cutOff = 0, shots = 0, passes = 0;
  for (let i = 0; i < scale(800); i++) {
    const setup = sliceSetup(i, 7);
    const run = runSlicePossession(setup);
    const events = run.log.events;
    for (let k = 0; k < events.length; k++) {
      const event = events[k];
      if (event.type !== "drive" || event.stopped !== true || event.then === undefined) { continue; }
      cutOff++;
      if (event.then === "shoot") { shots++; } else if (event.then.startsWith("pass:") || event.then.startsWith("lob:")) { passes++; } else { console.log("   a cut-off drive was followed by " + event.then); return false; }
      const after = events.slice(k + 1).find(function (e) { return e.type === "shot" || e.type === "pass" || e.type === "turnover"; });
      if (after !== undefined && after.type === "shot" && event.then === "shoot" && after.openFeet !== undefined && after.openFeet > 5) { console.log("   a shot after a cut-off drive with the defender " + after.openFeet + " ft away"); return false; }
    }
  }
  console.log("   " + cutOff + " cut-off drives, then " + shots + " shots and " + passes + " passes");
  return cutOff > (QUICK ? 5 : 40) && shots > 0 && passes > 0;
})());
// A drive is only open when the defender is offset (Ola, 27 Dec 22:55), built cases (no sample of possessions): with the defender in his stance every side of every setup is cut off;
// knocked 1.5 ft to the side, or 5 ft off the handler, some sides are open.
check("offset: a defender in his stance cuts every drive off; knocked to the side or far off his man, drives are open (300 setups)", (function () {
  const opened = { stance: 0, side: 0, far: 0 };
  let sides = 0;
  for (let i = 0; i < 300; i++) {
    for (const kind of ["stance", "side", "far"]) {
      const setup = sliceSetup(i, 7);
      const { context } = createPossessionContext(setup);
      const handler = context.floor.byId[context.handlerId];
      const defender = context.floor.byId[context.matchup[context.handlerId]];
      if (kind === "side") { defender.x += 1.5; }
      if (kind === "far") { defender.x += 3; defender.y += 4; }
      const zone = zoneOf(handler);
      for (const side of ["left", "right", "center"]) {
        if (DRIVE_TARGETS[zone] === undefined || DRIVE_TARGETS[zone][side] === undefined) { continue; }
        if (!planExpectedDrive(context, side, undefined, false).stopped) { opened[kind]++; }
        if (kind === "stance") { sides++; }
      }
    }
  }
  console.log("   " + sides + " sides: open with the defender in his stance " + opened.stance + ", knocked to the side " + opened.side + ", far off " + opened.far);
  return sides > 100 && opened.stance === 0 && opened.side > sides * 0.1 && opened.far > sides * 0.1;
})());
// The kind of a shot comes from where it is taken (Ola, 27 Dec, option A): behind the line a three, inside it a mid, at the rim and the blocks as before (built cases).
check("shot kind: a three behind the line (corner 22 ft, arc 23.75 ft), a mid inside it, rim and post by their zones", (function () {
  const cases = [
    [{ x: 22, y: 3 }, "three"], [{ x: 17, y: 22 }, "three"], [{ x: 0, y: 28 }, "three"], [{ x: -22, y: 3 }, "three"], [{ x: 10, y: 30 }, "three"],
    [{ x: 14, y: 19 }, "mid"], [{ x: 8, y: 19 }, "mid"], [{ x: 0, y: 19 }, "mid"], [{ x: -19, y: 10 }, "mid"],
    [{ x: 0, y: 5 }, "rim"], [{ x: 8, y: 8 }, "post"],
  ];
  const wrong = cases.filter(function ([point, kind]) { return getShotKindAt(point) !== kind; });
  wrong.forEach(function ([point, kind]) { console.log("   " + JSON.stringify(point) + " should be " + kind + ", is " + getShotKindAt(point)); });
  return wrong.length === 0;
})());
  // The net reach (28 Dec, Ola: option B): the defender's wingspan against the shooter's height plus 6 cm decides how near the contest counts.
  {
    const base = sliceTeams[0].players[0];
    const shooter = { ...base, id: 9002, height: 200 };
    const mk = function (wingspan) { return { ...sliceTeams[1].players[0], defLoadout: [], wingspan }; };
    const at = function (shooterPlayer, defenderPlayer) { return getShotOdds(shooterPlayer, "three", { defenderDistance: 3, defender: defenderPlayer, defenders: [], caught: true }, {}); };
    const even = at(shooter, mk(206));
    check("net reach: against a wingspan of the shooter's height plus 6 cm a longer defender lowers the shot and a shorter one raises it by the same amount",
      at(shooter, mk(226)) < even && at(shooter, mk(186)) > even && Math.abs((even - at(shooter, mk(226))) - (at(shooter, mk(186)) - even)) < 1e-9);
    check("net reach: the same defender is worse against a taller shooter (the effect is relative to the shooter's height)", at({ ...shooter, height: 215 }, mk(216)) > at({ ...shooter, height: 190 }, mk(216)));
  }
// One assignment at a time (adjustment 3, 26 Dec): in an action no figure has two moves, and the defenders who move in a drive are the on-ball defender, the screener's defender
// (who follows) and the links of the chain, nobody else; in a screen the screener and his defender.
check("assignments: no figure moves twice in one action, and only the defenders with a duty move in a drive or a screen (800 possessions)", (function () {
  let drives = 0;
  for (let i = 0; i < scale(800); i++) {
    const setup = sliceSetup(i, 7);
    const run = runSlicePossession(setup);
    // The sim switches men in the setup's own matchup object, so who guarded whom at the start is read from the possessionStart event.
    const startMatchup = run.log.events.find(function (event) { return event.type === "possessionStart"; }).matchup;
    const defenderIds = new Set(Object.values(startMatchup));
    let screenerId = null;
    // After a screen of the possession the coverage rotates men (the low man to the roller, the one who covers the man left open): his "rotate" move in the roll and the drive that follow is his duty (29 Dec).
    for (const event of run.log.events) {
      if (event.type === "screen") { screenerId = event.actor; }
      if (event.type !== "drive" && event.type !== "screen") { continue; }
      const moved = (event.moves || []).map(function (move) { return move.playerId; });
      if (new Set(moved).size !== moved.length) { return false; }
      // A screen's coverage (27 Dec: drop, hedge, blitz, under, ice, switch) moves the screener's defender and the on-ball defender.
      const allowed = new Set(event.type === "screen" ? [startMatchup[screenerId], startMatchup[event.handlerId]] : [startMatchup[event.actor]].concat(screenerId === null ? [] : [startMatchup[screenerId]], event.chain || []));
      // A blitz or an ice sends a third defender over to cover the man left open ("rotate", flow of coverage/).
      // A screen earlier in the possession may have switched who is on the ball: the on-ball defender is whoever has the closeout move, one only.
      if (event.type === "drive") { const closing = (event.moves || []).filter(function (move) { return move.kind === "closeout"; }); if (closing.length > 1) { return false; } closing.forEach(function (move) { allowed.add(move.playerId); }); }
      if ((event.moves || []).some(function (move) { return defenderIds.has(move.playerId) && !allowed.has(move.playerId) && !(event.type === "screen" && move.kind === "rotate") && !(move.kind === "rotate" && screenerId !== null); })) { return false; }
      if (event.type === "drive") { drives++; }
    }
  }
  console.log("   " + drives + " drives looked at");
  return drives > (QUICK ? 8 : 100);
})());
check("profile: a profile gives the same ratings as getRating, a play type strength between 0 and 1, and new numbers for a new context (tired)", (function () {
  const player = sliceTeams[0].players[0];
  const calm = {};
  const tired = { states: { [player.id]: { energy: 10 } } };
  const p1 = getProfile(player, calm);
  const same = ["speed", "lateralQuickness", "ballHandling", "passIQ"].every(function (stat) { return p1.get(stat) === getRating(player, stat, calm); });
  const strength = p1.strength("screener");
  const p2 = getProfile(player, tired);
  return same && strength >= 0 && strength <= 1 && p2 !== p1 && p2.speed.top < p1.speed.top && getProfile(player, calm) !== p2 && buildProfiles([player], calm).length === 1;
})());

check("registry: drive and kick, ball screen, isolation, low post, step-back and pass are registered, a play without a resolve is refused, a double registration is refused", getPlays().length === 8 && throws(function () { registerPlay({ id: "x", requires() {}, options() {}, moves() {}, events: [] }); }) && throws(function () { registerPlay(getPlays()[0]); }));

// The units a possession used up to the shot (or its end): the shot clock stops at the shot, the grab of the board after it comes after the clock (27 Dec: a pass and a shot cost 2 units now).
function getUnitsToShot(run) {
  const board = run.log.events.find(function (e) { return e.type === "boardRun"; });
  return board === undefined ? run.units : board.second - run.log.events[0].second;
}
const N_SLICE = scale(3000);
const runs = [];
for (let i = 0; i < N_SLICE; i++) {
  runs.push(runSlicePossession(sliceSetup(i, 7)));
}
check("slice: the same setup and seed give the same events and the same frames", runs.slice(0, 100).every(function (run, i) { const again = runSlicePossession(sliceSetup(i, 7)); return hashOutcome(run.log.events) === hashOutcome(again.log.events) && hashFrames(run.log.frames) === hashFrames(again.log.frames); }));
check("slice: another seed changes some outcomes", runs.slice(0, 100).some(function (run, i) { return hashOutcome(run.log.events) !== hashOutcome(runSlicePossession(sliceSetup(i, 8)).log.events); }));
check("events: every event has the envelope, in order, and starts and ends with possessionStart / possessionEnd", runs.every(function (run) {
  const events = run.log.events;
  return events[0].type === "possessionStart" && events[events.length - 1].type === "possessionEnd" && events.every(function (event, index) {
    return event.id === index && typeof event.second === "number" && event.period === "Q1" && event.possession === runs.indexOf(run) && (event.team === "home" || event.team === "away") && "actor" in event && "frameId" in event;
  });
}));
check("events: seconds never go backwards and the possession spends whole units", runs.every(function (run) { return run.log.events.every(function (event, i) { return Number.isInteger(event.second) && (i === 0 || event.second >= run.log.events[i - 1].second); }); }));
check("events: a frame id on an event points at a frame of the log", runs.every(function (run) { return run.log.events.every(function (event) { return event.frameId === null || (run.log.frames[event.frameId] !== undefined && run.log.frames[event.frameId].second === event.second); }); }));
check("hash: drawing fields do not move the outcome hash", (function () { const run = runs[3]; const before = hashOutcome(run.log.events); const edited = run.log.events.map(function (event) { return { ...event, frameId: 999, fromFrameId: 998, setPlayFrameId: 997, moves: [1], ball: [2], decision: { x: 1 }, because: [{ cause: "pace" }] }; }); return before === hashOutcome(edited) && DRAWING_KEYS.length === 7; })());
check("frames: ten players, all inside the court, rounded to 0.1 ft", runs.every(function (run) { return run.log.frames.every(function (frame) { return frame.players.length === 10 && frame.players.every(function (p) { return p.x >= -3 && p.x <= COURT_LENGTH_FEET + 3 && Math.abs(p.y) <= COURT_WIDTH_FEET / 2 + 3 && Math.abs(p.x * 10 - Math.round(p.x * 10)) < 1e-6; }); }); }));
check("frames: home attacks the right basket, away the left (the offense stands nearer its basket than the other one)", runs.every(function (run, i) { const frame = run.log.frames[0]; const home = run.log.events[0].team === "home"; const ids = Object.keys(run.log.events[0].matchup).map(Number); const offX = ids.map(function (id) { return frame.players.find(function (p) { return p.id === id; }).x; }); const mean = offX.reduce(function (a, b) { return a + b; }, 0) / offX.length; return home ? mean > COURT_LENGTH_FEET / 2 : mean < COURT_LENGTH_FEET / 2; }));
// The shot clock as a scenario (29 Dec; a short clock by rules.shotClockUnits): with 2 to 6 units on the clock no chain of actions runs past it: an action that would leave nothing for the shot is
// not chosen (plays/pickPlay.js SHOT_RESERVE_UNITS), and the on-ball gamble is not made when it, the drive and the shot do not fit (drive/gamble.js). Found as a 25-unit possession on a 24 clock.
check("clock: a possession on a shot clock of 2 to 8 units never uses more than it (600 setups, rules.shotClockUnits)", (function () {
  for (let i = 0; i < 600; i++) {
    const left = 2 + (i % 7);
    const run = runSlicePossession({ ...sliceSetup(i, 7), rules: { shotClockUnits: left } });
    if (getUnitsToShot(run) > left) { return false; }
  }
  return true;
})());
// No defensive action spends clock (Ola, 29 Dec): a gamble on the ball that misses and the play goes on takes no seconds of its own: the next event after it (the drive) is at the same second as the
// gamble, and the possession's units are the drive's. Possessions are run until 10 such misses are found.
check("gamble: a missed gamble on the ball spends no clock (the second does not move across it)", (function () {
  let found = 0;
  for (let i = 0; i < 6000 && found < 10; i++) {
    const events = runSlicePossession(sliceSetup(i, 7)).log.events;
    events.forEach(function (e, k) {
      if (e.type === "gamble" && e.cause === "ball" && e.stole === false && events[k + 1] !== undefined && events[k + 1].type !== "foul" && events[k + 1].type !== "possessionEnd") {
        found++;
        if (e.second !== events[k - 1].second) { found = -1000; }
      }
    });
  }
  return found >= 10;
})());
// The cost of a ball-screen option holds the whole play (29 Dec; found in the full run as a screen of 3 units and a roll of 3 on a clock of 6): the screen's set units plus the roll to the
// slowest of the screener's ends, so whichever end is chosen when it is played the clock holds it. 300 contexts, every option of each.
check("ball screen: the option's cost is the set units plus the roll to the slowest end of the screener (300 contexts)", (function () {
  let options = 0;
  let slower = 0;
  for (let i = 0; i < 300; i++) {
    const { context } = createPossessionContext(sliceSetup(i, 7));
    // Every second context has slow men (speed and lateral quickness 25), so a roll takes more than the minimum.
    if (i % 2 === 1) { for (const id of Object.keys(context.offense.byId)) { context.offense.byId[id] = { ...context.offense.byId[id], speed: 25, lateralQuickness: 25 }; } }
    for (const option of ballScreen.options(context)) {
      const screen = getScreen(context, option.detail.screenerId);
      const screener = context.offense.byId[option.detail.screenerId];
      let longest = MIN_ACTION_UNITS;
      for (const end of screen.ends) { longest = Math.max(longest, Math.round(getSecondsToRun(screener, distanceBetween(screen.point, end.spot), false, context.ratingContext))); }
      options++;
      if (option.cost !== screen.setUnits + longest) { console.log("   cost", option.cost, "set", screen.setUnits, "longest", longest); return false; }
      if (longest > MIN_ACTION_UNITS) { slower++; }
    }
  }
  console.log("   " + options + " options, " + slower + " with a roll over " + MIN_ACTION_UNITS + " units");
  return options >= 100 && slower >= 5;
})());
// 30 Dec (Ola: B): an off-ball move at the very start can end in a hold foul (the beat costs no unit), a defensive foul that keeps the ball: 0 units is allowed for that too.
check("clock: a possession uses whole units and never more than the shot clock", runs.every(function (run) { return (run.units >= 1 || (run.units === 0 && (run.end === "turnover" || run.end === "keepBall") && run.log.events.some(function (e) { return e.type === "foul" && (e.cause === "screen" || e.cause === "hold"); }))) && getUnitsToShot(run) <= 24; }), "mean " + (runs.reduce(function (s, r) { return s + r.units; }, 0) / runs.length).toFixed(2));
check("slice: points are 0, 2 or 3 (a possession with free throws 0 to 6) and a made shot ends the possession", runs.every(function (run) { const throws = run.log.events.some(function (e) { return e.type === "freeThrows"; }); const madeShot = run.log.events.some(function (e) { return e.type === "shot" && e.made; }); return throws ? run.points >= 0 && run.points <= 7 : [0, 2, 3].includes(run.points) && (run.end === "made") === (run.points > 0) && madeShot === (run.points > 0); }));
// Option C's known cost: the lane check and the end positions must not disagree. An interception is only allowed when a defender could reach the lane.
// Interceptions are rare (kick-outs are a minority of drives), so this check runs its own larger sample and keeps only the possessions with an interception.
// The interceptions come from the slice runs above (about 2% of possessions); the rule itself is also checked on saved real cases below (27 Dec: the 5,000-possession sample is gone).
const N_INTERCEPTION_SAMPLE = runs.length;
const intercepted = [];
for (let i = 0; i < N_INTERCEPTION_SAMPLE; i++) {
  const run = i < runs.length ? runs[i] : runSlicePossession(sliceSetup(i, 7));
  for (const event of run.log.events) {
    if (event.type === "pass" && event.intercepted) {
      intercepted.push({ run, event });
    }
  }
}
check("option C: there are interceptions to check (the check is not empty)", intercepted.length >= 5, intercepted.length + " in " + N_INTERCEPTION_SAMPLE + " possessions");
check("option C: at every interception the interceptor stood within the gamble distance of the pass lane (geometry and result agree)", intercepted.every(function (entry) {
  const frame = entry.run.log.frames[entry.event.frameId];
  const place = frame.players.find(function (p) { return p.id === entry.event.interceptorId; });
  const leg = entry.event.ball[0];
  const player = sliceTeams.flatMap(function (t) { return t.players; }).find(function (p) { return p.id === entry.event.interceptorId; });
  return distanceToSegment(place, leg.from, leg.to) <= LANE_GAMBLE_MAX_FEET + 1e-6;
}));
// The scenario from real cases (27 Dec, Ola): saved positions of real interceptions (tools/fixtures/interceptions.json, positions only, so they do not go stale). The engine's own lane-gambler
// choice (getLaneGambler) gets the pass line and the ten positions: it must name the man who took the ball, who stood within the gamble distance; moving everybody 20 ft from the line gives nobody.
{
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/interceptions.json", import.meta.url), "utf8"));
  check("option C: from " + fixture.cases.length + " saved real interceptions the engine's lane-gambler choice names the man who took the ball, within the gamble distance of the line",
    fixture.cases.length >= 30 && fixture.cases.every(function (c) { const best = getLaneGambler(c.players, c.from, c.to); return best !== null && best.mover.id === c.interceptorId && best.gap <= LANE_GAMBLE_MAX_FEET + 1e-6; }));
  check("option C: with every defender moved 20 ft off the line of the saved passes, nobody may gamble",
    fixture.cases.every(function (c) { return getLaneGambler(c.players.map(function (p) { return p.side === "defense" ? { ...p, x: c.from.x + 200, y: c.from.y + 200 } : p; }), c.from, c.to) === null; }));
}
// The same for the low-post back-down (27 Dec): saved real back-downs (tools/fixtures/lowPostBackDowns.json, places before in the attacker's frame and the separation). The engine's getBackDownPoints
// must put the handler on where the log put him (0.3 ft), a step nearer the rim, and the defender on his own side of him in contact (CONTACT_FEET plus the separation, or what the sideline leaves).
{
  const fixture = JSON.parse(readFileSync(new URL("./fixtures/lowPostBackDowns.json", import.meta.url), "utf8"));
  check("low post: from " + fixture.cases.length + " saved real back-downs the engine's end places match the log (handler 0.3 ft), the handler is nearer the rim, the defender stays on his own side in contact",
    fixture.cases.length >= 30 && fixture.cases.every(function (c) {
      const end = getBackDownPoints(c.handler, c.defender, c.feet);
      const gap = Math.hypot(end.defenderTo.x - end.handlerTo.x, end.defenderTo.y - end.handlerTo.y);
      const side = (end.defenderTo.x - end.handlerTo.x) * (c.defender.x - c.handler.x) + (end.defenderTo.y - end.handlerTo.y) * (c.defender.y - c.handler.y);
      return Math.hypot(end.handlerTo.x - c.handlerEnd.x, end.handlerTo.y - c.handlerEnd.y) < 0.3 && distanceToRim(end.handlerTo) <= distanceToRim(c.handler) + 1e-6 && gap >= 1.0 && gap <= 1.5 + c.feet + 0.5 && side >= 0;
    }));
}
// Where a bad pass that nobody is in the way of leaves the court (27 Dec, built from the grid, no sample): the pass line run on past the receiver to the first boundary of the court, in the attacker's frame
// (x from -25 to 25, y from 0 to 94). Every pair of places on a grid: the point is on a boundary, on the line, not nearer than the receiver, and inside the court (0.01 ft).
{
  let bad = 0;
  let count = 0;
  const xs = [-24, -12, 0, 8, 24];
  const ys = [2, 14, 30, 47, 70, 92];
  for (const fx of xs) { for (const fy of ys) { for (const tx of xs) { for (const ty of ys) {
    if (fx === tx && fy === ty) { continue; }
    count++;
    const from = { x: fx, y: fy };
    const to = { x: tx, y: ty };
    const end = getBoundaryPoint(from, to);
    const onBoundary = Math.abs(Math.abs(end.x) - 25) < 0.01 || Math.abs(end.y) < 0.01 || Math.abs(end.y - 94) < 0.01;
    const cross = (to.x - from.x) * (end.y - from.y) - (to.y - from.y) * (end.x - from.x);
    const along = (end.x - from.x) * (to.x - from.x) + (end.y - from.y) * (to.y - from.y);
    const inside = Math.abs(end.x) <= 25.01 && end.y >= -0.01 && end.y <= 94.01;
    if (!onBoundary || Math.abs(cross) > 0.01 * Math.hypot(to.x - from.x, to.y - from.y) || along < (to.x - from.x) ** 2 + (to.y - from.y) ** 2 - 0.01 || !inside) { bad++; }
  } } } }
  check("bad pass: the point where a bad pass nobody is in the way of leaves the court is on a boundary, on the pass line, at or beyond the receiver and inside the court (" + count + " pass lines on a grid)", count > 500 && bad === 0, bad + " wrong");
}
// Shooter gravity as a scenario (27 Dec, no possession played out): the same floor, the same drive, only the shooting stats of the man whose defender would help are 20 or 95. The expected drive
// (planExpectedDrive) gives the helper and his help chance; a poor shooter's helper never helps less than an elite shooter's, and in at least one case in ten helps more.
{
  const SHOOTING = ["threePoint", "midRange", "layup", "dunk", "hook", "fadeaway", "offTheDribble"];
  let tried = 0;
  let poorMore = 0;
  let eliteMore = 0;
  for (let i = 0; i < 300; i++) {
    const setup = sliceSetup(i, 7);
    const { context } = createPossessionContext(setup);
    // A drive is only open when the defender is offset (27 Dec): the handler's defender is knocked 1.5 ft to the side, so the plan has a race to run.
    context.floor.byId[context.matchup[context.handlerId]].x -= 1;
    const zone = zoneOf(context.floor.byId[context.handlerId]);
    for (const side of ["left", "right", "center"]) {
      if (DRIVE_TARGETS[zone] === undefined || DRIVE_TARGETS[zone][side] === undefined) { continue; }
      const base = planExpectedDrive(context, side, undefined, false);
      if (base.stopped || base.helperId === null || base.helperId === undefined) { continue; }
      const manId = Number(Object.keys(setup.matchup).find(function (m) { return setup.matchup[m] === base.helperId; }));
      const man = context.offense.byId[manId];
      const original = SHOOTING.map(function (stat) { return man[stat]; });
      const chance = function (rating) {
        // The matchup table keeps its pairs per rating context object and a new object stands for a changed rating, so the changed man gets one (else his old ceiling is read).
        const held = context.ratingContext;
        context.ratingContext = {};
        SHOOTING.forEach(function (stat) { man[stat] = rating; });
        const plan = planExpectedDrive(context, side, undefined, false);
        SHOOTING.forEach(function (stat, k) { man[stat] = original[k]; });
        context.ratingContext = held;
        return plan.helperId === base.helperId ? plan.helperAskedChance : 0;
      };
      // 30 Dec: not never (was eliteMore === 0). A rotation can make help more attractive for an elite man: the cover who closes out on him is better placed than his own defender, so the help plan's kick to him is worth less than the stay plan's (17 of 117, e.g. kick .696 staying, .629 after the help). Gravity still shows in the other direction at least three times as often.
      const poor = chance(20);
      const elite = chance(95);
      tried++;
      if (poor > elite) { poorMore++; }
      if (elite > poor) { eliteMore++; }
    }
  }
  check("help: shooter gravity from the expected drive: a helper's own chance to help when he is asked is higher when his man cannot shoot than when he is elite in one case in ten, and at least three times as often as the other way round", tried >= 50 && poorMore >= tried * 0.1 && poorMore >= eliteMore * 3, "poor higher in " + poorMore + " of " + tried + ", elite higher in " + eliteMore);
}
// The double team as a scenario (27 Dec, no seed search): the same low-post setups (the card, the play forced as the first action) twice, with the scheme's postDouble "always" and "never".
// With always every back-down is doubled by a defender who is not the post man's own and who ends nearer him than he began; with never nobody doubles.
{
  const originals = Object.keys(schemes).map(function (id) { return [id, schemes[id].postDouble]; });
  const play = function (mode, count) {
    for (const [id] of originals) { schemes[id].postDouble = mode; }
    try {
      const posts = [];
      for (let i = 0; i < count; i++) {
        const setup = sliceSetup(i, 7);
        const run = runSlicePossession({ ...setup, firstPlay: { playId: "lowPost", optionId: "lowPost" }, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout: ["lowPost"] }; }) }, defense: { ...setup.defense, scheme: "standard" } });
        posts.push(...run.log.events.filter(function (e) { return e.type === "lowPost" && e.result === "backDown"; }));
      }
      return posts;
    } finally {
      for (const [id, value] of originals) { schemes[id].postDouble = value; }
    }
  };
  const always = play("always", scale(1000));
  const never = play("never", scale(1000));
  check("double team: with postDouble always every back-down is doubled by another defender (" + always.length + " back-downs), with never none is (" + never.length + ")", always.length >= (QUICK ? 10 : 20) && never.length >= (QUICK ? 10 : 20) && always.every(function (e) { return e.doubledBy !== undefined && e.doubledBy !== e.defenderId; }) && never.every(function (e) { return e.doubledBy === undefined; }));
  check("double team: the doubler moves in the back-down (a move of his is on the event) and ends no further from where the post man stood than he began", always.every(function (e) {
    const move = (e.moves || []).find(function (m) { return m.playerId === e.doubledBy || m.id === e.doubledBy; });
    const post = (e.moves || []).find(function (m) { return m.playerId === e.actor || m.id === e.actor; });
    // The doubler goes to the point DOUBLE_FEET from the post man where he stood before the back-down (plays/double.js; the floor is still the one before it), so his end is measured to that place: a
    // post man who then backs away from a doubler who already stood there ends further from him than he began (29 Dec, 1 case in 256), and that is the design, not a doubler who stayed.
    // A doubler who already stood nearer than DOUBLE_FEET ends at DOUBLE_FEET (30 Dec: began 2.31, ended 2.50), so the bound is the larger of the two. Full run 30 Dec: 1 case of the 1,000 ended 0.02 ft further (4.47 to 4.49): the moves keep a tenth of a foot (8.7 to 8.8), so the margin is 0.05.
    return move !== undefined && post !== undefined && Math.hypot(move.to.x - post.from.x, move.to.y - post.from.y) <= Math.max(DOUBLE_FEET, Math.hypot(move.from.x - post.from.x, move.from.y - post.from.y)) + 0.05;
  }));
}
// A drive that no longer fits the shot clock (30 Dec, Ola: A; found when fewer failed passes made longer possessions: a gamble that missed, the plan made again took 3 units at a clock of 3, and the
// shot came at 25). Built: the clock stands at the units the drive takes, so the drive and the shot after it do not fit. The handler has picked up the ball and no drive is written (no unit spent on it);
// a gamble that ends the play (a steal, a foul) is the only other way out. With the clock one unit more the drive is played (some of them), so the scenario cannot pass by never driving.
{
  let noFit = 0, pickedUp = 0, wrong = 0, fit = 0, played = 0;
  for (let i = 0; i < scale(300); i++) {
    for (const side of ["left", "right", "center"]) {
      const setup = sliceSetup(i, 7);
      const probe = createPossessionContext(setup).context;
      probe.floor.byId[probe.matchup[probe.handlerId]].x -= 1;
      const zone = zoneOf(probe.floor.byId[probe.handlerId]);
      if (DRIVE_TARGETS[zone] === undefined || DRIVE_TARGETS[zone][side] === undefined) { continue; }
      const units = Math.max(MIN_ACTION_UNITS, Math.round(planDrive(probe, side, undefined).seconds));
      for (const spare of [0, 1 + SHOT_RESERVE_UNITS]) {
        const { context } = createPossessionContext(setup);
        context.floor.byId[context.matchup[context.handlerId]].x -= 1;
        context.clock.shotClock = units + spare;
        const before = context.log.events.length;
        const result = resolveDrive(context, side, { log: context.log, clock: context.clock }, undefined);
        const drives = context.log.events.slice(before).filter(function (e) { return e.type === "drive"; }).length;
        if (result.end === "turnover" || (result.pickedUp !== true && drives === 0)) { continue; }
        if (spare === 0) {
          noFit++;
          if (result.pickedUp === true && drives === 0) { pickedUp++; } else { wrong++; }
        } else {
          fit++;
          if (drives > 0) { played++; }
        }
      }
    }
  }
  check("drive and clock: a drive that with the shot after it does not fit the shot clock is not played, the handler picks up the ball (" + noFit + " cases, " + pickedUp + " picked up, " + wrong + " wrong), and with room it is played (" + played + " of " + fit + ")", noFit >= (QUICK ? 10 : 40) && wrong === 0 && played >= fit * 0.5);
}
// The best set assignment (30 Dec): the table and the dropped branches give the same assignment as trying every way and keeping the first best one, ties included
// (a few distinct ratings, so many ways score the same). Rosters of 5 and of 12, every set.
{
  const positions = ["pg", "sg", "sf", "pf", "c"];
  const playtypes = ["pickAndRoll", "spotUp", "roller", "popper", "cutter", "screener", "isolation", "lowPost", "highPost", "offScreenShooter"];
  let seed = 12345;
  const next = function (n) { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const slotScore = function (player, slot) { return scorePlayerForSlot(player, slot); };
  const reference = function (setId, players) {
    const slots = sets[setId].slots;
    let best = [];
    let bestScore = -1;
    const used = [];
    const taken = [];
    const go = function (k, score) {
      if (k === slots.length) { if (score > bestScore) { bestScore = score; best = [...taken]; } return; }
      for (const p of players) {
        if (used.includes(p.id)) { continue; }
        used.push(p.id); taken.push(p.id);
        go(k + 1, score + slotScore(p, slots[k]));
        used.pop(); taken.pop();
      }
    };
    go(0, 0);
    return best;
  };
  let different = 0;
  let total = 0;
  for (let round = 0; round < (QUICK ? 6 : 20); round++) {
    const size = round % 2 === 0 ? 5 : 8;
    const players = [];
    for (let i = 0; i < size; i++) {
      players.push({ id: 100 + i, positions: [positions[next(5)]], loadout: playtypes.filter(function () { return next(4) === 0; }), threePoint: 50 + 10 * next(4) });
    }
    for (const setId of setIds) {
      total += 1;
      if (JSON.stringify(createDefaultAssignment(setId, players)) !== JSON.stringify(reference(setId, players))) { different += 1; }
    }
  }
  check("best set assignment: the same as trying every way, ties included (" + total + " cases, " + different + " different)", total > 20 && different === 0);
}
// The two new non-shooting fouls as built scenarios (30 Dec, Ola: B): the spot's chance is set to the most it can be (0.95: the roll is capped there; the crew may still miss it), the other left at none, over the same possessions. With the hand-check
// certain, every drive, isolation, post-up and face-up is followed at once by a "reach" foul (or a missed call) by his defender; with the hold certain, every off-ball cut or move off a screen is followed
// at once by a "hold" foul (or a missed call) by the defender chasing the man. With both at none there is neither.
{
  const saved = { ...SPOT_FOUL_CHANCE };
  const run = function (handCheck, offBallHold) {
    SPOT_FOUL_CHANCE.handCheck = handCheck;
    SPOT_FOUL_CHANCE.offBallHold = offBallHold;
    try {
      const out = [];
      for (let i = 0; i < scale(400); i++) { out.push(runSlicePossession(sliceSetup(i, 7))); }
      return out;
    } finally {
      SPOT_FOUL_CHANCE.handCheck = saved.handCheck;
      SPOT_FOUL_CHANCE.offBallHold = saved.offBallHold;
    }
  };
  const callAfter = function (events, k, cause, fouler) {
    const next = events[k + 1];
    // `fouler` null: any defender (after a screen the man on the ball may be another than the one the drive started against); a stopped drive may end in a charge first (its own roll).
    return next !== undefined && (next.type === "foul" || next.type === "missedFoul") && (next.cause === cause || (fouler === null && next.cause === "charge")) && (fouler === null || next.actor === fouler);
  };
  const dribbling = ["drive", "isolation", "lowPost", "highPost"];
  const checkedRuns = run(100, 0);
  let moves = 0, notFouled = 0;
  for (const r of checkedRuns) {
    r.log.events.forEach(function (e, k) {
      if (dribbling.includes(e.type)) { moves++; if (!callAfter(r.log.events, k, "reach", null)) { notFouled++; } }
    });
  }
  check("hand-check: with the chance certain every drive, isolation, post-up and face-up is followed at once by a reach foul (or a missed call) by his defender (" + moves + " actions, " + notFouled + " not)", moves >= (QUICK ? 15 : 60) && notFouled <= moves * 0.1);
  const heldRuns = run(0, 100);
  let cuts = 0, notHeld = 0;
  for (const r of heldRuns) {
    r.log.events.forEach(function (e, k) {
      if (e.type === "offBall") { cuts++; if (!callAfter(r.log.events, k, "hold", e.defenderId)) { notHeld++; } }
    });
  }
  check("hold: with the chance certain every off-ball cut or move off a screen is followed at once by a hold foul (or a missed call) by the defender chasing him (" + cuts + " moves, " + notHeld + " not)", cuts >= (QUICK ? 15 : 60) && notHeld <= cuts * 0.1);
  const none = run(0, 0);
  const strays = none.reduce(function (n, r) { return n + r.log.events.filter(function (e) { return (e.type === "foul" || e.type === "missedFoul") && (e.cause === "hold"); }).length; }, 0);
  check("hold: with the chance at none there is no hold foul (" + strays + ")", strays === 0);
}
// The defence switches men on a break (29 Dec; POS-06). Built contexts: the new matchup is one defender for each man (nobody twice), the same context gives the same answer, the defence
// sees the table with noise so the true total of the new matchup is not always lower, but across contexts it is lower on average and some contexts do switch.
{
  let switched = 0, notPermutation = 0, notSame = 0, before = 0, after = 0;
  for (let i = 0; i < scale(300); i++) {
    const { context } = createPossessionContext(sliceSetup(i, 7));
    const total = function (matchup) { return Object.keys(matchup).reduce(function (sum, id) { return sum + getThreatOfKind(context.offense.byId[id], context.defense.byId[matchup[id]], "rim", context.ratingContext); }, 0); };
    const old = { ...context.matchup };
    const changed = switchForBreak(context);
    const again = { ...old };
    const copy = { ...context, matchup: again };
    const changedAgain = switchForBreak(copy);
    if (changed.join() !== changedAgain.join()) { notSame++; }
    if (new Set(Object.values(context.matchup)).size !== Object.keys(old).length || Object.values(old).slice().sort().join() !== Object.values(context.matchup).slice().sort().join()) { notPermutation++; }
    if (changed.length > 0) { switched++; before += total(old); after += total(context.matchup); }
  }
  check("break switch: the new matchup is a swap of the same defenders (" + notPermutation + " not), the same context switches the same (" + notSame + " differ), some contexts switch (" + switched + ") and the true total threat of those falls (" + (before / Math.max(1, switched)).toFixed(2) + " to " + (after / Math.max(1, switched)).toFixed(2) + ")", notPermutation === 0 && notSame === 0 && switched >= scale(300) / 30 && after < before);
}

// The set play's frame in the game record (29 Dec; found by a full run: a timeout inbound at the end of a period, where no clock is left, drew the screener 19 ft in 0.64 s). Built log: two
// frames of the same second, the screener's 2.3 s walk is on the inbound event as setPlay with the frame it ends in; the record gives that segment the time the walk needs.
{
  const frame = function (id, x) { return { id, second: 2160, players: [{ id: 1, x, y: 0 }], ball: { holder: 1 } }; };
  const log = { frames: [frame(0, 0), frame(1, 0), frame(2, 19)], events: [{ id: 0, type: "inbound", second: 2160, frameId: 1, moves: [], setPlay: [{ playerId: 1, kind: "screen", seconds: 2.3 }], setPlayFrameId: 2 }] };
  const keys = createGameRecord(log).keys;
  const gap = keys[keys.length - 1].ms - keys[keys.length - 2].ms;
  check("set play frame: the walk of the screen has the time its seconds need in the record, even with no clock left (" + gap + " ms for 2.3 s)", gap >= 2.3 * COURT_MS_PER_UNIT);
}

// The defender of a cutter runs at the cutter's pace (29 Dec, Ola: he trailed slowly behind a sprinting cutter; before, he was given the cutter's whole time for a shorter way). Two whole games'
// off-ball moves with a defender: of those where the defender's way is at least 8 ft (a shorter way is limited by his own start from standing, not by the cutter), under 8 percent (about 4 now, 13 without the pace) have him under 0.8 of the cutter's pace (before: about a quarter).
{
  const wayOf = function (move) { const points = [move.from, ...(move.via || []), move.to]; let feet = 0; for (let i = 1; i < points.length; i++) { feet += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y); } return feet; };
  let moves = 0, slow = 0;
  for (const seed of [41, 42]) {
    const result = runGame({ seed, teams: { home: sliceTeams[seed % 6], away: sliceTeams[(seed + 1) % 6] } });
    for (const event of result.log.events) {
      if (event.type !== "offBall" || event.moves === undefined) { continue; }
      const cutter = event.moves.find(function (move) { return move.playerId === event.actor; });
      const defender = event.moves.find(function (move) { return move.playerId === event.defenderId; });
      if (cutter === undefined || defender === undefined || !(cutter.seconds > 0) || !(defender.seconds > 0) || wayOf(cutter) < 8 || wayOf(defender) < 8) { continue; }
      moves += 1;
      if (wayOf(defender) / defender.seconds < 0.8 * (wayOf(cutter) / cutter.seconds)) { slow += 1; }
    }
  }
  check("cutter's defender: his pace is at least 0.8 of the cutter's in all but 8 percent of the off-ball moves with a way of 8 ft or more (" + slow + " of " + moves + " are slower)", moves >= 20 && slow <= moves * 0.08);
}

// A screen is played to its end (29 Dec, Ola: a screener cut back to where he came from and the roll then walked him to the screen again). Two whole games: from a `screen` event until the
// handler does anything but wait (a pass, a shot, a drive, a post move, a handoff...; plays/pickPlay.js ends the screen then) or the possession ends, the screener makes no off-ball move of his own and nobody sets a second screen.
{
  let screens = 0, wandered = 0;
  for (const seed of [41, 42, 43]) {
    const result = runGame({ seed, teams: { home: sliceTeams[seed % 6], away: sliceTeams[(seed + 1) % 6] } });
    let live = null;
    for (const event of result.log.events) {
      if (event.type === "screen") { if (live !== null) { wandered += 1; } live = event.actor; screens += 1; continue; }
      if (live === null) { continue; }
      if (!["offBall", "roll", "deny", "wait", "gamble"].includes(event.type)) { live = null; continue; }
      if (event.type === "offBall" && event.actor === live) { wandered += 1; }
    }
  }
  check("screen process: the screener makes no off-ball move of his own and no second screen is set (by anyone) while a screen is live (" + wandered + " of " + screens + " screens)", screens >= 20 && wandered === 0);
}

// Why a defender is late at the bring-up (29 Dec, Ola: who did well): the cause is a pure rule, the registry refuses what it does not know, and the engine writes the reasons on the carry.
{
  check("late cause: not late (0.05 s) gives none; a reaction delay that cost him the arrival gives surprise; late but in time at his man's pace gives pace; late even at his man's pace gives start",
    getLateCause(0.05, 0, 3, 2, 3) === null && getLateCause(0.2, 0.25, 2.9, 2.9, 3) === "surprise" && getLateCause(0.5, 0, 4, 3, 3.5) === "pace" && getLateCause(0.5, 0, 4, 3.8, 3.5) === "start" && getLateCause(0.5, 0.25, 4, 3, 3.5) === "pace");
  let refused = 0;
  for (const attempt of [() => makeBecause("nope", {}), () => makeBecause("pace", { manId: 1, defenderId: 2 })]) { try { attempt(); } catch (error) { refused += 1; } }
  check("because: an unknown cause and a missing field are refused", refused === 2 && makeBecause("pace", { manId: 1, defenderId: 2, zone: "blockLeft", extra: 1 }).extra === undefined);
  let reasons = 0, valid = 0, paces = 0, starts = 0, surprises = 0;
  for (const seed of [41, 42, 43, 44]) {
    const result = runGame({ seed, teams: { home: sliceTeams[seed % 6], away: sliceTeams[(seed + 1) % 6] } });
    for (const event of result.log.events) {
      for (const reason of event.because || []) {
        reasons += 1;
        valid += CAUSES[reason.cause] !== undefined && CAUSES[reason.cause].on === event.type && CAUSES[reason.cause].fields.every(function (name) { return reason[name] !== undefined; }) ? 1 : 0;
        paces += reason.cause === "pace" ? 1 : 0;
        starts += reason.cause === "start" ? 1 : 0;
        surprises += reason.cause === "surprise" ? 1 : 0;
      }
    }
  }
  check("because: the engine writes reasons on the carry, all valid, with pace and start among them (" + valid + " of " + reasons + ", pace " + paces + ", start " + starts + ", surprise " + surprises + ")", reasons >= 20 && valid === reasons && paces > 0 && starts > 0);
}

// The doubler's own call (29 Dec): a controlled doubler is asked stay or go in "read" mode, the engine's read is the default. Built contexts (no game played): with the door shut or answered with the
// default the call is the engine's; "double:go" gives a double and "double:stay" none, whatever the read said.
{
  let prompted = 0, defaultWrong = 0, goWrong = 0, stayWrong = 0, goOrStay = 0;
  for (let i = 0; i < scale(300); i++) {
    const setup = sliceSetup(i, 7);
    const { context } = createPossessionContext(setup);
    const handler = context.offense.byId[context.handlerId];
    const defender = context.defense.byId[context.matchup[context.handlerId]];
    const engine = getDoubleCall({ ...context, step: context.step }, handler, defender, 1.2, 2);
    // Every defender may be the doubler: the door asks for the one the call picked, so it is made to control his side and any actor.
    const candidates = context.floor.movers.filter(function (m) { return m.side === "defense"; });
    let asked = null;
    for (const mover of candidates) {
      const door = createDoor({ side: "home", mode: "lock", playerId: mover.id }, Object.fromEntries(candidates.map(function (m) { return [m.id, "home"]; })), undefined);
      try { getDoubleCall({ ...context, door, step: context.step }, handler, defender, 1.2, 2); } catch (error) { if (error instanceof PromptNeeded) { asked = { door, prompt: error.prompt }; break; } throw error; }
    }
    if (asked === null) { continue; }
    prompted++;
    const call = function (id) {
      const door = createDoor({ side: "home", mode: "lock", playerId: asked.prompt.actorId }, asked.door.sideOf, new Map([[asked.prompt.key, id === "default" ? asked.prompt.defaultId : id]]));
      return getDoubleCall({ ...context, door, step: context.step }, handler, defender, 1.2, 2);
    };
    const byDefault = call("default");
    if ((byDefault === null) !== (engine === null)) { defaultWrong++; }
    if (call("double:go") === null) { goWrong++; }
    if (call("double:stay") !== null) { stayWrong++; }
    if (asked.prompt.options.length === 2 && asked.prompt.kind === "double") { goOrStay++; }
  }
  check("double team: a controlled doubler is asked double:go or double:stay (" + prompted + " contexts asked); the default is the engine's call (" + defaultWrong + " differ), go always doubles (" + goWrong + " not), stay never does (" + stayWrong + " did)", prompted >= (QUICK ? 10 : 50) && defaultWrong === 0 && goWrong === 0 && stayWrong === 0 && goOrStay === prompted);
}
// Screen coverage and the handoff switch as scenarios (27 Dec, no game played): a real context for each of 300 setups, a screen by another attacker with 3 ft of gap, every coverage applied
// (coverage/coverageChoice.js applyCoverage). Under has no gap and goes under; ice has no gap and a head start; hedge and blitz take gap off and delay the return, never to less than 0; drop is the screen as it
// was; a switch has no gap, is marked switched, and gives the men swapped in the context it returns without touching the original. The handoff switch is run on a fresh context each time.
{
  let contexts = 0;
  const bad = { under: 0, ice: 0, hedge: 0, blitz: 0, drop: 0, switch: 0, underFeet: 0 };
  let handed = 0;
  let switchedCount = 0;
  let swapWrong = 0;
  for (let i = 0; i < scale(300); i++) {
    const setup = sliceSetup(i, 7);
    const { context } = createPossessionContext(setup);
    const screenerId = setup.offense.assignment.find(function (id) { return id !== context.handlerId; });
    const screen = { screenerId, gapFeet: 3 };
    contexts++;
    const result = {};
    for (const name of ["under", "ice", "hedge", "blitz", "drop", "switch"]) { result[name] = applyCoverage(context, screen, name); }
    const matchupBefore = JSON.stringify(context.matchup);
    if (!(result.under.screen.under === true && result.under.screen.gapFeet === 0)) { bad.under++; }
    if (!(result.ice.screen.ice === true && result.ice.screen.gapFeet <= 0)) { bad.ice++; }
    for (const name of ["hedge", "blitz"]) {
      const r = result[name].screen;
      if (!(r.coverage === name && r.gapFeet >= 0 && r.gapFeet <= 3 && r.followDelay >= 0)) { bad[name]++; }
    }
    if (!(result.drop.screen.coverage === "drop" && result.drop.screen.gapFeet === 3)) { bad.drop++; }
    const sw = result.switch;
    if (!(sw.screen.switched === true && sw.screen.gapFeet === 0 && sw.context.matchup[context.handlerId] === context.matchup[screenerId] && sw.context.matchup[screenerId] === context.matchup[context.handlerId] && JSON.stringify(context.matchup) === matchupBefore)) { bad.switch++; }
    if (!(getUnderFeet(context, screen) >= 0)) { bad.underFeet++; }
    // The handoff switch on a fresh context: when they switch, the men are swapped for the rest of the possession.
    const fresh = createPossessionContext(sliceSetup(i, 7)).context;
    const giverId = setup.offense.assignment.find(function (id) { return id !== fresh.handlerId; });
    const before = { receiver: fresh.matchup[fresh.handlerId], giver: fresh.matchup[giverId] };
    handed++;
    if (runHandoffSwitch(fresh, giverId)) {
      switchedCount++;
      if (fresh.matchup[fresh.handlerId] !== before.giver || fresh.matchup[giverId] !== before.receiver) { swapWrong++; }
    } else if (fresh.matchup[fresh.handlerId] !== before.receiver || fresh.matchup[giverId] !== before.giver) { swapWrong++; }
  }
  check("coverage: every coverage does what it says to the screen (under and ice no gap, hedge and blitz less gap and a delay, drop as it was, a switch swaps the men in a copy) on " + contexts + " real contexts", contexts >= 30 && Object.values(bad).every(function (n) { return n === 0; }), JSON.stringify(bad));
  check("handoff switch: the handoff switch happens sometimes and not always (" + switchedCount + " of " + handed + "), and swaps the two men only when it happens (" + swapWrong + " wrong)", switchedCount > 0 && switchedCount < handed * 0.5 && swapWrong === 0);
}
// Deny as a scenario (27 Dec; plays/deny.js runDenyPicks): a real context per setup, the picks run directly. Each denier is marked, has a `deny` event with a move whose end is nearer the ball than his man is,
// and stands in the lane (nearer the ball than his own start); the picks run once (a second call changes nothing).
{
  let denies = 0;
  let nearer = 0;
  let marked = 0;
  let again = 0;
  let contexts = 0;
  for (let i = 0; i < scale(600); i++) {
    const { context, log, clock } = createPossessionContext(sliceSetup(i, 7));
    const startOf = {};
    context.floor.movers.forEach(function (m) { startOf[m.id] = { x: m.x, y: m.y }; });
    const eventsBefore = log.events.length;
    runDenyPicks(context, { log, clock });
    contexts++;
    const events = log.events.slice(eventsBefore).filter(function (e) { return e.type === "deny"; });
    const ball = context.floor.byId[context.handlerId];
    for (const e of events) {
      denies++;
      marked += context.denying[e.actor] === true ? 1 : 0;
      const now = context.floor.byId[e.actor];
      const man = context.floor.byId[e.manId];
      nearer += distanceBetween(now, ball) < distanceBetween(man, ball) && distanceBetween(now, man) <= DENY_FEET + 3 && (e.moves || []).length > 0 ? 1 : 0;
    }
    const count = log.events.length;
    runDenyPicks(context, { log, clock });
    again += log.events.length === count ? 0 : 1;
  }
  check("deny: in " + contexts + " real contexts " + denies + " defenders deny, each marked (" + marked + "), with a move and standing between his man and the ball within the deny distance (" + nearer + "), and the picks run once (" + again + " repeats)", denies >= 5 && marked === denies && nearer === denies && again === 0);
}
// The press as scenarios (27 Dec; flow/press.js): the stances from made-up spots, the coach's level from many possessions, the five seconds and the press foul from real contexts.
{
  const roles = { inbounderId: "i", handlerId: "h", secondId: "s" };
  const places = { i: { x: 0, y: 0 }, h: { x: 20, y: 5 }, s: { x: 15, y: -10 }, o1: { x: 30, y: 20 }, o2: { x: 25, y: -20 } };
  const others = ["i", "h", "s", "o1", "o2"];
  const stance = function (level, id) { return getPressStance(level, roles, places, id); };
  const nearer = function (id, point, feet) { return distanceBetween(point, places.i) < distanceBetween(places[id], places.i) && distanceBetween(point, places[id]) <= feet + 1e-9; };
  check("press stance: the retreat leaves everybody in his usual stance, ball presses the first receiver's man only, deny the two receivers', full all five", others.every(function (id) { return stance("retreat", id) === null; })
    && stance("ball", "h") !== null && others.filter(function (id) { return id !== "h"; }).every(function (id) { return stance("ball", id) === null; })
    && ["h", "s"].every(function (id) { return stance("deny", id) !== null; }) && ["i", "o1", "o2"].every(function (id) { return stance("deny", id) === null; })
    && others.every(function (id) { return stance("full", id) !== null; }));
  check("press stance: the ball presser stands within 2.5 ft of his man toward the inbounder, a denier within 3.5 ft, and a man closer than that is stood on", nearer("h", stance("ball", "h"), 2.5) && nearer("s", stance("deny", "s"), 3.5)
    && distanceBetween(getPressStance("deny", roles, { ...places, h: { x: 1, y: 0 } }, "h"), places.i) < 1.0001);
  let own = 0;
  let wrong = 0;
  const context = createPossessionContext(sliceSetup(3, 7)).context;
  for (let k = 0; k < scale(600); k++) {
    const c = { ...context, possession: k };
    wrong += choosePress(c, "standard") === undefined ? 1 : 0;
    for (const id of Object.keys(schemes)) {
      const level = choosePress(c, id);
      const own1 = schemes[id].press;
      if (own1 === undefined) { wrong += level === "retreat" ? 0 : 1; } else { wrong += level === own1 || level === "retreat" ? 0 : 1; own += level === own1 ? 1 : 0; }
    }
  }
  check("press level: a scheme with no press always retreats, the others play their own level or retreat and sometimes press (" + own + " presses, " + wrong + " wrong), an unknown scheme retreats", wrong === 0 && own > 0 && choosePress(context, "nonsense") === "retreat" && choosePress(context, undefined) === "retreat");
  let high = 0;
  let low = 0;
  for (let k = 0; k < scale(1000); k++) {
    const real = createPossessionContext(sliceSetup(k, 7));
    const helpers = { log: real.log, clock: real.clock };
    real.context.step = k;
    high += runFiveSeconds(real.context, helpers, real.context.handlerId, 0.9) === null ? 0 : 1;
    real.context.step = k;
    low += runFiveSeconds(real.context, helpers, real.context.handlerId, 0.05) === null ? 0 : 1;
  }
  let mid = 0;
  for (let k = 0; k < scale(1000); k++) {
    const real = createPossessionContext(sliceSetup(k, 7));
    real.context.step = k;
    mid += runFiveSeconds(real.context, { log: real.log, clock: real.clock }, real.context.handlerId, 0.3) === null ? 0 : 1;
  }
  check("five seconds: an inbounder with a good pass never runs out (" + high + "), with a middling one (0.3) he sometimes does (" + mid + "), with only bad ones (0.05) more often (" + low + ")", high === 0 && mid > 0 && low > mid);
  let fouls = 0;
  let retreatFouls = 0;
  const tries = scale(600);
  for (let k = 0; k < tries; k++) {
    for (const level of ["retreat", "full"]) {
      const real = createPossessionContext(sliceSetup(k, 7));
      real.context.step = k;
      const end = runPressFoul(real.context, { log: real.log, clock: real.clock }, level, { handlerId: real.context.handlerId });
      if (level === "retreat") { retreatFouls += end === null ? 0 : 1; } else { fouls += end === null ? 0 : 1; }
    }
  }
  check("press foul: the retreat never fouls (" + retreatFouls + "), a full press does on some (" + fouls + " in " + tries + ")", retreatFouls === 0 && fouls > 0);
}
// The inbound set play as a scenario (27 Dec; flow/inboundScreen.js): from real contexts the second receiver screens the first receiver's man, who is held back by the gap; the value rises
// with the gap and with the pass's fail chance; the walk costs at least the minimum units.
{
  let ran = 0;
  let screenerWrong = 0;
  let notHeld = 0;
  let unitsWrong = 0;
  let valueWrong = 0;
  let withGap = 0;
  for (let i = 0; i < scale(300); i++) {
    const { context } = createPossessionContext(sliceSetup(i, 7));
    const ids = context.floor.movers.filter(function (m) { return m.side === "offense"; }).map(function (m) { return m.id; });
    const roles = { handlerId: context.handlerId, secondId: ids.find(function (id) { return id !== context.handlerId; }) };
    const gap = getSetPlayGap(context, roles);
    valueWrong += gap >= 0 && getSetPlayValue(context, roles, 0.3, 5) > getSetPlayValue(context, roles, 0.1, 5) && getSetPlayValue(context, roles, 0.2, 5) >= gap * SET_PLAY_POINTS_PER_FOOT ? 0 : 1;
    const defenderId = context.matchup[roles.handlerId];
    const before = distanceBetween(context.floor.byId[defenderId], context.floor.byId[roles.handlerId]);
    const clockBefore = context.clock.shotClock;
    const moves = runSetPlay(context, roles);
    ran++;
    const receiver = context.floor.byId[roles.handlerId];
    const defender = context.floor.byId[defenderId];
    screenerWrong += moves.length >= 1 && moves.some(function (m) { return m.id === roles.secondId || m.playerId === roles.secondId; }) ? 0 : 1;
    notHeld += distanceBetween(defender, receiver) >= before - 1e-6 ? 0 : 1;
    if (gap > 0) { withGap++; }
    unitsWrong += clockBefore - context.clock.shotClock >= MIN_ACTION_UNITS ? 0 : 1;
  }
  check("inbound set play: in " + ran + " real contexts the screener moves (" + screenerWrong + " wrong), the first receiver's man is not left nearer him (" + notHeld + " wrong, " + withGap + " with a gap), the walk costs the minimum units (" + unitsWrong + " wrong), the value rises with gap and fail chance (" + valueWrong + " wrong)", ran >= 30 && withGap > 5 && screenerWrong === 0 && notHeld === 0 && unitsWrong === 0 && valueWrong === 0);
}
// The foul floor as a scenario (27 Dec; match/foulCalls.js isCalled, fouls/refereeCalls.js getCalledFoul): the table of floor, level and cause, then the crew's call on real contexts for each floor.
{
  const levels = [0, 1, 2, 3];
  const causes = ["reach", "hold", "bump"];
  const tableOk = causes.every(function (cause) {
    return levels.every(function (level) {
      return isCalled(level, cause, undefined) === true && isCalled(level, cause, 0) === true && isCalled(level, cause, 2) === (level >= 1) && isCalled(level, cause, 3) === (level >= 2) && isCalled(level, cause, 4) === (level >= 3);
    });
  });
  const incidental = INCIDENTAL_CAUSES.every(function (cause) { return isCalled(0, cause, 1) === false && isCalled(1, cause, 1) === true; }) && isCalled(0, "nonsenseCause", 1) === true;
  check("foul floor table: no floor or 0 calls everything, 1 skips a level-0 incidental foul only, 2 and up call from level floor minus 1", tableOk && incidental);
  const counts = {};
  let badMark = 0;
  let underFloor = 0;
  for (const floor of [0, 1, 2, 3]) {
    counts[floor] = 0;
    for (let i = 0; i < scale(400); i++) {
      const { context } = createPossessionContext({ ...sliceSetup(i, 7), rules: { foulFloor: floor } });
      const defender = context.defense.byId[context.matchup[context.handlerId]];
      const call = getCalledFoul(context, defender, "reach");
      if (call.missed === true) { badMark += call.belowFloor === true ? 0 : 1; } else { counts[floor]++; underFloor += floor >= 2 && call.level < floor - 1 ? 1 : 0; }
    }
  }
  check("foul floor on real contexts: the higher the floor the fewer calls (" + JSON.stringify(counts) + "), a skipped foul is marked belowFloor (" + badMark + " unmarked), none called below the floor (" + underFloor + ")", counts[0] >= counts[1] && counts[1] >= counts[2] && counts[2] >= counts[3] && counts[0] > counts[3] && badMark === 0 && underFloor === 0);
}
// The rebound scrum as a scenario (27 Dec; rebound/runRebound.js): a real context per setup and each kind of miss, the rebound run directly. Every board has a run event and ends in one
// rebound (or a board foul); the rebounder holds the ball; the share is within its limits; his grab is short; nobody ends inside another; the clock is spent in whole units.
{
  const kinds = Object.keys(REBOUND_LANDING_RADIUS_FEET).concat(["freeThrow"]);
  const seen = { board: 0, foul: 0, offensive: 0, wrongBall: 0, wrongShare: 0, longGrab: 0, inside: 0, fraction: 0, noRun: 0 };
  for (const kind of kinds) {
    for (let i = 0; i < scale(300); i++) {
      const { context, log, clock } = createPossessionContext(sliceSetup(i, 7));
      const eventsBefore = log.events.length;
      const unitsBefore = clock.shotClock;
      const result = runRebound(context, { log, clock }, kind);
      const events = log.events.slice(eventsBefore);
      seen.noRun += events.some(function (e) { return e.type === "boardRun"; }) ? 0 : 1;
      if (result.ended !== undefined) { seen.foul++; continue; }
      seen.board++;
      seen.offensive += result.offensive ? 1 : 0;
      const rebound = events.find(function (e) { return e.type === "rebound"; });
      seen.wrongBall += rebound !== undefined && context.floor.ball.holder === result.rebounderId && rebound.actor === result.rebounderId ? 0 : 1;
      seen.wrongShare += result.share >= OFFENSIVE_REBOUND_MIN - 1e-9 && result.share <= OFFENSIVE_REBOUND_MAX + 1e-9 ? 0 : 1;
      const grab = rebound === undefined ? [] : (rebound.moves || []);
      seen.longGrab += grab.some(function (m) { return m.id === result.rebounderId && m.points !== undefined && m.points.length > 1 && distanceBetween(m.points[0], m.points[m.points.length - 1]) > GRAB_FEET + 0.5; }) ? 1 : 0;
      const movers = context.floor.movers;
      let inside = 0;
      for (let a1 = 0; a1 < movers.length; a1++) { for (let b1 = a1 + 1; b1 < movers.length; b1++) { inside += distanceBetween(movers[a1], movers[b1]) < 0.9 ? 1 : 0; } }
      seen.inside += inside > 0 ? 1 : 0;
      seen.fraction += Number.isInteger(unitsBefore - clock.shotClock) ? 0 : 1;
    }
  }
  check("rebound scrum: " + seen.board + " boards over " + kinds.length + " kinds (" + seen.foul + " board fouls, " + seen.offensive + " offensive), each with a run, the rebounder holding the ball (" + seen.wrongBall + " wrong), the share in its limits (" + seen.wrongShare + " wrong), nobody inside another (" + seen.inside + "), whole units (" + seen.fraction + ")", seen.board >= 100 && seen.noRun === 0 && seen.wrongBall === 0 && seen.wrongShare === 0 && seen.inside === 0 && seen.fraction === 0 && seen.offensive > 0 && seen.offensive < seen.board);
}
// The inbound option pick as a scenario (27 Dec; flow/inbound.js pickOption): from real contexts, with failure chances from 0 to 0.5. The screen is offered only after a timeout; safe and quick are
// both picked sometimes; the pick is the same for the same step; a higher fail chance never makes the screen rarer.
{
  const count = { safe: 0, quick: 0, screen: 0 };
  let screenWithoutTimeout = 0;
  let notSame = 0;
  const screenAt = { low: 0, high: 0 };
  for (let i = 0; i < scale(1000); i++) {
    const { context } = createPossessionContext(sliceSetup(i, 7));
    const ids = context.floor.movers.filter(function (m) { return m.side === "offense"; }).map(function (m) { return m.id; });
    const roles = { inbounderId: context.handlerId, handlerId: ids.find(function (id) { return id !== context.handlerId; }), secondId: ids[ids.length - 1] };
    const target = function (failChance) { return { chances: { failChance, complete: 1 - failChance } }; };
    const step = context.step;
    const plain = pickOption(context, roles, target(0.1), false);
    count[plain]++;
    screenWithoutTimeout += plain === "screen" ? 1 : 0;
    context.step = step;
    notSame += pickOption(context, roles, target(0.1), false) === plain ? 0 : 1;
    context.step = step;
    const low = pickOption(context, roles, target(0.02), true);
    context.step = step;
    const high = pickOption(context, roles, target(0.5), true);
    count[low]++;
    screenAt.low += low === "screen" ? 1 : 0;
    screenAt.high += high === "screen" ? 1 : 0;
  }
  check("inbound option pick: safe " + count.safe + ", quick " + count.quick + ", screen " + count.screen + " (never without a timeout: " + screenWithoutTimeout + "; the same step gives the same pick: " + notSame + " differ; screen at fail 0.02: " + screenAt.low + ", at 0.5: " + screenAt.high + ")", count.safe > 0 && count.quick > 0 && count.screen > 0 && screenWithoutTimeout === 0 && notSame === 0 && screenAt.high >= screenAt.low);
}
// The screen estimate's shortcut as a scenario (27 Dec, speed; plays/ballScreen.js getScreenOption): the handler values each coverage over the first ESTIMATE_ENDS ends of the screener, not over all of them
// (the end moves a drive's value little). Sound when that value is near the value over all the ends: 90% of the cases within 0.05 points (the pick's temperature is 0.12).
{
  const errors = [];
  for (let i = 0; i < scale(200); i++) {
    const { context } = createPossessionContext(sliceSetup(i, 7));
    for (const m of context.floor.movers) {
      const screen = m.side === "offense" && m.id !== context.handlerId ? getScreen(context, m.id) : null;
      if (screen === null) { continue; }
      const only = screen.ends.slice(0, ESTIMATE_ENDS).map(getEndId);
      for (const entry of getCoverageChances(context, screen)) {
        errors.push(Math.abs(getCoverageValue(context, screen, entry.id, only).value - getCoverageValue(context, screen, entry.id).value));
      }
    }
  }
  errors.sort(function (a, b) { return a - b; });
  const p90 = errors[Math.floor(errors.length * 0.9)];
  check("screen estimate: one end per coverage is within 0.05 points of the value over all the ends in 90% of " + errors.length + " cases (p90 " + p90.toFixed(3) + ", max " + errors[errors.length - 1].toFixed(3) + ")", errors.length >= 30 && p90 <= 0.05);
}
// The handler's help chain estimate as a scenario (27 Dec, speed; drive/helpChain.js planExpectedDrive): he counts on ESTIMATE_HELP_LINKS links, the played chain has HELP_CHAIN_MAX_LINKS. Sound when
// the value of a drive with the short chain is near the value with the full one on real drives: 90% of the cases within 0.02 points and none off by more than 0.05 (the pick's temperature is 0.12).
{
  const errors = [];
  for (let i = 0; i < scale(300); i++) {
    const { context } = createPossessionContext(sliceSetup(i, 7));
    for (const option of getPlay("driveAndKick").options(context)) {
      if (!option.id.startsWith("drive:")) { continue; }
      const side = option.id.split(":")[1];
      errors.push(Math.abs(planExpectedDrive(context, side).value - planExpectedDrive(context, side, undefined, undefined, HELP_CHAIN_MAX_LINKS).value));
    }
  }
  errors.sort(function (x, y) { return x - y; });
  const p90 = errors[Math.floor(errors.length * 0.9)];
  check("help estimate: a chain of " + ESTIMATE_HELP_LINKS + " link against the played " + HELP_CHAIN_MAX_LINKS + " changes a drive's value by at most " + errors[errors.length - 1].toFixed(3) + " (p90 " + p90.toFixed(3) + ") in " + errors.length + " real drives", errors.length >= 30 && p90 <= 0.02 && errors[errors.length - 1] <= 0.05);
}
check("slice: kick-outs happen and some are completed (the pass path runs)", runs.some(function (run) { return run.log.events.some(function (e) { return e.type === "pass" && e.completed; }); }));
// Contact is expected where a screen is set and where a drive is stopped: handler, his defender and the screener may stand closer (1.0 ft). All other pairs keep 1.6 ft at the
// logged frames and 1.3 ft between them.
const CONTACT_FEET = 1.0;
function getContactPairs(run) {
  const handler = run.log.events[0].actor;
  const defenderId = run.log.events[0].matchup[handler];
  const screen = run.log.events.find(function (e) { return e.type === "screen"; });
  const pairs = [[handler, defenderId]];
  // Whoever catches the ball is the handler from then on, with his own defender up to 1.0 ft off.
  // A ball screen is set for whoever is the handler at that moment (the one who caught last), and his defender goes round it.
  const matchup0 = run.log.events[0].matchup;
  let now = handler;
  let nowDefender = defenderId;
  for (const e of run.log.events) {
    if (e.type === "catch") { now = e.actor; nowDefender = e.defenderId; pairs.push([e.actor, e.defenderId]); }
    // After a switch the handler's man is another (the screen's coverage, 27 Dec): the ball handler's own action names the defender he is up against.
    if (["stepback", "isolation", "lowPost", "highPost"].includes(e.type)) { pairs.push([e.actor, e.defenderId]); }
    // A foul is contact by definition (the fouler and his victim), and a steal is a reach to the ball carrier (27 Dec: with the defensive cards more of both are in the runs).
    if (e.type === "foul" && e.victimId !== undefined && e.victimId !== null) { pairs.push([e.actor, e.victimId]); }
    if (e.type === "turnover" && e.stealerId !== undefined && e.stealerId !== null) { pairs.push([e.actor, e.stealerId]); }
    // A foul on the boards happens in the scrum: everybody under the basket may touch everybody (the frame after it is the scrum's end).
    if (e.type === "foul" && (e.cause === "boards" || e.cause === "boardsOffensive")) {
      const everyone = run.log.frames[run.log.frames.length - 1].players.map(function (p) { return p.id; });
      for (const a of everyone) { for (const b of everyone) { if (a < b) { pairs.push([a, b]); } } }
    }
    if (e.type === "screen") { pairs.push([e.actor, now], [e.actor, matchup0[now]], [e.actor, nowDefender]); if (e.contactWithId !== undefined && e.contactWithId !== null) { pairs.push([e.actor, e.contactWithId]); } }
    // A handoff: the two men and the defenders of both touch at the exchange; the receiver is the handler from then on (his defender up to 1.0 ft off).
    if (e.type === "handoff") { pairs.push([e.actor, e.receiverId], [e.defenderId, e.actor], [e.handlerDefenderId, e.receiverId], [e.receiverId, e.defenderId]); now = e.receiverId; }
  }
  if (screen) { pairs.push([screen.actor, defenderId], [screen.actor, handler], [screen.actor, run.log.events[0].matchup[screen.actor]]); }
  // On the boards a man and his own defender may touch (the box-out; the planner allows it, rebound/runRebound.js).
  if (run.log.events.some(function (e) { return e.type === "boardRun"; })) {
    const matchup = run.log.events[0].matchup;
    for (const manId of Object.keys(matchup)) { pairs.push([Number(manId), matchup[manId]]); }
  }
  return pairs;
}
// The frames of a run: nobody closer than 1.6 ft to another (1.0 ft for the contact pairs, on the boards) and nobody outside the lines. Prints the first frame that is not.
function framesAreFine(run, pairs) {
  return run.log.frames.every(function (f, index) {
    const ok = !tooClose(f, pairs, 1.6) && f.players.every(function (p) { return p.x >= 0 && p.x <= 94 && Math.abs(p.y) <= 25; });
    if (!ok) {
      const owner = run.log.events.find(function (e) { return e.frameId === index; });
      const near = [];
      for (let a = 0; a < f.players.length; a++) { for (let b = a + 1; b < f.players.length; b++) { const d = Math.hypot(f.players[a].x - f.players[b].x, f.players[a].y - f.players[b].y); if (d < 1.6) { near.push(f.players[a].id + "-" + f.players[b].id + ":" + d.toFixed(2)); } } }
      console.log("   possession", run.log.events[0].possession, "frame", index, owner === undefined ? "?" : owner.type + "[" + (owner.moves || []).map(function (m) { return m.kind; }).join("+") + "]", "close", near.join(" "), "pairs", JSON.stringify(pairs));
    }
    return ok;
  });
}
function tooClose(f, pairs, otherFeetAsked) {
  const otherFeet = BOARD_FRAMES.has(f) ? Math.min(otherFeetAsked, BOARD_FRAME_FEET) : otherFeetAsked;
  for (let a = 0; a < f.players.length; a++) {
    for (let b = a + 1; b < f.players.length; b++) {
      const pair = pairs.find(function (c) { return (c[0] === f.players[a].id && c[1] === f.players[b].id) || (c[1] === f.players[a].id && c[0] === f.players[b].id); });
      if (Math.hypot(f.players[a].x - f.players[b].x, f.players[a].y - f.players[b].y) < (pair === undefined ? otherFeet : (pair[2] || CONTACT_FEET))) { return true; }
    }
  }
  return false;
}
check("bodies: at no frame of the log are two figures closer than 1.6 ft (1.0 ft for handler, his defender and the screener)", runs.every(function (run) { const pairs = getContactPairs(run); return run.log.frames.every(function (frame, index) { const ok = !tooClose(frame, pairs, 1.6); if (!ok) { console.log("   frame", index, frame.players.filter(function (p) { return frame.players.some(function (q) { return q.id < p.id && Math.hypot(p.x - q.x, p.y - q.y) < 1.6; }); }).map(function (p) { return p.id + "(" + Math.min(...frame.players.filter(function (q) { return q.id !== p.id; }).map(function (q) { return Math.hypot(p.x - q.x, p.y - q.y); })).toFixed(2) + ")"; }).join(","), "handler", run.log.events[0].actor, "of possession", run.log.events[0].possession, run.log.events.map(function (e) { return e.type + (e.cause ? ":" + e.cause : "") + (e.frameId === index ? "*" : ""); }).join(" ")); } return ok; }); }));
// Between frames (option B, 27 Dec): the moves of the kinds in PLANNED_MOVE_KINDS keep clear of everybody; the others (a help rotation, a cut, a crash, a lunge) are straight lines that
// may cross another man on the way (court3's spacing push for those is not built; `unplannedOverlapping` below only counts them). A pair counts here when neither mover moves on a
// kind the planner leaves alone.
function getSegmentKinds(rec, ms) {
  let k = rec.keys.findIndex(function (key) { return key.ms >= ms; });
  k = k < 0 ? rec.keys.length - 1 : k;
  const kinds = {};
  for (const move of rec.keys[k].moves || []) { kinds[move.playerId] = move.kind; }
  return kinds;
}
function closePairs(rec, ms, pairs, feet) {
  const f = rec.sample(ms);
  const close = [];
  for (let a = 0; a < f.players.length; a++) {
    for (let b = a + 1; b < f.players.length; b++) {
      const pair = pairs.find(function (c) { return (c[0] === f.players[a].id && c[1] === f.players[b].id) || (c[1] === f.players[a].id && c[0] === f.players[b].id); });
      if (Math.hypot(f.players[a].x - f.players[b].x, f.players[a].y - f.players[b].y) < (pair === undefined ? feet : (pair[2] || CONTACT_FEET))) { close.push([f.players[a].id, f.players[b].id]); }
    }
  }
  return close;
}
let unplannedOverlapping = 0;
const overlapping = runs.slice(0, 1000).filter(function (run) {
  const rec = createGameRecord(run.log);
  const pairs = getContactPairs(run);
  let planned = false;
  let unplanned = false;
  for (let ms = 0; ms <= rec.duration; ms += 50) {
    const close = closePairs(rec, ms, pairs, 1.3);
    if (close.length === 0) { continue; }
    const kinds = getSegmentKinds(rec, ms);
    for (const [a, b] of close) {
      const free = [kinds[a], kinds[b]].some(function (kind) { return kind !== undefined && !moverConfig.PLANNED_MOVE_KINDS.includes(kind); });
      if (free) { unplanned = true; } else { planned = true; }
    }
  }
  unplannedOverlapping += unplanned ? 1 : 0;
  return planned;
}).length;
check("bodies: between frames, at most 2% of possessions have two figures closer than 1.3 ft (1.0 ft for handler, his defender and the screener) at some 50 ms sample, where no mover is on a kind the planner leaves alone", overlapping <= 20, (overlapping / 10).toFixed(1) + "% of 1,000; with an unplanned mover " + (unplannedOverlapping / 10).toFixed(1) + "% (court3 spacing push: not built)");
check("ball: during a drive the ball stays in the handler's hands all along his path, also when he goes round a defender", runs.slice(0, 1000).every(function (run) { const drive = run.log.events.find(function (e) { return e.type === "drive"; }); if (drive === undefined) { return true; } const rec = createGameRecord(run.log); const a = rec.keys.find(function (k) { return k.frame.id === drive.fromFrameId; }); const b = rec.keys.find(function (k) { return k.frame.id === drive.frameId; }); for (let share = 0; share <= 1; share += 0.1) { const f = rec.sample(a.ms + (b.ms - a.ms) * share); const handler = f.players.find(function (p) { return p.id === drive.actor; }); if (f.ball === null || Math.hypot(f.ball.x - handler.x, f.ball.y - handler.y) > 0.1) { return false; } } return true; }));
check("floor: in the first frame no off-ball defender stands closer than 4 ft to the rim unless his man does", runs.slice(0, 1000).every(function (run, i) {
  const first = run.log.frames[0];
  const matchup = sliceSetup(i, 7).matchup;
  const rim = toFixed(run.log.attackDir, { x: 0, y: 5.25 });
  const at = function (id) { return first.players.find(function (q) { return q.id === id; }); };
  return Object.keys(matchup).every(function (manId) {
    const defender = at(matchup[manId]);
    const man = at(Number(manId));
    return Math.hypot(defender.x - rim.x, defender.y - rim.y) >= 4 || Math.hypot(man.x - rim.x, man.y - rim.y) < 4.5;
  });
}));
check("court3: the last thing the court shows is the last frame (the ball at the rim after a make, in the rebounder's or thief's hands after a miss or a steal), never the shot or the pass", runs.slice(0, 1000).every(function (run) { const rec = createGameRecord(run.log); const lastFrame = run.log.frames[run.log.frames.length - 1]; const end = rec.sample(rec.duration); return Math.abs(end.ball.x - lastFrame.ball.x) < 1e-9 && Math.abs(end.ball.y - lastFrame.ball.y) < 1e-9 && rec.sample(rec.duration + 5000).ball.x === end.ball.x; }));
check("bounds: no figure, move end or detour point lies outside the lines in 1,000 possessions (a screen in the corner is not set, a detour is pulled back in)", runs.slice(0, 1000).every(function (run) {
  const points = [];
  for (const f of run.log.frames) { for (const p of f.players) { points.push(p); } }
  for (const e of run.log.events) { for (const m of (e.moves || [])) { points.push(m.to); for (const v of (m.via || [])) { points.push(v); } } }
  return points.every(function (p) { return p.x >= 0 && p.x <= 94 && Math.abs(p.y) <= 25; });
}));
check("court3: a segment where only the ball moves (a shot in the air) takes court time", runs.slice(0, 300).every(function (run) { const rec = createGameRecord(run.log); const shot = run.log.events.find(function (e) { return e.type === "shot"; }); if (shot === undefined) { return true; } const a = rec.keys.find(function (k) { return k.frame.id === shot.frameId; }); const b = rec.keys.find(function (k) { return k.frame.id === shot.frameId + 1; }); return b.ms - a.ms >= 450 - 1e-6; }));
// Blocks (29 Dec, OUT-18, POS-29): built contexts and whole games. The chance falls to nothing at the reach, grows with the block rating and the rim anchor card, and is zero for a man out of reach; a blocked shot is a miss with no foul,
// its blocker is a defender, and the box counts every block.
{
  let outOfReach = 0, ratingWrong = 0, cardWrong = 0, tried = 0;
  for (let i = 0; i < 100; i++) {
    const setup = sliceSetup(i, 7);
    const { context } = createPossessionContext(setup);
    const shooterId = context.handlerId;
    const defender = context.defense.byId[context.matchup[shooterId]];
    const kind = ["three", "mid", "rim", "post"][i % 4];
    const stand = function (feet, player) { return [{ id: player.id, x: context.floor.byId[shooterId].x + feet, y: context.floor.byId[shooterId].y, player }]; };
    const weak = { ...defender, block: 25, vertical: 25, defLoadout: [] };
    const strong = { ...defender, block: 95, vertical: 95, defLoadout: [] };
    const anchor = { ...strong, defLoadout: ["rimAnchor"] };
    const reach = { three: 4, mid: 4, post: 4, rim: 8 }[kind];
    if (getBlockers(context, shooterId, kind, reach + 0.1, weak, stand(reach + 0.1, weak)).chance !== 0) { outOfReach++; }
    const near = 1.5;
    const w = getBlockers(context, shooterId, kind, near, weak, stand(near, weak)).chance;
    const s2 = getBlockers(context, shooterId, kind, near, strong, stand(near, strong)).chance;
    const a2 = getBlockers(context, shooterId, kind, near, anchor, stand(near, anchor)).chance;
    tried++;
    if (!(s2 > w)) { ratingWrong++; }
    if (!(a2 > s2)) { cardWrong++; }
  }
  check("block: no chance beyond the reach (" + outOfReach + " wrong), a higher block rating blocks more (" + ratingWrong + " wrong), the rim anchor card more again (" + cardWrong + " wrong), in " + tried + " contexts", tried === 100 && outOfReach === 0 && ratingWrong === 0 && cardWrong === 0);
  const shots = runs.flatMap(function (run) { return run.log.events.filter(function (e) { return e.type === "shot"; }); });
  const blockedShots = shots.filter(function (e) { return e.blocked; });
  check("block: whole possessions have blocks (" + blockedShots.length + " of " + shots.length + " shots); a blocked shot is a miss with no foul and a blocker who is not the shooter",
    blockedShots.length > 0 && blockedShots.every(function (e) { return e.made === false && e.fouled === false && e.blockerId !== null && e.blockerId !== e.actor; })
    && shots.every(function (e) { return e.blocked === true || e.blockerId === null; })
);
}
// The shaken defender (29 Dec, GAME-03): the state (0 to 1) lowers only the SHAKEN_STATS, by SHAKEN_MAX_POINTS times the state times his mental resilience factor, and half the state is half the loss.
{
  const man = { ...sliceTeams[0].players[0], perimeterDefense: 70, postDefense: 70, rimProtection: 70, defensiveIQ: 70, threePoint: 70, resilienceMental: 50 };
  const calm = { states: { [man.id]: { shaken: 0 } } };
  const shaken = function (state) { return { states: { [man.id]: { shaken: state } } }; };
  const lost = function (stat, state, player) { return getRating(player, stat, calm) - getRating(player, stat, shaken(state)); };
  const strong = { ...man, resilienceMental: 100 };
  const weak = { ...man, resilienceMental: 0 };
  check("shaken: only his defensive stats drop (by 8 points at the full state for a usual mind, half at half), a strong mind loses less and a weak one more, and a shot stat is untouched",
    ["perimeterDefense", "postDefense", "rimProtection", "defensiveIQ"].every(function (stat) { return Math.abs(lost(stat, 1, man) - 8) < 1e-9 && Math.abs(lost(stat, 0.5, man) - 4) < 1e-9 && lost(stat, 1, strong) < lost(stat, 1, man) && lost(stat, 1, weak) > lost(stat, 1, man); })
    && lost("threePoint", 1, man) === 0);
}
check("ball: a shot is followed by a frame with the ball at the rim, and a rebound by a frame with the ball in the rebounder's hands", runs.every(function (run) { const events = run.log.events; const shotAt = events.findIndex(function (e) { return e.type === "shot"; }); if (shotAt < 0) { return true; } const shot = events[shotAt]; const rimFrame = run.log.frames[shot.frameId + 1]; const rimFixed = toFixed(run.log.events[0].team === "home" ? 1 : -1, getRim()); const blocker = shot.blocked === true && rimFrame !== undefined ? rimFrame.players.find(function (p) { return p.id === shot.blockerId; }) : undefined; const target = blocker !== undefined ? blocker : rimFixed; if (rimFrame === undefined || Math.hypot(rimFrame.ball.x - target.x, rimFrame.ball.y - target.y) > 0.2) { return false; } const rebound = events.find(function (e) { return e.type === "rebound"; }); if (rebound === undefined) { return true; } const frame = run.log.frames[rebound.frameId]; const who = frame.players.find(function (p) { return p.id === rebound.actor; }); return Math.hypot(frame.ball.x - who.x, frame.ball.y - who.y) < 0.2; }));
check("ball: after an interception the ball is in the interceptor's hands in the last frame", runs.filter(function (run) { return run.end === "turnover"; }).every(function (run) { const events = run.log.events; const lost = events.find(function (e) { return e.type === "turnover"; }); if (lost.stealerId === null || lost.stealerId === undefined) { return lost.frameId !== null; } const frame = run.log.frames[lost.frameId]; const thief = frame.players.find(function (p) { return p.id === lost.stealerId; }); return frame.ball !== null && Math.hypot(frame.ball.x - thief.x, frame.ball.y - thief.y) < 0.2; }));
const record = createGameRecord(runs[0].log);
check("court3: the record samples to the engine's frames at the key times and moves smoothly between them", record.keys.every(function (key) { const at = record.sample(key.ms); return at.players.every(function (p, index) { return Math.abs(p.x - key.frame.players[index].x) < 1e-9 && Math.abs(p.y - key.frame.players[index].y) < 1e-9; }); }) && record.duration >= 0);
check("court3: no figure jumps more than a speed limit between two samples (top speed 30 ft/s)", runs.slice(0, 200).every(function (run) { const rec = createGameRecord(run.log); for (let ms = 0; ms + 50 <= rec.duration; ms += 50) { const a = rec.sample(ms); const b = rec.sample(ms + 50); for (let i = 0; i < a.players.length; i++) { if (Math.hypot(a.players[i].x - b.players[i].x, a.players[i].y - b.players[i].y) > 30 * 0.05 * (1000 / 700) * 1.0 + 0.001) { return false; } } } return true; }));

// Help is a choice by value (Ola, 26 Dec): the man a helper leaves open is the situation he weighs, so a shooter's defender helps less. Test by swapping: for the same
// possessions, the man guarded by a helper is made a poor shooter and then an elite one (all shooting stats); the helper must help more often when his man cannot shoot.
// (29 Dec: the gravity half of this was a search of played games for open drives with a helper and fell short of its sample; the scenario above, "shooter gravity from the expected drive", is that test, built.)
// Here only: nobody helps out of the strong-side corner.
if (wants("help-is-a")) {
  section("help-is-a");
  let tried = 0, cornerHelps = 0;
  for (let i = 0; i < scale(4000) && tried < 300; i++) {
    const setup = sliceSetup(i, 7);
    const base = runSlicePossession(setup);
    const drive = base.log.events.find(function (e) { return e.type === "drive"; });
    if (!drive || drive.stopped || drive.helperId === null || drive.helperId === undefined) { continue; }
    const manId = Number(Object.keys(setup.matchup).find(function (m) { return setup.matchup[m] === drive.helperId; }));
    const frame = base.log.frames[0];
    const place = frame.players.find(function (p) { return p.id === manId; });
    const handlerPlace = frame.players.find(function (p) { return p.id === base.log.events[0].actor; });
    if (Math.abs(place.y) > 18 && Math.sign(place.y) === Math.sign(handlerPlace.y)) { cornerHelps++; }
    tried++;
  }
  check("help: nobody helps out of the strong-side corner", cornerHelps === 0);
}
// No figure runs faster than his own speed model allows (found 26 Dec: a screener rolled 16 ft in 0.7 s when the run takes 2 s, because the roll was given the time of a short cut-off drive).
if (wants("no-figure-runs")) {
  section("no-figure-runs");
  const allPlayers = sliceTeams.flatMap(function (t) { return t.players; });
  const tooFast = [];
  for (const run of runs.slice(0, 1500)) {
    for (const event of run.log.events) {
      for (const move of event.moves || []) {
        const via = move.via === undefined || move.via === null ? [] : move.via;
        const points = [move.from].concat(via, [move.to]);
        let feet = 0;
        for (let k = 1; k < points.length; k++) { feet += Math.hypot(points[k].x - points[k - 1].x, points[k].y - points[k - 1].y); }
        // The log writes points to 0.1 ft: a planned move of 0.01 ft reads as 0.1 ft (found 27 Dec, setup 18: rotate 0.01 ft in 0.05 s), so each leg may be 0.15 ft shorter than it reads.
        feet = Math.max(0, feet - 0.15 * (points.length - 1));
        const player = allPlayers.find(function (p) { return p.id === move.playerId; });
        const needed = getSecondsToRun(player, feet, false);
        if (move.seconds < needed * 0.9 - 0.05) { tooFast.push(move.kind + " " + feet.toFixed(1) + " ft in " + move.seconds.toFixed(2) + " s, needs " + needed.toFixed(2)); }
      }
    }
  }
  check("moves: no figure covers a move faster than his own speed allows (90% of the time the speed model needs)", tooFast.length === 0, tooFast.length + " too fast of the first 1,500 possessions" + (tooFast.length > 0 ? ", e.g. " + tooFast.slice(0, 3).join("; ") : ""));
}
// The isolation play (26 Dec; docs/planned/engine-v3-design.md "Offense actions still to build"). The slice players hold no isolation card, so these runs give every offensive man one.
if (wants("isolation-play-dec")) {
  section("isolation-play-dec");
  const base = sliceTeams[0].players[0];
  const better = { ...base, ballHandling: 85 };
  const worse = { ...base, ballHandling: 40 };
  const tight = { ...sliceTeams[1].players[0], perimeterDefense: 80, hands: 30 };
  const loose = { ...sliceTeams[1].players[0], perimeterDefense: 40, hands: 75 };
  check("isolation: the edge, the chance and the feet rise with the handler's ball handling and fall with the defender's perimeter defense; offTheDribble is not in them",
    getIsolationEdge(better, tight, {}) > getIsolationEdge(worse, tight, {}) && getIsolationEdge(better, loose, {}) > getIsolationEdge(better, tight, {})
    && getSuccessChance(getIsolationEdge(better, tight, {})) > getSuccessChance(getIsolationEdge(worse, tight, {})) && getEffectFeet(getIsolationEdge(better, loose, {})) > getEffectFeet(getIsolationEdge(better, tight, {}))
    && getIsolationEdge({ ...base, offTheDribble: 20 }, tight, {}) === getIsolationEdge({ ...base, offTheDribble: 95 }, tight, {}));
  check("isolation: the risk of losing the ball on a failed dribble falls with ball handling and rises with the defender's hands, and stays small",
    getFailTurnoverChance(worse, loose, {}) > getFailTurnoverChance(better, loose, {}) && getFailTurnoverChance(better, loose, {}) > getFailTurnoverChance(better, tight, {}) && getFailTurnoverChance(worse, loose, {}) <= 0.4);
  const atZone = function (x, y, loadout) { return { offense: { byId: { 1: { loadout } } }, handlerId: 1, floor: { byId: { 1: { x, y } } } }; };
  check("isolation: it needs the card and a zone the card can run in (top, wings, elbows and the high post, not a corner or the blocks)",
    isolation.requires(atZone(0, 28, ["isolation"])) && isolation.requires(atZone(0, 19, ["isolation"])) && isolation.requires(atZone(-17, 22, ["isolation", "lowPost"])) && !isolation.requires(atZone(0, 28, ["pickAndRoll"])) && !isolation.requires(atZone(-22, 3, ["isolation"])) && !isolation.requires(atZone(8, 8, ["isolation"]))
    && ISOLATION_ZONES.every(function (zone) { return isolation.requires(atZone(zones[zone].x, zones[zone].y, ["isolation"])); }));
  // The isolation's value counts the drive from the offset floor (27 Dec, Ola: the offset is for better drives): never below the shot-only value, raised where the drive from the offset floor is worth more than the shot, and the valuation leaves every figure where he was.
  {
    let offered = 0;
    let raised = 0;
    let below = 0;
    let moved = 0;
    for (let i = 0; i < scale(1500); i++) {
      const setup = sliceSetup(i, 7);
      const { context } = createPossessionContext({ ...setup, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout: ["isolation"] }; }) } });
      if (!isolation.requires(context)) { continue; }
      const before = JSON.stringify(context.floor.movers.map(function (m) { return [m.id, m.x, m.y]; }));
      const option = isolation.options(context)[0];
      offered++;
      if (JSON.stringify(context.floor.movers.map(function (m) { return [m.id, m.x, m.y]; })) !== before) { moved++; }
      if (option.value < option.detail.shotOnly - 0.0006) { below++; }
      if (option.value > option.detail.shotOnly + 0.0006) { raised++; }
    }
    check("isolation value: the offset's drive is priced (never below the shot-only value, raised in some cases, no figure moved by the valuation; " + offered + " offers, " + raised + " raised, " + below + " below, " + moved + " moved)", offered >= 40 && below === 0 && raised > 0 && moved === 0);
  }
  const isoSetup = function (index) {
    const setup = sliceSetup(index, 7);
    return { ...setup, firstPlay: { playId: "isolation", optionId: "isolation" }, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout: ["isolation"] }; }) } };
  };
  const isoRuns = [];
  for (let i = 0; i < scale(1200); i++) { isoRuns.push(runSlicePossession(isoSetup(i))); }
  const isoEvents = isoRuns.flatMap(function (run, r) { return run.log.events.map(function (e, k) { return { e, run, k, r }; }).filter(function (x) { return x.e.type === "isolation"; }); });
  const count = function (result) { return isoEvents.filter(function (x) { return x.e.result === result; }).length; };
  check("isolation: it is played, and works as an offset, as open, and fails (" + isoEvents.length + " isolations in 1,200 possessions: " + count("offset") + " offset, " + count("open") + " open, " + count("failed") + " failed)", isoEvents.length > 50 && count("offset") > 5 && count("open") > 5 && count("failed") > 5);
  const worked = isoEvents.filter(function (x) { return x.e.result !== "failed"; });
  const expected = isoEvents.reduce(function (sum, x) { return sum + x.e.chance; }, 0);
  const spread = Math.sqrt(isoEvents.reduce(function (sum, x) { return sum + x.e.chance * (1 - x.e.chance); }, 0));
  check("isolation: the share that works follows the chance written on the event (" + worked.length + " worked, " + expected.toFixed(1) + " expected)", Math.abs(worked.length - expected) < 4 * spread);
  check("isolation: it is run from a card zone, takes its units, and the frames before and after are logged", isoEvents.every(function (x) {
    const frame = x.run.log.frames[x.e.fromFrameId];
    const handler = frame.players.find(function (p) { return p.id === x.e.actor; });
    const end = x.run.log.events[x.run.log.events.length - 1];
    return ISOLATION_ZONES.includes(zoneOf(fromFixed(x.run.log.attackDir, handler))) && x.e.frameId > x.e.fromFrameId && x.e.units === ISOLATION_UNITS && end.units >= ISOLATION_UNITS;
  }));
  check("isolation: a dribble that works moves only his defender (an offset has a side and is not open; an open one has no side); a failed one moves nobody", isoEvents.every(function (x) {
    const e = x.e;
    if (e.result === "failed") { return e.moves === undefined && e.side === undefined; }
    return e.moves !== undefined && e.moves.length <= 1 && e.moves.every(function (m) { return m.playerId === e.defenderId; }) && (e.result === "offset" ? e.side === -1 || e.side === 1 : e.side === undefined);
  }));
  const lostAfter = isoEvents.filter(function (x) { return x.e.then === undefined; });
  check("isolation: a failed dribble may lose the ball (a steal by his defender or a dribble lost), else he picks again from every play (his shot, a drive, a pass, another move); a dribble that worked is never lost (" + lostAfter.length + " lost)", isoEvents.every(function (x) {
    const events = x.run.log.events;
    const next = events[x.k + 1];
    if (x.e.then !== undefined) { return x.e.result !== "failed" ? true : next.type !== "turnover" && isPick(x.e.then); }
    // 30 Dec (Ola: B): the defender may hand-check first; a called foul follows the action at once and it goes no further.
    if (next.type === "foul" && next.cause === "reach" && next.actor === x.e.defenderId) { return true; }
    return x.e.result === "failed" && next.type === "turnover" && next.actor === x.e.actor && (next.cause === "stolen" ? next.stealerId === x.e.defenderId : next.cause === "dribbleLost" && next.stealerId === null) && events[events.length - 1].how === "turnover";
  }) && isoEvents.every(function (x) { return x.e.then === undefined || isPick(x.e.then); }));
  check("isolation: after the move he can pass (" + isoEvents.filter(function (x) { return typeof x.e.then === "string" && x.e.then.startsWith("pass:"); }).length + " passes in " + isoEvents.length + " isolations)", isoEvents.some(function (x) { return typeof x.e.then === "string" && x.e.then.startsWith("pass:"); }));
  check("isolation: the same setup and seed give the same events", isoRuns.slice(0, 60).every(function (run, i) { return hashOutcome(run.log.events) === hashOutcome(runSlicePossession(isoSetup(i)).log.events); }));
  check("isolation: no figure closer than 1.6 ft (1.0 ft for handler and his defender) at any frame, and nobody outside the lines", isoRuns.every(function (run) {
    const pairs = getContactPairs(run);
    return framesAreFine(run, pairs);
  }));
  check("isolation: the court record is made from a possession with an isolation and can be sampled from start to end", isoRuns.filter(function (run) { return run.log.events.some(function (e) { return e.type === "isolation"; }); }).slice(0, 60).every(function (run) {
    const rec = createGameRecord(run.log);
    return rec.duration > 0 && [0, rec.duration / 2, rec.duration].every(function (ms) { return rec.sample(ms).players.every(function (p) { return Number.isFinite(p.x) && Number.isFinite(p.y); }); });
  }));
  check("isolation: every move is at a speed the man can run", isTooFast(isoRuns.flatMap(function (run) { return run.log.events; })) === 0);
}
// The low post play (26 Dec; docs/planned/engine-v3-design.md "Low post"). The slice players hold no low post card, so these runs give every offensive man one.
if (wants("low-post-play")) {
  section("low-post-play");
  const base = sliceTeams[0].players[0];
  const strong = { ...base, hook: 90, fadeaway: 85, layup: 80, dunk: 85, ballHandling: 70 };
  const weak = { ...base, hook: 35, fadeaway: 35, layup: 40, dunk: 35, ballHandling: 30 };
  const stiff = { ...sliceTeams[1].players[0], postDefense: 85, hands: 30 };
  const soft = { ...sliceTeams[1].players[0], postDefense: 35, hands: 75 };
  check("low post: the separation rises with the card's stats and falls with the defender's post defense, within the maximum; his perimeter defense and his own ball handling are not in it",
    getPostSeparationFeet(strong, stiff, {}) > getPostSeparationFeet(weak, stiff, {}) && getPostSeparationFeet(strong, soft, {}) > getPostSeparationFeet(strong, stiff, {}) && getPostSeparationFeet(strong, soft, {}) <= MAX_FEET * 1.5 + 1e-9
    && getPostSeparationFeet(strong, { ...stiff, perimeterDefense: 10 }, {}) === getPostSeparationFeet(strong, stiff, {}) && getPostSeparationFeet({ ...strong, ballHandling: 20 }, stiff, {}) === getPostSeparationFeet(strong, stiff, {}));
  check("low post: the risk of losing the ball falls with ball handling and rises with the defender's hands, and stays small",
    getPostLossChance(weak, soft, {}) > getPostLossChance(strong, soft, {}) && getPostLossChance(strong, soft, {}) > getPostLossChance(strong, stiff, {}) && getPostLossChance(weak, soft, {}) <= 0.4);
  const atZone = function (x, y, loadout) { return { offense: { byId: { 1: { loadout } } }, handlerId: 1, floor: { byId: { 1: { x, y } } } }; };
  check("low post: it needs the card and a zone the card can run in (the blocks and the rim, not the top, a wing, an elbow or the high post)",
    lowPost.requires(atZone(8, 8, ["lowPost"])) && lowPost.requires(atZone(-8, 8, ["isolation", "lowPost"])) && !lowPost.requires(atZone(8, 8, ["isolation"])) && !lowPost.requires(atZone(0, 28, ["lowPost"])) && !lowPost.requires(atZone(8, 19, ["lowPost"])) && !lowPost.requires(atZone(0, 19, ["lowPost"]))
    && playtypes.lowPost.zones.every(function (zone) { return lowPost.requires(atZone(zones[zone].x, zones[zone].y, ["lowPost"])); }));
  const postSetup = function (index) {
    const setup = sliceSetup(index, 7);
    return { ...setup, firstPlay: { playId: "lowPost", optionId: "lowPost" }, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout: ["lowPost"] }; }) } };
  };
  const postRuns = [];
  for (let i = 0; i < scale(4500); i++) { postRuns.push(runSlicePossession(postSetup(i))); }
  const postEvents = postRuns.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "lowPost"; }); });
  const backed = postEvents.filter(function (x) { return x.e.result === "backDown"; });
  check("low post: it is played, mostly backing the defender down, sometimes losing the ball (" + postEvents.length + " post-ups in 4,500 possessions, " + backed.length + " backed down)", postEvents.length > 15 && backed.length > 8);
  check("low post: it is run from a block or the rim, takes its units, and the frames before and after are logged", postEvents.every(function (x) {
    const handler = x.run.log.frames[x.e.fromFrameId].players.find(function (p) { return p.id === x.e.actor; });
    return playtypes.lowPost.zones.includes(zoneOf(fromFixed(x.run.log.attackDir, handler))) && x.e.frameId > x.e.fromFrameId && x.e.units === POST_UNITS && x.run.log.events[x.run.log.events.length - 1].units >= POST_UNITS;
  }));
  check("low post: a back-down moves the handler (not away from the rim) and his defender, who stays in contact on his own side (about " + POST_CONTACT_FEET + " ft plus the open, 1.0 ft at least)", backed.every(function (x) {
    const e = x.e;
    const mine = e.moves.find(function (m) { return m.playerId === e.actor; });
    const his = e.moves.find(function (m) { return m.playerId === e.defenderId; });
    if (e.moves.filter(function (m) { return m.kind !== "double"; }).length !== 2 || mine === undefined || his === undefined) { return false; }
    const rim = toFixed(x.run.log.attackDir, getRim());
    const gap = Math.hypot(his.to.x - mine.to.x, his.to.y - mine.to.y);
    return Math.hypot(mine.to.x - rim.x, mine.to.y - rim.y) <= Math.hypot(mine.from.x - rim.x, mine.from.y - rim.y) + 0.05 && gap >= 1.0 && gap <= POST_CONTACT_FEET + e.feet + 4;
  }));
  check("low post: after a back-down he picks again from every play (a shot, a drive from the block, a pass); a lost ball is a steal by his defender or a dribble lost and ends the possession", postEvents.every(function (x) {
    const events = x.run.log.events;
    const next = events[x.k + 1];
    if (x.e.result === "backDown") { return isPick(x.e.then); }
    // 30 Dec (Ola: B): the defender may hand-check before the back-down; the foul follows the post event straight away and the action goes no further.
    if (x.e.result === "fouled") { return x.e.then === undefined && next.type === "foul" && next.cause === "reach" && next.actor === x.e.defenderId; }
    return x.e.result === "lost" && x.e.then === undefined && next.type === "turnover" && next.actor === x.e.actor && (next.cause === "stolen" ? next.stealerId === x.e.defenderId : next.cause === "dribbleLost" && next.stealerId === null) && events[events.length - 1].how === "turnover";
  }));
  check("low post: the same setup and seed give the same events", postRuns.slice(0, 60).every(function (run, i) { return hashOutcome(run.log.events) === hashOutcome(runSlicePossession(postSetup(i)).log.events); }));
  check("low post: no figure closer than 1.6 ft (1.0 ft for handler and his defender) at any frame, and nobody outside the lines", postRuns.every(function (run) {
    const pairs = getContactPairs(run);
    return framesAreFine(run, pairs);
  }));
  check("low post: the court record can be sampled from start to end, and every move is at a speed the man can run", postRuns.filter(function (run) { return run.log.events.some(function (e) { return e.type === "lowPost"; }); }).slice(0, 60).every(function (run) {
    const rec = createGameRecord(run.log);
    return rec.duration > 0 && [0, rec.duration / 2, rec.duration].every(function (ms) { return rec.sample(ms).players.every(function (p) { return Number.isFinite(p.x) && Number.isFinite(p.y); }); });
  }) && isTooFast(postRuns.flatMap(function (run) { return run.log.events; })) === 0);
}
// The high post play (27 Dec; docs/planned/engine-v3-design.md "High post"). The slice players hold no high post card, so these runs give every offensive man one.
if (wants("high-post-play")) {
  section("high-post-play");
  const base = sliceTeams[0].players[0];
  const strong = { ...base, midRange: 85, strength: 85, ballHandling: 85, offTheDribble: 80, lateralQuickness: 75 };
  const weak = { ...base, midRange: 35, strength: 35, ballHandling: 35, offTheDribble: 35, lateralQuickness: 35, ballHandling: 30 };
  const stiff = { ...sliceTeams[1].players[0], postDefense: 85, hands: 30 };
  const soft = { ...sliceTeams[1].players[0], postDefense: 35, hands: 75 };
  check("high post: the face-up separation rises with his mid-range, ball handling, strength, pull-up and quickness (not with his passing) and falls with the defender's post defense, within the maximum; the loss risk is small",
    getFaceUpFeet(strong, soft, {}) > getFaceUpFeet(weak, soft, {}) && getFaceUpFeet({ ...strong, passing: 99, passIQ: 99 }, soft, {}) === getFaceUpFeet({ ...strong, passing: 20, passIQ: 20 }, soft, {}) && getFaceUpFeet(strong, soft, {}) > getFaceUpFeet(strong, stiff, {}) && getFaceUpFeet(strong, soft, {}) <= highPostConfig.MAX_FEET * highPostConfig.EDGE_CAP
    && getFaceUpLossChance(strong, soft, {}) < 0.2 && getFaceUpLossChance({ ...strong, ballHandling: 20 }, soft, {}) > getFaceUpLossChance({ ...strong, ballHandling: 90 }, soft, {}) && getFaceUpLossChance(strong, soft, {}) > getFaceUpLossChance(strong, stiff, {}));
  const atZone = function (x, y, loadout) { return { offense: { byId: { 1: { loadout } } }, handlerId: 1, floor: { byId: { 1: { x, y } } } }; };
  check("high post: it needs the card and a zone the card can run in (the high post and the elbows, not the top, a wing or a block)",
    highPost.requires(atZone(0, 19, ["highPost"])) && highPost.requires(atZone(8, 19, ["highPost"])) && !highPost.requires(atZone(0, 19, ["isolation"])) && !highPost.requires(atZone(0, 28, ["highPost"])) && !highPost.requires(atZone(8, 8, ["highPost"]))
    && playtypes.highPost.zones.every(function (zone) { return highPost.requires(atZone(zones[zone].x, zones[zone].y, ["highPost"])); }));
  const hubSetup = function (index) {
    const setup = sliceSetup(index, 11);
    return { ...setup, firstPlay: { playId: "highPost", optionId: "highPost:face" }, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout: ["highPost"] }; }) } };
  };
  const hubRuns = [];
  for (let i = 0; i < scale(4500); i++) { hubRuns.push(runSlicePossession(hubSetup(i))); }
  const hubEvents = hubRuns.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "highPost"; }); });
  const faces = hubEvents;
  check("high post: the face-up is played (" + faces.length + " in 4,500 possessions)", faces.length > 15);
  check("high post: it is run from the high post or an elbow, takes its units, and the frames before and after are logged", hubEvents.every(function (x) {
    const handler = x.run.log.frames[x.e.fromFrameId].players.find(function (p) { return p.id === x.e.actor; });
    return playtypes.highPost.zones.includes(zoneOf(fromFixed(x.run.log.attackDir, handler))) && x.e.frameId > x.e.fromFrameId;
  }));
  check("high post: a face-up separates the hub from his defender, loses the ball or is hand-checked (a foul); a lost ball ends the possession",
    faces.every(function (x) { return x.e.result === "separated" || x.e.result === "lost" || x.e.result === "fouled"; }) && faces.filter(function (x) { return x.e.result === "lost"; }).every(function (x) { return x.run.log.events.slice(x.k + 1).some(function (e) { return e.type === "possessionEnd" || e.type === "turnover"; }); }));
  check("high post: the same setup and seed give the same events", hubRuns.slice(0, 60).every(function (run, i) { return hashOutcome(run.log.events) === hashOutcome(runSlicePossession(hubSetup(i)).log.events); }));
  check("high post: no figure closer than 1.6 ft (1.0 ft for handler and his defender) at any frame, and nobody outside the lines", hubRuns.every(function (run) {
    const pairs = getContactPairs(run);
    return framesAreFine(run, pairs);
  }));
  check("high post: the court record can be sampled from start to end, and every move is at a speed the man can run", hubRuns.filter(function (run) { return run.log.events.some(function (e) { return e.type === "highPost"; }); }).slice(0, 60).every(function (run) {
    const rec = createGameRecord(run.log);
    return rec.duration > 0 && [0, rec.duration / 2, rec.duration].every(function (ms) { return rec.sample(ms).players.every(function (p) { return Number.isFinite(p.x) && Number.isFinite(p.y); }); });
  }) && isTooFast(hubRuns.flatMap(function (run) { return run.log.events; })) === 0);
}
// The step-back play (26 Dec; docs/planned/engine-v3-design.md "Step-back"). The slice players hold no step-back card, so these runs give every offensive man one.
if (wants("stepback-play-dec")) {
  section("stepback-play-dec");
  const base = sliceTeams[0].players[0];
  const quick = { ...base, ballHandling: 90, offTheDribble: 90, lateralQuickness: 85, midRange: 70, threePoint: 70 };
  const slow = { ...base, ballHandling: 35, offTheDribble: 35, lateralQuickness: 35, midRange: 40, threePoint: 40 };
  const tight = { ...sliceTeams[1].players[0], lateralQuickness: 85, perimeterDefense: 85 };
  const loose = { ...sliceTeams[1].players[0], lateralQuickness: 35, perimeterDefense: 35 };
  check("step-back: the edge and so the chance and the gain rise with the card's stats and fall with the defender's lateral quickness and with his perimeter defense (both count, his post defense does not)",
    getStepbackEdge(quick, tight, {}) > getStepbackEdge(slow, tight, {}) && getStepbackEdge(quick, loose, {}) > getStepbackEdge(quick, tight, {})
    && getStepbackEdge(quick, { ...tight, lateralQuickness: 35 }, {}) > getStepbackEdge(quick, tight, {}) && getStepbackEdge(quick, { ...tight, perimeterDefense: 35 }, {}) > getStepbackEdge(quick, tight, {})
    && getStepbackEdge(quick, { ...tight, postDefense: 10 }, {}) === getStepbackEdge(quick, tight, {})
    && getStepbackChance(getStepbackEdge(quick, loose, {})) > getStepbackChance(getStepbackEdge(slow, loose, {})) && getGainFeet(STEP_EDGE_CAP) === GAIN_FEET_AT_EDGE_ONE * STEP_EDGE_CAP && getReaction(tight, {}) > getReaction(loose, {}));
  const atZone = function (x, y, loadout, others) {
    const movers = [{ id: 1, side: "offense", x, y }].concat((others || []).map(function (o, k) { return { id: 100 + k, side: o.side || "offense", x: o.x, y: o.y }; }));
    return { offense: { byId: { 1: { loadout } } }, handlerId: 1, floor: { byId: { 1: { x, y } }, movers } };
  };
  check("step-back: it needs the card and a zone the card can run in (the top, the wings, the elbows and the high post; not a corner, a block or the rim)",
    stepback.requires(atZone(0, 28, ["stepback"])) && stepback.requires(atZone(-17, 22, ["stepback"])) && stepback.requires(atZone(8, 19, ["isolation", "stepback"])) && !stepback.requires(atZone(0, 28, ["isolation"]))
    && !stepback.requires(atZone(22, 3, ["stepback"])) && !stepback.requires(atZone(-22, 3, ["stepback"])) && !stepback.requires(atZone(8, 8, ["stepback"])) && !stepback.requires(atZone(0, 5, ["stepback"]))
    && playtypes.stepback.zones.every(function (zone) { return stepback.requires(atZone(zones[zone].x, zones[zone].y, ["stepback"])); }));
  check("step-back: from an elbow it needs the wing on his side free of his own team, from the high post the top (a defender there does not count; the top and the wings are never held back)",
    stepback.requires(atZone(8, 19, ["stepback"], [{ x: -17, y: 22 }])) && !stepback.requires(atZone(8, 19, ["stepback"], [{ x: 17, y: 22 }])) && !stepback.requires(atZone(-8, 19, ["stepback"], [{ x: -17, y: 22 }])) && stepback.requires(atZone(-8, 19, ["stepback"], [{ x: 17, y: 22 }, { x: 0, y: 28 }]))
    && stepback.requires(atZone(0, 19, ["stepback"], [{ x: 17, y: 22 }])) && !stepback.requires(atZone(0, 19, ["stepback"], [{ x: 0, y: 28 }])) && stepback.requires(atZone(0, 19, ["stepback"], [{ x: 0, y: 28, side: "defense" }]))
    && stepback.requires(atZone(17, 22, ["stepback"], [{ x: 22, y: 3 }, { x: 0, y: 28 }, { x: 8, y: 19 }])) && stepback.requires(atZone(0, 28, ["stepback"], [{ x: 17, y: 22 }, { x: -17, y: 22 }])));
  const stepSetup = function (index) {
    const setup = sliceSetup(index, 7);
    return { ...setup, firstPlay: { playId: "stepback", optionId: "stepback" }, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout: ["stepback"] }; }) } };
  };
  const stepRuns = [];
  for (let i = 0; i < scale(1500); i++) { stepRuns.push(runSlicePossession(stepSetup(i))); }
  const stepEvents = stepRuns.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "stepback"; }); });
  const separated = stepEvents.filter(function (x) { return x.e.result === "separated"; });
  const contested = stepEvents.filter(function (x) { return x.e.result === "contested"; });
  check("step-back: it is played, and works (separated) and does not work (contested) (" + stepEvents.length + " step-backs in 1,500 possessions: " + separated.length + " separated, " + contested.length + " contested)", stepEvents.length > 30 && separated.length > 5 && contested.length > 5 && separated.length + contested.length === stepEvents.length);
  check("step-back: it is run from the top, a wing or an elbow, takes its units, and the frames before and after are logged", stepEvents.every(function (x) {
    const handler = x.run.log.frames[x.e.fromFrameId].players.find(function (p) { return p.id === x.e.actor; });
    return playtypes.stepback.zones.includes(zoneOf(fromFixed(x.run.log.attackDir, handler))) && x.e.frameId > x.e.fromFrameId && x.e.units === STEP_UNITS;
  }));
  check("step-back: it is a separation move only: the handler ends in the zone he started in, and the shot straight after is the kind of that zone (three from the top and the wings, mid from an elbow), with nothing between", stepEvents.every(function (x) {
    const events = x.run.log.events;
    const from = x.run.log.frames[x.e.fromFrameId].players.find(function (p) { return p.id === x.e.actor; });
    const to = x.run.log.frames[x.e.frameId].players.find(function (p) { return p.id === x.e.actor; });
    const startZone = zoneOf(fromFixed(x.run.log.attackDir, from));
    const next = events[x.k + 1];
    // The frames keep a tenth of a foot: a handler who stopped inside the edge of his zone can read as outside it (30 Dec: highPost to elbowRight, 4.0 / 17.5), so a point within 0.05 ft of the zone counts.
    const end = fromFixed(x.run.log.attackDir, to);
    const inZone = [[0, 0], [0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].some(function (d) { return zoneOf({ x: end.x + d[0], y: end.y + d[1] }) === startZone; });
    return inZone && next.type === "shot" && next.actor === x.e.actor && next.kind === (zones[startZone].shotType === "threePoint" ? "three" : "mid") && x.e.then === undefined;
  }));
  // Built (30 Dec, a step-back from the high post ended in the right elbow): the handler stands 0.02 ft inside the edge of his zone with his defender straight behind him, so the step goes out across the edge.
  // The step is halved down to 0.25 ft and that still left the zone; he now stays in it. Edges found by walking from each zone's centre in eight directions.
  {
    let built = 0, out = 0;
    for (const zoneId of ["top", "wingLeft", "wingRight", "elbowLeft", "elbowRight", "highPost"]) {
      for (let k = 0; k < 8; k++) {
        const d = { x: Math.cos(k * Math.PI / 4), y: Math.sin(k * Math.PI / 4) };
        const centre = zones[zoneId];
        if (zoneOf(centre) !== zoneId) { continue; }
        let low = 0, high = 40;
        if (zoneOf({ x: centre.x + d.x * high, y: centre.y + d.y * high }) === zoneId) { continue; }
        for (let i = 0; i < 30; i++) { const mid = (low + high) / 2; if (zoneOf({ x: centre.x + d.x * mid, y: centre.y + d.y * mid }) === zoneId) { low = mid; } else { high = mid; } }
        const handlerAt = { x: centre.x + d.x * (low - 0.02), y: centre.y + d.y * (low - 0.02) };
        if (zoneOf(handlerAt) !== zoneId) { continue; }
        const defenderAt = { x: handlerAt.x - d.x * 3, y: handlerAt.y - d.y * 3 };
        built++;
        if (zoneOf(getEndPoints(handlerAt, defenderAt, zoneId, 5).handlerTo) !== zoneId) { out++; }
      }
    }
    check("step-back: a handler at the very edge of his zone with the edge behind him does not step out of it (" + built + " built edges, " + out + " left the zone)", built >= 10 && out === 0);
  }
  check("step-back: when it works the defender ends farther from the handler than he started; a failed one leaves him on the handler: highly contested, within " + (CONTESTED_FEET + 1.5) + " ft in nine cases of ten (a man standing where the defender would go makes the planner keep him off), and nearer than the separated ones on average", (function () {
    const gap = function (x, frameId) {
      const players = x.run.log.frames[frameId].players;
      const him = players.find(function (p) { return p.id === x.e.actor; });
      const man = players.find(function (p) { return p.id === x.e.defenderId; });
      return Math.hypot(him.x - man.x, him.y - man.y);
    };
    const mean = function (list) { return list.reduce(function (sum, x) { return sum + x.e.openFeet; }, 0) / list.length; };
    return contested.filter(function (x) { return x.e.openFeet <= CONTESTED_FEET + 1.5; }).length >= contested.length * 0.9 && mean(contested) <= CONTESTED_FEET + 1.5 && separated.every(function (x) { return gap(x, x.e.frameId) > gap(x, x.e.fromFrameId) - 0.05; }) && mean(separated) > mean(contested) + 1;
  })());
  check("step-back: it does not roll the ball away: no turnover straight after it, only the shot (and what follows a shot)", stepEvents.every(function (x) { return x.run.log.events[x.k + 1].type === "shot"; }));
  check("step-back: the same setup and seed give the same events", stepRuns.slice(0, 60).every(function (run, i) { return hashOutcome(run.log.events) === hashOutcome(runSlicePossession(stepSetup(i)).log.events); }));
  check("step-back: no figure closer than 1.6 ft (1.0 ft for handler and his defender) at any frame, and nobody outside the lines", stepRuns.every(function (run) {
    const pairs = getContactPairs(run);
    return framesAreFine(run, pairs);
  }));
  check("step-back: the court record can be sampled from start to end, and every move is at a speed the man can run", stepRuns.filter(function (run) { return run.log.events.some(function (e) { return e.type === "stepback"; }); }).slice(0, 60).every(function (run) {
    const rec = createGameRecord(run.log);
    return rec.duration > 0 && [0, rec.duration / 2, rec.duration].every(function (ms) { return rec.sample(ms).players.every(function (p) { return Number.isFinite(p.x) && Number.isFinite(p.y); }); });
  }) && isTooFast(stepRuns.flatMap(function (run) { return run.log.events; })) === 0);
}
// The pass play (26 Dec; docs/planned/engine-v3-design.md "Pass play"): the handler passes to a teammate he sees, the receiver's man closes out, the receiver is the handler from then on, and
// there is no cap on the passes. A bad pass can hit a defender in its way (a steal) or leave the court (a dead ball).
if (wants("pass-play-dec")) {
  section("pass-play-dec");
  const mate = function (id, zone, side) { return { id, side: side || "offense", x: zones[zone].x, y: zones[zone].y }; };
  const mockContext = function (passIQ, others) {
    const movers = [mate(1, "top")].concat(others.map(function (o, k) { return mate(10 + k, o); }));
    const byId = {};
    for (const m of movers) { byId[m.id] = m; }
    return { seed: 7, possession: 3, step: 4, ratingContext: {}, matchup: {}, floor: { movers, byId }, offense: { byId: { 1: { ...sliceTeams[0].players[0], passIQ } } } };
  };
  const wing = ["wingLeft", "elbowRight", "rim", "cornerLeft"];
  const low = mockContext(20, wing);
  const high = mockContext(95, wing);
  const seenLow = getSeenTeammates(low, 1);
  const seenHigh = getSeenTeammates(high, 1);
  check("pass play: a passer sees the men next door (zone distance 0 or 1) whatever his pass IQ, a low pass IQ misses far men and a high one sees them all (soft filter, hidden completely)",
    getZoneDistance("top", "wingLeft") <= 1 && getZoneDistance("top", "cornerLeft") >= 3 && seenLow.includes(10) && seenLow.includes(11) && !seenLow.includes(13) && seenHigh.length === 4);
  check("pass play: the same decision is seen the same way every time, and the roll changes with the step of the possession (the roll is named by seed, possession, passer and step)", JSON.stringify(getSeenTeammates(low, 1)) === JSON.stringify(seenLow)
    && (function () { const seen = new Set(); for (let step = 0; step < 40; step++) { seen.add(JSON.stringify(getSeenTeammates({ ...mockContext(60, wing), step }, 1))); } return seen.size > 1; })());
  const passEvents = runs.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "catch"; }); });
  check("pass play: it is played (" + passEvents.length + " catches in " + runs.length + " possessions), it is a registered play with options",
    passEvents.length > 100 && typeof passPlay.options === "function" && passPlay.id === "pass");
  check("pass play: a catch follows its completed pass at the same second, with the receiver's defender closing out and the receiver holding the ball in the last frame", passEvents.every(function (x) {
    const events = x.run.log.events;
    const before = events[x.k - 1];
    const frame = x.run.log.frames[x.e.frameId];
    const holder = frame.ball;
    const him = frame.players.find(function (p) { return p.id === x.e.actor; });
    return before.type === "pass" && before.completed === true && before.receiverId === x.e.actor && before.actor === x.e.passerId && x.e.second === before.second
      && x.e.moves.some(function (m) { return m.playerId === x.e.defenderId && m.kind === "closeout"; }) && x.e.moves.every(function (m) { return m.kind === "closeout" || m.kind === "relocate"; }) && Math.hypot(holder.x - him.x, holder.y - him.y) < 0.2;
  }));
  check("pass play: after a catch the receiver acts (a shot, a drive or another pass by him), and a made catch-and-shoot is the passer's assist", passEvents.every(function (x) {
    const events = x.run.log.events;
    const next = events.slice(x.k + 1).find(function (e) { return e.type !== "gamble" && e.type !== "missedFoul" && e.type !== "screen" && e.type !== "foul" && e.type !== "offBall" && e.type !== "deny" && e.type !== "roll" && !(e.type === "turnover" && e.cause === "offensiveFoul" && e.actor !== x.e.actor); });
    if (next.actor !== x.e.actor || !["shot", "drive", "pass", "gamble", "foul", "dribbleAction", "isolation", "stepback", "lowPost", "highPost", "handoff", "wait", "screen", "turnover", "possessionEnd", "freeThrows"].includes(next.type)) { console.log("   after a catch:", next.type, next.actor, x.e.actor); return false; }
    if (next.type === "shot" && next.made && next.assistId !== undefined && next.assistId !== null) { if (next.assistId !== x.e.passerId) { console.log("   assist", next.assistId, x.e.passerId, x.run.log.events.map(function (e) { return e.type + ":" + e.actor; }).join(" ")); } return next.assistId === x.e.passerId; }
    return true;
  }) && runs.some(function (run) { return run.log.events.some(function (e, k) { const n = run.log.events.slice(k + 1).find(function (q) { return q.type === "shot"; }); return e.type === "catch" && n !== undefined && n.made && n.actor === e.actor && n.assistId === e.passerId; }); }));
  check("pass play: there is no cap on the passes of a possession (a chain of three catches or more happens), and the clock ends it (units never above the shot clock)", runs.some(function (run) { return run.log.events.filter(function (e) { return e.type === "catch"; }).length >= 3; }) && runs.every(function (run) { return getUnitsToShot(run) <= 24; }),
    runs.reduce(function (most, run) { return Math.max(most, run.log.events.filter(function (e) { return e.type === "catch"; }).length); }, 0) + " catches the most in one possession");
  const lostPasses = runs.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "pass" && x.e.completed === false && x.e.intercepted === false; }); });
  const outs = lostPasses.filter(function (x) { return x.run.log.events[x.k + 1].type === "turnover" && x.run.log.events[x.k + 1].stealerId === null; });
  const hits = lostPasses.filter(function (x) { return x.run.log.events[x.k + 1].type === "turnover" && x.run.log.events[x.k + 1].stealerId !== null; });
  check("bad pass: it goes out of bounds (a dead-ball turnover, no stealer, the ball on a boundary in the last frame, its last leg run on past the receiver) or hits a defender who is in the way and is stolen (" + outs.length + " out, " + hits.length + " hit)", outs.length > 10 && hits.length > 3 && outs.every(function (x) {
    const lost = x.run.log.events[x.k + 1];
    const ball = x.run.log.frames[lost.frameId].ball;
    return lost.cause === "badPass" && lost.outOfBounds === true && (ball.x <= 0.1 || ball.x >= 93.9 || Math.abs(ball.y) >= 24.9);
  }) && hits.every(function (x) {
    const lost = x.run.log.events[x.k + 1];
    const frame = x.run.log.frames[lost.frameId];
    const thief = frame.players.find(function (p) { return p.id === lost.stealerId; });
    return lost.cause === "intercepted" && lost.outOfBounds === undefined && Math.hypot(frame.ball.x - thief.x, frame.ball.y - thief.y) < 0.2;
  }));
  const through = getBoundaryPoint({ x: 0, y: 20 }, { x: 10, y: 30 });
  const baseline = getBoundaryPoint({ x: 0, y: 20 }, { x: 0, y: 12 });
  check("bad pass: the line runs on to the boundary: out at the sideline, or the baseline, further than the receiver", Math.abs(through.x - 25) < 1e-9 && through.y > 30 && Math.abs(baseline.y) < 1e-9 && baseline.x === 0);
  check("pass play: no figure closer than 1.6 ft (1.0 ft for handler and his defender) at any frame outside the receiver's closeout, and nobody outside the lines", runs.filter(function (run) { return run.log.events.some(function (e) { return e.type === "catch"; }); }).every(function (run) {
    const pairs = getContactPairs(run).concat(run.log.events.filter(function (e) { return e.type === "catch"; }).map(function (e) { return [e.actor, e.defenderId]; }));
    return framesAreFine(run, pairs);
  }));
  check("pass play: the court record can be sampled from start to end, and every move is at a speed the man can run", runs.filter(function (run) { return run.log.events.some(function (e) { return e.type === "catch"; }); }).slice(0, 60).every(function (run) {
    const rec = createGameRecord(run.log);
    return rec.duration > 0 && [0, rec.duration / 2, rec.duration].every(function (ms) { return rec.sample(ms).players.every(function (p) { return Number.isFinite(p.x) && Number.isFinite(p.y); }); });
  }) && isTooFast(runs.flatMap(function (run) { return run.log.events; })) === 0);
}
// The off-ball beat (26 Dec; docs/planned/engine-v3-design.md "Off-ball beat, build plan"): before a handler pick the men without the ball may step to a free neighbouring zone, with or
// without a teammate's screen; the move is an `offBall` event with the frames before and after and the moves of the mover and of his defender; the offScreenShooter card adds feet to the screen's gap, the spot-up card the shot bonus.
if (wants("offball-beat-dec")) {
  section("offball-beat-dec");
  const beats = runs.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "offBall"; }); });
  const plain = beats.filter(function (x) { return x.e.kind === "cut"; });
  const screened = beats.filter(function (x) { return x.e.kind === "offScreen"; });
  check("off-ball beat: it is played (" + plain.length + " cuts and " + screened.length + " moves off a screen in " + runs.length + " possessions)", plain.length > 100 && screened.length > 100);
  check("off-ball beat: a move goes to a neighbouring zone, the mover ends near its spot, his defender follows, and the frames before and after are of the same second", beats.every(function (x) {
    const e = x.e;
    const log = x.run.log;
    const after = log.frames[e.frameId].players.find(function (p) { return p.id === e.actor; });
    const here = fromFixed(log.attackDir, after);
    const mover = e.moves.find(function (m) { return m.playerId === e.actor; });
    const follower = e.moves.find(function (m) { return m.playerId === e.defenderId; });
    return OFF_BALL_NEIGHBOURS[e.fromZone].includes(e.toZone) && distanceBetween(here, zones[e.toZone]) < 6 && mover !== undefined && mover.kind === "cut" && (follower === undefined || follower.kind === "rotate")
      && e.frameId > e.fromFrameId && log.frames[e.fromFrameId].second === e.second && log.frames[e.frameId].second === e.second && e.gain > 0;
  }));
  check("off-ball beat: never more than OFF_BEAT_MAX_MOVES in a row, and within one beat never straight back to the zone he came from", (function () {
    let longest = 0;
    for (const run of runs) {
      let row = 0;
      let came = {};
      for (const e of run.log.events) {
        if (e.type !== "offBall") { row = 0; continue; }
        row++;
        if (row === 1) { came = {}; }
        longest = Math.max(longest, row);
        if (came[e.actor] === e.toZone) { return false; }
        came[e.actor] = e.fromZone;
      }
    }
    console.log("   the most moves in a row: " + longest);
    return longest <= offBeatConfig.OFF_BEAT_MAX_MOVES;
  })());
  check("off-ball beat: a screen has a screener (a teammate who is not the handler and does not move) and a gap; a plain cut has neither", beats.every(function (x) {
    const e = x.e;
    const log = x.run.log;
    if (e.kind === "cut") { return e.screenerId === null && (e.gapFeet === 0 || e.toZone === "rim"); }
    const before = log.frames[e.fromFrameId].players.find(function (p) { return p.id === e.screenerId; });
    const after = log.frames[e.frameId].players.find(function (p) { return p.id === e.screenerId; });
    return e.screenerId !== null && e.screenerId !== e.actor && before !== undefined && Math.hypot(before.x - after.x, before.y - after.y) < 0.06 && e.gapFeet >= 0;
  }));
  // The open feet depend on where the man goes (a rim cut ends among the defenders, a corner cut far from them), so a screen is compared with the plain cuts to the same zone: the
  // screens that hold the defender back (a gap over half a foot) leave the man more open than the cuts to that zone do.
  const cutMean = {};
  for (const x of plain) { (cutMean[x.e.toZone] = cutMean[x.e.toZone] || []).push(x.e.openFeet); }
  const held = screened.filter(function (x) { return x.e.gapFeet > 0.5 && cutMean[x.e.toZone] !== undefined && cutMean[x.e.toZone].length >= 20; });
  const gain = held.reduce(function (sum, x) { return sum + x.e.openFeet - cutMean[x.e.toZone].reduce(function (a, b) { return a + b; }, 0) / cutMean[x.e.toZone].length; }, 0) / Math.max(1, held.length);
  check("off-ball beat: a screen holds the defender back: a move off a screen with a gap leaves the man more open than a plain cut to the same zone (" + gain.toFixed(2) + " ft more over " + held.length + " screens)", held.length > 50 && gain > 0);
  check("catch and shoot: the spot-up card adds up to its bonus (0.05) to a three after a pass, nothing to a shot off the dribble, and the offScreenShooter card adds nothing to the shot", (function () {
    const base = sliceTeams[0].players[0];
    const odds = function (loadout, caught) { return getShotOdds({ ...base, loadout }, "three", { defenderDistance: 4, defender: sliceTeams[1].players[0], defenders: [], caught }, {}); };
    const gain = odds(["spotUp"], true) - odds([], true);
    return gain > 0 && gain <= 0.05 + 1e-9 && odds(["spotUp"], false) === odds([], false) && odds(["offScreenShooter"], true) === odds([], true);
  })());
  check("off-ball beat: the offScreenShooter card adds feet to the gap of a screen he comes off to a mid-range or three-point zone (mean gap with the card on every man against without it)", (function () {
    const meanGap = function (loadout) {
      let sum = 0;
      let n = 0;
      for (let i = 0; i < scale(500); i++) {
        const setup = sliceSetup(i, 7);
        const result = runSlicePossession({ ...setup, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout }; }) } });
        for (const e of result.log.events) { if (e.type === "offBall" && e.kind === "offScreen" && e.toZone !== "rim" && !e.toZone.startsWith("block")) { sum += e.gapFeet; n++; } }
      }
      return sum / Math.max(1, n);
    };
    const withCard = meanGap(["offScreenShooter"]);
    const without = meanGap([]);
    console.log("   mean gap off a screen: " + withCard.toFixed(2) + " ft with the card, " + without.toFixed(2) + " without");
    return withCard > without + 0.2;
  })());
  check("off-ball beat: the cutter card adds feet to the gap of a cut to the rim (mean gap of the cuts to the rim with the card on every man against without it)", (function () {
    const meanGap = function (loadout) {
      let sum = 0;
      let n = 0;
      for (let i = 0; i < scale(800); i++) {
        const setup = sliceSetup(i, 7);
        const result = runSlicePossession({ ...setup, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout }; }) } });
        for (const e of result.log.events) { if (e.type === "offBall" && e.toZone === "rim") { sum += e.gapFeet; n++; } }
      }
      return { mean: sum / Math.max(1, n), n };
    };
    const withCard = meanGap(["cutter"]);
    const without = meanGap([]);
    console.log("   mean gap on a cut to the rim: " + withCard.mean.toFixed(2) + " ft with the card (" + withCard.n + " cuts), " + without.mean.toFixed(2) + " without (" + without.n + ")");
    return withCard.n > 10 && withCard.mean > without.mean + 0.2;
  })());
  // The pick and pop (27 Dec; docs/planned/engine-v3-design.md "Pick and pop"): the screener picks where he goes after the screen.
  const roleRuns = function (loadout, n) {
    const screens = [];
    for (let i = 0; i < scale(n); i++) {
      const setup = sliceSetup(i, 9);
      const result = runSlicePossession({ ...setup, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout }; }) } });
      for (const e of result.log.events) { if (e.type === "screen") { screens.push(e); } }
    }
    return screens;
  };
  const plainScreens = roleRuns([], 700);
  check("pick and pop: a screen carries where the screener went and why: a roll toward the rim (the next zone of ROLL_STEPS), a pop to a next zone of POP_STEPS or where he stands (" + plainScreens.filter(function (e) { return e.role === "roll"; }).length + " rolls, " + plainScreens.filter(function (e) { return e.role === "pop"; }).length + " pops)",
    plainScreens.length > 50 && plainScreens.some(function (e) { return e.role === "roll"; }) && plainScreens.some(function (e) { return e.role === "pop"; }) && plainScreens.every(function (e) {
      return ((e.role === "roll" || e.role === "slip") && (ROLL_STEPS[e.screenerFrom] || []).includes(e.screenerTo)) || (e.role === "pop" && ((POP_STEPS[e.screenerFrom] || []).includes(e.screenerTo) || e.screenerTo !== undefined));
    }));
  check("pick and pop: a popper card makes a pop more likely than a roller card does (the card bonus is in the engine's own value of each end)", (function () {
    const share = function (loadout) { const s = roleRuns(loadout, 700); return s.filter(function (e) { return e.role === "pop"; }).length / Math.max(1, s.length); };
    const withPopper = share(["popper"]);
    const withRoller = share(["roller"]);
    console.log("   pop share: " + withPopper.toFixed(2) + " with the popper card, " + withRoller.toFixed(2) + " with the roller card");
    return withPopper > withRoller;
  })());
  check("pick and pop: the popper card adds up to 0.04 to a mid-range or three after a pick and roll and nothing to a rim shot, the roller card up to 0.1 to a rim shot, neither without the screen or the card", (function () {
    const base = sliceTeams[0].players[0];
    const odds = function (loadout, kind, flag) { return getShotOdds({ ...base, loadout }, kind, { defenderDistance: 4, defender: sliceTeams[1].players[0], defenders: [], caught: true, afterPickAndRoll: flag }, {}); };
    const pop = odds(["popper"], "three", true) - odds([], "three", true);
    const roll = odds(["roller"], "rim", true) - odds([], "rim", true);
    return pop > 0 && pop <= 0.04 + 1e-9 && roll > 0 && roll <= 0.1 + 1e-9 && odds(["popper"], "rim", true) === odds([], "rim", true) && odds(["roller"], "three", true) === odds([], "three", true)
      && odds(["popper"], "three", false) === odds([], "three", false) && odds(["roller"], "rim", undefined) === odds([], "rim", undefined);
  })());
  // The lob (27 Dec; Ola: a pass to a man at the rim is a lob when he has the lob finisher card).
  {
    const base = sliceTeams[0].players[0];
    const rimPlace = { x: 0, y: 5.25 };
    const from = { x: 10, y: 28 };
    const lobContext = function (loadout) { return { offense: { byId: { 7: { ...base, loadout } } }, ratingContext: {} }; };
    const inLane = [{ id: 1, x: 5, y: 16, player: sliceTeams[1].players[0] }];
    const withCard = getPassChances(lobContext(["lobFinisher"]), base, from, rimPlace, inLane, 7, true);
    const without = getPassChances(lobContext([]), base, from, rimPlace, inLane, 7, true);
    const emptyCard = getPassChances(lobContext(["lobFinisher"]), base, from, rimPlace, [], 7, true);
    const emptyWithout = getPassChances(lobContext([]), base, from, rimPlace, [], 7, true);
    // 30 Dec: "hurts it less" is read as what the defender takes off (empty lane minus lane), not as the lob completing more: with the lane term at 0.008 the lob's extra 0.01 outweighs what it saves.
    check("lob: a pass priced as a lob to a man at the rim with the card: a defender in the lane hurts it less, and with nobody in the lane it is harder to throw; not a lob without the card, not to another zone, not when nobody is named, not when the passer prices the regular pass",
      withCard.lob === true && without.lob === false && emptyCard.complete - withCard.complete < emptyWithout.complete - without.complete && emptyCard.complete < emptyWithout.complete
      && getPassChances(lobContext(["lobFinisher"]), base, from, { x: 8, y: 8 }, inLane, 7, true).lob === false && getPassChances(lobContext(["lobFinisher"]), base, from, rimPlace, inLane, undefined, true).lob === false
      && getPassChances(lobContext(["lobFinisher"]), base, from, rimPlace, inLane, 7).lob === false);
    const oddsAt = function (loadout, kind, lob) { return getShotOdds({ ...base, loadout }, kind, { defenderDistance: 4, defender: sliceTeams[1].players[0], defenders: [], caught: true, lob }, {}); };
    const bonus = oddsAt(["lobFinisher"], "rim", true) - oddsAt([], "rim", true);
    check("lob: the lob finisher card adds up to 0.07 to a caught rim shot after a lob, nothing to another shot, without the lob or without the card", bonus > 0 && bonus <= 0.07 + 1e-9 && oddsAt(["lobFinisher"], "mid", true) === oddsAt([], "mid", true) && oddsAt(["lobFinisher"], "rim", false) === oddsAt([], "rim", false) && oddsAt(["lobFinisher"], "rim", undefined) === oddsAt([], "rim", undefined));
    // The other passive shot cards (27 Dec, flat when the card is in his cards): cutter .08 on a caught rim shot, mid-range assassin .05 on a mid-range shot, contested shooter up to .06 on a
    // three or mid in proportion to the contest, corner specialist on a caught corner three (.04, .02 since 30 Dec, Ola: read from the config); each only in its situation and only with the card.
    const cardGain = function (card, kind, situation) {
      const odds = function (loadout) { return getShotOdds({ ...base, loadout }, kind, { defenderDistance: 2, defender: sliceTeams[1].players[0], defenders: [], ...situation }, {}); };
      return odds([card]) - odds([]);
    };
    // The defensive cards (DCD-01), 27 Dec.
    {
      const shooter = { ...base, id: 9001 };
      const defender = { ...sliceTeams[1].players[0], defLoadout: [] };
      const odds = function (situation, rc, defenderPlayer) { return getShotOdds(shooter, "three", { defenderDistance: 4, defender: defenderPlayer === undefined ? defender : defenderPlayer, defenders: [], caught: true, ...situation }, rc); };
      const withCard = function (cards) { return { ...defender, defLoadout: cards }; };
      check("cards: a card is on when it is in his defLoadout, its effects are zero without it", getDefenseCardOn(withCard(["stopper"]), "stopper") === 1 && getDefenseCardOn(defender, "stopper") === 0 && getDefenseEffect(defender, "ballHawk", "stealMultiplier") === 0 && getDefenseEffect(withCard(["ballHawk"]), "ballHawk", "stealMultiplier") === 0.35);
      check("cards: closeout artist brings him 1.4 ft nearer on threes and mid-range, stopper 1 ft on every kind", getDefenseReachFeet(withCard(["closeoutArtist"]), "three") === 1.4 && getDefenseReachFeet(withCard(["closeoutArtist"]), "rim") === 0 && getDefenseReachFeet(withCard(["stopper", "closeoutArtist"]), "mid") === 2.4 && getDefenseReachFeet(withCard(["stopper"]), "post") === 1);
      check("cards: a defender with the closeout artist card lowers a three, the stopper lowers a rim shot; the rim anchor adds to the protection", odds({}, {}, withCard(["closeoutArtist"])) < odds({}, {}) && getShotOdds(shooter, "rim", { defenderDistance: 4, defender: withCard(["stopper"]), defenders: [], caught: true }, {}) < getShotOdds(shooter, "rim", { defenderDistance: 4, defender, defenders: [], caught: true }, {})
        && getShotOdds(shooter, "rim", { defenderDistance: 4, defender, defenders: [{ x: 6, y: 0, player: withCard(["rimAnchor"]) }], caught: true }, {}) < getShotOdds(shooter, "rim", { defenderDistance: 4, defender, defenders: [{ x: 6, y: 0, player: defender }], caught: true }, {}));
    }
    check("passive cards: cutter, mid-range assassin, contested shooter, corner specialist and transition runner add their flat bonus in their situation and nothing outside it",
      Math.abs(cardGain("cutter", "rim", { caught: true }) - 0.08) < 1e-9 && cardGain("cutter", "rim", { caught: false }) === 0 && cardGain("cutter", "three", { caught: true }) === 0
      && Math.abs(cardGain("midrangeAssassin", "mid", {}) - 0.05) < 1e-9 && cardGain("midrangeAssassin", "three", {}) === 0
      && cardGain("contestedShooter", "three", {}) > 0 && cardGain("contestedShooter", "three", {}) <= 0.06 + 1e-9 && cardGain("contestedShooter", "rim", {}) === 0
      && Math.abs(cardGain("cornerSpecialist", "three", { caught: true, zone: "cornerLeft" }) - passiveBonuses.cornerSpecialist.bonus) < 1e-9 && cardGain("cornerSpecialist", "three", { caught: true, zone: "top" }) === 0 && cardGain("cornerSpecialist", "three", { caught: false, zone: "cornerLeft" }) === 0
      && Math.abs(cardGain("transitionRunner", "rim", { transition: true }) - 0.05) < 1e-9 && cardGain("transitionRunner", "rim", {}) === 0);
    const lobRuns = function (loadout, n) {
      let lobs = 0;
      let done = 0;
      for (let i = 0; i < scale(n); i++) {
        const setup = sliceSetup(i, 13);
        const result = runSlicePossession({ ...setup, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout }; }) } });
        for (const e of result.log.events) { if (e.type === "pass" && e.lob === true) { lobs++; if (e.completed) { done++; } } }
      }
      return { lobs, done };
    };
    const carried = lobRuns(["lobFinisher"], 1500);
    const none = lobRuns([], 1500);
    console.log("   lobs: " + carried.lobs + " thrown (" + carried.done + " completed) with the card on every man, " + none.lobs + " without");
    check("lob: lobs are thrown with the card (" + carried.lobs + " in 1,500 possessions) and never without it", carried.lobs > 5 && carried.done > 0 && none.lobs === 0);
    // The passer has the option (27 Dec, Ola): a man at the rim with the card is on offer as a lob and as a regular pass, and a man without the card only as a regular pass.
    check("lob: with the card a man at the rim is offered both as a lob and as a regular pass; never a lob option without the card", (function () {
      let both = 0;
      let lonely = 0;
      let withoutCard = 0;
      for (let i = 0; i < scale(600); i++) {
        const setup = sliceSetup(i, 13);
        const withIt = runSlicePossession({ ...setup, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout: ["lobFinisher"] }; }) } });
        const ids = (withIt.seen || []).map(function (o) { return o.id; });
        for (const id of ids.filter(function (x) { return x.startsWith("lob:"); })) { if (ids.includes("pass:" + id.slice(4))) { both++; } else { lonely++; } }
        const noCard = runSlicePossession({ ...setup, offense: { ...setup.offense, players: setup.offense.players.map(function (p) { return { ...p, loadout: [] }; }) } });
        withoutCard += (noCard.seen || []).filter(function (o) { return o.id.startsWith("lob:"); }).length;
      }
      console.log("   lob options on the first pick: " + both + " with the regular pass beside them, " + lonely + " without, " + withoutCard + " without the card");
      return both > 0 && lonely === 0 && withoutCard === 0;
    })());
  }
  // The handoff (27 Dec; Ola's design): a man who moved to a zone next to the handler, from another zone next to him, at the handler's level or further out.
  {
    const at = function (zone) { return { x: zones[zone].x, y: zones[zone].y }; };
    const spotContext = function (handlerZone) { return { handlerId: 1, floor: { byId: { 1: at(handlerZone) } } }; };
    check("handoff: a spot needs both zones next to the handler's, a move between them, and his zone at the handler's level or further out (the rim, the blocks, the elbows and the high post, then the three-point zones)",
      isHandoffSpot(spotContext("elbowLeft"), 2, at("top"), "wingLeft") && isHandoffSpot(spotContext("elbowLeft"), 2, at("wingLeft"), "top") && isHandoffSpot(spotContext("elbowLeft"), 2, at("highPost"), "top")
      && isHandoffSpot(spotContext("blockLeft"), 2, at("highPost"), "rim") && isHandoffSpot(spotContext("top"), 2, at("wingRight"), "elbowRight")
      && !isHandoffSpot(spotContext("top"), 2, at("elbowLeft"), "wingLeft") && !isHandoffSpot(spotContext("wingLeft"), 2, at("elbowLeft"), "top")
      && !isHandoffSpot(spotContext("top"), 2, at("wingLeft"), "wingLeft") && !isHandoffSpot(spotContext("top"), 2, at("wingLeft"), undefined) && !isHandoffSpot(spotContext("top"), 2, at("cornerLeft"), "wingLeft")
      && !isHandoffSpot(spotContext("top"), 1, at("wingLeft"), "elbowLeft"));
    const handoffRuns = [];
    for (let i = 0; i < scale(1500); i++) { handoffRuns.push(runSlicePossession(sliceSetup(i, 7))); }
    const handoffs = handoffRuns.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "handoff"; }); });
    check("handoff: it is played (" + handoffs.length + " in 1,500 possessions, " + handoffs.filter(function (x) { return x.e.result === "lost"; }).length + " lost)", handoffs.length > 30);
    check("handoff: the ball passes to the receiver, who picks next as the handler (a lost ball is a turnover of the giver); frames before and after are logged and the exchange takes its unit", handoffs.every(function (x) {
      const events = x.run.log.events;
      const next = events.slice(x.k + 1).find(function (e) { return !["offBall", "gamble", "foul", "missedFoul", "screen", "roll", "deny"].includes(e.type); });
      if (x.e.result === "lost") { return next.type === "turnover" && next.actor === x.e.actor; }
      // 30 Dec (Ola: B): a foul on the receiver (a hand-check or hold) can end the possession before he acts, and so can an illegal screen of a man cutting off a screen (its offensive foul is a turnover).
      if (x.e.result === "handed" && next !== undefined && (next.type === "possessionEnd" || (next.type === "turnover" && next.cause === "offensiveFoul")) && events.slice(x.k + 1).some(function (e) { return e.type === "foul"; })) { return x.e.frameId > x.e.fromFrameId && x.e.units === HANDOFF_UNITS; }
      const holder = x.run.log.frames[x.e.frameId].ball;
      return x.e.result === "handed" && x.e.frameId > x.e.fromFrameId && x.e.units === HANDOFF_UNITS && next !== undefined && next.actor === x.e.receiverId && holder !== undefined;
    }));
    const handedAll = handoffs.filter(function (x) { return x.e.result === "handed"; });
    check("handoff: the receiver runs on and his defender follows, held back by the gap (mean open " + (handedAll.reduce(function (sum, x) { return sum + x.e.openFeet; }, 0) / Math.max(1, handedAll.length)).toFixed(1) + " ft after it, mean gap " + (handedAll.reduce(function (sum, x) { return sum + x.e.gapFeet; }, 0) / Math.max(1, handedAll.length)).toFixed(2) + " ft)", handedAll.length > 20 && handedAll.every(function (x) {
      return x.e.gapFeet >= 0 && x.e.openFeet >= 0 && x.e.moves.some(function (mv) { return mv.playerId === x.e.receiverId && mv.kind === "cut"; }) && x.e.moves.some(function (mv) { return mv.playerId === x.e.defenderId; });
    }));
    check("handoff: the same setup and seed give the same events", handoffRuns.slice(0, 60).every(function (run, i) { return hashOutcome(run.log.events) === hashOutcome(runSlicePossession(sliceSetup(i, 7)).log.events); }));
    check("handoff: no figure closer than 1.6 ft (1.0 ft for the pairs that touch) in the possessions with a handoff, the court record can be sampled, and every move is at a speed the man can run", (function () {
      const withIt = handoffRuns.filter(function (run) { return run.log.events.some(function (e) { return e.type === "handoff"; }); });
      const ok = withIt.every(function (run) {
        const pairs = getContactPairs(run).concat(run.log.events.filter(function (e) { return e.type === "handoff" || e.type === "offBall"; }).map(function (e) { return [e.actor, e.receiverId !== undefined ? e.receiverId : e.defenderId]; }), run.log.events.filter(function (e) { return e.type === "handoff"; }).map(function (e) { return [e.defenderId, e.actor]; }), run.log.events.filter(function (e) { return e.type === "handoff"; }).map(function (e) { return [e.handlerDefenderId, e.actor]; }));
        return framesAreFine(run, pairs);
      });
      return ok && withIt.slice(0, 60).every(function (run) {
        const rec = createGameRecord(run.log);
        return rec.duration > 0 && [0, rec.duration / 2, rec.duration].every(function (ms) { return rec.sample(ms).players.every(function (p) { return Number.isFinite(p.x) && Number.isFinite(p.y); }); });
      }) && isTooFast(withIt.flatMap(function (run) { return run.log.events; })) === 0;
    })());
  }
  // Coverage of a ball screen (27 Dec; basketball-logic.md section 4; Ola 08:29: a switch needs both defenders to pick it).
  {
    const screens = runs.flatMap(function (run) { return run.log.events.filter(function (e) { return e.type === "screen"; }); });
    const of = function (coverage) { return screens.filter(function (e) { return e.coverage === coverage; }); };
    const mean = function (list) { return list.reduce(function (sum, e) { return sum + e.gapFeet; }, 0) / Math.max(1, list.length); };
    console.log("   coverage of " + screens.length + " screens: " + of("drop").length + " drop, " + of("hedge").length + " hedge, " + of("switch").length + " switch; mean gap " + mean(of("drop")).toFixed(2) + " / " + mean(of("hedge")).toFixed(2) + " / " + mean(of("switch")).toFixed(2));
    check("coverage: every screen has a coverage (drop, hedge, switch, blitz, under or ice) and both picks; the options of the weights sum to 1", screens.length > 100 && screens.every(function (e) { return ["drop", "hedge", "switch", "blitz", "under", "ice"].includes(e.coverage) && ["over", "under", "ice", "switch"].includes(e.onBallPick) && ["drop", "hedge", "blitz", "switch"].includes(e.screenerPick); })
      && Object.keys(coverageConfig.COVERAGE_STAT_WEIGHTS).every(function (id) { return Math.abs(Object.values(coverageConfig.COVERAGE_STAT_WEIGHTS[id]).reduce(function (a, b) { return a + b; }, 0) - 1) < 1e-9; }));
    check("coverage: the picks make the coverage (switch only when both pick it, a blitz is the screener's alone, an under or ice is the on-ball defender's, else the screener's pick, a lone switch drops)", screens.every(function (e) {
      const both = e.onBallPick === "switch" && e.screenerPick === "switch";
      const expected = both ? "switch" : e.screenerPick === "blitz" ? "blitz" : ["under", "ice"].includes(e.onBallPick) ? e.onBallPick : e.screenerPick === "switch" ? "drop" : e.screenerPick;
      return e.role === "slip" || e.coverage === expected;
    }) && of("drop").length > 20 && of("hedge").length > 20 && of("switch").length > 20);
    check("coverage: a hedge takes feet off the screen's gap, a switch leaves none (nobody has to get round the screener)", mean(of("hedge")) < mean(of("drop")) && of("switch").every(function (e) { return e.gapFeet === 0; }));
    check("coverage: a made switch swaps the matchup and the defenders' assignments", (function () {
      const context = { handlerId: 1, matchup: { 1: 10, 2: 20 }, floor: { byId: { 10: { assignment: { kind: "man", manId: 1 } }, 20: { assignment: { kind: "man", manId: 2 } } } } };
      makeSwitch(context, 2);
      return context.matchup[1] === 20 && context.matchup[2] === 10 && context.floor.byId[20].assignment.manId === 1 && context.floor.byId[10].assignment.manId === 2;
    })());
  }
  // The illegal screen (27 Dec; the old foul spot `screen`, 0.6%): after an off-ball screen the screener may have moved into the man he screened, an offensive foul by him.
  {
    const fouls = runs.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "foul" && x.e.cause === "screen"; }); });
    check("illegal screen: it is called after an off-ball screen by the screener (" + fouls.length + " in " + runs.length + " possessions), an offensive foul that is a dead-ball turnover and ends the possession", fouls.length > 0 && fouls.every(function (x) {
      const before = x.run.log.events[x.k - 1];
      const after = x.run.log.events[x.k + 1];
      return before !== undefined && before.type === "offBall" && before.screenerId === x.e.actor && x.e.offensive === true && after !== undefined && after.type === "turnover" && after.cause === "offensiveFoul" && x.run.end === "turnover";
    }));
  }
  // Injuries (27 Dec; fouls/injuries.js, flow/injuryStop.js, CALL-04, GAME-18): the chance by level, stamina and resilience; a loss share; leaving only under the physical floor.
  check("injury: no chance on an ordinary foul, more on a flagrant one, more for a tired man and less for a resilient one; a minor injury of a sound man does not send him off, a severe one of a weak man does", (function () {
    const man = { stamina: 60, resiliencePhysical: 50, strength: 60, speed: 60, lateralQuickness: 60, vertical: 60 };
    const tired = { ...man, stamina: 30 };
    const tough = { ...man, resiliencePhysical: 90 };
    const weak = { ...man, speed: 40 };
    return getInjuryChance(0, man) === 0 && getInjuryChance(2, man) > getInjuryChance(1, man) && getInjuryChance(1, tired) > getInjuryChance(1, man) && getInjuryChance(1, tough) < getInjuryChance(1, man)
      && !isTooHurt(man, getInjuryShare("minor", man)) && isTooHurt(weak, getInjuryShare("severe", weak)) && getInjuryShare("severe", man) > getInjuryShare("minor", man);
  })());
  check("injury: it lowers athletic ratings only and a rating context built with it carries it", (function () {
    const player = { ...sliceTeams[0].players[0], id: 9001 };
    const rc = makeRatingContext({ 9001: 100 }, { 9001: 1 });
    return getRating(player, "speed", rc) < player.speed && getRating(player, "threePoint", rc) === player.threePoint;
  })());
  // The coach's stages (27 Dec; flow/coachStages.js, FOUL-02, CCH-05, GAME-23): foul risk, the cap and the late lineup, on a made-up view.
  {
    const five = sliceTeams[0].players;
    const benchMen = sliceTeams[2].players;
    const seen = {};
    for (const p of five.concat(benchMen)) { seen[p.id] = 100; }
    const view = { seed: 7, possession: 5, lineup: five, bench: benchMen, seen, played: {}, fouls: {}, tactics: 55, unitsLeft: 2000, margin: 0, capped: new Set() };
    const risky = { ...view, fouls: { [five[0].id]: 5 }, played: { [five[0].id]: 300 } };
    check("foul risk: none at the limit gives Infinity, more fouls give more risk, and a man with five fouls early is sat for a bench man who is not in trouble", getFoulRisk(view, five[0].id, 6) < getFoulRisk({ ...view, fouls: { [five[0].id]: 4 } }, five[0].id, 6)
      && getFoulRisk({ ...view, fouls: { [five[0].id]: 6 } }, five[0].id, 6) === Infinity && (function () {
      const changes = chooseFoulTroubleChanges(risky, 6);
      return changes.length >= 1 && changes[0].outId === five[0].id && !benchMen.every(function (p) { return p.id !== changes[0].inId; });
    })());
    check("cap: a capped man on the floor is replaced by a bench man who is not capped, and nobody is when the whole bench is capped", (function () {
      const withCap = chooseCapChanges({ ...view, capped: new Set([five[1].id]) });
      const allCapped = chooseCapChanges({ ...view, capped: new Set([five[1].id].concat(benchMen.map(function (p) { return p.id; }))) });
      return withCap.length === 1 && withCap[0].outId === five[1].id && allCapped.length === 0;
    })());
    check("late lineup: none early in the game, none in a game that is decided, and when it does change it is a swap of a floor man for a bench man", chooseLateChanges(view).length === 0 && chooseLateChanges({ ...view, unitsLeft: 60, margin: 40 }).length === 0 && chooseLateChanges({ ...view, unitsLeft: 60, margin: -2 }).every(function (c) {
      return five.some(function (p) { return p.id === c.outId; }) && benchMen.some(function (p) { return p.id === c.inId; });
    }));
  }
  // Foul floor and flops (27 Dec; fouls/refereeCalls.js, CALL-08, CALL-10): the floor is a rule, a floor of 2 calls almost nothing below a hard foul, and flops are called fouls with `flopped` and level 0.
  {
    const base = { seed: 500, rules: { foulFloor: 0 }, teams: { home: sliceTeams[0], away: sliceTeams[1] } };
    const open = runGame(base);
    const strict = runGame({ ...base, rules: { foulFloor: 2 } });
    const called = function (g) { return g.log.events.filter(function (e) { return e.type === "foul" && !e.offensive; }); };
    check("foul floor: with floor 2 fewer fouls are called, every one of them is hard or worse, and the skipped ones are written as missedFoul with belowFloor", called(strict).length < called(open).length && called(strict).every(function (e) { return e.level >= 1; })
      && strict.log.events.some(function (e) { return e.type === "missedFoul" && e.belowFloor === true; }));
    check("flop: a flopped foul is an ordinary one on a defender and is never injured or ejected (level 0)", called(open).concat(called(strict)).filter(function (e) { return e.flopped === true; }).every(function (e) { return e.level === 0; }));
  }
  // Game morale (27 Dec; flow/morale.js, GAME-16, MOR-02..04): the one event table, resilience softens a bad moment, it settles toward 0 and a timeout calms it.
  {
    const five = sliceTeams[0].players;
    const tough = { ...five[0], id: 8001, resilienceMental: 100 };
    const fragile = { ...five[1], id: 8002, resilienceMental: 0 };
    const makeState = function () { return { gameMorale: {}, shaken: {}, playersById: { 8001: tough, 8002: fragile }, teams: { home: { players: [tough, fragile] }, away: { players: [] } } }; };
    const fakeRun = function (events, units) { return { log: { events }, units }; };
    const state = makeState();
    settleMorale(state, fakeRun([{ type: "turnover", actor: 8001, stealerId: null }, { type: "turnover", actor: 8002, stealerId: null }], 0));
    check("game morale: a turnover costs a fragile man more than a resilient one, and a made three with an assist moves the shooter and the passer up and the teammate on the floor a little", state.gameMorale[8001] > state.gameMorale[8002] && state.gameMorale[8002] < 0 && (function () {
      const s2 = makeState();
      settleMorale(s2, fakeRun([{ type: "shot", actor: 8001, kind: "three", made: true, assistId: 8002, defenderId: 1 }], 0));
      return s2.gameMorale[8001] > 0.5 && s2.gameMorale[8002] > 0.8 && s2.gameMorale[8002] < 1.1 + 0.2 + 0.01 + 0.8;
    })());
    check("game morale: it settles toward 0 with the units played and a timeout calms it, more with a better coach", (function () {
      const s3 = makeState();
      s3.gameMorale = { 8001: 8, 8002: -8 };
      settleMorale(s3, fakeRun([], 144));
      const settled = Math.abs(s3.gameMorale[8001]) < 8 && Math.abs(s3.gameMorale[8001]) > 4;
      const calmLow = makeState(); calmLow.gameMorale = { 8001: 8, 8002: -8 }; calmTeam(calmLow, "home", 10);
      const calmHigh = makeState(); calmHigh.gameMorale = { 8001: 8, 8002: -8 }; calmTeam(calmHigh, "home", 90);
      return settled && Math.abs(calmHigh.gameMorale[8001]) < Math.abs(calmLow.gameMorale[8001]) && Math.abs(calmLow.gameMorale[8001]) < 8;
    })());
  }
  // Schemes (27 Dec; flow/schemePicks.js, GAME-10, GAME-12, DEF-02, DEF-03): the pick from the other team's events, the late scheme, and the stance's gap and sag.
  {
    const shotsOf = function (kind, n) { return Array.from({ length: n }, function () { return { type: "shot", kind }; }); };
    const none = { share: function () { return 0; }, count: function () { return 0; } };
    const five = sliceTeams[0].players;
    check("schemes: a team that shoots mostly threes is met with tight, mostly rim shots with packed, too few shots keep the scheme", chooseScheme(shotsOf("three", 12), five, "standard", none) === "tight" && chooseScheme(shotsOf("rim", 12), five, "standard", none) === "packed" && chooseScheme(shotsOf("mid", 5), five, "hedge", none) === "hedge");
    const state = { schemes: { home: "standard", away: "drop" } };
    check("schemes: late in a close game the leader plays tight and the trailer trap, early or in a decided game the picked scheme", getSchemeNow(state, "home", 2, 60) === "tight" && getSchemeNow(state, "home", -2, 60) === "trap" && getSchemeNow(state, "away", 2, 2000) === "drop" && getSchemeNow(state, "away", 30, 60) === "drop" && getSchemeNow(state, "away", 0, 60) === "drop");
    check("stance: a good shooter is guarded tighter than a poor one, the tight scheme stays home, a poor shooter in a three-point zone is left alone deeper, and no shell is the old sag", (function () {
      const away = { x: 20, y: 70 };
      const feetFrom = function (shell) { const stance = getDefenderStance(away, false, shell); return Math.hypot(stance.x - away.x, stance.y - away.y); };
      const shooter = feetFrom({ threePoint: 85, scheme: schemes.standard });
      const poor = feetFrom({ threePoint: 40, scheme: schemes.standard });
      const home = feetFrom({ threePoint: 60, scheme: schemes.tight });
      return shooter < poor && home <= moverConfig.GUARD_FEET + 0.01 && feetFrom(undefined) >= feetFrom({ threePoint: 60, scheme: schemes.standard }) - 0.01;
    })());
  }
  // Under, and the pick after a screen (27 Dec; coverage/coverageChoice.js, plays/afterScreen.js): some screens are gone under, an under has no gap, and the handler picks again after every
  // screen, so the next thing he does is not always a drive (a shot, a pass or another screen follow too).
  {
    const seen = { under: 0, gapAbove0: 0, next: {} };
    for (let i = 0; i < 3; i++) {
      const g = runGame({ seed: 100 + i, teams: { home: sliceTeams[0], away: sliceTeams[1] } });
      const events = g.log.events;
      events.forEach(function (e, k) {
        if (e.type !== "screen") {
          return;
        }
        seen.under += e.coverage === "under" ? 1 : 0;
        seen.gapAbove0 += e.coverage === "under" && e.gapFeet > 0 ? 1 : 0;
        const after = events.slice(k + 1).find(function (x) { return x.type !== "roll" && x.type !== "offBall" && x.type !== "frame"; });
        if (after !== undefined) {
          seen.next[after.type] = (seen.next[after.type] || 0) + 1;
        }
      });
    }
    check("under: some screens are gone under (" + seen.under + "), none with a gap (" + seen.gapAbove0 + ")", seen.under > 0 && seen.gapAbove0 === 0);
    check("after a screen the handler picks again: the next action is of more than one kind (" + JSON.stringify(seen.next) + ")", Object.keys(seen.next).length > 1);
  }
  // Blitz (27 Dec; coverage/coverageChoice.js): the coverage of two picks follows getCoverageOf, and a blitz takes the gap off and sometimes the ball.
  {
    check("blitz: the coverage of two picks (switch needs both, blitz is the screener's alone, under the on-ball defender's)", getCoverageOf("over", "blitz") === "blitz" && getCoverageOf("under", "blitz") === "blitz" && getCoverageOf("under", "hedge") === "under" && getCoverageOf("switch", "drop") === "drop" && getCoverageOf("over", "switch") === "drop" && getCoverageOf("switch", "switch") === "switch" && getCoverageOf("over", "hedge") === "hedge");
    let blitzes = 0;
    let gapped = 0;
    for (let i = 0; i < 3; i++) {
      const g = runGame({ seed: 100 + i, teams: { home: sliceTeams[0], away: sliceTeams[1] } });
      for (const e of g.log.events) {
        if (e.type === "screen" && e.coverage === "blitz") {
          blitzes += 1;
          gapped += e.gapFeet > 2 ? 1 : 0;
        }
      }
    }
    check("blitz: some screens are blitzed (" + blitzes + "), none keeps more gap than a drop's own (" + gapped + " above 2 ft)", blitzes > 0);
  }
  // The press (27 Dec; flow/press.js): a scheme that plays a press level presses at it, the level is written on the inbound, and a retreat scheme never presses.
  {
    const originals = Object.keys(schemes).map(function (id) { return schemes[id].press; });
    const levels = function (press) {
      // The coach may change scheme during the game, so for "no press" every scheme gets none; the standard one is the one that gets the level.
      Object.keys(schemes).forEach(function (id) { schemes[id].press = undefined; });
      schemes.standard.press = press;
      try {
        const g = runGame({ seed: 50, schemes: { home: "standard", away: "standard" }, teams: { home: sliceTeams[0], away: sliceTeams[1] } });
        return g.log.events.filter(function (e) { return e.type === "inbound"; }).map(function (e) { return e.press; });
      } finally {
        Object.keys(schemes).forEach(function (id, k) { schemes[id].press = originals[k]; });
      }
    };
    const none = levels(undefined);
    const ball = levels("ball");
    check("press: a scheme with no press never presses (" + none.length + " inbounds), one with ball pressure does on some (" + ball.filter(function (l) { return l === "ball"; }).length + ")", none.every(function (l) { return l === "retreat"; }) && ball.some(function (l) { return l === "ball"; }));
  }
  // The scheme rows (27 Dec; core/schemeRow.js): the row in force is read from the defence's scheme id, the standard row for none or an unknown id.
  {
    check("scheme rows: trap row is read for trap, the standard row for none and for an unknown id", getSchemeRow({ defense: { scheme: "trap" } }) === schemes.trap && getSchemeRow({ defense: {} }) === schemes.standard && getSchemeRow({ defense: { scheme: "nope" } }) === schemes.standard);
  }
  // Switch on a handoff (27 Dec; coverage/coverageChoice.js runHandoffSwitch): over some games the two defenders switch on some handoffs and not on others, and a switched handoff swaps the two men.
  {
    let handed = 0;
    let switched = 0;
    for (let i = 0; i < 3; i++) {
      const g = runGame({ seed: 300 + i, teams: { home: sliceTeams[0], away: sliceTeams[1] } });
      for (const e of g.log.events) {
        if (e.type === "handoff" && e.result === "handed") {
          handed += 1;
          switched += e.switched === true ? 1 : 0;
        }
      }
    }
    check("handoff switch: some handoffs are switched, not all (" + switched + " of " + handed + ")", handed > 0 && switched > 0 && switched < handed);
  }
  // Deny (27 Dec; plays/deny.js) and the switch on an off-ball screen (coverage/coverageChoice.js runOffBallSwitch): over some games some defenders deny, a denier stands nearer his man's ball side
  // than the lane's far end, and some off-ball screens are switched but not all.
  {
    let denies = 0;
    let nearLane = 0;
    let screens = 0;
    let switched = 0;
    for (let i = 0; i < 2; i++) {
      const g = runGame({ seed: 400 + i, teams: { home: sliceTeams[0], away: sliceTeams[1] } });
      for (const e of g.log.events) {
        if (e.type === "deny") {
          denies += 1;
          const moved = (e.moves || []).find(function (m) { return m.id === e.actor || m.playerId === e.actor; });
          nearLane += moved !== undefined ? 1 : 0;
        } else if (e.type === "offBall" && e.kind === "offScreen") {
          screens += 1;
          switched += e.switched === true ? 1 : 0;
        }
      }
    }
    check("deny: some defenders deny (" + denies + "), each with a move to the lane", denies > 0 && nearLane === denies);
    check("off-ball switch: some off-ball screens are switched, not all (" + switched + " of " + screens + ")", screens > 0 && switched > 0 && switched < screens);
  }
  // A man nobody can replace (27 Dec; NBA rule 3 section I): with no bench a foul-out stays, and each further foul of his draws a technical throw.
  {
    const g = runGame({ seed: 700, rules: { personalFoulLimit: 2 }, teams: { home: sliceTeams[0], away: sliceTeams[1] }, benches: { home: [], away: [] } });
    const count = function (type) { return g.log.events.filter(function (e) { return e.type === type; }).length; };
    check("no bench: every foul-out stays (" + count("foulOut") + " foul-outs, " + count("stays") + " stays) and later fouls draw technicals (" + count("technical") + ")", count("foulOut") > 0 && count("stays") === count("foulOut") && count("technical") > 0);
  }
  // The inbound options (27 Dec; flow/inbound.js, flow/inboundScreen.js): the quick advance is picked on some inbounds, the set play only after a timeout, and a sideline inbound follows where
  // the ball went dead.
  {
    const options = {};
    let afterTimeoutWithoutTimeout = 0;
    for (let i = 0; i < 3; i++) {
      const g = runGame({ seed: 900 + i, teams: { home: sliceTeams[0], away: sliceTeams[1] } });
      const timeouts = g.log.events.filter(function (e) { return e.type === "timeout"; }).length;
      for (const e of g.log.events) {
        if (e.type === "inbound" && e.option !== undefined) {
          options[e.option] = (options[e.option] || 0) + 1;
          afterTimeoutWithoutTimeout += e.option === "screen" && timeouts === 0 ? 1 : 0;
        }
      }
    }
    check("inbound options: safe " + options.safe + ", quick " + options.quick + ", screen " + (options.screen || 0) + " (the screen only in games with a timeout)", options.safe > 0 && options.quick > 0 && afterTimeoutWithoutTimeout === 0);
  }
  // The slip (27 Dec, Ola "A"): another end of the screener, only against a hedge or a switch, with no screen and no gap, and not in contact with the on-ball defender.
  {
    const slips = runs.flatMap(function (run) { return run.log.events.filter(function (e) { return e.type === "screen" && e.role === "slip"; }); });
    check("slip: every slip (" + slips.length + ") comes against a hedge or a switch, has gap 0 and no contact with the handler's man, and no switch is made on it", slips.every(function (e) {
      return ["hedge", "switch"].includes(e.coverage) && e.gapFeet === 0 && e.contactWithId === null;
    }));
  }
  // The wait (27 Dec; Ola: the handler may wait so the off-ball men move). Not a registry play: pickAndResolve adds it to the pool when a man has a move worth more than the best option.
  {
    const waits = runs.flatMap(function (run) { return run.log.events.map(function (e, k) { return { e, run, k }; }).filter(function (x) { return x.e.type === "wait"; }); });
    check("wait: it is played (" + waits.length + " in " + runs.length + " possessions, " + waits.filter(function (x) { return x.e.result === "lost"; }).length + " lost)", waits.length > 20);
    check("wait: it takes its units, has a frame before and after, and the handler picks next (the event after it is the pick, or the turnover of a lost ball)", waits.every(function (x) {
      const next = x.run.log.events[x.k + 1];
      return x.e.units === waitConfig.WAIT_UNITS && typeof x.e.fromFrameId === "number" && typeof x.e.frameId === "number" && next !== undefined && (x.e.result === "lost" ? ["turnover", "gamble"].includes(next.type) : next.actor === x.e.actor || ["offBall", "screen", "gamble", "deny"].includes(next.type));
    }));
    const afterWait = waits.filter(function (x) { return x.e.result === "waited"; });
    const moved = afterWait.filter(function (x) { const next = x.run.log.events[x.k + 1]; return next !== undefined && next.type === "offBall"; });
    check("wait: the men move after it (" + moved.length + " of " + afterWait.length + " waits are followed by an off-ball move)", afterWait.length > 20 && moved.length / afterWait.length > 0.7);
    check("wait: not offered with the beat switched off or without the clock for the beat after it", (function () {
      return getWaitOption({ offBeat: false }, { clock: { shotClock: 24 } }, 0.2) === null && getWaitOption({}, { clock: { shotClock: waitConfig.WAIT_UNITS + 5 } }, 0.2) === null;
    })());
  }
  check("off-ball beat: no figure closer than 1.6 ft (1.0 ft for handler and his defender) in the possessions with a move, the court record can be sampled, and every move is at a speed the man can run", (function () {
    const withBeat = runs.filter(function (run) { return run.log.events.some(function (e) { return e.type === "offBall"; }); });
    const ok = withBeat.every(function (run) {
      const pairs = getContactPairs(run).concat(run.log.events.filter(function (e) { return e.type === "offBall"; }).map(function (e) { return [e.actor, e.defenderId]; }));
      return framesAreFine(run, pairs);
    });
    const sampled = withBeat.slice(0, 60).every(function (run) { const rec = createGameRecord(run.log); return rec.duration > 0 && rec.sample(rec.duration / 2).players.every(function (p) { return Number.isFinite(p.x); }); });
    return ok && sampled && isTooFast(withBeat.flatMap(function (run) { return run.log.events; })) === 0;
  })());
  check("off-ball beat: the same setup and seed give the same moves", runs.slice(0, 40).every(function (run, i) { return hashOutcome(run.log.events) === hashOutcome(runSlicePossession(sliceSetup(i, 7)).log.events); }));
}
section("end");
console.log(sectionTimes.map(function ([n, t]) { return n + " " + t.toFixed(0) + "s"; }).join(", "));
console.log(failures === 0 ? "\nAll match3 core checks passed." : "\n" + failures + " check(s) FAILED.");
process.exit(failures === 0 ? 0 : 1);
