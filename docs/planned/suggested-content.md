# Suggested content

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/planned/media.md, docs/built/league.md (tournament names in seasonConfig.js).

Things I added or propose adding that you did not ask for. Each is easy to remove.

- **Color-word nicknames** ("Purple Panthers", "Red Rockets"): a second name list used with an 18% chance (`TEAM_COLOR_NAME_CHANCE`).
- **Away kit rule:** the away jersey is white, or the second color when that is light, with the first color as trim.

- **Databases are big on purpose** (Ola, 24 Dec: be expansive so nothing feels repetitive; 6,500 player names for scale). Colors 125, nicknames 632, places about 7,000.

## Added 24 Dec (media and seats)
- Coach hiring and firing: a coach with low reputation after two seasons below the expectation is let go at the offseason, and the free-agent coach pool (already in the rumor mill notes) fills the job. The owner seat would own that decision. A rule like this gives the front pages a "hot seat" story.
- Front-page "season in review" issue at the offseason: champion, Cup winner, biggest riser of the year, the retirements and the first pick, in one page per paper. The pieces already exist (events and banks).
- Player-seat storyline: a paper that fixes on your player (a fixation) can follow him through the year; the player seat could show "what the papers say about you" on the player card.
- A "hall of nicknames" page: every nickname given in the save, by whom and when, with the stat behind it. The data is in `save.media.nicknames`.
- Journalists' reputation could decide which paper's expected-finish table is shown to the player (the aggregate already weights by reputation).

## Tournament and Cup names, and gimmicks for tournaments 3 and 4 (24 Dec, suggestions; trophies follow the names)
The league is the Grand Circuit. Each tournament gets a name per save (picked from a pool, so no two saves share them), a trophy named after it later.
- Tournament 1 (decided gimmick: the top seed picks its opponent first, so the names reward the top): Pole Position / The Pecking Order / The Seeded Open / Top Seed Classic / The Pick of the Litter
- Tournament 2 (decided gimmick: the bottom team picks first, March Madness, "you never know"): The Underdog Open / Last Gets First / Mad November / The Longshot Classic / Anything Goes
- Tournament 3 (after the trade deadline, rosters lock): The Lockdown / The Deadline Cup / Sealed Roster Open. Gimmick ideas: (a) short clock, a 14-second shot clock (fewer actions per possession), so a faster, three-heavy tournament; (b) a "draw" gimmick where the bottom team of tournament 2 picks the opponent in round 1.
- Tournament 4 (last before the Cup, circuit points decide who is in): The Gauntlet / The Last Call / Cup Qualifier Open. Gimmick ideas: (a) circuit points x1.5; (b) a bounty, the top scorer of each game earns his team +5 circuit points; (c) no timeouts, so the coach's stamina management decides.
- The Cup (top 8, single elimination): The Grand Cup / The Founders' Cup / The Circuit Crown / The Gilded Cup.

## Names, 24 Dec (second round)
- T1 (top seed picks first): First Dibs, Head of the Table, Cherry Pick Classic, The Pecking Order, Pole Position.
- T3 (late winter/spring after the deadline), gimmick ideas: The Rotation Test (nobody plays more than 28 minutes), The Short Clock (6 actions per possession), No Timeouts, Four-Foul Limit.
- T4 (regular seeding, points x1.5): The June Run, High Stakes Open, Double Down, The Final Stretch, Last Chance Open.
- Cup (top 8, best of three): The Crown, The Solstice Crown, The Summit, The Gilded Cup.

## Names, second round (24 Dec; decided ones are in docs/built/league.md)
- Decided: T1 by the reign, T3 The Rotation Test, T4 Eight Will Enter (earlier Win or Watch). Cup default The Coronation (the crown goes to the Cup MVP); other options: The Crowning, The Summit, The Last Throne, The Gilded Cup. T4 other options: Win or Watch, Make or Break, All In, The Cutline, Last Call.
- Stars: a star per Cup won is on the team page only; the crest does not exist yet. Open: a different star for the penta, and a gold star for a dynasty.
- T4 names that were tried and dropped as real events or not liked: Solstice Showdown. Alternatives for T4 if The Longlight does not fit: The Highsun, The Zenithfire, The Emberlight.
- Alternatives, 24 Dec: T3 The Bloomline, Blossom Rush; T4 Sunset Stakes, The Closing Bell, The Burnout; Cup slogans: The Crowning, All Eyes on the Crown, Long Live the Champion.
