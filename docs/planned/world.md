# World: academies and leaders

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/planned/league.md (academies and the draft), docs/planned/players.md.

## Setting
- Decided: the world is fictional, and the league is fictional too (not the NBA).
- Decided: fictional basketball academies, one per region, each weighting certain attributes.

## Academies
- Decided (Ola): 7 academies, grouped so Europe has 2 of 7 (about 29%) instead of its 6 of 13 name regions. Each academy draws from its own regions. The grouping is: (1) North America, Iberia and Latin America; (2) Western Europe, Nordic, Baltics; (3) Eastern Europe, Balkans; (4) West-Central Africa, East-Southern Africa; (5) East and Southeast Asia, Oceania; (6) Middle East and South Asia; (7) Caucasus, Turkey and Central Asia. Real-life basketball strength is not a factor, diversity is.
- Open: more non-European regions in the name database (for example Latin America split from Iberia, Southeast Asia split from East Asia, Caribbean, Pacific Islands), and region weights if the league still looks European.
- Decided (Ola): 12 players per academy class, matching the 12-man pro rosters. 7 academies give 84 graduates a year, about 2.6 per draft pick (32 picks), inside the 2 to 3 range for scouting to matter. The size is fixed: every academy has the same class size, and the recruiting attribute does not change it.
- Decided (Ola): academies recruit from one shared pool of prospects, not separate pools. Recruiting decides access: a prospect from the academy's own region counts fully, and prospects from other regions are reachable in proportion to the academy's recruiting. The leader's scouting decides which prospects he sees as good (he picks on what he perceives, so a weak scout misses gems), and the pool is about 2 to 3 times the 84 places, with the same scouting logic as the draft. Recruiting changes who the academy can reach, not the size of the class and not the quality of the prospects themselves.
- Decided (Ola): academies use the same system as free agency. A prospect receives offers and ranks them by a utility (the home region weighs heavily, plus things like the academy's reputation and development). Decided (Ola): each player has one loyalty value. In academy offers it combines with his age, since it is harder for a 15-year-old to move far, so the pull toward the home region is strongest when he is young. The same loyalty value is reused in the pro league (free agency). Open: whether loyalty is a hidden per-player value or a trait (the trait system is parked), and how it enters the utility, so two academies wanting the same prospect is just competing offers and needs no pick order.
- Decided (Ola): prospects who do not land a place hang around, working on their own to break into a later class, with a growing yearly chance of giving up (the same rule as undrafted graduates, see league.md). High-potential players can be among them.
- Decided: the age window for academy prospects is the intake age, 15 to 20, which is how long a player can try to land an academy place (players stay exactly 3 years and graduate at 18 to 23). A hanger-on who passes the intake age without a place has no academy training and cannot enter the draft, so he leaves the league (as if playing abroad). Only graduates who go undrafted can end up in the free-agent pool.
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
