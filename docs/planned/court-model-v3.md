# Court model v3 (plan, 25 Dec 2026; not built)

Before building, also read `docs/planned/court-model-v3-build-plan.md` (order, files, gates), `docs/built/court-model.md` (the model as it is, v2), `docs/animation-checks.md`, `archive/court-v1/README.md` (why the first engine failed), `docs/planned/set-plays.md` and `js/match/courtPhase.js` (what the engine emits per event).

> **Update 25 Dec, after the match3 decisions** (`engine-v3-design.md`, `event-schema.md`, `court-model-v3-schema.md`): the old engine is not extended; match3 writes the movement itself with real seconds, so the court no longer derives motion from frames. Where this doc says "the engine tells the choreography" or "defense as a derived track", read "the engine moves the players, the court shapes the path and smooths" (schema section 1). Referees, coaches, the bench, the crowd and commentators are presentation figures, not engine movers (schema section 6). Coordinates: the engine writes fixed court coordinates, no transform in the court. The goldens of v2 cannot match match3; the first match3 goldens are approved on strips.

Ola asked (25 Dec) for a plan for the rebuild that keeps the core idea of the court model (compute the motion, then sample it) and changes four things, with more improvements added from reflection. This is the plan. Nothing here is built; nothing needs to be built for the game to work (v2 is complete and checked). Build it when the court needs many more situations.

## The core that stays
One clock; scenes in a row; per figure walks and effects, per ball pieces (`held`, `flight`, `rest`); a pure sampler `sample(t)`; the renderer only draws a sample; Node checks over thousands of seeded games. Seeking, Back and Find are setting t. A carried ball is the holder's place plus an offset, so it can never be early or far. A pass is aimed where the receiver will be.

