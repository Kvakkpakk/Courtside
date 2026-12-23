# Courtside

An arcade basketball management game, built with HTML, CSS and vanilla JavaScript (ES modules, no libraries). You build a team, develop players and play simulated, turn-based matches in a fictional league.

The game is in early development.

## What works now

- Start page with New game, Load save and Delete all saves.
- New game creates a league of 16 teams with 12 players each and a pool of 40 weaker free agents (232 players), and saves it in one of 3 save slots. Players have a peak age, hidden ceilings per stat and ratings that follow their age. Teams differ in age, strength and star power.
- Load save page: choose a save, or delete a single one.
- Player database: search, filter by position, and sort by any column. Each player has 17 attributes.
- The match options screen exists (`match.html`) but is not linked from the menu yet.

## Running it

The game uses ES modules, so it has to be served over HTTP. Opening `index.html` directly from disk won't work.

- In VS Code: open the folder and start Live Server on `index.html`.
- Or from a terminal in the project folder: `python3 -m http.server`, then open `http://localhost:8000`.

Saves are stored in the browser (localStorage), so they stay in the browser you used.

## Project layout

- `js/`: page scripts and game logic (generators, saving)
- `data/`: configuration (player stats, team size, names)
- `css/`: styles, one file per part of the UI
- `docs/planned/`: designs and ideas that are not built yet, see the [future features index](docs/planned/future-features-index.md)
