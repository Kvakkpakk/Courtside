# League

## Season structure
- Decided: 16 teams. 4 tournaments per season, then a Cup.
- Decided: each tournament is a placement tree. 4 rounds, every team plays exactly 4 matches, full 1 to 16 ranking.
- Decided: tournament 1 is seeded by last year's ranking, and the top seed picks its opponent first.
- Decided: tournament 2 is seeded by the tournament 1 finish, and the bottom team picks first.
- Decided: circuit points decide who qualifies for the Cup.

## Draft and trades
- Decided: the draft order is circuit points plus a lottery. Tanking is acceptable.
- Decided: trades exist. The AI accepts if value in is at least value out.
- Decided (Ola): there is a trade season before a tournament starts: before tournaments 1, 2 and 3, and not before tournament 4 or the Cup. The window before tournament 3 is the trade deadline. The window closes when tournament 3 starts, so rosters are locked for tournament 3, tournament 4 and the Cup (as they are during every tournament), and the Cup field is stable and late rentals of stars are not possible. Trade rumors come first in each window, then the actual trades, so the paper stories (see media.md) lead into the real moves, and the deadline gets its own front page. Decided (Ola): everything locks when tournament 3 starts, free agency included, so there is no window before tournament 4 (the pool is thin and weak on purpose, and there are no injuries, so a late signing window would add little). Open: how long a window lasts (a set number of steps or days), and how AI teams decide to buy or sell near the deadline.
- Decided (Ola): teams value the same player differently. A computer-run team's value for a player depends on its own situation: the minutes it can give him, the depth at his position, its cap, and how well he fits its coach's sets (the set fit score in match.md). Different valuations are what make trades possible, because both sides can gain.

## Money
- Decided: salary cap of 1000 per team, 300 max per player.
- Decided: contracts are salary plus length.
- Decided: free agency uses a utility of money, years, promised minutes, team quality and relationships.
- Decided (Ola): a per-player loyalty value (first used for academy offers, see world.md) is reused in free agency. How it enters the utility is open.

## Fairness and the circuit (from the first outline)
- Decided: every team plays the same number of matches per tournament, so the pool of court minutes stays equal.
- Decided: teams eliminated early drop into a consolation (placement) bracket and keep earning minutes and circuit points.
- Decided: only stats from the winners bracket count for the global leaderboards (MVP, scoring champion). A separate losers leaderboard tracks the top performers in the consolation bracket.
- Decided: development is frozen during tournaments. Minutes build up and are paid out at a Progression Break, one or two times per season. Training and mentor links are only changed at breaks.
- Decided: the Cup is single elimination with no consolation. Playoff teams skew older and develop less, so the extra minutes matter little.
- Decided: playoff teams get a small experience bump in performance.
- Decided: the engine tracks trophies over many years so teams build reputations (for example a "Winter Cup specialist but playoff flop").
- Open, far future: owner archetypes and 20-year franchise rebrands.

## Tournament details (Ola's notes)
- Decided: round 1 splits the field into 8 winners and 8 losers, each half plays again, and so on for 4 rounds. "Still in the winners bracket" means still in the upper half of each split.
- Decided: placement maps to circuit points.
- Decided: Progression Breaks come after tournaments 2 and 4.
- Decided: there are winners and losers brackets, so you often meet the same teams unless you are mid-table. Repeat meetings feed storylines, and circuit finals carry more weight than regular-season games.
- Decided: first tournament seeding uses last year's final ranking, with the playoff winner at rank 1 and circuit points deciding the rest. Rank 1 can have fewer points than rank 2. The top rank picks its opponent first.
- Decided: in another tournament the bottom team of the previous tournament picks first, then the next lowest. It is themed like March Madness ("you never know November") to signal unexpected results.
- Decided: AI picks are mainly who they are most likely to beat. Exceptions are wild owners, GMs or coaches who want to beat a specific team.
- Decided: the "penta" is four circuit titles plus the final playoff in one season, like winning several grand slams in a year. Its rarity depends on parity, matchups and seeding.

## Modes
- Decided: first version is player career.
- Open: GM mode comes later.

