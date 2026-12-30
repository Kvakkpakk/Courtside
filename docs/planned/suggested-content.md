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

## Tournament and Cup names, and gimmicks (24 Dec suggestions, rounds 1 to 3 merged 25 Dec)
The league is the Grand Circuit. The decided names and slogans are in `docs/built/league.md` ("Tournament names", `seasonConfig.js`, `seasonNames.js`); the names are decided (Ola, 25 Dec: the poster names are the right ones; `questions.md`, finding 22 of `rule-inventory-app.md`). What follows is only what was suggested and not taken, kept as options.
- **Decided gimmicks:** T1 the top seed picks first; T2 the bottom team picks first; T3 The Rotation Test (nobody plays more than 28 minutes); T4 regular seeding, circuit points x1.5, Eight Will Enter; the Cup top 8 in best of three, default name The Coronation (the crown goes to the Cup MVP).
- **T1 names:** Pole Position, The Pecking Order, The Seeded Open, Top Seed Classic, The Pick of the Litter, First Dibs, Head of the Table, Cherry Pick Classic.
- **T2 names:** The Underdog Open, Last Gets First, Mad November, The Longshot Classic, Anything Goes.
- **T3 names:** The Lockdown, The Deadline Cup, Sealed Roster Open, The Bloomline, Blossom Rush. Other gimmick ideas: a 14-second shot clock (faster, three-heavy), a draw where the bottom team of T2 picks first in round 1, The Short Clock (6 actions per possession; under the time model a shorter shot clock), No Timeouts, Four-Foul Limit.
- **T4 names:** The Gauntlet, The Last Call, Cup Qualifier Open, The June Run, High Stakes Open, Double Down, The Final Stretch, Last Chance Open, Win or Watch, Make or Break, All In, The Cutline, Last Call, The Highsun, The Zenithfire, The Emberlight, Sunset Stakes, The Closing Bell, The Burnout. Dropped: Solstice Showdown (real events or not liked). Other gimmick ideas: a bounty (the top scorer of each game earns +5 circuit points), no timeouts so stamina management decides.
- **Cup names and slogans:** The Grand Cup, The Founders' Cup, The Circuit Crown, The Gilded Cup, The Crown, The Solstice Crown, The Summit, The Crowning, The Last Throne; slogans The Crowning, All Eyes on the Crown, Long Live the Champion.
- **Stars:** a star per Cup won is on the team page only; the crest does not exist yet. Open: a different star for the penta, and a gold star for a dynasty.
- Note (25 Dec): timeouts and shot-clock gimmicks now read the rules record (`engine-v3-design.md`), so a gimmick is a set of overrides on it.

## Fans around the court (Ola, 25 Dec; reworked 25 Dec after the crowd decision)
First idea: fans behind the benches and the far side lines wearing the accessories stripped from the players (glasses and so on, at most one extra accessory each), turning with the court like the benches. The old court turns 180 degrees with the bench on every change of possession (`benchMirrored`); match3 writes fixed court coordinates and teams do not switch ends, so fans placed in world coordinates need no mirroring. The court3 camera turns 180 degrees each possession (decided 25 Dec), so the fans turn with the camera. The crowd is now decided as an arena band whose density follows attendance and whose motion follows `crowdLevel`; individual fans with accessories are option C of that question (figures near the court), which breaks the 29-figure render budget, so they would be a small group near the benches only, if ever. Not built.

## Pop-out windows for the game page (Ola, 29 Dec; a possible future thing, not planned)
For people on a PC with several screens: Play by play, Lineups and Box score could open in a second window (`window.open` of a panel page, fed by a `BroadcastChannel` with the court clock, the log and the box from the main window). The call panel and the controls stay in the main window. Notes: browsers block pop-ups that are not opened by a click; the window's screen cannot be remembered, so the player drags it once; one more page to keep in step. Not built; the hub (menus over the court) and the dock setting (menus beside it) are built (`rewrite-status.md`, 29 Dec).
