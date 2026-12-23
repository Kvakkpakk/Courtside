# Media

## Rumor mill
- Decided: the rumor mill predicts who gets a vacant job. It covers free-agent coaches and academy leaders together.
- Decided (Ola): the rumor mill also covers trades. In the trade season before a tournament (see league.md), the papers run trade rumors first and then report the actual trades. Open: where the rumors come from (real interest from the AI teams, with noise, or what the papers want to write), and whether a rumor can push a team into a trade.

## Newspapers and journalists
- Decided: 3 to 5 newspapers with 3 journalists each.
- Decided: papers are classified by type (factual, controversy and so on). Journalists compete within their paper to meet what it values.
- Decided: accuracy is not the only measure. Tabloids succeed through controversy and reach.
- Decided: journalists can fixate on anyone: players, leaders or coaches.
- Decided: papers affect player morale. A paper can fixate on a struggling player, and a viral story can give a player a nickname.
- Decided (Ola): after every tournament each paper releases its front page. It is the main place the player sees the media layer: one front page per paper per tournament, with a lead story and a few smaller ones.
- Open: the input is what happened in the tournament (results, performance versus rating, relationship changes, claims). Each paper ranks the same events by what it values (a factual paper leads with the result, a tabloid with the clash), so the same tournament gives different front pages. That needs a newsworthiness score per event and a paper's weighting of event types. The text comes from the headline banks below.
- Idea from Ola: the unusual part is the ranking dynamics between papers and journalists. He would like to build "these webs" one day.

## Journalist rankings and coach reputation
- Decided: the top journalists post a ranking, and an aggregate gives the expected wins or rank. Beating it raises coach reputation and team morale (see coaching.md).
- Open: how this fits paper types. A factual paper's journalists gain reputation for accuracy, but a tabloid journalist may gain it from reach or controversy. So "closer to the real result" may only apply to some papers.
- Open: which journalists count as "top", and whether the aggregate weights them by reputation.

## Headline text (Ola)
- Decided: the game has no model running while it is played (plain browser code), so the text is written ahead of time as data and the game picks from it. Claude drafts the text banks once the event list is settled.
- Open: the structure. Templates with slots ("{player} says {rival} has been {claim} since the trade") filled from game state (names, stat, team, numbers). Banks keyed by event tag (clash, rivalry, "next S" claim, performance versus rating, and so on) and by media voice (hype, skeptic, analyst), so the same event reads differently per outlet. Enough variants per event that repeats don't show for a long time (about 8 to 12 per event as a first target). Kept in data files like `names.js`, so the voice can be edited without touching code.
- Depends on: the event list from relationships.md and the claims above.

## Later
- Open: how rumors are generated (from real data with noise, or from what the papers want to write).
- Open (Ola's idea): journalists claim a prospect is "the next S", the hidden top grade (see players.md). The game knows how rare an S really is (about 0.8 per league), so a claim can be scored for boldness and for accuracy later, when the player maxes out a stat or retires. Journalists see only noisy signals, never the ceiling, so hype can be wrong and a "bust" can follow. The claim also works as a tag a player carries and a fanbase can latch onto.
- Open (Ola's idea): two kinds of tag. A claimed tag ("next S") comes from a journalist and may be wrong. A confirmed tag (for example "S shooter") is earned by performance, not by the rating alone: the player has to show that level on the court, in real games, over a season or more, with enough volume. A 90 shooter who is smothered, badly used or takes bad shots may never earn it, which is a story in itself ("he is this good in practice but not on the court"). The exact measure is decided when the match sim has per-stat results, for example efficiency compared with the league's best. Since it needs real use, an unused S never earns the tag. A player who starts the game at his peak has to earn it in his first seasons too.
- Open (Ola's idea): "an S player", as the best player ever, is the GOAT conversation, not a rating. It would come from performance over a career: overperformance relative to team expectation, peak dominance against the league, titles in the circuit and the Cup, awards and longevity. The same rolling-score pattern as the academies and journalists, and the media would argue about it. To decide later.
- Decided (Ola): the loadout coverage rule in players.md applies to every player who is very good in a stat, not just outliers.
- Open (Ola's idea): the gap between a player's rating and his performance is a storyline source. A player who underperforms his rating, or overperforms it, gives the media something to argue about: is it the team, the role, the coach or the player? When he changes teams, journalists can speculate whether the move will help, using the same signals the game uses (the set fit with the new coach, his role and minutes, the teammates around him) plus noise, the way the rumor mill predicts job decisions. A hater fixation (a critic with a negative sign) blames the player almost whatever happens, and an admirer defends him. This needs the match sim to produce per-player performance against expectation.
- Decided (Ola): papers have owners and editors too, besides the journalists. Claude's view, not decided: the layers mirror a team's (owner, GM, coach): the paper's owner sets the agenda and money, the editor sets what the paper values (its type) and which stories run, the journalists compete to meet it. The same organization model could serve teams, academies and papers. Open: what each layer does and which of them the player can take as a seat (see league.md, staff seats).
