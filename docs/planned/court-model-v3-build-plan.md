# Court model v3: build plan (25 Dec 2026; not built)

Before building, also read `docs/planned/court-model-v3.md` (what v3 is and why), `docs/built/court-model.md` (v2, the live court), `docs/animation-checks.md`, `docs/planned/questions.md` (v3 questions and defaults) and `archive/court-v1/README.md`. Work outside the court that this plan depends on or shares a safety net with (positions in the sim, splitting `possession.js` and `gameView.js`, the hash script) is in `docs/planned/redo-and-refactor.md`.

> **Update 25 Dec, after the match3 decisions** (`engine-v3-design.md`, `event-schema.md`, `court-model-v3-schema.md`): the old engine is not extended; match3 writes the movement itself with real seconds, so the court no longer derives motion from frames. Where this doc says "the engine tells the choreography" or "defense as a derived track", read "the engine moves the players, the court shapes the path and smooths" (schema section 1). Referees, coaches, the bench, the crowd and commentators are presentation figures, not engine movers (schema section 6). Coordinates: the engine writes fixed court coordinates, no transform in the court. The goldens of v2 cannot match match3; the first match3 goldens are approved on strips.

This is the order of work, the files, the data shapes, the gates and the way back. `court-model-v3.md` says what to build; this says how, and when it counts as done. Nothing here is built.

## Goal and non-goals
- **Goal:** the same court as v2 (one clock, scenes, walks, ball pieces, pure sampler), with motion as data, choreography from the engine, one world frame, and the checks first. More situations become table edits, not code.
- **Not a goal:** a new look. Until phase 5 every golden must match v2 except where Ola approves a change. No change to game rules, odds or results.
- **Not a goal:** a different match engine. Phase 3 adds fields to events and changes nothing else.

## Done means
1. The golden set matches (or each difference is approved by Ola on a strip).
2. `courtModelCheck` over 60 seeded games prints `{}` (no flags), and the books check agrees with the engine on counts.
3. The render run over whole games has no exceptions, NaN transforms, missing ball or page errors, in Sim, Watch and live modes, with Undo exercised (v2 never exercised it).
4. Frame budget met (see below) on the reference run.
5. Docs: `docs/built/court-model.md` rewritten for v3, v2 in `archive/court-v2/`, planned docs moved or deleted, open-list updated.

## Principles for the build
- **v2 stays live** until v3 passes 1 to 4. The switch is one import line in `gameView.js` (a `COURT_ENGINE` constant in `data/match/courtViewConfig.js`), so both can be run side by side on the same seeds and compared. Rolling back is changing the constant.
- **Pure model.** A timeline is a function of (events, context, model version). No DOM, no clock reads, no random except `hashNumber` of ids and seeds. Not saved, rebuilt on load.
- **Every tuning number is a named constant** in `data/match/` config files (recipes are config). Never two game files with the same name: v3 files use new names (below), never a v2 name reused.
- **Each phase ends green and with a strip for Ola.** No phase starts before the previous one passes. Each is small enough to deliver on its own.
- **Deliver only when Ola says "files"**, with the fresh clone and `cmp` routine, target folders listed, new vs replacing, and deleted files named.

## Files (new names; v2 files stay until cutover)
| Folder | File | Purpose |
|---|---|---|
| `js/court3/` | `worldFrame.js` | engine frame to world coordinates (the one transform per possession), world to picture |
| | `cameraRig.js` | shots table, damped follow, eased moves, rotation |
| | `recipeRun.js` | the interpreter: recipe + scene context to walks and ball pieces |
| | `shapes.js` | curve, arc, aim-at-receiver, ease (from `courtPaths.js`) |
| | `defenseTrack.js` | derived defender places on a time grid, cached per scene |
| | `spacing.js` | sampled overlap push |
| | `heightTrack.js` | z axis for figures and ball |
| | `reactionTrack.js` | poses and reactions from motion and event |
| | `pacing.js` | beat dilation, playback speed, marks |
| | `sceneState.js` | immutable end-of-scene state, rebuild from scene k |
| | `timeline3.js`, `sample3.js`, `build3.js` | timeline, pure sampler, event-to-scene builder |
| | `render3.js`, `player3.js` | draws a sample; clock and live batches |
| `data/match/` | `courtRecipes.js` | recipes (beats, timings, shapes) per event type |
| | `courtShots.js` | camera shots table |
| | `courtDefenseConfig.js` | reaction delay, speed limit, closeout, help rules |
| | `courtPacingConfig.js` | dilation per event importance, speed steps |
| `tools/` | `court3Goldens.mjs` | writes and compares the golden snapshots |
| | `court3Books.mjs` | counts of made shots, rebounds, steals, fouls vs the engine |
| | `court3Schema.mjs` | engine choreography vs court derivation |
| | `court3Fuzz.mjs` | synthetic event sequences |
| | `court3Clip.mjs` | headless frames to mp4 or gif |
| `golden/court3/` | snapshots | per scene: hash of the sampled tracks, plus a stills strip |

