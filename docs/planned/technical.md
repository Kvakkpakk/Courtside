# Technical

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/built/technical.md, docs/planned/build-plan.md.

## Saves
- Decided: `saveVersion` is 1 and is written on every save.
- Decided (Ola, 25 Dec): old saves are refused with a message to start a new league and are never migrated (not built yet; the cutover step builds it). New code does not handle players with missing stats. Stats are still read through helpers with no hardcoded count of stats (the stat registry).

## Code
- Decided: HTML, CSS and JavaScript with ES modules (vanilla so far). Libraries are allowed (Ola, 25 Dec: the earlier no-libraries rule was for the exam, not the game); add one only when it pays for itself.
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

## Running code outside the browser
- `package.json` in the project root has `"type": "module"`, so Node can run the same modules as the browser. The simulation harness is run with `node tools/simulate.js` (see match.md).

## Build order dependencies
- The draft is the hinge. Academy points come from where players are drafted, so the draft system, teams and the league have to exist before academies can be ranked.
- Teams and coaches create the vacancies. "A leader leaves when a coaching job opens" needs teams with coaching staff, so a coaching staff system comes first.
- A fictional league name is still to be chosen.

## To do: everything that runs over time
Nothing in the game changes after generation yet. These all depend on a season loop and come as one block:
- Progression Break payouts (stat bars filled by minutes played in official games).
- Rolls that scale with the gap to the ceiling (diminishing returns).
- The maxed marker, and maintenance training for a maxed or declining stat.
- Yearly decline by stat type (athletic, skill, iq).
- The draft (2 rounds, 32 picks, from a larger eligible class).
- Academy classes and rookie generation (7 academies, recruiting attribute sets the prospect pool).
- Retirements and players leaving the league (about 15 to 20 exits a year was the working number).
- The pool's persistence rule: some undrafted players stay in the pool, weighted to the better ones, personality may decide.
- Coach playbook, loadout and mastery (see coaching.md): per-player mastery per set, growth from games played, decay with the group floor, the preseason loadout and one swap after each tournament, and a playbook generator for AI coaches.
- Team labels and ceilings over time: labels are computed from the live roster (`getTeamProfiles`); in match3 they become the team classification record (axes measured, tags derived, decided 25 Dec; `rule-inventory-app.md` finding 20). Ceilings are fixed per player for now, check whether they should move with development.

## UI work not done
- Grouped columns in the player table, once the stat list is settled (Ola): the stats sit in categories such as athleticism, a toggle shows all stats (with scrolling), each stat can be filtered on its own, and a filter configuration can be saved and reused. With 21 stats the grouping is needed.
- Team column and a team page in the player database, showing the `getTeamProfiles` labels (age, strength, star power), and a free-agent indicator for the pool players (`teamId` is null).
- Match page: the card model is built (set, ball handler, Shoot version, loadout cards, Pass with vision roll and confirm step). (Built since: outcomes, defenders, the clock and the match format; see `docs/built/match.md`.)
- A coaching screen.
- Built (Ola asked for it): the set diagram template. `js/match/setDiagram.js` (`createSetDiagram(shape, { labels, className, title })` draws five zones as a half court with dots coloured by shot type, sizes in `data/match/diagramConfig.js`, colours in `css/variables.css`), `js/match/shapes.js` (every shape from the zones: `getAllShapes`, mirror handling, `getShapeFamily`, `groupShapesByFamily`, `getDisplayShape` which puts a single block player on the left) and the review page `setShapes.html` with its script `js/pages/setShapes.js` (the 132 grouped by family, with a filter per family and the 5 current sets marked). The playbook and the set picker should use `createSetDiagram`. Still to do: a name and description for the shapes that get one, and showing the diagram on the match page and the coaching screen.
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

## Player table columns (generator batch)
- Built: the table shows the three new stats, height (formatted by the unit setting), drift, screening and coachability. Players from older saves show a dash and sort last.
- To do: grouped columns (athleticism and so on), per-stat filters and saved filter configurations (see the table UI items above). With 21 stats plus four extra columns the table is wide.
- To do: a Settings screen for the unit system (`js/shared/units.js` already reads it).

## Pages
- Built (Ola's call): New game and Load save lead to a plain home page (`home.html`, `js/pages/home.js`) with links to Play a game, Player database, Possession and Set shapes, and a Home link in the top bar of those pages. It is where the seat choice (player, coach, GM, owner, sandbox, see league.md) and later the season screens can grow. Without a save it sends the player back to the start page.

