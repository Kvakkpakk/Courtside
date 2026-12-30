# Event schema (match3) - DRAFT 25 Dec, for Ola to read before `engine-v3-design.md`

Before building, also read: `engine-interface.md`, `court-model-v3.md` (the `moves` and `ball` description), `redo-and-refactor.md` (the hash rule: "hash the outcome, not the extras"), `scope-intake.md`.

The events are the one thing every consumer reads: the box score, the log, the court, progression, form and morale, the referee and foul boards, the media, the tools. This is the schema match3 writes. Status: proposal built from the old events (read 25 Dec by script over `js/match/`) and from the decisions already taken. Items marked **Proposal** are mine.

## What the old events are (read 25 Dec)

- 28 event types (counted by script over `js/match/`), written by 37 `events.push` calls in `possession.js` and `game.js`.
- Two layers with no line between them: **decision events** (`isolation`, `pickAndRoll`, `lowPost`, `highPost`, `drive`, `pass`, `gamble`, `entry`, `inbound`, `offBall`) carry the engine's own numbers (`value`, `chance`, `feet`, `turnover`, `candidates`), and **result events** (`shot`, `turnover`, `foul`, `rebound`, `freeThrows`, ...) carry what happened.
- The game-flow events written in `game.js` (`tip`, `substitution`, `timeout`, `scheme`, `annoyed`, `ejected`, `foulOut`) carry `period`, `possession` and `score`; the possession events do not, and get their place from the possession they sit in.
- A few events carry a drawing field (`court` has `frame` and `silent`, `inbound` has `frame`) and `offBall` has `silent`. The court's positions and the engine's results are in one record.
- `shot` already carries who guarded the shooter (`defenderId`), the open feet and the chance, which is most of the matchup record decided on 25 Dec.
- Consumers found by grep (files that read the events): `progression.js`, `courtTimeline.js`, `log.js`, `referees.js`, `foulBoards.js`, `gameView.js`, `game.js` itself, and tools (`courtModelCheck`, `matchProfile`, `simulate`, `setPlays`, `situationScan`).

## Proposal: the envelope

Every event has the same head:

| Field | Meaning |
|---|---|
| `id` | Running number in the game. |
| `type` | One of the types below. |
| `second` | The game second it happened at (the time model: 2,880 whole-second units, decided). |
| `period` | `Q1`..`Q4`, `OT1`... |
| `possession` | Possession number (0 for events between possessions). |
| `team` | `home` or `away`, the team the event belongs to (the one that acts). |
| `actor` | The player id who did it, or null. |
| `frameId` | The id of the frame in `result.frames` the event happens in (positions of ten players and the ball), or null. |

Result events carry their result fields; decision events carry the engine's numbers under one key, `decision: { options, chosen, value, chance }` (**Proposal**), so a consumer that wants only results never meets them.

**Hash rule (decided in the redo plan):** the outcome hash covers the events without `frameId`, `fromFrameId` (the frame an action started from; written by the plays that move people, joined with an offset in `flow/gameLog.js`), `moves`, `ball` and `decision`; a separate hash covers the frames. A change that only adds drawing fields cannot move the outcome hash.

## Proposal: the types, in five groups

1. **Flow** (written by the game loop): `tip`, `periodStart`, `periodEnd`, `timeout`, `substitution`, `scheme`, `setting` (29 Dec: `actor`, `side`, `name`, `step`), `injury`, `ejected`, `foulOut`, `annoyed` (reason `settings` added 29 Dec; kept for the form and morale table; see the one event table below).
2. **Possession**: `possessionStart` (who has the ball, how it started: tip, inbound, rebound, steal, transition, after a made basket; `setId`; the matchup `{ defenderId per offensive player }`; the shot clock) and `possessionEnd` (how it ended: made, missed and rebounded, turnover, foul, period end; seconds used). These two carry the decided `setId` and matchup record, so no other event has to repeat them.
3. **Action**: `entry`, `pass`, `drive`, `isolation`, `pickAndRoll`, `lowPost`, `highPost`, `offBall`, `inbound`, `gamble`, `double`, `switch`, `crash`, `leak`, `box`. Each says who, what, what moved (`moves`), the ball leg (`ball`), and under `decision` what the engine saw.
4. **Result**: `shot`, `turnover`, `foul`, `missedFoul`, `freeThrows`, `rebound`, `inboundFoul`, `jumpBall`.
5. **Derived rows** the season layers read are not events but come from them: the box, the guarding table (possessions each defender guarded each player), grievances.

