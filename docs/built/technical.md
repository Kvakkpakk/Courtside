# Technical (built)

What is finished. The not-yet-built part of this topic is in docs/planned/technical.md.

## Built: coaches (first step)
- Built: one generated coach per team, saved with the league (`coaches`), with the five stats, reputation, age and the "former player" tag; the id is from the player id counter (shared person ids). See match.md, "Built: the coach entity".

## Built: season, league and media code (24 Dec)
- Pages added: `newLeague.html` (seat, team or player, draw another league), `season.html` (calendar, bracket, standings, live-match switch), `team.html`, `player.html`, `news.html`. `game.html?live=1` plays a match of the season.
- Folders added: `js/season/` (tournament structure, season, the flow of steps), `js/league/` (value, contracts, rosters, offseason, trades, seats), `js/progression/`, `js/media/` (events, front pages, nicknames, rankings, text), `data/league/`, `data/media/`, `tools/` (the rating harness).
- A save now carries: `teams` (with city, nickname, name, colors, kits, morale), `playerDatabase` (players have `contract`, `progress`, `nickname`), `coaches` (with `reputation`), `commentators`, `referees`, `papers`, `journalists`, `media`, `leagueName`, `seat`, `year`, `season` (tournaments with state, Cup, points, stats, per-tournament stats, windows, breaks, `pending` and `live` for the match on the game page, `expected`, `rankings`, `accuracy`), `history`, `retired`, `livePlay`.
- Tournaments and the Cup are resumable generators (`runTournament`, `runCup`): their state lives in the save, so a run can stop at the player's own match and continue after it.
- Tests used while building (in /tmp, not in the repo): engine and game page checks, a full season in Node (about 75 s), a full season through the browser with live matches, seat flows, a 12-year offseason structure test, trade windows, progression over three seasons, the media flow.

## Saves in IndexedDB (Ola, 24 Dec)
- The three save slots live in IndexedDB (database `courtside`, store `saves`, key = slot number), not in localStorage: a few growing saves would fill the roughly 5 MB of localStorage (a save was 1.3 MB in year 2). Only the number of the slot being played stays in localStorage.
- `js/shared/storage.js` keeps the same synchronous functions (`saveGame`, `loadGame`, `loadCurrentGame`, `listSaves`, `findEmptySlot`, `deleteGame`, `clearAllGames`): all slots are read into memory when the module loads (top-level await, so a page starts when the saves are ready); `loadGame` returns a copy; `saveGame` updates memory at once and starts the database write inside the same call.
- A page that saves and then navigates away could be gone before the database commits, so a save is also put in localStorage for the moment and removed again when the database has it. At start-up any save found in localStorage (from this, or from an older version that kept saves there) is moved into the database and wins over an older copy there.
- `waitForSaves()` resolves when everything saved so far is in the database (tests use it). If IndexedDB is not available the saves stay in localStorage as before. The old "save is too big, drop the oldest front pages" fallback is gone.
- For tests: a test that fills or clears saves must go through the storage module (clearing localStorage alone no longer clears saves).
- The number of save slots is `SLOT_COUNT` in `js/shared/storage.js` (10).

## No scrolling (Ola, 24 Dec)
- On a PC no page scrolls: every page fits the window (checked at 1366x768 and up), long content is split into tabs or pages, and everything is reached from the keyboard. Escape goes to the home page.
- The toolkit is `js/shared/fit.js` with `css/fit.css` (imported last): `enableFit()` (the page fills the window; Esc = home), `bindKeys(map, id)`, `makeTabs(tabs, {nested, id, start, onOpen})` (Left/Right or [ and ], and 1-9; nested tabs use Up/Down), `makePager({count, renderPage, rowHeight, minRows, headerHeight})` (page size follows the window; PageUp/PageDown, Home/End).
- Done: home (a letter on each link: S, P, T, B, O, G, D, X, H, L, E), settings (tabs), player database (paged table, "/" searches), boards (two tabs), team (Roster, Trophies, You run this team), player card (Stats, Season and training), season (calendar and "now" stay; Tournament, Standings, Report as three views, keys 1-3), the papers (Front pages one issue at a time with , and . and five tabs of tables), office (People, The blocks, Your players, Ask for a player, Promises, and Dialogue while an order is open), looks (paged grids, nested tabs for expressions), set shapes (paged), possession page (set and court left, Choose or What happened right), poster (scaled to the window).
- A new page or a new long list follows the same rule: tabs for sections, a pager for lists.

## Owner and GM watch their team's matches (24 Dec)
- `getPlayedTeamIds` (js/season/seasonFlow.js) now gives an owner or GM his team too: "Play tournament" stops at the team's match and opens the game page in the Watch mode (the engine plays, live view). The toggle on the season page ("Your matches: watch them / simulate them") sends it to the engine instead.
