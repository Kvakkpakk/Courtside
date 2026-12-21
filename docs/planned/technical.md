# Technical

## Saves
- Decided: `saveVersion` is 1 and is written on every save.
- Decided: no fallback for old saves for now. Migrations come later.

## Code
- Decided: HTML, CSS and vanilla JavaScript with ES modules, no libraries.
- Decided: the sim core stays pure logic, with tuning numbers in config files.
- Idea (Ola): later, the tuning levers go into a Settings screen so players can adjust them. Keep each lever a named constant in `data/` (for example `FIT_EXPONENT`, `EMPTY_SLOT_CHANCES`, `RATING_VARIATION`), so a settings screen can read and write them without changing the logic.
- Decided: wrapping for Steam (Electron or Tauri) and mobile (Capacitor) is possible later. Consoles would need an engine.

## Players and names (Ola's notes)
- Decided: `positions` is an array on purpose, so a player can later play several positions. Sort and filter already handle it (sorting uses the first listed position).
- Open: name weighting. Regions are uniform for now. A `REGION_WEIGHTS` idea exists for weighting regions ("realism-lite").
- Open: accent-tolerant search, a `normalizeText` helper so "Aegir" finds "Ægir".
- Idea: shared person IDs. Players, coaches, leaders and journalists use one identity system, so the same person can move between roles (a leader becoming a coach). Relations between characters depend on this.
- Idea: nicknames, from the viral-story idea. A good first piece of the media system, since it only needs a player, a trigger and a text field.
- Idea: a trait system, a personality layer that morale and fixation effects would need.

## Unbuilt screens (from the Figma frames)
- Load save is now built. Still unbuilt: Settings, Player card, Compare (using the selection checkboxes), and a "rotate your device" message for landscape-only play.
- Table extras: pagination, an age filter, a table/card view toggle.

## Out of scope
- The Figma slogans ("One save. 30 players. Find the right fit."). Only relevant in a later polish stage.

## Build order dependencies
- The draft is the hinge. Academy points come from where players are drafted, so the draft system, teams and the league have to exist before academies can be ranked.
- Teams and coaches create the vacancies. "A leader leaves when a coaching job opens" needs teams with coaching staff, so a coaching staff system comes first.
- A fictional league name is still to be chosen.

## UI work not done
- Grouped columns in the player table, once the stat list is settled.
- Match page updated to the new card model.
- A coaching screen.
- A way into `match.html`, which nothing links to yet.

## Future improvements named in Ola's notes
- Draft system.
- Game simulator.
- Player portraits.
- Coaching staff.
- Owners.
- Teams (real names and identities instead of "Team 1").
- A trait system.
- Relations between characters (see relationships.md).

## Cleanup
- `generatePlayers` in `js/playerGenerator.js` is no longer used by the new game.
