# Court model v3: schema (what court3 reads and what it makes) - DRAFT 25 Dec 2026, for Ola to read

Before building, also read: `engine-v3-design.md` (the engine this is written against), `event-schema.md` (events, frames, kept games), `court-model-v3.md` and `court-model-v3-build-plan.md` (why and in which order), `nba-check.md` (referees), `docs/built/court-model.md` (v2, live).

The build plan said this file is written first, in phase 0b. It is written now, after the match3 decisions of 25 Dec, which change what the court has to do. **Decided** is Ola's; **Proposal** is mine. Nothing is built.

## 1. What changed since the build plan

The build plan assumed the old engine, with the court deriving most of the motion from frames. match3 changes that.

| Plan said | Now |
|---|---|
| Phase 3: the old engine gets additive `moves` and `ball` fields | match3 writes them from the start, as the engine's own movement, with real `seconds` (event-schema, engine-v3-design section 3) |
| Phase 4: the court derives defense on a time grid, bounded by `contest` | The engine has ten movers with heading and speed; defenders are the engine's. The court reads them and only smooths; `contest` is the engine's number. `defenseTrack.js` shrinks to smoothing, `spacing.js` stays as a cosmetic push |
| Offense stands on zone labels in frames | Ten players have x, y, heading in every frame |
| The old `court`, `transition` and `silent` events drive scenes | Gone; scenes come from `possessionStart`, action and result events and frames |
| Court time is the nominal time of recipes | Two clocks, see section 4 |

The plan docs (`court-model-v3.md`, `court-model-v3-build-plan.md`) need these lines changed when the build is scheduled; the list is in section 9.

## 2. Input: what the court reads (the contract with the engine)

**Proposal: one `GameRecord`**, produced by a provider so the court does not care where it came from (stored events and frames of a kept game, a replay from the seed, or a live batch):

