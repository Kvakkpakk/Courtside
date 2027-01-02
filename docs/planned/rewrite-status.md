# Rewrite status

Read this first when a session starts. The history (decisions, findings, measurements round by round) is in `rewrite-log.md`; the design is in `engine-v3-design.md` and `flow-plan.md`; open design questions are in `questions.md`.

## Built and live
- **Engine 3 (`js/match3/`)** is the only engine. Movement runs on a hex grid (`js/match3/hex/`, `data/match3/hexConfig.js`): one man per hex, one planner for every mover (`planChoreography`), open distance in hexes (`getOpenFeet`).
- **Rebounds:** no landing roll. The ball comes down on the hex of one of the men within reach of a ring round the rim, drawn by weight.
- **Game flow:** `stepGame` is all or nothing; a game with a prompt plays on a copy and commits when the step is finished. Undo is `rewindGame`. Answers are keyed by prompt key.
- **Court 3 (`js/court3/`):** full court and vertical half court with the move between them, benches, coaches, referees, hover names and player cards. Game page `game3.html` (`js/pages/gameView3.js`), settings in `controls.js`.
- **Checks:** `node tools/quickCheck.mjs` (about 18 s; `--all` forces every check): the hex checks, `hexInvariantCheck` (one real game, every move and the rebound rules), the court3 checks and `humanGameCheck` (replay, prompts, undo).

## Open
- The court view does not see ticks (it reads the frames, not the hex ticks).
- No way round a line of men: a blocked man stays.
- The defender goal-from-attacker's-end rule is not built.
- A board foul has no landing spot for the ball.
- Unused exports left to decide: `swapPlayerIntoSlot` (`setAssignment.js`) and about 22 in league, season and media code.
- Delivery: nothing has been sent since `courtside-files-5.zip`; everything since waits for "files".
