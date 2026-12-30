# How Claude checks the court (notes for myself)

Rewritten 25 Dec for the court model (`docs/built/court-model.md`). The old notes (live-page checks, draw log, Shift+D overlay, the traps of the WAAPI engine) are in `archive/court-v1/animation-checks-v1.md`. Ola finds glitches by eye in clips, so find them first by number, then confirm in frames.

## Rules of thumb
- **Measure first, look second.** Numbers (speed, distance, gaps) find pops, teleports and timing; frames show sides, order, orientation and "does it read".
- **The model is the truth.** Everything is checked in Node on the timeline; the browser only has to draw it.
- Track figures by id (`String(id)`; referees `referee-<id>`, coaches `coach-home|away`).
- After a turn the picture is the old one half turned: compare across a scene change by mapping the old place (x -> -x, y -> -30 - y; referees y only).

## Checks
1. `node tools/courtModelCheck.mjs [games]` (limits in `data/match/courtChecksConfig.js`): builds each game's timeline, samples every 40 ms. Flags: `build error`, `scene gap`, `speed` (person > 40 ft/s), `ball speed` (> 80 ft/s), `overlap` (two on the court closer than 0.5 ft for 500 ms), `ball missing`, `ball far at end` (the ball not with its holder at the end of a picture, shots and free throws excepted), `event without scene`. 60 games (126k scenes, 6.5M samples): no flags.
2. `node tools/courtRenderRun.mjs <playwright> [pairs] [stepMs]` (needs the page served: `python3 -m http.server 8123` in `/home/claude/build`, and `/tmp/gamesave.json`): draws whole games on the real screen at every step and flags exceptions, NaN transforms, a missing ball, a court without ten players. Two games, 79k frames: none.
3. `node tools/courtSceneShots.mjs <playwright> <kind> [seed] [out]` films a rare situation as 8 stills (kinds: block, steal, intercept, freeThrows, tip, timeout, substitution, miss, made, foul, drive, pickAndRoll, lowPost, double, cut, screen, gamble, turn; drive/cut/screen/pickAndRoll pick the scene where the actor moves most; `tip` with seed 8 teams 1 and 2 is an overtime game, the last tip is the overtime one); stills are `/tmp/strip0..7.png`. Use it for the situations Ola has asked to be checked (blocks, timeouts, steal types, overtime tips, free-throw and substitution combinations). `tools/situationScan.js [games]` lists where each situation occurs (seed, event).
4. `node tools/arcTest.mjs`: the pass arc (4320 passes, never backwards).
5. For a change to motion: Node check first, then the render run, then a strip or a clip.

## Traps carried over
- Keys are always `String(id)`.
- The picture frame of a rebound lists the shooter as ball holder: the rebound event decides who holds it.
- The ball of a pass is aimed at where the receiver *will be* (iterate on the time), never at his place now.
- The time of a walk with a `wait` share must be stretched by 1/(1 - wait), or the walk is faster than the run limit.
- A steal's ball flight must end at the stealer's place at that time, not at the contact point.
- A walk is committed from the start of its scene with a stand-still piece first, so a figure's place at any t is one lookup.

## Open
- Overlap flags are below the threshold now; if crowded pictures under the basket show them, tune `spreadFigures`.
- Seed 209 possession 197 (old engine speed flag, id 13) no longer applies: the model has no glide to mismatch; the Node check shows no speed flags on any seed run.
