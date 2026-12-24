# Morale: BUILT 24 Dec (two layers, as Ola decided); the proposal below is the original text (built)

What is finished. The not-yet-built part of this topic is in docs/planned/morale.md.

## Foundation (built as storage and rules, not yet in matches)
- Everyone (player, coach, GM, owner) has a morale 0 to 100 (default 50, `person.morale`) and one set of traits (`data/league/personalityConfig.js`).
- Relationships (-100 to 100) between any two people, `save.relations`. Promises, `save.promises`.
- Morale moves by events: orders against a person's level (`HIT_PER_LEVEL`, reduced by coachability), broken promises (promiser -14, promised -21), team results against the journalists' expectations (`settleRankings`, already built for team morale).
- Proposed more events: a player's minutes against his playing-time trait; a win streak or a loss streak (winning trait); a raise or a pay cut (financial trait); a trade he did not want (loyalty trait); a good or bad season for his own stats (development trait).
- Proposed drift: back towards 50 by 3 a season, faster with patience.

