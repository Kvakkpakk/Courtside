# Court v1 (archived 25 Dec 2026)

The first court view: the picture of the match is drawn per engine step (`drawCourt`), and the motion is run by the browser as many separate animations (WAAPI glides) that start from wherever a figure is seen to be. It is replaced by the court model (paths worked out from the events, the screen only samples them), see `docs/built/court-model.md`.

Nothing in the game imports this folder. It is kept as a reference and so the old engine can be restored.

- `courtViewV1.js` = `js/pages/courtView.js`, `courtAnimationV1.js` = `js/pages/courtAnimation.js`, `courtChecksV1.js` = `js/pages/courtChecks.js`, `courtDebugV1.js` = `js/pages/courtDebug.js`, `gameViewV1.js` = `js/pages/gameView.js`, `courtViewConfigV1.js` = `data/match/courtViewConfig.js`, `courtChecksConfigV1.js` = `data/match/courtChecksConfig.js`, as they were. Only names and import paths changed (no two game files share a name).
- Removed from the live tree when the model landed: `js/pages/courtView.js`, `courtAnimation.js`, `courtChecks.js`, `courtDebug.js`, the harness scripts below (except `overtimeScan` and `situationScan`, which stay in `tools/`) and `tools/baseline/`. The pure parts of `courtView.js` live on in `js/court/courtLayout.js` and `courtTokens.js`.
- `tools/` are the harness scripts of that engine (`courtCheckRun`, `courtFindRun`, `courtOverlapScan`, `courtRareRun`, `courtSeedRun`, `overtimeScan`, `arcTest`, `situationScan`) and `tools/baseline/` (the frozen picture baselines). They drive the live page and were not changed, so they only work against the engine as it was (restore the V1 files over the live ones first).
- `animation-checks-v1.md` is the notes file for that engine (the traps and the open items).
- Known problems it was built around: motions restarted from a half-finished one (the ball at a receiver's spot before the receiver, passes to himself, speed spikes), checks that have to watch a live page, flaky flags under CPU load.
- The git history also has it; tag `court-v1` on the last commit before the change if you want a second copy.