## Starting universe size (Ola's notes)
- Decided: the starting universe has the 16 teams on 12-man rosters (192 players), a standing free-agent pool and the academy classes. The pool size is a config constant (a thin pool, about 40 to start, tuned later) and it is the size when all 16 rosters are full. If rosters are not full, the unfilled spots add to the pool, so rostered players plus the pool stay a fixed total. The pool is generated separately with a lower baseline and a few useful veterans. The pool is kept thin on purpose: it makes depth cost real cap space, so teams must choose between a top-heavy roster and depth (decided by Ola).
- Built: new games create 16 teams with 12-man rosters (5 starters and 7 bench) and a pool of 40 free agents, 232 players. The template, the pool size and how much weaker bench players (ceilings 6 lower) and free agents (16 lower) are, are constants in `data/league/teamConfig.js`. The pool has 8 players per position and no team (`teamId` is null). In tests, the mean of a player's top 8 stats was 70 for starters, 64 for the bench and 55 for the pool, and the pool's best 5 averaged 60 against a bench median of 65.
- Decided (Ola): teams differ from each other through three dials, drawn per team when the league is created: age lean (years added to the age of the team's players, spread 2.5 years), strength (ceiling points added to every player, spread 2.5) and star power (from deep to star-led: starters up and bench down, plus a bonus for one star, only when star-led). The dials are saved on the team as `startDials`, a record of how it started. Nothing reads them after the start. Upward shifts shrink near the normal top ceiling of 89, so strong teams and stars don't pile up at one value.
- Decided (Ola): a team's label (for example "veteran, star-led, strong") is always computed from its actual roster, never from the dials, so the label at the start and the label later come from the same function. `getTeamProfiles` in `js/generation/teamProfile.js` measures each team's rotation (its best 8 players): average age, average strength and the star gap (the best player minus the average of the next four). A team is labelled by comparing it with the rest of the league: 0.7 standard deviations above or below the league average gets the high or low label (`TEAM_LABEL_Z` in `teamConfig.js`). Player strength is the average of a player's 8 best stats, a placeholder until the game defines an overall rating.
- Built: in 300 test leagues, team average age varied by 2.6 years (sd, up from 1.1 before the dials) and team strength by 2.6 rating points (up from 1.1). The labels split about 25% / 50% / 25% on each axis. About 5% of teams are veteran and star-led, around 0.8 per league, with an average age of 29.3. The age and strength labels follow the dials closely. The star-power dial is weak: a star-led team's dial averaged only +0.14 against -0.11 for a deep one, so most star-led labels come from the random draw of players. The highest normal ceiling stayed 89.
- Open: the dials are the start of a team's time horizon. A veteran or strong team wants players who help now, and a young or weak team wants prospects. The team-specific valuation described under Draft and trades should read the dials.
- Decided (Ola): an academy class is 12 players (see world.md), 84 graduates a year. The rare outlier chance (one stat pushed to about 90 to 92) is set per player, so it scales with the universe.
- Open: the free-agency class at season end is much larger than the standing pool, since it holds every expiring contract plus new graduates.
- Option (Ola, keep open): the quality of the free-agent pool could come from what level of player a team is willing to leave unsigned, instead of a price that falls over time. Each team would have a level it wants at its last roster spots, and players below every team's level stay in the pool.
- Open: the draft is 2 rounds, 32 players a year, picked from a larger eligible class so scouting matters (about 2 to 3 times the picks, to be tuned). The draft rate and retirements together set the league's turnover. 232 players with 32 entering a year is an average career of about 7 years, so retirements must be frequent enough to take about 32 exits a year. Undrafted academy graduates go to the pool, and old and weak players leave it to keep the total fixed.
- Decided (Ola): only some undrafted graduates go to the pool, as players who hang around working on their own and hoping to get in. The pick is weighted toward the better ones. The rest leave the league, as if playing abroad, so a scout who misses a prospect can lose him. The share that stays is a config value.
- Open: personality (see the trait system in technical.md) could decide who sticks around. A player in the pool who stays unsigned could have a growing chance each year of giving up, which keeps the pool thin and the total stable.
- Decided (Ola): no draft pick is guaranteed a roster spot, first round included. A pick is a right to sign the player at a rookie scale, and the team may decline, in which case the player goes to the free-agent pool. Considered and not chosen: guaranteed contracts, an academy stash with rights that last several seasons (can be added once academies exist), and non-guaranteed deals with a dead-cap cost. Open: how long the rights last, and whether a declined first-rounder is worth anything in a trade before he is declined.

## Not built yet
- Team names (teams are "Team 1" to "Team 16" for now).
- A team column and a team page in the player database.
- Match schedule, tournaments, standings, anything that runs the season.