## Data shapes (decided first, in phase 0b, in `docs/planned/court-model-v3-schema.md`)
- **World frame:** x along the court, y across, feet, origin at centre. One possession carries `attackDir` (+1 or -1); frames convert once. Picture y is a pure function of world y.
- **Event choreography (additive):** `moves: [{ who, kind, to, at, via? }]` with kind in cut, drive, screen, help, closeout, rotate, switch, box-out; `ball: [{ kind, from, to, at, arc? }]` with kind pass, shot, bounce, tip; `contest` 0 to 1 on shots and passes. Every field optional; absent means derive from frames.
- **Recipe:** `{ type, beats: [{ at, who, move, shape, ms }], ball: [...], camera, marks, importance }`. `who` is a role (handler, screener, passer, receiver, shooter, defender-of, helper), resolved by the interpreter. A beat refers to world places or to other figures' places by role, never to pixels.
- **Timeline:** scenes with `start`, `end`, `camera` segment, per figure walks and effects, ball pieces, marks, `modelVersion`.
- **Sample at t:** scene id, figures (world place, z, pose, reaction), ball (world place, z), camera, marks fired since last sample.

## Phases
Sizes: S under a day of work, M one to two, L several. Entry is the previous exit.

### Phase 0: round court token (independent; can run now on v2)
- Court figure becomes the round avatar with hands, per-player height scale, pose as a token state (`avatarRound.js`, `roundPoseConfig.js`).
- **Static and dynamic split** (see render budget): static parts set when a figure enters a scene, only transform and pose per frame.
- Exit: strips of all figure kinds (player, coach, referee, bench) at court size; the render budget measured and recorded. (M)

### Phase 0b: archive, goldens, checks, schema
- Copy v2 to `archive/court-v2/` (unique V-style names, fixed imports, README; Ola runs any `git tag`).
- `court-model-v3-schema.md` is written (25 Dec) and its questions are decided; check that it still matches before code.
- Build the golden set from v2: tip, overtime tip, timeout, substitution, block, steal, intercept, free throws, drive, pick and roll, low-post double, cut, screen, gamble, fast break, turn. Stills strips plus a position hash per scene.
- Build books check, schema checker (skeleton), fuzz generator (skeleton), clip tool.
- Run the harness that scans seeded games for rare situations (blocks, timeouts, steal types, overtime, free-throw and substitution combinations) and stores their seeds in the golden set, so rare cases are never found by hand.
- Exit: v2 passes all of it; goldens are committed. (M)

### Phase 1: world frame and camera rig
- Conversion layer; camera rig with the shots table; benches and referees fixed in the world; remove mirror, half-turn, flip. v2's recipes stay as code for now, only the frame changes.
- Exit: goldens match in world terms (compare after the transform); turn strip approved; no `benchMirrored`, `halfTurned`, `flipY` left in `js/court3/`. (L)

### Phase 2: recipes and interpreter
- Port event types in risk order: pass, shot, rebound, steal, intercept, foul, free throws, drive, cut, screen, pick and roll, post and double, gamble, jump ball, timeout, substitution. One strip per type; each type is switched over only when its golden matches.
- Exit: `courtMotion` equivalent is the interpreter plus shapes; all goldens match. (L)

### Phase 3: engine choreography (touches the match engine)
- **Overlaps `redo-and-refactor.md` steps 1 and 4** (moves in the events, positions for all ten players, the hash script with 200 games and two hashes). Where they differ, that plan wins. Revised 25 Dec (Ola: quality first, not reuse): the sim engine is rewritten as `js/match3/`, so this phase is replaced by `redo-and-refactor.md` steps 2 and 3 (positions, moves and the schema are designed there), and the 60-game baseline below is replaced by the old engine's stat profile as the acceptance target.
- Tell Ola before starting. Additive fields only, one event type at a time, behind the seeded-game baseline (results of 60 games must be identical before and after: same scores, same log).
- Schema check fails when the court's derivation and the engine's fields disagree.
- Exit: baseline identical; schema check green for every type that has fields. (M to L)