- `events`: the stream of `event-schema.md`, with `second`, `period`, `possession`, `team`, `actor`, `frameId`, `moves`, `ball`, and under `decision` what the engine saw (the court does not read `decision`).
- `frames`: per `frameId`, ten players `{ id, x, y, heading }` and the ball `{ x, y, z, holderId }`, rounded to 0.1 ft (decided storage, event-schema item 5).
- `snapshots`: who is on the floor and their energy at the start of each stop, for substitutions and the bench.
- `context`: lineups, kits, looks (avatars), referees (the crew and their looks), coaches, the arena (`{ capacity, attendance }`, see section 6), the importance of the game (round, final, rivalry; the same inputs as `leverage`'s stage factor), rules (shot clock, timeouts, challenges), the engine fingerprint.
- `possession` records carry `attackDir` (+1 or -1) so the court can place the half court.

**Coordinates (Decided, Ola 25 Dec: option C with D).** The old engine's frames are in the attacking team's frame and the court mirrors the away team's possession (`mirrorEntries` in `courtLayout.js`, read 25 Dec). match3 does not keep that: the engine reasons in the attacker's frame through a geometry module and writes frames and events in fixed court coordinates (feet, x along the court, y across, origin at the centre) at one writer. The record needs no transform in the court (`worldFrame.js` shrinks to the world-to-picture step). The possession still carries `attackDir` for the camera and half-court views. The court never rotates; the camera does.

**Live play.** The engine yields at prompts. The court receives batches per possession with a flag for "more may follow" (so the last scene is patched, not rebuilt) and pauses at a prompt. Undo rebuilds from the scene k where the answer was given (the engine replays from the seed with one answer fewer, decided; scenes keep their end state so rebuilding is cheap).

**Replay.** A game that was not kept is replayed from its seed when opened; the provider checks the stored outcome hash and flags a mismatch (decided). The court shows what it gets and does not decide what to do with a mismatch.

## 3. Output: timeline and sample

Kept from the build plan, extended for non-engine figures.

- **Timeline:** scenes with `start`, `end`, a camera segment, per-figure walks and effects, ball pieces, marks, and `modelVersion`. A pure function of (record, model version). Not saved, rebuilt on load.
- **Sample at t:** scene id; figures (world place, z, heading, pose, reaction); ball (world place, z); camera; marks fired since the last sample; crowd level (section 6).
- **Figure kinds:** `player` (ten, from frames), `bench` (players off the floor, from snapshots), `coach` (two), `referee` (three), later `crowd` and `commentator` (section 6). Only players get their motion from frames.

## 4. Two clocks (Proposal)

- **Game clock:** the engine's. Whole-second units; dead time (free throws, timeouts, dead-ball stops) costs nothing there.
- **Model clock:** the court's, in milliseconds. A scene's length comes from the recipe (beats) and the pacing layer, scaled by importance (a block, a steal, a last-second shot get a hold). Playback speed (x1, x2, x4, skip) changes the clock rate, not the model.
- The map between them is the event's `second` and the scene's start; the court never feeds anything back to the engine. The log line of an event appears at its mark (release, bounce, catch, whistle), not at the start of its scene.

## 5. What the court still makes itself (everything the engine does not decide)

| Part | Where it comes from |
|---|---|
| Path shape between two frame positions (curve, ease, aim-at-receiver) | recipe plus `shapes.js`; `moves` may carry `via` points when the engine wants a specific route |
| Ball arcs, bounces, the rim and net; z for figures and ball | recipe plus `heightTrack.js` (the engine gives ball position and holder; the arc is the court's) |
| Poses and reactions (run, defend, shoot, celebrate, hands on head) | `reactionTrack.js`, from motion and event; round avatar poses (`roundPoseConfig.js`) |
| Camera | `cameraRig.js` and the shots table, from event importance and `leverage`; pans and zooms, and turns 180 degrees on each change of possession (section 10, question 5) |
| Pacing, marks, playback speed | `pacing.js` |
| Substitution, timeout huddle, free-throw lineups, inbound, tip: the dead-ball scenes | recipes; the engine gives who and when, the court gives the walk |
| Benches, coaches, referees, crowd, commentators | section 6 |

The engine's positions are authoritative at frame boundaries. Between them the court may shape, never break: a check in Node fails when a figure's sampled position at a frame time differs from the frame, or its speed exceeds the engine's limit for that player plus a tolerance.

## 6. Figures the engine does not have (Decided: not in the engine)

- **Referees (Decided, Ola 25 Dec): not movers; they move a little.** Three referees: lead, center, trail. On a change of possession the lead and trail swap ends, the center stays and takes the weak side; all three lean toward the ball. On a foul, a timeout or a substitution they go to the spot the procedure needs (the foul table, the free-throw line). Presentation only; nothing reads their place. (`nba-check.md`: three-person mechanics.)
- **Coaches:** stand at their sideline, step toward the floor on a foul or a bad possession, arms wide on a call, sit on a timeout. Reaction track from events.
- **Bench players:** from `snapshots`; sit, stand on a made three or a dunk, heads down on a turnover, towel and warm-up when about to enter. The engine decides who is on the bench; the court decides what they do.
- **Crowd (Decided, Ola 25 Dec): in the arena, scaled by the team's popularity and engagement, and by how important the match is.** A full or half-empty arena is part of the picture. Presentation, not simulation: the engine does not read it.
  - **Input:** `arena: { capacity, attendance }` in the record, made by the season layer, not by the court. Attendance = capacity times a fill share from the team's fans (the fan pool, `save.fans`, followers and engagement) and a boost for a more important match (later round, final, Cup, rival). No arena, capacity or attendance exists in the code or the docs today (grep 25 Dec), so this is a new season-layer feature: a capacity per team (or per venue), the fill function and its config, shown on the game page and in the box score.
  - **Drawing:** not individual figures (29 are already the render budget). A seated crowd is a canvas or texture band around the court whose **density** follows `attendance / capacity` (empty seats are visible) and whose **motion** follows `crowdLevel` (0 to 1, from events, `leverage` and the score). A made three or a dunk gives a cheer mark, a close finish a standing crowd.
  - Budget: the crowd layer is measured by the same gate as poses (`tools/courtBudget.mjs`) before it is accepted.
- **Commentators (future):** placed along the sideline or at a table; text lines from the media layer shown at marks. They do not feed the engine.
- **Sound hooks:** marks can trigger sound later; kept possible, not planned.

## 7. What the court must never do

- Read the DOM, the clock or the save; use random numbers except a hash of ids and seeds.
- Change an event or a frame; decide an outcome.
- Save a timeline (it is rebuilt) or mix results of two model versions.

## 8. Checks the schema implies (in `tools/`, built in phase 0b)

- **Schema check:** every event type that has `moves` or `ball` has valid kinds, positions inside the court plus margin, `seconds` greater than 0, and `from` equal to the previous frame's position of that player.
- **Continuity:** frame positions reproduce at frame times; sampled speed within each player's limit (from the stats through `race.js`); the ball is held, in flight or at rest, never missing; the holder matches `possessionStart` and the last pass.
- **Books:** made shots, rebounds, steals and fouls drawn equal the box.
- **Contest agreement:** the court shows no open defender on a shot the engine marked contested, and no hand in the face on a wide-open one (the lane check and the end positions can disagree, engine-v3-design section 3).
- **Fuzz:** every event type after every other, overtime, double timeouts, empty benches, fouled-out lineups, records cut off mid-possession.
- **Golden scenes** (tip, overtime tip, timeout, substitution, block, steal, intercept, free throws, drive, pick and roll, double, turn, fast break) are re-recorded on match3; v3 against v2 goldens cannot match any more (new engine, new positions), so the first match3 goldens are approved by Ola on strips.

## 9. Changes to make in the earlier plan docs when scheduled

1. `court-model-v3.md`: "The engine tells the choreography" becomes "the engine moves the players"; "Defense as a derived track" becomes smoothing of engine tracks; add the referees rule and the presentation figures.
2. `court-model-v3-build-plan.md`: phase 3 moves into match3 layer 1 and 2; phase 4 shrinks; the goldens rule changes (new engine); data shapes point to this file.
3. `court-model-v3-build-plan.md` and `questions.md`: crowd and commentators as a later phase with the hooks of section 6.

## 10. Open questions with defaults (for Ola)

1. **Decided (Ola, 25 Dec): B, recipe curves per move kind, with `via` points for the engine.** The options were: Options: A straight lines with an ease (simple, can cut through a screener or a defender, which the court's spacing then pushes); B recipe curves chosen by move kind (cut, drive, screen, closeout get their own shapes; more recipes to write and check); C the engine writes waypoints for every move (exact, but more data and the engine would carry presentation). Pick: **B**, with `via` points as the way the engine can force a route in rare cases.
2. **Decided (Ola, 25 Dec): B, a crowd band built after the engine runs.** The options were (the crowd is wanted): Options: A hooks only (cheapest; does not give the full or empty arena Ola wants); B a canvas or texture band whose density is the attendance and whose motion is `crowdLevel` (cheap in the render budget, no individuals, empty seats visible, needs a seat-grid drawing and a measurement); C individual figures near the court (best look, breaks the 29-figure budget and the head-detail rule would apply). Pick: **B**, built after the engine runs; the arena input and the fill function are a season-layer item.
3. **Decided (Ola, 25 Dec): C with D, E added only if the first slice shows frame-mixing bugs.** The engine reasons in the attacker's frame through one geometry module (`court.distanceToRim(player)`, `court.zoneOf(player)`; rules never read raw coordinates, a grep in the layer check enforces it) and writes frames and events in fixed court coordinates at one writer, where `attackDir` is known. The court needs no transform. Options considered: A (engine writes the attacker's frame, the court transforms; the frame flips under players at a change of possession), B (the engine works in court coordinates; every rule needs the direction), D (geometry module), E (type-tagged points, local or world), F (local frames read through an accessor). Check: a frame position matches the previous one across a change of possession. Decided (Ola, 25 Dec): teams do not switch ends; home always attacks the near basket, so `attackDir` is fixed per team.
4. **Referee positions for calls.** Decided: no. Listed so it is not reopened by accident: a view-angle rule would make referees movers.
5. **Decided (Ola, 25 Dec; the turn itself switched off 30 Dec, see rewrite-status.md "no camera turn"): the court is fixed and the camera moves: it pans and zooms to the action and turns 180 degrees on each change of possession**, so the attack always runs the same way on screen, as in the old court. The options were A fixed full-court view, B pan and zoom on a fixed court, C turn the whole court each possession. Consequences: nothing is mirrored in the data (frames stay in fixed coordinates, benches, fans and the crowd live in world coordinates and turn with the camera, so `benchMirrored` goes away); the turn is a camera move with its own easing, timed in the dead time of the possession change; there is no floor lettering or logos (Ola, 25 Dec), so nothing reads upside down; figures, jersey numbers and name labels stay upright against the turn, as the old court does it (`courtRender.js`: the court group rotates by `turn.degrees` and the figures are turned back the other way); the turn starts right after the possession changes, before the first pass (Ola, 25 Dec), and nothing is mid-action while it turns (Ola, 25 Dec, option C): after a made basket the turn runs in the inbound's dead time; after a steal, a block or a live rebound the court clock freezes for a short pause (`TURN_FREEZE_MS` in the court config) while the camera turns, then play resumes. The engine clock never moves during the freeze (two clocks, section 4). Check: no figure or ball moves during a freeze, and the pause count per game is reported. The old court did the turn by flipping the bench and mirroring the away side's entries.