## The four changes (the reasons are in the chat of 25 Dec)
1. **Motion as data.** A recipe per event type (pass, shot, steal, intercept, drive, cut, screen, pick and roll, post, double, gamble, rebound, foul, free throws, huddle, substitution, jump ball): beats with timing and shape, written in `data/match/courtRecipes.js`; one interpreter (`courtRecipe.js`) turns a recipe and the scene's context into walks and ball pieces. `courtMotion.js` shrinks to the interpreter plus a few shape functions (curve, arc, aim-at-receiver). Tuning a steal is editing a table.
2. **The engine tells the choreography.** Events get an additive `moves` and `ball` description (who goes where, and what kind: cut, drive, screen, help, closeout, rotate; the ball's pass/shot/bounce legs). Done in the match engine, which already knows them. Until an event type has it, the court derives it from the frames as now (so it can be done event type by event type). A schema check in Node fails when the court and the engine disagree.
3. **One world frame.** The court never rotates and nothing is mirrored in the data. Engine frames are converted once to world coordinates by the attack direction of the possession (one transform). The "turn" is a camera move: a rig with position, zoom and rotation; figures counter-rotate by the camera's rotation in one place. The benches and referees are fixed in the world (the bench side turns with the court because the camera does), so `benchMirrored`, `halfTurned`, `flipY`, the referee flip and the held-ball offset swing disappear.
4. **Checks and recorder first.** Before any model code: the golden scene set (tip, overtime tip, timeout, substitution, block, steal, intercept, free throws, drive, pick and roll, double, turn, fast break) as sampled-position snapshots (hash per scene plus a stills strip), the invariant checks (speed, ball continuity, ball-holder, overlap, every event drawn, books: counts of made shots, rebounds, steals and fouls against the engine's), the headless render run, and the strip tool. v3 must match the goldens except where Ola approves a change.

## More improvements from reflection
Ordered by how much they pay back.

- **Camera as a directed rig, not a list of boxes.** Shots in a table (tip, play, full court, stoppage, replay), each with framing and follow rule; the camera follows the ball or the group with damping, never ahead of the players (the overtime tip showed the need). A shot change is an eased move with its own length.
- **Defense as a derived track.** Offense is scripted; a defender's place is a pure function of his man, the ball and the basket (on-ball, deny, help shell, closeout, switch on a screen) with a reaction delay and a speed limit, computed on a fixed time grid per scene and cached. It stays a pure function of t (so seeking works), removes most defender path authoring, and makes closeouts and switches look real. The engine's defensive intent (who helps, who switches) is the input.
- **Spacing as a sampled correction.** Overlap is resolved on the sampled tracks by a small deterministic push, not only by `spreadFigures` at the end of a picture, so figures never merge mid-motion.
- **Height as a real axis.** Figures and the ball have a z (jump, shot arc, rim), the floor shadow is separate, draw order and size follow z. Replaces the lift hack; blocks, rebounds and dunks read better.
- **Poses and reactions as a track.** Figures get a state from the motion (run, defend stance, shoot, jump) and reaction beats from the event (celebrate on a made three, hands on head on a turnover, arms wide on a foul), using the round-avatar poses (`data/player/roundPoseConfig.js`) and expressions. Needs the round court token (open item on the avatar list).
- **Pacing as a layer.** Beat durations from config; importance dilates time (a block, a steal, a last-second shot get a hold; a routine pass is quick); a playback speed (x1, x2, x4, skip) changes the clock rate, not the model. Model time and real time are separate.
- **Marks for the log.** The timeline carries marks (release, bounce, catch, whistle) with event index, so the log line appears when the thing happens, not at the start of the scene.
- **Cheap rebuild and Undo.** Each scene stores the immutable state it ends with; dropping scenes from k on and rebuilding is cheap. Live play builds a possession with a lookahead flag and patches only the last scene when the next event arrives (v2 builds it without the rebound lookahead).
- **Clips.** The model is deterministic, so any event range can be rendered headless to frames and an mp4 or gif: highlight clips for articles, posters and the showcase; also the regression recorder.
- **Fuzz and property tests.** Besides seeded games, synthetic event sequences (every event type after every other, overtime, double timeouts) to reach combinations the engine rarely makes.

## Phases (each ends with the goldens and checks green and a strip for Ola)
0. **Round court token (can start any time, independent of the model).** The court figure becomes the round avatar with hands, the height scale per player, and the pose set available as a state on a token. Lives in the renderer only, so it can be built on v2 and carried into v3. (M.)
0b. **Archive and checks first.** Archive v2 as `archive/court-v2/` (as v1 was). Golden snapshots and strips, books check, schema checker, fuzz generator. (Size: M.)
1. **World frame and camera rig.** Conversion layer, rig, benches and referees fixed in the world; remove the mirror and turn code. No content change; goldens must hold. (L.)
2. **Recipes and interpreter.** Port the event types in risk order: pass, shot, rebound, steal, intercept, foul, free throws, drive, cut, screen, pick and roll, post and double, gamble, jump ball, timeout, substitution. A strip per type for Ola. (L.)
3. **Engine choreography.** Additive `moves`/`ball` per event type in the match engine, one type at a time, with the derive-from-frames fallback until each is done; schema check. (M to L; touches the match engine, so tell Ola before.)
4. **Derived defense and spacing.** (M.)
5. **Height, poses and reactions, pacing, marks.** (M each; needs the round court token for poses.)
6. **Clips, docs, cleanup.** (S.)

## Second pass (25 Dec): additions and adjustments
- **Derived defense must not contradict the engine.** The engine says how contested a shot or pass was; the derived closeout distance is bounded by it (a contested three never shows an open defender, a wide-open one never shows a hand in the face). Same for who covers whom after a switch. Add this to the schema as `contest` per shot and pass.
- **The model depends on its inputs only.** A timeline is a pure function of (events, context: lineups, kits, looks, referees). No DOM reads, no saved timelines in saves (rebuilt on load), a version number on the model so cached results are never mixed.
- **Rendering budget.** Tokens carry heads of many small SVG parts. Set a frame budget (a full-court scene with 29 tokens at 60 fps on a modest machine), cache heads per scene (as now) and measure before adding poses and shadows. Decide at the end of phase 0 whether a canvas renderer is wanted (numbers and gate in `court-model-v3-build-plan.md`): it would also make in-game clips and a lighter mobile view possible, at the cost of redoing the token drawing.
- **Controls for the court.** Keyboard only, no page scrolling (standing rule): replay last play, step by event, slower and faster, jump to the next shot or turnover. They set the clock rate or t, never the model.
- **Set diagram overlay.** While a set is called, the court can draw the set's lines (the diagrams in `setDiagram.js`) under the figures, so the picture shows the play being run. Optional, off by default.
- **Bench and coach reactions.** The same reaction track drives the bench (stand and cheer on a made three or a dunk, heads down on a turnover) and the coaches (arms wide on a foul, calm down). Players only get poses as defaults on cards (Ola's rule); here they are situation poses, which is allowed.
- **Sound hooks.** Marks (release, rim, net, whistle, buzzer) can later trigger sound without touching the model. Not planned work, only kept possible.
- **Clips need a decision.** Built in a headless browser (stills piped to ffmpeg), so they serve the showcase, posters and articles. A clip made inside a player's own game needs a canvas renderer or a live replay instead of a video. Ola decides whether clips are wanted before phase 6.

## Risks
- The match engine change (phase 3) is the only part that touches game logic: additive fields only, behind the existing tests and the baseline of seeded games.
- Derived defense changes how everything looks; it is done after the recipes and compared on strips.
- A scope that grows: each phase stands alone, and v2 stays the live court until v3 passes the goldens.

## Questions for Ola (defaults in `docs/planned/questions.md`)
Court fixed with a rotating camera (same look); defense derived by rules; additive engine choreography; time dilation on by default; clip export wanted; court tokens round with poses before phase 5.