### Phase 4: derived defense and spacing
- **Depends on `redo-and-refactor.md` section 3:** the sim already tracks defender x/y and snapshots them onto every event, but the offense has only zone points. Step 1 there (give all ten players a position in the sim state, additive, results unchanged) comes before this phase; the rewrite of the defender tracking (in scope) follows it. The hash script from section 1 there is the safety net for both.
- **Reconcile first:** with match3's position model (`redo-and-refactor.md` step 3), defenders have real tracks in the sim and this phase becomes "read and smooth" instead of "derive". Only the part for what the sim does not decide (reaction delay, small spacing adjustments) stays here.
- Defenders as a pure function of man, ball, basket with reaction delay and speed limit, on a fixed grid per scene; bounded by `contest`. Sampled overlap push.
- Exit: strips for closeout, help, switch; overlap flags still zero with the push on; Ola approves the look (this changes how everything looks). (M)

### Phase 5: height, poses and reactions, pacing, marks
- Height axis and shadows; reaction track including bench and coaches; pacing layer and playback speed; marks wired to the log.
- Each piece behind its own constant (`COURT_HEIGHT_ON` and so on) so it can be judged alone.
- Exit: strips per piece; frame budget still met; log lines appear at the mark. (M each)

### Phase 6: clips, cleanup, cutover
- Clip tool; `docs/built/court-model.md` rewritten; v2 files removed from the live tree (kept in `archive/court-v2/`); tools merged into the live set; delivery list drawn up.
- Exit: Done-means 1 to 5. (S)

## Render budget: what it means and how it is decided
**What it is.** The court draws about 29 figures every frame: ten players, two coaches, up to three referees and the bench. In v2 each figure is an SVG group. A figure has about a dozen parts of its own (ring, shadow, soles, shoes, body, pattern, outline, number, name) plus the avatar head, which is about 26 SVG parts on average and up to 60. That is roughly 45 elements per figure and about 1,300 on the court. Poses add hands and arms (more parts per figure), height adds a shadow and a size change per frame, and reactions change the pose often. Each added part is paid 29 times, 60 times a second.

**Where the cost really is (measured 25 Dec, `tools/courtBudget.mjs`; headless Chromium with software rendering, a full-court timeout scene with a still camera, 29 figures, 300 frames).** Not in our script: drawing a frame costs 0.3 ms of JavaScript. The browser's own work per frame (style, layout, paint), with an empty-page control to show what the test set-up costs by itself:

| Case | 1x CPU | 4x CPU |
|---|---|---|
| control: empty page, one dot moving | 2.9 ms | 10.4 ms |
| court, no figures (floor, lines, hoops) | 3.5 | 10.8 |
| court as now (29 figures) | 5.3 | 17.3 |
| court as now, floor in its own layer | 5.0 | 16.0 |
| court as now + 6 pose/shadow parts per figure | 6.7 | 21.2 |

