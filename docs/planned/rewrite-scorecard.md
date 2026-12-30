# Rewrite scorecard: the "before" numbers (25 Dec 2026)

Before building, also read `docs/planned/redo-and-refactor.md` (section 9 says how the rewrite is judged) and `docs/planned/rewrite-status.md`.

These are the numbers of the current code, taken before the rewrite. After the cutover the same commands are run on the new code and the verdict per area (improved, same, worse) is written next to them. The old code is kept in `archive/` so the "before" can be re-run. Stored results are in `tools/profiles/`.

## Sim (old engine, `js/match/` + `data/match/`, fingerprint `c289e26bbf5f`, 79 files)
Command: `node archive/match-v2/tools/matchProfile.mjs --games 200 (moved 29 Dec; its imports need ../../../ paths if it is ever run again) --live 40 --out tools/profiles/old-engine-2026-12-25.json` (add `--compare <file>` to check a later run). Repeated once: all hashes identical (the run is deterministic).
- Outcome hash (200 sim games): `dedfecade67f`; frame hash `b710ca698b3b`; live mode (40 games, a seeded answerer for every prompt, 12,463 prompts answered): `946581565805`.
- Speed: **1.08 games per second** in Node (about 0.9 s a game; 200 games take about 3 minutes). The speed budget for match3 is set against this (default: not slower than 2x, Ola decides).
- Stat profile, sim mode (200 games, 8-team leagues, seeded): points per team game 108.55 (sd 16.12); possessions per game 200.3 (both teams); mean margin 21.12; overtimes per game 0.015; FGA 93.45; FG% 41.7; three-point share of attempts 45.4%; 3P% 36.2; FTA 21.89, FT% 69.6; assists 23.48; offensive rebounds 11.01; defensive rebounds 34.74; steals 12.96; blocks 5.54; turnovers 20.73; fouls 16.5. Minutes by rank (a player's share of the possessions times 48): top player 48.0, 25th percentile 29.8, median 20.9, 75th 11.8.
- Live mode (the home team controlled, random-but-seeded answers, so worse play than the engine's): points 93.59, turnovers 29.57, steals 19.05; the rest in the stored file.
- Note for the new engine: "top player 48 minutes" means someone plays every possession in some games; whether that is wanted is a design question for the scope intake.

## Determinism across engines (30 seeded games from one saved league, 25 Dec)
Node against Chromium: identical event logs in all 30. Node against WebKit 26.6: league generation identical (30 of 30); the games played out the same (event counts, shots, points, order of event types in all 30) but some numbers differ in the last digits (for example 3.8999999999999995 against 3.9), so raw hashes differ in all 30. Rule for match3 in `redo-and-refactor.md` section 10, item 3. The check script is `/tmp/detBody2.js` style code (to be made a tool at cutover).

## Court (current v2 renderer, layered since 25 Dec)
- Chromium headless, software rendering, cost above an empty-page control, per frame, at 1x / 4x CPU slowdown (`tools/courtBudget.mjs`): one svg (before the layers) camera still 2.0 / 9.3 ms, camera moving 3.0 / 16.5, a long play 2.0 / 8.7; layered (now) camera still about 0, camera moving about 0, long play 1.1 / 1.7.
- WebKit 26.6 on Linux, software rendering, the test page `courtBench.html`: layers median frame 16 ms, p95 17 ms, work about 1 ms; one picture median 36 to 37 ms, p95 44 to 49, work 3 to 5. Layers have one or two long frames at the start of a scene (about 20 ms of work for the first redraw: new layers).
- A real iPhone and Android: not measured (the artifact viewer needs iOS 26.2; the page can be served from the PC).
- Invariants and goldens: `tools/courtModelCheck.mjs` gave `{}` (no problems) earlier in the session; the v3 golden set does not exist yet.

## Pages (`tools/pageLoadTime.mjs`, a save of 1,262 KB, year 2, in IndexedDB)
- `loadCurrentGame()` (read and parse the save): Chromium 9 ms, Chromium at 4x slowdown 43 ms, WebKit 15 ms.
- Time to the load event of each page (median of 3), Chromium 1x / 4x / WebKit: home 29 / 95 / 41, season 75 / 141 / 104, team 73 / 207 / 73, news 39 / 92 / 54, office 49 / 128 / 100, boards 31 / 93 / 44, player database 28 / 87 / 37, looks 30 / 134 / 55, settings 30 / 100 / 41, game 54 / 144 / 95, match 40 / 118 / 44 (ms).
- Reading: the save load is small next to the rest of a page start, so on this evidence **a single-page shell is not needed for load time**. The limit of the measure: the save is only two seasons old; a save of ten seasons is several times larger. Re-run with one when there is one (`docs/planned/redo-and-refactor.md` section 5). The load event comes before some pages have drawn their content, so this is a lower bound.

## Code health (`node tools/codeHealth.mjs js`, stored in `tools/profiles/code-health-js-2026-12-25.json`)
- `js/`: 138 files, 24,036 lines. By folder: match 6,257; pages 5,528; league 2,770; shared 2,504; court 2,397; generation 1,481; media 1,213; season 947; posters 704; progression 235.
- Largest files: `possession.js` 2,118; `gameView.js` 1,363; `newLeague.js` 961; `game.js` 748; `command.js` 730; `courtTimeline.js` 609; `courtRender.js` 505; `market.js` 485.
- Functions over 100 lines: 12; over 200 lines: 4 (`addScene` in `courtTimeline.js` 424, `playEvent` in `courtMotion.js` 350, `runPossession` 345, `playGame` 309).
- Files in an import circle: 2 (`js/league/command.js`, `js/league/seasonMode.js`).
- Layer check (`node tools/layerCheck.mjs`): 2 core files use the DOM (`js/match/setDiagram.js`, `js/media/poses.js`).
- Duplicate paths: the box score is built twice (the live box in `game.js` and `getBoxAt`).
- Does the sim run in Node: yes (it is what `matchProfile.mjs` does).

## Rule coverage and scenario scans (25 Dec)
- Rule inventory: 200 rules in `docs/planned/rule-inventory.md`, all of `js/match/` (35 files); each has a status (carry, change, drop, retire). The evaluation checks every rule row against the new engine.
- Situation scan (`node tools/situationScan.js 200`: 200 seeds, 176 games played, because 24 seeds would put a team against itself; 398,693 events, about 2,265 per game). Per game: shots 186, passes 175, entries 170, off-ball moves 352, rebounds 90, inbounds 99, drives 17.5, pick and rolls 11.2, isolations 9.6, low posts 4.4, high posts 0.05 (9 in 176 games), transitions 21.2, free-throw trips 28.0, timeouts 10.0, substitutions 51.9, scheme changes 6.7, blocks 9.9, steals from gambles 7.1, fouls called 6.1, missed fouls 4.0. Rare, in 176 games: ejections 1, injuries 9, foul-outs 62, inbound fouls 17. The court has to be able to draw all of these.
- Overtime and closeness, the same 176 games: 4 went to overtime (2.3%), 19 ended within five points (10.8%).
- Ball actions per possession (pass, drive, pick and roll, isolation, post, shot): 2.0, plus 0.85 entries. Passes per team per game: 87. NBA teams make 256 to 341 passes per game (NBA.com player tracking, Dec 2026), so the old engine moves the ball about a third as much as the NBA.

## Not yet measured
- Share of the code covered by a check.
- Average time per possession in units: the old engine has no clock, see the finding above (it plays about 2.0 ball actions per possession).
- Play-feel (Ola's own verdict): taken at the evaluation, on the same seeded game in old and new.

**Caveat (26 Dec):** the numbers above were measured on leagues whose loadouts were broken (the foul magnet card had a NaN fit, so most players held transition runner, lob finisher and foul magnet and almost nobody an on-ball card; fixed 26 Dec, see `questions.md`). Anything that depends on the cards (play-type counts, shot shares, points per possession by play type) is to be measured again on the old engine before the evaluation in step 6.

## After, first calibration (27 Dec)
match3, 24 seeded games on the old engine's leagues vs the old profile (`tools/profiles/old-engine-2026-12-25.json`): points 118.1 vs 108.6; possessions 248 vs 200; FGA 98.1 vs 93.5; FG% .436 vs .417; three share .574 vs .454; 3P% .355 vs .362; FTA 17.6 vs 21.9; assists 19.1 vs 23.5; oreb 11.1 vs 11.0; dreb 40.4 vs 34.7; steals 15.4 vs 13.0; turnovers 23.8 vs 20.7; fouls 15.4 vs 16.5. Verdict: close on shooting percentages, fouls, steals and rebounds' offence side; not yet on pace (+24%), three share, assists, FTA and defensive boards. Changes behind it are in `rewrite-status.md` "calibration, first round".

## After, 30 Dec 2026 (final of the day; engine 3 is the only engine)
Commands: `node tools/matchProfile3.mjs --games 24 --compare tools/profiles/old-engine-2026-12-25.json` (52 s; stored as `tools/profiles/match3-2026-12-30.json` earlier today, this run in /tmp), `node tools/codeHealth.mjs js`, `node tools/layerCheck.mjs`. Constants and reasons: `docs/built/match3-calibration.md`.

**Stat profile (24 games, per team unless noted; old engine 200 games; NBA about):** points 103.8 vs 108.6 (NBA about 118); possessions 207 a game vs 200 (about 200); FGA 74.9 vs 93.5 (about 89); FG% .501 vs .417; three share .331 vs .454 (about .42); 3P% .403 vs .362 (.36); FTA 24.9 vs 21.9 (about 22); FT% 75.7 vs 69.6; assists 24.9 vs 23.5; oreb 9.4 vs 11.0; dreb 30.0 vs 34.7; steals 9.2 vs 13.0 (about 7.5); turnovers 14.4 vs 20.7 (about 14.5); fouls 20.4 vs 16.5 (about 20); overtimes 0 vs 0.015; points SD 16.2 vs 16.1; mean margin 22.1 vs 21.1.

**Verdicts:**
- Better than the old engine, judged against the NBA: turnovers, fouls, three share, possessions, assists, FTA direction.
- Same: margin spread, possession count.
- Worse or open: points (104, not 118) and FGA (75, not 89); FG% and 3P% are too high; rebounds low (oreb 9.4, dreb 30.0, the NBA about 11 and 34 for the old engine's range).
- Speed: 24 games in about 46 s of simulation, about 0.63 games a second after the set-assignment speed-up of 30 Dec 17:45 (0.46 before) against 1.08 for the old engine: **about 1.7x slower**, inside the 2x budget set on 25 Dec. The profile run includes league generation, so the pure game speed is not separated.
- Code health (`js/`): 224 files, 26,197 lines (was 138 files, 24,036); `match3` 9,603 lines. Largest file 961 (`pages/newLeague.js`; was 2,118 for `possession.js`). Functions over 100 lines 6 (was 12); over 200 lines 1 (was 4: `createGameRecord` in `court3/gameRecord.js`, 206). Layer check: 1 core file reaches the DOM (`js/media/poses.js`; was 2).
- Import circles: 16 files at the first count, **2 after the fix of 30 Dec 17:30** (the old pair in `js/league`). See `rewrite-status.md`.
- Play-feel verdict (Ola, same seeded game old against new): not taken.
