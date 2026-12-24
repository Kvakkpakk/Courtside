# Morale: BUILT 24 Dec (two layers, as Ola decided); the proposal below is the original text

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/built/morale.md, docs/planned/league.md (bars, promises), docs/planned/relationships.md.

- General morale (`person.morale`, 0-100, 50 usual): moved by orders, broken promises, minutes against the person's playing-time trait, the team doing better or worse than expected (more for high winning trait), settling 10% a season towards 50 (`runSeasonRelations`). In games every rating but stamina moves up to 3% at the extremes (`js/match/morale.js`, `data/match/moraleConfig.js`).
- Game morale (temporary, -10 to 10, gone after the game): made shots, threes, assists, steals, blocks, posterizing and being posterized, turnovers, fouls, blocked shots move the person and a share his teammates on the court; it settles 4% a possession; a timeout calms the team more with a better coach (tactics). Up to 4% of every rating; negative moves are softened by mental resilience.
- Loyalty bars, grudges and relationships are in `docs/planned/league.md` and `js/league/command.js`.

# Morale: foundation and in-game morale (proposal, 24 Dec; for Ola to decide)

## In-game morale (the match)
- Each player carries his morale into the game (0 to 100) and a game morale on top (starts at 0, +-10): a made shot after a miss, a dunk, an assist and a steal move it up for him and a little for the team; turnovers, being posterized, a benching in the middle of a run move it down. Fouls out and a big lead change it for the whole team.
- Effect (small, to tune): every rating of a player moves by up to +-3 percent at +-100 total morale, clutch situations scale it by his winning trait. Heat (already in the engine) stays the short streak, morale is the slower layer.
- Coach: a timeout after a run against calms the team (morale toward 0), better by the coach's skill.
- Stored per game: `box[side][id].moraleEnd`, so the season can read it.

## Open
- How strong the effect is: calibrate later with the rest.
- Whether team morale (stored in `team.morale`) is the average of the players or its own number.