Reading it: the headless set-up costs 2.9 ms (1x) or 10.4 ms (4x) with nothing on the page, so only the part above the control is the court's. The floor adds almost nothing (0.6 and 0.4 ms), and a separate floor layer saves about 1 ms (noise level), so it is not worth building. The figures are essentially all of the court's own cost: 2.4 ms at 1x and 6.9 ms at 4x, of which the heads are about half. Six more parts per figure add 1.4 ms (1x) or 3.9 ms (4x), so poses and shadows cost about 60% more than the figures do today. At 4x the frame still holds 60 fps as it is now (95th percentile 16.8 ms) but not with the extra parts (95th percentile 33 ms). `will-change` does nothing, because SVG children do not get layers. Absolute numbers are pessimistic (no GPU in the workspace); the shares are what to trust. Two earlier claims in this plan were wrong and are removed: that re-setting attributes in `setToken` is the cost (it is 0.3 ms), and that the floor is 70% of it (that was the test set-up's own cost).

**What is measured, and when.**
1. In phase 0, before poses: a full-court scene with 29 figures, 10 s of play, in headless Chromium with CPU throttling at 1x and at 4x (a stand-in for a modest laptop or a phone). Record the time per frame in scripting and in rendering, and the dropped frames.
2. After the cheap fixes (below), measure again.
3. Prototype the poses and shadows on 29 figures and measure a third time.

**Budget (gate).** Judged on the court's own cost, meaning the browser task time per frame minus the empty-page control, with poses and shadows on, full-court scene, 29 figures: at most 6 ms at 4x throttle (so 60 fps holds with its 95th percentile) and at most 2 ms at 1x. Today it is 6.9 and 2.4 without poses, so it is already at the edge before poses are added.

**Cheap fixes first (they stay SVG).**
- **Heads stay full detail (Ola, 25 Dec: the head is the best feedback: expression, heat, age).** No simplified head at any zoom.
- **Bitmap heads: tested 25 Dec and rejected.** Each head drawn once to a 128 px bitmap and shown as one image element: no real gain (4x: 17.0 ms vs 17.9 as now with the camera still, 17.2 vs 17.3 in play; 1x: 5.2 vs 4.9 and 4.8 vs 6.2) and the face is visibly softer (thinner outlines, flatter skin; `tools/courtHeadShots.mjs`, strips in the chat of 25 Dec). The cost is the pixels painted for a moving figure, not the element count.
- **Built in v2 on 25 Dec (`COURT_LAYERS`, see `docs/built/court-model.md`): world layers, the design below, now in the live renderer; it carries into v3 as it is.** **Per-figure layers and a CSS camera: tested 25 Dec, the leading design (stays SVG, full-detail heads).** Cost per frame above the empty-page control (`tools/courtBudget.mjs`, Chromium, software rendering, a timeout scene, 29 figures):

| Case | 1x CPU | 4x CPU | 4x 95th percentile frame |
|---|---|---|---|
| camera still, figures as now | 2.3 ms | 9.2 | 16.8 ms (33 in some runs) |
| camera still, each figure a layer | 0.4 | 1.2 | 16.8 |
| camera moving, as now | 4.0 | 11.7 | 33.4 |
| camera moving, figure layers with live scale | worse than as now (re-raster every frame, forced layout) | | |
| camera moving, camera as a CSS transform on the svg | 2.9 | 5.5 | 33.4 |
| camera moving, world layers (see below) | 1.9 | 2.6 | 16.7 |
| camera still, world layers | about 0 | about 0 | 16.7 |

World layers: the camera is one CSS transform on a wrapper; inside it the floor (an svg at the end box of the move) and every figure as an HTML element with an inline svg, placed at the end box's scale by its own CSS transform. While the camera moves only the wrapper's transform changes; while a figure moves only its own layer's. Six extra parts per figure that stay put add nothing. Not tested: that figures painted at the end scale look sharp at the start of a move (a zoom-out starts large, a zoom-in starts small; the fix is to paint at the largest scale of the shot, which Chrome may draw softer when scaled down only slightly), draw order between figures (`z-index` from y), the ball and the turn rotation, parts moving inside a figure (repaint that figure's layer only), and any engine other than Chromium. The `will-change` layers need testing on iOS (WebKit) and Android (Chromium WebView): WebKit could not be installed in the workspace (download blocked), so it needs a real device or the host allowed.
- **Other alternatives (web search 25 Dec):** canvas 2D with each figure pre-rendered to an offscreen canvas (MDN's advice), the hybrid in the gate below; WebGL through a 2D renderer such as PixiJS, which is GPU-based (a library is allowed, Ola 25 Dec: the no-libraries rule was for the exam). Both stay as fallbacks if layers fail on camera moves.
- **Split static and dynamic.** Everything that depends on kit, look, height, number and role is set once when a figure enters a scene. Per frame only the transform, the pose key and the z-driven shadow change, and only when they changed.
- **Cache parts, not strings.** No per-frame `querySelector`; keep references on the token. No path-string rebuilds per frame.
- **Pose as swapped groups.** Hands and arm shapes per pose are prebuilt groups; a pose change toggles which one is shown.
- **Shared defs.** Shoes, shadow and hands as `<use>` of shared symbols.
- **No filters or per-frame clip changes** (blur and clip are the usual SVG killers).

**Decision gate (end of phase 0).**
- **Decided (Ola, 25 Dec 2026): stay on SVG with world layers; the canvas gate is closed.** Measured: Chromium at 4x throttle about 1–2 ms of work per frame in all three cases; Linux WebKit 26.6 layers median 16 ms, p95 17 ms, against 36 ms for one picture. Reopen only if a real iPhone/Android run fails, or if in-game clips (recorded in the player's own browser) become a wanted feature. Known cost: the first redraw of a scene takes about 20 ms (new layers), seen as one or two long frames at scene start; a fix is to build the next scene's layers a frame early. Re-measure after round tokens with poses are added (phase 5).
- If world layers meet the budget (still and moving camera) on Chromium and on a real iPhone: stay on SVG. Canvas is dropped from the plan.
- If it misses: move the figures to a canvas. The court floor and hoops can stay SVG underneath. Each figure kind is drawn once to a cached bitmap per (look, kit, height, pose), then composited each frame with its transform; heads are the expensive part and are cached the same way.
- A canvas costs: redoing the token drawing (the avatar markup is SVG strings, so each head is rasterised once into a cache), text for numbers and names, and sharper handling of zoom (bitmaps are cached at the largest zoom used).
- A canvas pays: much lower per-frame cost, a lighter mobile view, and clips made in the player's own browser (`captureStream` and `MediaRecorder`) with no headless step.
- The decision is Ola's, with the three measurements on the table.

## Tests per layer
The finished court is also judged by the rewrite evaluation (`redo-and-refactor.md` section 9): the frame time, goldens, invariants and strips are measured on v2 first and again on court3, and the verdict is written per area.
- **Unit (Node):** shapes (curve, arc, aim), world frame round trip, recipe interpreter on small hand-made scenes, defense track bounds, spacing push, pacing mapping.
- **Model checks (Node):** `courtModelCheck` limits (person 40 ft/s, ball 80 ft/s, overlap, ball continuity, every event drawn) over 60 seeded games after each phase; books check; schema check.
- **Goldens:** position hash per scene plus strips; any change is shown to Ola as a strip before the golden is updated.
- **Fuzz:** every event type after every other, overtime, double timeouts, empty benches, fouled-out lineups, event lists cut off mid-possession (live batches).
- **Render run (headless browser):** whole games frame by frame in Sim, Watch, and live modes; no exceptions, NaN transforms, missing ball, or page errors; Undo exercised by finding when the button appears and clicking it, then confirming the court matches a fresh build of the shortened list.
- **Budget run:** the render-budget measurement above, recorded in `docs/built/court-model.md` with date and machine.
- **Determinism:** the same events and context build identical timelines twice (hash equal); the model version changes the hash.

## Rollout, cutover and rollback
**Decided (Ola, 25 Dec 2026): a parallel `js/court3/` with a cutover**, not an in-place evolution of v2. The code scan in `redo-and-refactor.md` section 8 lists what must switch at cutover (`gameView.js`, `looks.js`, six tools, three shared config files) and the two things to settle before court3 is written: `setDiagram.js` moved out of the sim folder, and an explicit `frameId` on frames instead of object identity.
1. During phases 1 to 5 `COURT_ENGINE` stays on v2 for everyone; v3 is selected only by the harness and by a URL flag for Ola.
2. At the end of phase 6 the constant flips to v3 and the golden and render runs are repeated on the flipped build.
3. v2 stays one delivery in `archive/court-v2/` (not live, not imported). Rolling back is restoring the constant and the archived files.
4. Old saves are not a concern (dropped until a finished game); the model is rebuilt from events on load, so no saved timeline exists to migrate.

## Risks and answers
- **Look changes in phase 4 and 5.** Each piece is behind a constant and judged on strips; Ola approves each.
- **Engine fields drift from the court's derivation.** The schema check fails the build on disagreement.
- **Live play builds the last event before the next exists.** v3 marks the last scene provisional and patches it when the next event arrives; fuzz covers cut-off lists.
- **Goldens too strict.** Compare tracks with a small tolerance in feet and ms, and hash only after the transform to the world frame.
- **Scope grows.** Phases stand alone; phases 4 and 5 can be skipped or reordered without breaking 1 to 3.
- **Budget missed after poses.** The gate above; worst case a canvas figure layer.

## Decisions needed from Ola (defaults in `questions.md`)
1. Court fixed with a rotating camera (same look). 2. Defense derived by rules. 3. Engine choreography additive, one type at a time. 4. Time dilation on by default. 5. Clips wanted (needs the render decision first). 6. Round court tokens with poses before phase 5. 7. Budget numbers above (12 ms at 4x, 4 ms at 1x) and the canvas gate.

## Order I would start in
Phase 0 (round token with the static/dynamic split and the first measurement) can begin on v2 now and pays off whatever v3 does. Phase 0b comes next and is the one that makes everything after it safe.
