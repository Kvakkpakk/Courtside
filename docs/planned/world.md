# World: academies and leaders

## Setting
- Decided: the world is fictional, and the league is fictional too (not the NBA).
- Decided: fictional basketball academies, one per region, each weighting certain attributes.

## Academies
- Decided (Ola): 7 academies, grouped so Europe has 2 of 7 (about 29%) instead of its 6 of 13 name regions. Each academy draws from its own regions. The grouping is: (1) North America, Iberia and Latin America; (2) Western Europe, Nordic, Baltics; (3) Eastern Europe, Balkans; (4) West-Central Africa, East-Southern Africa; (5) East and Southeast Asia, Oceania; (6) Middle East and South Asia; (7) Caucasus, Turkey and Central Asia. Real-life basketball strength is not a factor, diversity is.
- Open: more non-European regions in the name database (for example Latin America split from Iberia, Southeast Asia split from East Asia, Caribbean, Pacific Islands), and region weights if the league still looks European.
- Open: class size, about 11 per class gives about 77 graduates a year, enough for a 32-player draft with scouting.
- Decided: each academy runs three classes at a time.
- Decided: players stay exactly 3 years but join at different ages (15 to 20), so they graduate between 18 and 23.
- Decided: each player card shows 3 lines of development history, naming the academy leader for each year.
- Open: how the player generator uses this. It currently makes players aged 18 to 40 with a position's base ratings. Academy-weighted attributes would shift those ratings by region.

## Academy leaders
- Decided: a leader works like a coach and changes over time.
- Decided: the leader affects how players progress while at the academy, not how they are generated.
- Decided: a "recruiting" attribute on the leader sets how big the pool of 15 to 20-year-old prospects he recruits from is, so a better recruiter has more to choose from for his classes.
- Decided: academies score points each year (or get a ranking) based on where their players are drafted.
- Decided: poor results raise the chance a leader gets fired.
- Decided: a leader leaves when a coaching job opens in the league. The highest-scoring leaders become candidates.

## Names (to fix when the academies are in place)
- Open: the name generator picks one of 13 regions uniformly per player, so about 46% of names are European. When the academies are built, take the name region from the academy grouping (or use `REGION_WEIGHTS`), so names follow where a player came from.

## Depends on
- A draft system (see league.md). The academy score needs draft results.
- Coaches (see coaching.md), since leaders move into coaching jobs.
- Media (see media.md), since the rumor mill covers academy leaders.
