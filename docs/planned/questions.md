# Questions for Ola

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: the doc each question names; answers go into that doc and out of here.

Things I was unsure of while building. Each has the default I used, so nothing is blocked. Answer in the chat and I move the answer into the right doc.

## Teams and league
- **Setting.** Team cities are invented (Redmont, Ironvale, Tri-Valley and so on), a few as regions like the NBA's "Utah". Should the world have a real-world feel (a country, regions) or stay vague? Default: vague.
- **Name database size.** 150 nicknames tied to colors, 25 color-word nicknames ("Purple Panthers", 18% of teams), 64 places. Enough for 16 teams per save with no repeats inside a league. Default: leave as is.
- **Nickname fit.** A nickname is picked from those tied to the team's first color, or the second. A few may feel off (a teal team called the Heat, since Heat is also tied to orange). Default: accept.

## Season loop
- **Seeding of tournaments 3 and 4.** Not in the docs. Default: pick order by circuit points so far, bottom team first (like tournament 2).
- **First season seeding.** There is no last year. Default: a random order drawn from the year.
- **Ties in circuit points** (for the Cup and the pick order). Default: the earlier tournament 1 pick order decides.
- **Which team is home** in a match. Default: the team that picked its opponent.
- **Cup stats.** Default: they count with the winners bracket for the global leaderboards.
- **Circuit points in the Cup.** Default: none, the Cup only decides the champion and the final ranking (champion first, rest by circuit points).
- **Playing your own matches live from the season page.** Default for now: they are simulated. Live play needs the game page to take a team pair and a seed from the season.

## Progression and the offseason
- **Progression numbers** (bar sizes 50 to 200 units, roll shares 20% to 2%, focus x2, mentor +0.6) are first guesses. Not tuned, as you said calibration waits.
- **The draft class is made fresh each year** (84 prospects, 12 per academy, ages 18 to 23) instead of coming from academies that run three classes at a time. Default until the academies are built.
- **Names of prospects** are random across regions, not by the academy's region (world.md says to fix this when academies exist).
- **The minimum contract can take a team over the cap** when nothing else fits under it (payrolls up to about 1020). Default: allowed, like the NBA minimum exception.
- **A team over 12 players** releases its lowest-valued players to the pool for free (no dead cap). Default for now.
- **Retired players** are removed from the player database and kept in `save.retired` (name, age, year). Career stats and a hall of fame would need more.

- Per-tournament player stats (`season.tournamentStats`, for front pages and leaders) take the season save from about 107 KB to about 300 KB. Default: kept for the current season only; history keeps no player stats. Revisit if saves grow toward the browser limit.

- Owner seat: there is no money model (revenue, budget, ambition, hiring the GM), so the owner seat has the GM seat's powers. What should the owner decide? Default until answered: nothing extra.
- Player seat: contract and free agency are still the AI's (the player is re-signed or released like anyone). Only the training focus is his. Open: whether he negotiates, asks for minutes or asks for a trade.
- Live matches: when two teams the player controls meet (sandbox), he plays the home side. A match left half played is lost when he goes back to the season; the same seed starts it again.
- Rating fit: the games are very noisy (margin sd about 27), so team strength explains under 5 percent of a game. The fit needs thousands of games and still holds little signal per stat; stats are fitted in groups and shrunk. Related to calibration (a game with sd 27 is a lot of luck), which waits until the match feels stable.
- Engine output seen through the news: one player can score 60 to 126 points in a game and one passer can average 20+ assists, because the usage is very concentrated (a starter plays all 200 possessions). Front pages report what the engine produces, so they read oddly until the match is calibrated (which waits).
- Seen in the box scores while building the news: in one sampled game a single player took 50 shots, all of them threes, and scored 54 of his team's 114; on the other side one scored 64 of 145. Shot selection is very concentrated and three-heavy. Not touched (calibration waits), but the front pages and nicknames make it visible: single-game highs of 100+ points.
- Save size: a save is about 770 KB at the start of a season (730 KB of it the 232 players, mostly `look` and `progress`) and about 1.1 MB at the end of a tournament season; the browser gives about 5 MB for all three slots together. If storage is full, `saveGame` drops the oldest front pages and tries again. If it is still too big, the player data needs slimming (the look recipe can be derived from the id and the progress units stored as arrays) or saves must move to IndexedDB.

## Foul/IQ questions (24 Dec)
- More IQ stats? Suggestion: keep the four (pass, on-ball, off-ball, defensive) and split defensive IQ into on-ball and team/help when help defense gets its own cards; referees keep their own pair (rule IQ, position IQ). Default: no change now.
- Flagrant/ejection rates are guesses; real flagrants are rare (about one per 20-40 games).
- Season-long injuries stay off (Ola). Game injuries are narrative events only.

## Tournament 1 "Pole Position" and the reigning champion (24 Dec)
The top seed already picks first in tournament 1, and the seeding is last year's ranking, so the reigning champion (top of the ranking) is the first pick. Option: give the champion a heavier first-pick edge (for example choose the opponent among 3 instead of the full field or pick before the draw of the bracket). Default: unchanged until Ola decides.

## New game flow (24 Dec; defaults are what is built, see docs/built/league.md)
- Journalist seat: what does he do? Default: nothing yet, he watches. Options: write headlines for his paper that the season's events feed (a choice of angle per event, the paper's reputation grows or falls), or sell leads freelance to the papers by their fixations.
- Player creation: talent is three levels and the stats are a draw. Open: points to spend, an archetype, or a draw of 3 to pick from.
- Academies: seven named academies with a level, but they have no students until the draft class; the "academy" start only decides the class a player enters. Open: a year in the academy with its own training and a youth league before the draft.
- More starts to consider: undrafted hopeful (pool, no offers, the pool trim may cut him), returning from abroad (30+, free agent, a name from the past), a team's own youth pick (a draft right held by one team), a two-way trial with a team before a contract.
- The world from a save is the world as it is now, not as it started. Open: keep the first state of a league so a second mode can start from year 1 of the same world.

## Open, 24 Dec (owners, fans, journalist)
- Other uses of owner wealth: budget, spending over the cap, academy and facilities, coach/GM pay. Built: selling, patience, bidding.
- Fans: should the pool grow and shrink with the league's success and drift of team shares (now fixed per save)? Should coaches, GMs and owners have followers? Journalist gameplay: his own headlines against the fans' values, readers as his score.
- Fan-tied events not yet built: suspensions (toughness fans), efficiency leaders.
- Card prices are flat by kind; should rarer cards cost more?
- Star alternatives for team honors: banners or pennants, sleeve patches, a trophy cabinet, laurels, rings (now a glyph per tournament in tier colors).
