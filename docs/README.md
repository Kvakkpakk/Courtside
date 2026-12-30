# Docs

- `docs/planned/`: what is decided or proposed and not built yet. Every doc starts with a "Before building, also read" line naming the docs it depends on. When something here is built, its text moves to `docs/built/` (same file name) and this doc keeps only what is left.
- `docs/built/`: what is finished and how it works (files, config names, numbers that were measured). The code and this folder win over an old planned text.
- `docs/planned/open-list.md`: the running list of everything still open, with the docs to check for each item.
- `archive/`: old designs kept for reference, not imported by the game. `archive/avatar-v1/` is the original card avatar, `archive/court-v1/` the first court engine (replaced by the court model, see `docs/built/court-model.md`); each has a README.
- Tuning numbers live in the config files named in the docs, never in the docs.
- The rewrite (match3 and court3): the order to read the planned docs is in `docs/planned/future-features-index.md`, section "The rewrite". Step 3 (engine design on paper) is written; step 4 (build) has started: the vertical slice is built and waits for the go / no-go gate (`docs/planned/match3-slice-report.md`). Status per step is in `docs/planned/rewrite-status.md`. Basketball rules the engine must follow (pick and roll, IQ decisions, coverage stats) are in `docs/planned/basketball-logic.md`; code points to its sections.
- Slice 2 plan (26 Dec): `docs/planned/slice2-plan.md` (slice 1 archived in `archive/match3-slice1/`, scorecard `tools/sliceScore.mjs`).
