import { UNITS_PER_SECOND } from "../data/match3/timeConfig.js";
// Checks of the human-answer interface (js/match3/flow/humanGame.js): answering every prompt with the engine's own pick gives the game runGame plays (same hash, so the
// checkpoint and the replay of a possession are exact), other answers change the game and the same answers give the same game again, an undo takes back the last answer only, an unknown option id falls back to the engine's pick and is noted, and every prompt has unique option ids with its default among them.
// Run with: node tools/humanGameCheck.mjs
// One run per batch of changes: more than one run needs Ola's approval first.
console.log("One run per batch of changes: more than one run needs Ola's approval first.");
import { generateLeague } from "../js/generation/teamGenerator.js";
import { createMatchTeam } from "../js/match3/team/matchTeam.js";
import { runGame, createGameMachine, stepGame, isStop } from "../js/match3/flow/runGame.js";
import { SHAKEN_POSSESSIONS } from "../data/match3/posterizerConfig.js";
import { UNITS_PER_POSSESSION } from "../data/match3/energyConfig.js";
import { createGame, createSession } from "../js/match3/flow/humanGame.js";

// Short games (a quarter of 240 units, not 720): every check here asks about the answer interface and the stages, not the length of a game, and a full game is about 3 s.
const SHORT = { quarterUnits: 60 * UNITS_PER_SECOND };
let failures = 0;
function check(name, pass) {
  console.log((pass ? "ok   " : "FAIL ") + name);
  if (!pass) { failures++; }
}
let state = 77;
Math.random = function () { state = (state + 0x6d2b79f5) >>> 0; let t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const league = generateLeague(6);
const players = function (id) { return league.players.filter(function (p) { return p.teamId === id; }); };
const setup = function () { return { rules: SHORT, seed: 5, teams: { home: createMatchTeam(players(1).slice(0, 5)), away: createMatchTeam(players(3).slice(0, 5)) }, benches: { home: players(1).slice(5, 10), away: players(3).slice(5, 10) } }; };
const lockOf = function (s) { return { side: "home", mode: "lock", playerId: s.teams.home.players[0].id }; };

const plainGame = runGame(setup());
const plain = plainGame.hash;
let odd = 0;
function notePrompt(prompt) {
  const ids = prompt.options.map(function (o) { return o.id; });
  if (new Set(ids).size !== ids.length || ids.length === 0 || !ids.includes(prompt.defaultId)) { odd++; }
}
function playOut(s, control, answerOf) {
  const game = createGame({ ...s, control });
  let step = game.next();
  while (!step.done) {
    const prompt = step.value;
    notePrompt(prompt);
    step = game.next(answerOf(prompt));
  }
  return step.value.hash;
}

const stanceKeys = [];
const lockSeen = [];
const lockGame = playLock(function () { return null; }, stanceKeys, lockSeen);
check("lock one man, every answer the engine's pick: the same game as runGame", lockGame.hash === plain);

const other = function (p) { const o = p.options.find(function (x) { return x.id !== p.defaultId; }); return p.possession < 6 && o !== undefined ? o.id : null; };
const a = playOut(setup(), lockOf(setup()), other);
const b = playOut(setup(), lockOf(setup()), other);
check("other answers change the game", a !== plain);
check("the same answers give the same game again", a === b);

const s1 = setup();
const session = createSession({ ...s1, control: lockOf(s1) });
for (let i = 0; i < 5; i++) { const p = session.getStep(); session.answer(p.options.find(function (x) { return x.id !== p.defaultId; }) === undefined ? null : p.defaultId); }
const before = session.getStep().key;
const alternative = session.getStep().options.find(function (x) { return x.id !== session.getStep().defaultId; });
session.answer(alternative === undefined ? null : alternative.id);
const count = session.getAnswerCount();
session.undo();
check("undo takes back the last answer only: the prompt is back and the count is one less", session.getStep().key === before && session.getAnswerCount() === count - 1 && !session.canUndo());
session.undo();
check("a second undo does nothing until a new answer is made", session.getStep().key === before && session.getAnswerCount() === count - 1);
while (session.getStep() !== null) { session.answer(null); }
check("after the undo, the engine's picks give the same game as runGame", session.getResult().hash === plain && session.getFallbacks().length === 0);

const s2 = setup();
const unknown = createSession({ ...s2, control: lockOf(s2) });
unknown.answer("no-such-option");
while (unknown.getStep() !== null) { unknown.answer(null); }
check("an unknown option id falls back to the engine's pick and is noted", unknown.getResult().hash === plain && unknown.getFallbacks().length === 1);

// The coach prompt: the timeout, the changes at a stop and the scheme are asked of a human coach in team mode only; the engine's own call is the default.
function playTeam(answerOf, topics) {
  const s = setup();
  const game = createGame({ ...s, control: { side: "home", mode: "team", playerId: null } });
  let step = game.next();
  while (!step.done) {
    notePrompt(step.value);
    if (step.value.kind === "coach") { topics.push(step.value.topic); }
    step = game.next(answerOf(step.value));
  }
  return step.value;
}
const seen = [];
const defaults = playTeam(function (p) { return p.defaultId; }, seen);
check("team mode, every answer the engine's pick, asks the coach: timeouts, changes and the scheme are all asked, and it is the same game as runGame", defaults.hash === plain && ["coachTimeout", "coachSubs", "coachScheme"].every(function (t) { return seen.includes(t); }));
check("a locked man is not asked the coach's decisions", lockSeen.length === 0);
const noneResult = playTeam(function (p) { return p.topic === "coachSubs" ? "none" : null; }, []);
const stageChanges = function (result, side, reasons) { return result.log.events.filter(function (e) { return e.type === "substitution" && e.side === side && reasons.includes(e.reason); }).length; };
check("answering none to every change prompt: his side makes no change by the engine's stages (" + stageChanges(defaults, "home", ["capped", "foulTrouble", "energy", "late"]) + " by default), the other side still does", stageChanges(noneResult, "home", ["capped", "foulTrouble", "energy", "late"]) === 0 && stageChanges(noneResult, "away", ["capped", "foulTrouble", "energy", "late"]) > 0);
let swapped = false;
const swapResult = playTeam(function (p) {
  if (p.topic === "coachSubs" && !swapped) {
    const swap = p.options.find(function (o) { return o.id.startsWith("sub:"); });
    if (swap !== undefined) { swapped = true; return swap.id; }
  }
  return p.topic === "coachSubs" ? "done" : null;
}, []);
const coachChange = swapResult.log.events.find(function (e) { return e.type === "substitution" && e.reason === "coach"; });
check("his own swap is made as asked: a substitution with the reason coach on his side, in the log", swapped && coachChange !== undefined && coachChange.side === "home" && swapResult.hash !== plain);
const timeoutResult = playTeam(function (p) { return p.topic === "coachTimeout" ? "timeout:take" : null; }, []);
const asked = timeoutResult.log.events.filter(function (e) { return e.type === "timeout" && e.side === "home" && e.reason === "asked"; });
const noTimeout = playTeam(function (p) { return p.topic === "coachTimeout" ? "timeout:skip" : null; }, []);
check("a timeout he takes is called (reason asked) and one he skips is not (" + asked.length + " asked, home calls " + noTimeout.log.events.filter(function (e) { return e.type === "timeout" && e.side === "home"; }).length + " when he always skips)", asked.length > 0 && noTimeout.log.events.filter(function (e) { return e.type === "timeout" && e.side === "home"; }).length === 0);
const schemeResult = playTeam(function (p) { return p.topic === "coachScheme" ? p.options.find(function (o) { return o.id !== p.defaultId; }).id : null; }, []);
check("a scheme he picks is the scheme the log shows for his side", schemeResult.log.events.some(function (e) { return e.type === "scheme" && e.side === "home"; }) && schemeResult.hash !== plain);

// The locked defender's stance (POS-45): asked once a half-court possession for each of his men, the default is the engine's own stance.
function playLock(answerOf, tally, coachTally) {
  const s = setup();
  const game = createGame({ ...s, control: lockOf(s) });
  let step = game.next();
  while (!step.done) {
    notePrompt(step.value);
    if (step.value.kind === "stance") { tally.push(step.value.key); }
    if (step.value.kind === "coach" && coachTally !== undefined) { coachTally.push(1); }
    step = game.next(answerOf(step.value));
  }
  return step.value;
}
const stanceDefault = lockGame;
check("a locked defender is asked his stance (" + stanceKeys.length + " prompts), each once, and the default is the engine's own: the same game as runGame", stanceKeys.length >= 3 && new Set(stanceKeys).size === stanceKeys.length && stanceDefault.hash === plain);
const homeGame = playLock(function (p) { return p.kind === "stance" ? "stance:home" : null; }, []);
const sagGame = playLock(function (p) { return p.kind === "stance" ? "stance:sag" : null; }, []);
check("staying home and sagging give games of their own, not the default game and not each other's", homeGame.hash !== plain && sagGame.hash !== plain && homeGame.hash !== sagGame.hash);

// Blocks are in the box: the players' blocks add up to the blocked shots of the log.
{
  const game = plainGame;
  const blockedShots = game.log.events.filter(function (e) { return e.type === "shot" && e.blocked; }).length;
  const boxBlocks = Object.values(game.box.players).reduce(function (sum, p) { return sum + p.blocks; }, 0);
  check("the box counts every block (" + boxBlocks + " in the box, " + blockedShots + " blocked shots in the log)", boxBlocks === blockedShots);
}

// A dunk over a defender shakes him (GAME-03, GAME-20): the count is set when a possession has a posterizing shot and runs down by the units played.
{
  // A posterizing shot is rare (about one game in three), so games are played, seed after seed, until one has it.
  let m = null;
  let shakenAtSet = null, shakenLater = null, defenderId = null, seenAt = -1;
  for (let seed = 5; seed < 30 && defenderId === null; seed++) {
   m = createGameMachine({ ...setup(), seed }, undefined);
   seenAt = -1;
   for (let step = 0; step < 400 && !m.done; step++) {
    const before = m.log.events.length;
    stepGame(m);
    if (defenderId === null) {
      const poster = m.log.events.slice(before).find(function (e) { return e.type === "shot" && e.posterizerId !== null && e.posterizerId !== undefined; });
      if (poster !== undefined) { defenderId = poster.defenderId; shakenAtSet = m.state.shaken[defenderId]; seenAt = step; }
    } else if (step === seenAt + 1) {
      shakenLater = m.state.shaken[defenderId];
    }
   }
  }
  check("a posterizing shot shakes the defender for " + SHAKEN_POSSESSIONS + " possessions of units, and the count has run down a possession later (" + shakenAtSet + " then " + shakenLater + ")",
    defenderId !== null && Math.abs(shakenAtSet - SHAKEN_POSSESSIONS * UNITS_PER_POSSESSION) < 1e-9 && (shakenLater === undefined || shakenLater < shakenAtSet));
}

// The coach's settings (SET-01, SET-02, POS-19): a step per man for drift, screening and shooting; the human coach's change is in the log, an immovable man takes none.
{
  // Immovable men take no nudge: the same game whatever the step (coachability is the limit).
  const immovable = function (id) { return players(id).map(function (p) { return { ...p, coachability: "immovable", drift: 2, screening: 2 }; }); };
  const hashWith = function (step) {
    const h = immovable(1), a = immovable(3);
    return runGame({ rules: SHORT, seed: 5, teams: { home: createMatchTeam(h.slice(0, 5)), away: createMatchTeam(a.slice(0, 5)) }, benches: { home: h.slice(5, 10), away: a.slice(5, 10) }, settings: { home: Object.fromEntries(h.map(function (p) { return [p.id, { drift: step, screening: step }]; })) } });
  };
  const two = hashWith(2);
  const annoyed = two.log.events.filter(function (e) { return e.type === "annoyed" && e.reason === "settings"; });
  check("an immovable man is not nudged (the same game at -2 and 2 for drift and screening) and is annoyed by a step (" + annoyed.length + " annoyed events at the start)", hashWith(-2).hash === two.hash && annoyed.length >= 5);
  // A human coach changes a setting at a stop through the door.
  const seenSettings = [];
  let given = false;
  const changed = playTeam(function (p) {
    if (p.topic === "coachSettings") { seenSettings.push(1); if (!given) { given = true; return p.options.find(function (o) { return o.id.endsWith(":shooting:2"); }).id; } }
    return null;
  }, []);
  const settingEvent = changed.log.events.find(function (e) { return e.type === "setting"; });
  check("a human coach is asked for settings at stops (" + seenSettings.length + " prompts) and his change is in the log", seenSettings.length > 0 && settingEvent !== undefined && settingEvent.name === "shooting" && settingEvent.step === 2 && changed.hash !== plain);
}

// The log at a prompt (replay rewrite): the possessions played plus the part of the possession played up to the prompt. Each log starts with the one before it (same events in the same
// order), the played log is the start of the log at the prompt, and an answer taken back leaves the prompt and the log as they were.
{
  const sp = setup();
  const live = createSession({ ...sp, control: lockOf(sp) });
  const key = function (e) { return e.id + ":" + e.type + ":" + e.actor; };
  let previous = [], broken = 0, notPlayed = 0, inside = 0, prompts = 0, notBack = 0;
  while (live.getStep() !== null && prompts < 60) {
    const events = live.getLog().events.map(key), played = live.getPlayedLog().events.map(key);
    broken += previous.every(function (k, i) { return events[i] === k; }) && events.length >= previous.length ? 0 : 1;
    notPlayed += played.every(function (k, i) { return events[i] === k; }) ? 0 : 1;
    inside += events.length > played.length ? 1 : 0;
    if (prompts % 10 === 5) {
      const stepKey = live.getStep().key, length = live.getLog().events.length;
      live.answer(null);
      live.undo();
      notBack += live.getStep().key === stepKey && live.getLog().events.length === length && !live.canUndo() ? 0 : 1;
    }
    previous = events;
    live.answer(null);
    prompts++;
  }
  check("the log at each prompt starts with the one before and with the possessions played, a prompt inside a possession has more (" + prompts + " prompts, " + inside + " inside), an answer taken back leaves prompt and log as they were", prompts >= 20 && broken === 0 && notPlayed === 0 && inside >= 5 && notBack === 0);
}

// Where men may come on: a made field goal alone is no stop; a made last free throw, a turnover nobody took and a foul are; a live rebound and a steal are not.
{
  const run = function (end, types, extra) { return { end, log: { events: types.map(function (type) { return { type, ...(extra || {}) }; }) } }; };
  check("a made field goal alone is no stop", isStop(run("made", ["shot"])) === false);
  check("a made last free throw is a stop", isStop(run("made", ["shot", "foul", "freeThrows"])) === true);
  check("a turnover nobody took is a stop, a steal is not", isStop(run("turnover", ["turnover"], { stealerId: null })) === true && isStop(run("turnover", ["turnover"], { stealerId: 7 })) === false);
  check("a live defensive rebound is no stop", isStop(run("defensiveRebound", ["shot", "rebound"])) === false);
}

check("every prompt has unique option ids with its default among them", odd === 0);
console.log(failures === 0 ? "All human game checks passed." : failures + " human game check(s) failed.");
process.exit(failures === 0 ? 0 : 1);
