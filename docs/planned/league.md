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

## Staff seats (Ola's notes)
- Decided (Ola): the staff has three layers: owner (years: money, ambition, patience, who the GM is), GM (seasons: draft, trades, free agents, contracts, scouting, hires the coach) and head coach (games and development: lineups, match levers, growth of players, relationships). The layers can come into conflict, which feeds the stories (see relationships.md).
- Decided (Ola): the player picks a seat (owner, GM or coach) and plays that one; the other seats are run by the AI. Or the player picks a "control all" mode and plays every seat. The first version is still the player career (see Modes above), GM mode comes later.
- Decided (Ola, direction): finding players (scouting) is a GM/scouting job, not the coach's (see match.md). Opponent scouting stays with the coach (Tactics).
- Claude's view, not decided: the developing-teams plan (forgo winning to develop) is set above the coach, by the owner or GM, and executed by the coach; the coach-reputation rule (coaching.md) punishes a coach who loses more than expected, so a patient owner is what makes rebuilding possible. Staff below the three main seats (scouts, assistant coaches) comes later.
- Open: how the match modes (full-sim, coach only, lock, whole team) map to the seats (Claude's view: the coach seat and control-all use the three play modes, the GM and owner seats use full-sim for games), what the AI above you can do to you (fire you), hiring, contracts, personalities.
- Decided (Ola): the coach seat and control-all use the three play modes (coach only, lock to a player, whole team); the GM and owner seats default to full-sim for the games. Full-sim has types: one where the player watches the game progress, up to one where the game is simulated as quickly as possible and the player only gets the post-game result. (Also in match.md.)
- Decided (Ola): when the seat above fires you (a coach by the GM or owner, a GM by the owner), you become a free agent (a coach or GM without a job) and look for a new one. There is a setting to turn off the chance of getting fired.
- Decided (Ola): there is also a player mode: the player plays a player, as a fourth seat besides owner, GM and coach (the first version is the player career, see Modes above). Open: what the player controls in a game (Claude's view: lock to his own player) and off the court (contracts, free agency, development).
- Note: a coach or GM free agent needs a job market with vacancies (see technical.md, teams and coaches create the vacancies).
- Decided (Ola): in player mode the game is a lock to your own player (his offensive picks and defensive calls, everything else AI), and off the court he has his contract, free agency and development.
- Later (Ola, not designed): the player gets to interact with others in the league: coaches, GMs, owners, journalists, other players (see relationships.md). Claude's view, not decided: that is where a player-mode say in minutes and lineups would come from, as a request to the coach that depends on the relationship, not as a direct control.
- Decided (Ola): in player mode minutes are a request to the coach (depending on the relationship), not a control. In a sandbox mode the player can lock to a player and still control minutes, lineups and the rest himself. Open: whether sandbox mode is the same as the control-all mode.
- Decided (Ola): sandbox mode and control-all mode are the same mode.
- Decided (Ola): in sandbox mode the player can also control more than one team, and maybe academies and papers/journalists. Claude's view, not decided: control is then a set of entities the player picks (team seats, academies, outlets), and everything not picked is AI. This is how the match engine already works (`controlled` is a set of player ids), so it extends naturally. A controlled journalist would set the expectations that the coach reputation rule uses (coaching.md).
- Decided (Ola): a journalist is a seat the player can take if he just wants to watch the world: he makes the headlines he finds interesting. It fits the media notes (media.md) and the journalists' rankings (coaching.md). Not designed.
- Decided (Ola): build the three-layer organization once as a generic structure (owner, manager, workers), used by teams, academies and papers, not once per kind.
- Later (Ola): agents are a role left as an option for the future. Claude's view, not decided: an agent sits between a player and the GM and handles contracts, which meets the player-mode off-court contract and free agency choices.

## Coach entity and qualifiers (Ola, decided in conversation)
- Decided (Ola): in the generic three-layer organization (owner, manager, workers) the coach is the worker layer of a team. The players are the roster under the coach, not a layer. More staff (assistants and so on) may come later; Ola is not sure about that.
- Decided (Ola): people have shared IDs (see technical.md), so one person can move between roles. Each role has qualifiers (entry requirements) so a 15-year-old cannot suddenly become an owner. Claude's proposal, details open: minimum age, years in the role below, reputation, past roles, as named constants per role; the AI hiring and the player picking a seat use the same check.
- Decided (Ola): owners do not climb a ladder. They come by a separate route (wealth, inheritance and age).
- Idea (Ola): a pool of potential new owners, like a reverse free agency: people who show interest in buying a team, a paper or an academy. Not designed.
- First build (proposed, not started): one generated coach per team at new game, saved with the league, with the five stats (Offense, Defense, Development, Fatigue management, Tactics), age and reputation; the existing coach code (substitutions, scheme choice, matchup choice) reads his stats as noise that shrinks with the rating. No hiring, firing or contracts yet.
