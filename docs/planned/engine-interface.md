# Engine interface (match3) (draft)

Before building, also read: `redo-and-refactor.md` (step 3), `questions.md` (batch 1 and 2), `event-schema.md`.

This is the outside of `js/match3/`: what goes in, what comes out, how a human answers a call. The inside (positions, time, plays) is `engine-v3-design.md`. Status: proposal built from the old interface (read in `js/match/game.js`, `prompts.js`, `gameSession.js`) and from the decisions already taken. Items marked **Proposal** are mine; everything else is decided or read from the code.

## What the earlier interface is

- `simulateGame(teams, options)` plays a whole game and returns `{ seed, score, periods, events, box, sides, possessions }`. It is `playGame` with nothing answered.
- `playGame(teams, options)` is a generator. It yields `{ prompt, side, possession, period, score, offenseKey, possessionEvents, game }` when a human has a call, and takes the index of the chosen option (`undefined` leaves the call to the engine). `options.control = { side, mode: "lock" | "team", playerId }`.
- `createSession(teams, options)` wraps it for the game screen: `getStep()`, `answer(index)`, `undo()`, `getAnswerCount()`. Undo replays the game from the seed with one answer fewer, so no engine state is ever copied. This is a good design and stays.
- Eleven prompt builders in `prompts.js` (pick, gamble, double, coverage, stance, crash, rebound and the likelihood and offset readers).
- Options in: `seed`, `coachSchemes`, `minutesCap`, `referees` / `referee`, `control`.
- Box and events are built inside the game loop, together with grievances, snapshots and the tip-off.

## Proposal: the shape of match3

**One entry, one generator.** `createGame(setup)` returns the generator; `simulateGame` is the loop that answers nothing, as today. Everything the engine needs comes in one `setup` record, everything it returns is one `result` record, and nothing is read from `save` inside the engine.

`setup`:
- `seed` (number or text).
- `teams: { home, away }`: roster of game players (stats already passed through the stat registry), lineup, coach settings (scheme, set choices, assignments, switching, crashing, pushing, bring-up man).
- `rules`: the record from `getRules(save, game)` (decided in the redo plan): shot clock, minutes cap, foul limit, timeouts, tournament gimmicks, the round and bracket of the game.
- `referees`: the crew with their stats.
- `control`: as today (`side`, `mode`, `playerId`), or none.
- `context`: what the engine reads and does not own: tournament round (for `leverage`), per-player effective set mastery for the chosen sets (one number per set, from the season layer).

`result`:
- `score`, `periods`, `events` (see `event-schema.md`), `box` (per player, per game), `guarding` (per game: possessions each defender guarded each player), `grievances`, `snapshots` (who is on the floor and their energy at the start of each stop, for the replay and the court), `seed`, and an engine fingerprint (`tools/matchProfile.mjs` has `fingerprintEngine()` for the old engine) so a stored fixture says which engine made it.

**The engine owns no clock of the wall.** Time is the engine's own: 2,880 whole-second units, dead time charged separately (decided). Every event carries the game second it happened at.

**Named rolls** (decided): a roll is keyed by seed, possession, the rule's name and the actor, so the same call gives the same result however many other rolls happened. Prompts therefore do not disturb the random stream, and an undone answer replays exactly.

## Prompts

The prompt is data, not text: `{ kind, side, actor, options: [{ id, label, likelihood?, detail }], default }`. Kinds carry over from `prompts.js`: pick, gamble, double, coverage, stance, crash, rebound. Today the generator also yields a `coach` prompt (`askCoach` in `game.js`, with the team's `settings`) at a timeout, each quarter break and each overtime; a timeout the human asks for is a flag on the possession result (`timeoutRequested`) taken at the next stop. **Proposal:** the `coach` prompt keeps its place and gets a typed answer (the settings record, including substitutions), and the timeout request becomes a prompt kind answered at the next stop, so there is one door for every human decision. Labels and likelihood words stay in the pages (they are display), the engine returns the ids and the numbers (**Proposal**: the engine says "chance 0.62", the page decides "likely").

The answer is an option id, not an index (**Proposal**): an index changes meaning when the option list changes shape, which breaks a recorded answer list across engine versions. Undo and recorded fixtures use ids.

## The coach and the AI answer through the same door

The engine's own pick (the softmax by `onBallIQ`, the coach's substitution value, the timeout rule) is the default answer to every prompt. A human answer replaces it. A recorded fixture is a seed plus an answer list, which is what the tools and the replay need. The AI never calls anything the human cannot (decided in the redo plan: one decision engine for ball handler, defender recovery and coach).

## What the engine does not do

- No DOM, no `document`, no `Math.random` (named rolls only), no reading of `save`, no writing to it.
- No display text. The log lines (`log.js`) are made from events by a page-side function, so the engine can run in Node and in a worker with the same output.
- No season logic: minutes promises, morale across games, progression and grievances are computed by the season layer from `result`.

## Extension points (from the scope intake)

- A **stat registry**: the engine reads a stat by name through one accessor; no count of stats is hardcoded.
- A **modifier stack** on every rating: fatigue, heat, game morale, injury, shaken, clutch (scaled by `leverage`). The accessor is `getRating(player, stat, context)`.
- A per-actor **spread** on named rolls (for a future consistency stat), zero today.
- The **plays registry** (plays as primitives with a coverage matrix) and the **rules record**.

## Open questions with defaults 

1. **Decided: answer by stable option id** (`drive:left`, `pass:p23`, `shoot`), not by index. Every option needs a stable, unique name; an unknown id falls back to the engine's pick and the fallback is flagged. Recorded answers and fixtures hold ids.
2. **Decided: the coach prompt and the timeout request are typed prompt kinds** (option A: one door for the human and the AI; the engine enforces "substitutions only at stops").
3. **Decided: the engine returns `snapshots`** (they are cheap, and the court check needs the same data as the engine).

- `getLog()` at a prompt holds what the possession has played up to the prompt, so the page shows the play before it asks (the tip before the first prompt, the shot before the rebound prompt). `getPlayedLog()` holds the possessions played only.