**Proposal:** `court`, `transition` and `silent` events are gone. They were drawing and routing, and in match3 the positions are the engine's own (`frames`) and the transition is the possession's `how` field.

## Moves and ball (agreed shape in `court-model-v3.md`)

`moves: [{ playerId, kind, from, to, seconds }]` (the `drive` event also carries `chain`: the ids, in order, of the defenders who moved because of the drive after the on-ball defender and the screener's defender, the helper first; a `shot` after a kick-out has the `defenderId` of the defender who covers the shooter at that moment, who may be a rotated defender and not the one from `possessionStart`) with `kind` one of `cut`, `drive`, `screen`, `help`, `closeout`, `rotate`, `switch`, `boxOut`; `from` and `to` are positions in feet. `ball: [{ kind: "pass" | "shot" | "bounce" | "dribble", from, to, seconds }]`. In match3 these are the engine's real movement (positions with heading and speed from the stats), so `seconds` is not nominal any more; the court draws them, it does not invent them. Old events had no seconds on moves.

## What each result event must carry (so no consumer re-derives it)

- `shot`: shooter, `kind`, zone, made, blocked and blocker, fouled and `foulLevel` and the referee's `trueLevel`, flopped, assist, the guarding defender, open feet, the chance, points, posterizer (kept from today), `leverage` (decided 25 Dec: the closeness of the moment times the tournament stage), and the clutch value used.
- `turnover`: cause, stealer, whether it was defensive, the receiver (kept).
- `foul`: fouler, victim, cause, `level` and `trueLevel`, whether offensive, bonus (kept), ejection.
- `boardRun` (match3, 26 Dec): the run of all ten while the ball is in the air, one event and one frame so the court draws one move per figure: `crashers`, `retreaters`, `boxers`, `leakers` (every player exactly once; decided: crash and leak are calls) and the ten `moves`. `rebound`: rebounder, `offensive`, the offence's board `chance`, his grab move (none when the ball came down inside his reach).
- `freeThrows`: shooter, attempts, made, and the foul they came from.
- `injury`: player, severity, and the stat loss applied (in-game only).
- Flop, ejection, hard and flagrant fouls, dunked-on and dunking, blocked shots: all carried, because the media awards and boards read them (`scope-intake.md`, second part).

## Many more stat boards (Ola, 25 Dec)

The game will want a lot more stat boards than the foul boards and the media awards read today (the old design is built around the few that exist). **Proposal:** the events carry raw facts, complete, not what one board needs: who, where (zone and feet), how open, what kind, what level, the second, the leverage, who guarded whom. A board is then a definition, not code: a row `{ id, label, event filter, value, per (game, tournament, season), minimum games, bracket rule }` in a stat definitions table, and the box score and the boards are computed from the events by the one function that reads that table. A new board is a new row (additive, per the scope intake), and a board can be added to a save that already has events, because the events kept the facts. The cost is event size, so the frame-per-event question below is measured on the 200-game run.

## One event table for form and game morale (decided 25 Dec)

A play has one definition, in one table: `{ eventType, who, form delta, game-morale delta, expression }`. The form (heat, faces) and the game morale are both fed from it. The old `FORM_GOOD` / `FORM_BAD` / `EXPRESSION_BY_EVENT` / the morale events of `game.js` become rows in it. The engine emits the plays; the table decides what they are worth.

## Consumers and what each reads (to complete in the design)

| Consumer | Reads |
|---|---|
| Box score and plus/minus | result events, substitutions, `possessionEnd` |
| Log (page side) | all types; makes the text from fields, never stored in the event |
| Court | frames, `moves`, `ball`, flow events |
| Progression | actions and results per player (`SHOT_USE`, contest use) |
| Form, game morale, expressions | the event table above |
| Referee stats and foul boards | `foul`, `missedFoul`, `shot` |
| Season layers: mastery, rivalries | `possessionStart` (`setId`, matchup), the guarding table |
| Media | results, flow, flop and ejection fields |
| Tools and the scorecard | the outcome hash, the stat profile |

Each row becomes a list of types and fields in the design. Not done here: reading each consumer for the exact fields it uses (only the file list above is verified).

## Open questions with defaults (for Ola)

1. **Decided (Ola, 25 Dec): decision data under one `decision` key**, left out of the outcome hash, with a switch that turns the key off (for saves, if size matters).
2. **Decided (Ola, 25 Dec): drop the `court`, `transition` and `silent` events.** The positions are frames and the transition is a field of `possessionStart`; `log.js` takes its transition text from that field.
3. **Decided (Ola, 25 Dec): `possessionStart` and `possessionEnd` are events in the stream.**
4. **Decided (Ola, 25 Dec): stat boards as data, with a function slot (option C).** A definitions table for counts, sums and rates, plus a function slot for the rare board (the Empty Stats and Brick Layer kind). The foul boards and the plain award lists are the first rows. One rule decides row or function (to write in the design).
5. **Decided (Ola, 25 Dec): frames.** The engine makes frames (one per action and result) while a game plays. Every game stores the seed, the answers, the box score and the outcome hash. A **kept** game also stores its events and its frames (rounded to 0.1 ft, changes only, gzipped). Kept games: your own team's games, any game you open in the viewer, the final of each tournament and the Cup final. Every other game is replayed from its seed when opened, and the stored hash flags a replay that differs. The rule is one function in a config file (a list of rules over the game and the save), so a rule can be added or removed later. Removing a rule deletes frames and events at will; adding one can keep only games not yet played, plus played games that can still be replayed from the seed (same engine version and a matching hash).

   **Measured 25 Dec (old engine, 30 games, throwaway scripts in `/tmp`, not in the repo; per game, uncompressed text unless stated).** Old frames: 2,128 per game, 417 KB as JSON, 39 KB gzipped, 34 KB rounded to 0.1 ft and stored as changes only in binary, 12 KB after gzip as well. A frame of the new kind (ten players with x, y and heading, plus the ball) cannot be measured because the new engine does not exist; two bounds: players hardly move between frames 58 KB binary and 12 KB gzipped, and every player and the ball jumping up to 6 ft with a new heading in every frame 73 KB binary and 65 KB gzipped (random motion does not compress). Events without frames: 354 KB raw, 22 KB gzipped per game. Per season (about 145 games): frames at the high bound about 10 MB for every game and about 1.3 MB for 19 of them; events gzipped about 3.2 MB for every game. The search of 25 Dec (deterministic replay, keyframes, quantize and delta, the browser's `CompressionStream`) is the source of the options.

## Derived: play type (Ola, 25 Dec)
A `screen` event carries `handlerId`, `side`, `gapFeet` (the feet the screen costs the on-ball defender) and `contactWithId` (the on-ball defender the screener stands in contact with); its moves are the screener's walk. Stopped-drive contact is not written yet (planned: `contactWith` on the drive event).

A classifier (`playType.js`, a pure function over the possession's events) writes `playType` on `possessionEnd` from the finishing action: pick and roll ball handler, roll man, isolation, post-up, spot-up, handoff, cut, off screen, putback, transition, other. It is a derived row, never read by the engine, only by the scorecard, the media and the checks. Excluded from the outcome hash like the other derived rows.

**Match3 `inbound` event (26 Dec, built):** `{ type: "inbound", actor: inbounderId, kind: "baseline" | "sideline", receiverId, runnerId, units, moves, frameId }`: the formation of the ten (the inbounder out of bounds), written once with one frame; the pass that follows is an ordinary `pass` event, a break after it is an `advance` event with `how: "break"`, else `advance` with `how: "bringUp"`. `possessionStart.how` is `madeBasket` or `deadBall` (and later `periodStart`).

**Match3 `tip` event (26 Dec, built):** `{ type: "tip", actor: winnerId, loserId, toId, units, frameId }`, the first event after `possessionStart` (how `tip`) of the possession that follows a jump ball; the ten stand around the circle in the start frame with the ball in the air (`ball.holder` null), the frame after the event has it with `toId`. The tip rule and the arrow are in `flow/tipOff.js`.


## Fouls and free throws in match3 (26 Dec, step A)
- `missedFoul`: actor = the defender, `victimId`, `cause` (the shot kind): contact the crew did not call.
- `foul`: actor = the fouler, `victimId`, `cause`, `level` (judged) and `trueLevel` (0 ordinary, 1 hard, 2 flagrant, 3 flagrant and ejected), `offensive`, `personal` (his count after it), `teamFouls` (his team's count in the period), `bonus`. Written after the `shot` it belongs to; the shot has `fouled`.
- `freeThrowSetup`: actor = the shooter; `moves` and `frameId` (the ten walk to the lane places). `freeThrows`: actor = the shooter, `attempts`, `made`, `results` (a list of true/false), `chance`, `foulId` (the id of the `foul` event in the same log; renumbered with the log).
- `possessionEnd.how` may be `keepBall` (a flagrant foul: the offence keeps the ball).
- `foulOut` / `ejected`: actor = the leaver, `side`. `substitution`: actor = outId, `side`, `outId`, `inId`, `reason` ("foulOut" or "ejected"), `frameId` (the floor after the change; the new man stands where the leaver stood).
- `substitution` also with `reason: "energy"` (the coach's change at a stop; no frame: the new man takes the old man's place on the next possession's floor). `possessionEnd` carries `onFloor` (the ten ids at its end), which the box reads for minutes (`units`).

## Gambles and non-shooting fouls in match3 (26 Dec)
- `lowPost` (match3, 26 Dec, built): actor = the handler, `defenderId`, `feet` (the room the card gives against the defender's postDefense), `units`, `fromFrameId`, `frameId`, `result` ("backDown" or "lost"), `moves` (the handler a step toward the rim and the defender yielding, in contact; a back-down only), `then` (the option he picked next, `shoot` or `drive:left|right`, the drop step or the spin from a block; missing when the ball was lost). A lost ball follows as `turnover` with `cause` "stolen" or "dribbleLost", as in isolation.
- `highPost` (match3, 27 Dec, built): actor = the hub, `defenderId`, `feet` (the room the card gives against the defender's postDefense), `units`, `fromFrameId`, `frameId`, `result` ("separated" or "lost"), `moves` (his defender backing off), `then` as after the low post. The cutter's part is the cutter card in the `offBall` cut to the rim (`gapFeet` includes it).
- `handoff` (match3, 27 Dec, built): actor = the giver, `receiverId`, `defenderId` (the receiver's), `handlerDefenderId`, `gapFeet`, `units`, `result` ("handed" or "lost"), `moves` (the receiver on, his defender trailing), `openFeet`, `fromFrameId`, `frameId`. A lost ball follows as `turnover`.
- `wait` (match3, 27 Dec, built): actor = the handler, `units` (1), `potential` (what the beat could add, points), `result` ("waited" or "lost"), `fromFrameId`, `frameId` (the floor does not change in the event itself; the men move in the `offBall` events of the next pick). The pick after it follows as the next event; `then` carries its option id. A lost ball follows as `gamble` + `turnover` or `turnover`.
- `screen` addition (27 Dec, built): `coverage` ("drop", "hedge" or "switch"), `onBallPick` ("over" or "switch"), `screenerPick` ("drop", "hedge" or "switch"); `gapFeet` is the gap after the coverage (a hedge less, a switch 0).
- `pass` addition (27 Dec, built): `lob: true` when the pass was a lob (only then); chosen as the option `lob:<receiverId>`, or as the better of the two in a drive's kick-out.
- `screen` additions (27 Dec, built): `role` ("roll" or "pop"), `screenerFrom`, `screenerTo` (zones): where the screener went after the screen.
- `offBall` (match3, 26 Dec, built): written by the off-ball beat before a handler pick: actor = the man who moves, `kind` ("cut" or "offScreen"), `fromZone`, `toZone`, `screenerId` (null for a cut), `defenderId`, `gapFeet` (how far the screen holds his defender back), `gain` (the catch value after minus before minus the cost, in points), `openFeet` (between him and his defender at the end), `fromFrameId`, `frameId`, `moves` (his `cut` and his defender's `rotate`). It costs no clock. Up to two in a row.
- `catch` (match3, 26 Dec, built): written when a pass of the `pass` play is completed, right after its `pass` event at the same second: actor = the receiver, `passerId`, `defenderId` (his man, who closes out), `fromFrameId`, `frameId`, `moves` (the closeout), `openFeet`. The receiver is the handler from then on and the passer is the assist of his shot. A possession can hold any number of catches (no cap).
- `pass` leg (changed 26 Dec): a pass that is lost has its ball leg to where it ends: the defender it hits in its way (`turnover` cause `intercepted` with a `stealerId`) or the boundary, along the pass line (`turnover` cause `badPass`, `outOfBounds: true`, no stealer, a dead ball inbounded from the sideline).
- `stepback` (match3, 26 Dec, built): actor = the handler, `defenderId`, `edge` (the card against the defender's reaction, 0 to 1.5), `chance` (that the step gains separation), `units`, `fromFrameId`, `frameId`, `result` ("separated" or "contested"), `moves` (the handler steps straight back, the defender follows to the open feet the step gave), `openFeet` (between them after the step). The shot follows at once (no `then`); the zone does not change.
- `isolation` (match3, 26 Dec, built): actor = the handler, `defenderId`, `edge` (ball handling against perimeter defense, 0 to 1.5), `chance` (that it works), `units`, `fromFrameId`, `frameId`, `result` ("offset", "open" or "failed"), `side` (-1 or 1, offsets only), `moves` (one move of the defender, when it worked), `then` (the id of the option he picked next, `shoot` or `drive:left|center|right`; missing when the ball was lost). A lost ball follows as `turnover` with `cause` "stolen" (stealerId = the defender) or "dribbleLost" (no stealer).
- `gamble`: actor = the defender, `cause` ("ball" or "lane"), `targetId` (the handler, or the receiver of the pass), `chance`, `stole`; a miss carries `moves` (one lunge of the actor) and `frameId` (the floor after it). Written before the `drive` or `pass` event it belongs to; on a steal a `turnover` follows (`cause` "stolen" on the ball, "intercepted" in a lane, `stealerId` = the gambler).
- A pass lost without a gamble is `turnover` with `cause` "badPass" and `stealerId` null, or the nearest defender with `stealerId` set (POS-36); `pass.intercepted` is true only for a lane gamble.
- `foul` with `cause` "reach" (after an on-ball gamble) or "lane": `victimId` is the handler or the receiver; no `shot` before it. In the bonus or when flagrant `freeThrows` follow (`foulId`); otherwise `possessionEnd.how` is `keepBall` and the next `possessionStart.shotClock` is what the clock showed, at least 14.

## Other fouls in match3 (26 Dec)
- `foul` with `cause` "charge" (after a stopped `drive` of the same man) or "boards" (before any `rebound`): `offensive: true` for the man who committed it (`victimId` the defender), `level` 0, `teamFouls` unchanged, `bonus` false; it is followed at once by `turnover` with `cause` "offensiveFoul", `stealerId` null, and the possession ends `turnover` (the other team inbounds). A defensive board foul is as a gamble foul (two throws in the bonus, else `keepBall`). A board foul has `boardRun` but no `rebound`.
- `foulOut` / `ejected` and `substitution` may now be for an offensive man (`side` is his team).

- Added 27 Dec (match3): `screen.coverage` may be "under"; `lowPost.doubledBy` (id of the defender who left his man to double, absent when not doubled) and `lowPost.doubleGain` (points the double saves, per the doubler's read); a `double` move kind in `moves` for the doubler. `timeout` {side, reason "rest"|"changes", timeoutsLeft}; `injury` {severity, share, leaves, level}; `annoyed` (stubborn starter benched); `scheme` {side, from, to, reason "period"|"timeout"|"late"}; `substitution.reason` now also "foulTrouble", "energy", "late", "capped", "injury"; `pickAndRoll`/`screen` events carry `slip` on the end as role "slip".

- Added 27 Dec (match3, later): `screen.coverage` also "under", "blitz", "ice"; `inbound.press` ("retreat" | "ball" | "deny" | "full"); `turnover.cause` "fiveSecond" (no thief, dead ball); `foul.cause` "press" (a reach on the first receiver).

- Added 27 Dec (match3, later): `deny` {actor = the defender, manId, gain}; `offBall.switched` and `handoff.switched`; `stays` {reason "noPlayers"} and `technical` {cause "noPlayers"} (one throw for the other team).

- Added 27 Dec (match3, later): `inbound.option` ("safe" | "quick" | "screen"); `inbound.setPlay` (after a timeout: the screen set for the receiver, its gap and value; its walk is charged whole units and has a frame after); the sideline spot of an inbound is the dead-ball spot (`floor.deadAt`). `inbound.setPlayFrameId` (29 Dec): the frame the set play ends in, a drawing key like `frameId`; the record draws `setPlay` in it.
- Added 27 Dec (layer 5, readers; `js/season/readers/`, `js/progression/resultUnits.js`): the season layer reads `result.box.players[id]` (points, fgm, fga, tpm, tpa, ftm, fta, assists, oreb, dreb, steals, turnovers, fouls, `units`, `plusMinus`; `blocks` are counted from 29 Dec: a blocked `shot` carries `blocked` and `blockerId`) and minutes = `units` / 60 (`gameLines.js`); foul records from `foul` (a flop is a foul event with `flopped`: the fouler is charged a personal foul in the box and the foul boards leave him out, the drawer gets the flop) and `missedFoul` (`gameFouls.js`); grievances from `foul` (true level, not a flop) and `turnover` (every other man of the `possessionStart.matchup`) (`gameGrievances.js`); progression units from `shot`, `freeThrows`, `pass`, `isolation`, `screen` (the handler), `drive`, `offBall`, `rebound`, `turnover` (`intercepted` = the lane, any other cause with a thief = on the ball) and the floor units.
- Added 27 Dec (court3 reader, `js/court3/gameRecord.js`, `data/match3/courtEventReaders.js`): every event type is "frame", "mark" or "walk" there; `getMarks()` gives each event its court time; a substitution is a walk (the old man to the bench side, the new man from it), the sample has `leaving` for the man walking off. A new event type not in the table fails `tools/court3ReaderCheck.mjs`.

**`because` (29 Dec, built on `advance` with `how: "bringUp"`):** `event.because` = `[{ cause: "pace" | "surprise" | "start", manId, defenderId, zone }]`, one entry for every defender who gets to his stance late in the carry. A drawing field (not in the outcome hash). The registry of causes is `data/match3/causes.js`; the design is in `engine-v3-design.md`, "Reasons in the log".
