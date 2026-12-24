# Build plan: the season loop and what hangs on it

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: every other doc; this is the order of the phases.

The match, the court view and the coach screens are far along. Nothing in the game changes after generation yet, so the plan is the season loop first, then everything that needs it. Each phase ends with tests (node checks for logic, headless browser checks for pages) before the next starts. Tuning stays out until the whole thing feels stable. Anything I am unsure of goes in `questions.md` and I carry on with the default; extra ideas go in `suggested-content.md`.

## Phase 1: teams and the season shell
- Team identity: names (fictional city and nickname), the league name, saved on the team. Kits and courts already exist.
- Season state machine: preseason, tournament 1, trade window, tournament 2, Progression Break, trade window, tournament 3 (everything locks), tournament 4, Progression Break, Cup, offseason.
- Tournament engine: 16 teams, 4 rounds, placement tree, full 1 to 16 ranking, every team plays 4 matches. Seeding: tournament 1 by last year's ranking (top seed picks first), tournament 2 by the tournament 1 finish (bottom team picks first), the AI picks the opponent it is most likely to beat.
- Circuit points by placement, the Cup (single elimination, no consolation) for the qualifiers, trophies kept over the years.
- AI against AI matches run through the existing engine (full sim, seeded), the player's team plays live or simmed with the modes that exist.
- Stats kept per season: box scores, standings, leaderboards (winners bracket only counts for the global ones, a separate list for the consolation bracket).
- Pages: a season home (calendar, next match, bracket, standings, leaderboards), a team page, and a player card (peak label, grades once maxed).
- Save: the league, season and results live in the save; the engine stays pure.

## Phase 2: progression
- Minutes in official games fill per-stat bars (involvement scales it, age sets the bar size and roll quality), rolls scale with the gap to the ceiling, the maxed marker, maintenance training for older players.
- Progression Break after tournaments 2 and 4 pays out; training focus and mentor links change only there. Mentors (one mentee, HHS rule).
- Year-end decline by stat type, the peak label, retirements (about as many exits as entries).

## Phase 3: the roster lifecycle
- Contracts (salary plus years, cap 1000, 300 max), free agency by the utility (money, years, promised minutes, team quality, loyalty), the standing pool and its persistence rule.
- The draft (2 rounds, 32 picks, order by circuit points plus a lottery, picks are rights), rookie scale.
- Academies: 7, classes of 12, three classes at a time, leaders with a recruiting stat, the shared prospect pool and the offers a prospect ranks, graduates at 18 to 23, the hang-around rule.
- Offseason order: Cup, retirements, aging, draft, free agency, preseason loadouts, tournament 1.

## Phase 4: coaching
- Coach reputation and morale against the journalists' expectation, the coach AI choosing settings (it does not today), playbook (5 to 6 sets), the preseason loadout, mastery per player per set with decay and the group floor, one swap per tournament, hiring and firing.

## Phase 5: trades
- Trade windows before tournaments 1, 2 and 3, team-specific valuation (minutes, depth, cap, set fit, the start dials), rumors first and then the trades.

## Phase 6: media and relationships
- Newspapers (3 to 5, 3 journalists each), a front page per paper per tournament, newsworthiness ranking, headline banks (8 to 12 variants per event), journalists' rankings, claimed and confirmed tags ("next S"), nicknames.
- Relationship records per pair with tags, fed by shared minutes, role conflicts, trades and playoff meetings.

- Phase 6 also builds the nickname database (hundreds of nicknames in three kinds: from the real name, tied to a skill with a stat qualifier, plain monikers), handed out only by journalists.

## Phase 7 (probably not tonight)
- Owner and GM seats, player mode, sandbox, agents, firing and the job market.

## Small things between phases
- Settings leftovers (units), player compare, table pagination and age filter, grouped stat columns, accent-tolerant search, the "On top of the tip" stat, card levels in words, readme update.
- Court view leftovers: defenders overlapping in full-court frames, the pressed inbound.

## Status (24 Dec, morning)
- Phase 1 (teams, season shell): done. Phase 2 (progression): done, numbers untuned. Phase 3 (roster lifecycle, contracts, draft, free agency, retirements): done. Phase 5 (trades between AI teams, GM trades by hand): done.
- Phase 4 (coaching): coach reputation and team morale from the journalists' preseason expectation are built and stored; their effect in a match is open. Hiring and firing, AI coach choice of playbook and loadout, and mastery are not built (they need the set system in the engine; see coaching.md and questions.md).
- Phase 6 (media): papers, journalists, front pages, headline banks, nicknames, preseason predictions are built. The rumor mill, papers' owners and editors, "next S" claims, confirmed tags, relationships and the GOAT conversation are not.
- Phase 7: GM, owner and sandbox seats can run rosters (the owner has no money model yet). Player seat: locks to his player in live matches, sets his training focus; contract and free agency are still the AI's. Coach seat and sandbox seat play their matches live from the season page.
- Rating per position: made from 5,000 simulated games and in use.
- Small leftovers done: team and player pages, player card linked from the database, accent-tolerant search, dark kit dot contrast, bracket place ranges.
- Still open: settings units, compare view, table pagination and age filter, grouped stat columns, card levels in words, "On top of the tip" stat, full-court overlap and pressed inbound.
