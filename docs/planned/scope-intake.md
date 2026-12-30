# Scope intake (25 Dec): every planned feature, tagged

Before building, also read: `redo-and-refactor.md` (step 2), `questions.md` (the batch 1 decisions), `rule-inventory.md`.

Read for this list: `match.md`, `players.md` (attribute ideas), `coaching.md`, `set-plays.md` (headings and the first play), `morale.md`, `relationships.md`, `league.md`, `cutscenes.md`, `suggested-content.md`, `open-list.md`. Second part (read after Ola asked): `media.md`, `world.md`, `technical.md` and the rest of `set-plays.md` (the per-play counts and the per-shape table made by `tools/setPlays.js`).

Tags (from `redo-and-refactor.md`): **foundation** = changes what the engine's data model, event schema, position model or time model must hold; **additive** = a config row, a play file or a new event type later, with no change to the foundations; **separate** = reads the engine's output and lives in the season, media or pages layers. A feature is only a foundation if adding it later would change one of those four things.

## Foundation: the engine must be designed for these

| Feature | Source | What the design must hold |
|---|---|---|
| Time model: 2,880 whole-second units per game, buzzer rule, ball action charged to the clock | `questions.md` batch 1 | The clock is the unit of the game; possessions, minutes, stamina and fouls are derived from it. Constants listed as changing unit: `rule-inventory-app.md` finding 41. |
| Positions of ten players with heading and speed, from stats (`race.js`) | `match.md`, batch 1 | One position model for the engine, the court and the checks. |
| Defense: a man per defender plus a role derived at each decision; schemes; switching; assignments; gamble; double team out of positions; crash and leak | `match.md`, batch 1 | Defenders are movers with an assignment, not zone labels. Coverage choices are named rolls. |
| Plays as primitives: a move vocabulary and a coverage matrix of the 14 named plays | `set-plays.md`, `open-list.md`, batch 1 | Plays are data (a list of primitives), not code per play. The matrix says which play needs which primitive. |
| Sets and zones: 132 shapes, an assigned spot per player, zone requirements by spot | `match.md`, `coaching.md`, batch 1 | A set is data; each play names the spot it starts from. |
| Players drifting into other zones (off-ball movement) | `coaching.md` | Part of the position model: a player's spot is a start, not a cage. |
| Dynamic congestion: lane defenders, help off, rim empty when the protector leaves | `match.md` | Derived from positions, so no stored congestion value. |
| A modifier stack on every rating: fatigue, heat, game morale, injury, shaken (dunked on) | `morale.md`, `foulHardnessConfig.js`, `momentumConfig.js` | One place where a rating is read with its modifiers. Today each effect is read in its own place (finding 44). |
| One event table for form and game morale; events carry what the consumers need | batch 1 | The event schema in `event-schema.md` (to write), with a consumer list per event type. |
| Fouls with levels, referees with IQ and strictness, in-game injuries, resilience | `foulHardnessConfig.js` | Events carry the foul level and the referee's call. |
| Step-wise play: the engine stops at a decision and takes an answer (ball handler, defender, coach calls) | `match.md` | The prompt API in `engine-interface.md` (to write). Both a human and the engine's pick answer through it. |
| Rules for a game from one record: shot clock actions, minutes cap, foul limit, timeouts | `suggested-content.md` (T3 and T4 gimmicks), `league.md` (league meetings) | One `getRules(save, game)`, read by the engine, the pages and the court (decided in the redo plan). |
| Attributes free throw, recovery rate, acceleration, clutch | batch 1; clutch decided 25 Dec | Stats the engine reads through one stat registry, with no hardcoded count of stats (`technical.md`). Clutch is scaled by `leverage`, which is the closeness of the moment (end of a quarter included) times a stage factor from the tournament round, so the context carries the round. |
| A `setId`, matchup ids and a `leverage` value in the event and context | `coaching.md` (mastery), `relationships.md` (shutdown rivalries), `players.md` (clutch) | Cheap now and costly to add later: mastery needs the set per possession, rivalries need who guarded whom, clutch needs the leverage of the moment (the coach code already computes it in `js/match/coach.js` from the win chance). |

## Additive: a config row, a play or an event type later

| Feature | Source | How it is added |
|---|---|---|
| New attributes: balance or body control, motor or hustle, consistency, durability (clutch is decided and built, see the foundation table) | `players.md` attribute ideas | A stat in the registry plus weights. Consistency needs a per-actor spread on named rolls: an extension point to leave, not a feature to build. |
| Defensive cards left: roamer, wall, post denier, switch defender; zone variants of cards | `coaching.md`, `open-list.md` | A card row and the primitive it uses. |
| Named plays (Spain pick and roll, elevator doors, UCLA cut and the rest) | `set-plays.md` | A play entry from primitives, with its coverage matrix row. The loose signatures (flare and stagger screens match 121 of 132 shapes) are tightened in the entry. |
| Corner three bonus; full-court press and pressed inbound | `match.md`, `open-list.md` | Config values and a scheme row (`press` already exists in `schemes.js`). |
| "On top of the tip" statistic | `match.md` | The tip events already carry `playerId` and `loserId`; a consumer of the event. |
| Tournament gimmicks: short clock, no timeouts, four-foul limit, minutes cap, points x1.5, bounty | `suggested-content.md` | Rows in the rules record. |
| Blocks of the style balance: sag rule, lane defenders, shot value, cost of stars | `match.md` | Calibration, not features. Checked by the style-against-style harness. |
| Developing teams (a plan that gives up winning to grow players) | `match.md` | A coach-level plan that reads the team record (strength, timeline); no engine change. |

