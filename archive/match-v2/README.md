# The old engine (v2), archived 29 Dec 2026

Moved here at the cutover to `js/match3/` (docs/planned/redo-and-refactor.md step 5). Nothing here is imported by the game; the files keep their old relative imports and do not run from here.

- `js/match/`: the old engine (possession.js, game.js and the rest).
- `js/court/`: the whole v2 court (build, layout, motion, paths, player, render, sample, timeline, tokens); `js/court/` is gone from the game. `data/match/courtViewConfig.js` went with it.
- `pages/`: `game.html` and `gameView.js` (the old game page; `game.html` now redirects to `game3.html`), `match.html` and `match.js` (the Possession page), `courtBench.html`.
- `tools/`: `matchProfile.mjs` (the old safety net and the "before" profile source), `courtModelCheck.mjs`, `situationScan.js`, `courtBudget.mjs`, `courtRenderRun.mjs`, `courtSceneShots.mjs`, `courtHeadShots.mjs`, `overtimeScan.mjs`, `arcTest.mjs`, `matchups.js`, `setPlays.js`, `simulate.js`, `slotSweep.js` and its results.
- `data/match/`: the configs only the old engine read (form, foul, foulSpots, gamble, inbound, lane, lineup, momentum, optionHelp, pass, playLibrary, shootVersions, stamina, transition, courtChecks).
- The old stored profile `tools/profiles/old-engine-2026-12-25.json` stays in `tools/profiles/` (the "before" for `tools/matchProfile3.mjs --compare`).

Moved out of `js/match/` into match3 because match3 still uses them: `js/match3/rules/` (coachSettings, foulCalls, defCards, matchupChoice, winChance) and `js/match3/team/` (matchTeam, setAssignment). Moved to view and sets: `js/view/diagram.js` (was `setDiagram.js`), `js/sets/shapes.js`.
