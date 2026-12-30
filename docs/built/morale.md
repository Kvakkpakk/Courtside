# Morale: BUILT 24 Dec (two layers, as Ola decided); the proposal below is the original text (built)

What is finished. The not-yet-built part of this topic is in docs/planned/morale.md.

## Foundation (built as storage and rules, not yet in matches)
- Everyone (player, coach, GM, owner) has a morale 0 to 100 (default 50, `person.morale`) and one set of traits (`data/league/personalityConfig.js`).
- Relationships (-100 to 100) between any two people, `save.relations`. Promises, `save.promises`.
- Morale moves by events: orders against a person's level (`HIT_PER_LEVEL`, reduced by coachability), broken promises (promiser -14, promised -21), team results against the journalists' expectations (`settleRankings`, already built for team morale).
- Proposed more events: a player's minutes against his playing-time trait; a win streak or a loss streak (winning trait); a raise or a pay cut (financial trait); a trade he did not want (loyalty trait); a good or bad season for his own stats (development trait).
- Proposed drift: back towards 50 by 3 a season, faster with patience.

## Morale in games and across seasons (built 24 Dec; numbers in `data/match/moraleConfig.js`, code in `js/match/morale.js`)
- General morale (`person.morale`, 0-100, 50 usual): moved by orders, broken promises, minutes against the person's playing-time trait, the team doing better or worse than expected (more for high winning trait), settling 10% a season towards 50 (`runSeasonRelations`, `SEASON_MORALE`). In games every rating but stamina moves by up to 3% at the extremes (`GENERAL_MAX_EFFECT`).
- Game morale (temporary, -10 to 10, gone after the game; `GAME_MORALE_LIMIT`): made shots, threes, assists, steals, blocks, posterizing and being posterized, turnovers, fouls and blocked shots move the person and a share of his teammates on the court (`GAME_MORALE_EVENTS`); it settles 4% a possession (`GAME_MORALE_KEEP` 0.96); a timeout calms the team more with a better coach (tactics, `TIMEOUT_CALM`). Up to 4% of every rating (`GAME_MAX_EFFECT`); negative moves are softened by mental resilience.
- Loyalty bars, grudges and relationships are in `docs/planned/league.md` and `js/league/command.js`.