## Separate: reads the engine's output

| Feature | Source | What it needs from the engine |
|---|---|---|
| Coach reputation; journalists with reputation and expected-finish tables | `coaching.md`, `suggested-content.md` | Season results only. |
| Coach playbook (about 6 sets), 3 sets per game, mastery per player per set, learning rate from the coach's Offense and Defense stats | `coaching.md` | The engine reads one number per set (effective mastery of the five on the floor). The state and its growth and decay live in the season layer. |
| Relationships: one signed value per pair, ambitions, rivalries, clashes as stories | `relationships.md` | Minutes together and who guarded whom (the matchup ids above). |
| Trades reading the set fit; team valuation | `league.md` | The classification record (`questions.md`) and the fit score. |
| Season: circuit leaderboards from winners-bracket stats, playoff experience bump, penta, team reputations from honors | `league.md` | Box scores per bracket. |
| Seats and staff: the player seat offers screen, hiring screens, agents, scouting, character creation, league meetings | `league.md`, `open-list.md` | Nothing from the engine. |
| Media: stories, nicknames, rumor mill, awards, "season in review", hall of nicknames | `suggested-content.md`, `open-list.md` | The event types it already reads (finding 30 to 34 of `rule-inventory-app.md` for what depends on engine output). |
| Posters (the season page, the archive), fans around the court | `cutscenes.md`, `suggested-content.md` | Fans and posters read league data and the avatar interface; fans are court rendering. |
| Save size and backup, units, compare view, table pagination, no page scrolling | `open-list.md` | Nothing. |

## Conflicts and stale lines found while reading

- `match.md` describes the possession as a graph of contexts and cards, 8 actions of 3 seconds. Under the time model this becomes seconds; the 8-action possession is no longer a constant (`rule-inventory-app.md` finding 41).
- `match.md` said "the engine runs a possession in one call"; marked built 25 Dec.
- `morale.md` carries both the built version and the original proposal under one heading; the header says built, the body still says "proposal, for Ola to decide". Clean when the morale table is designed.
- `future-features-index.md` listed "Defense. Undecided"; updated 25 Dec (also the playtype line).
- `suggested-content.md` holds three rounds of tournament names for the same slots (see the open question on names in `questions.md`).

## Open questions this intake adds (defaults in `questions.md`)

1. ~~Extra attributes~~ decided 25 Dec: clutch is built, the others are not.
2. ~~Playbook cap~~ decided 25 Dec: 6 sets, 3 per game, one rotated out before each tournament.
3. ~~Set similarity~~ decided 25 Dec: zone overlap, a larger floor for more shared zones.
4. ~~What the engine records~~ decided 25 Dec: `setId` and defender ids per possession event, plus the per-game guarding table in the box score.

## Second part: what `media.md`, `world.md`, `technical.md` and the rest of `set-plays.md` add

- **`media.md` (separate).** Stories, front pages per paper per tournament, rankings, nicknames, the media awards and the Lowlands list, all read finished games. What the engine's events must carry for them (the events exist today; the new event schema must keep them): the flop flag, the foul level and ejections, dunked-on and dunking, blocked shots, bracket of the game (for stat titles and the Lowlands), and the box score per player. Two ideas need data over time and no engine change: a "confirmed tag" earned by performance over a season, and the gap between a rating and performance (an expected performance from the rating, in the season layer).
- **`world.md` (separate).** Academies, classes, leaders, the draft hinge. Nothing from the engine. One open line stays: the name region should follow the academy grouping (names are uniform over 13 regions today).
- **`technical.md`.** Foundations it confirms: stats are read through helpers with no hardcoded count of stats (the stat registry above), `positions` is an array so a player can later play several positions (the engine reads it as an array, sorting by the first), shared person ids across players, coaches, leaders and journalists (`js/league/ids.js` reserves ids across the person lists), tuning levers as named constants so a Settings screen can read and write them (the config rule of the redo plan). Separate: the trait system (a personality layer for morale and fixation), the unbuilt screens, table extras.
- **Stale lines in `technical.md`:** "no fallback for old saves for now. Migrations come later" and "should not be written in a way that makes a fallback or migration hard to add later" are replaced by the decision that old saves are refused and never migrated; "Match page: ... Still missing: what a choice does (no outcome yet), defenders, the clock" describes a state the engine passed long ago; "labels are always computed from the live roster (`getTeamProfiles`)" is a third team classification (age, strength and star power labels) next to the two in finding 20, and goes into the classification record.
- **`set-plays.md` numbers (from `tools/setPlays.js`, 200 possessions per shape, average players):** natural in how many of the 132 shapes: flare and stagger screens 121, dribble drive and kick 80, Spain pick and roll 76, down screen 70, isolation 68, backdoor cut 65, side pick and roll 49, high pick and roll 42, elevator doors 29, low post isolation 15, high-post hub 8, elbow pick and roll 3, five-out spacing 1, and the UCLA cut in none. Two consequences for the coverage matrix: the plays are matched from the shape alone today, so the signatures are loose at one end (121 of 132) and empty at the other (UCLA cut, no shape has it), and under the assigned-spot model (batch 1) a play states the spot it needs, so the UCLA cut gets its requirement from the spots (a big at the high post, a cutter on the wing) instead of from the shape. The tool and its results file (`tools/setPlaysResults.json`) belong to the old signature model.
