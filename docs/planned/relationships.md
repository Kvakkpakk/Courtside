# Relationships

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/built/league.md (relations, bars, baseline, grievances), docs/built/morale.md, docs/planned/players.md, docs/planned/media.md (stories).

Friendship and rivalry between players. We agreed it is its own pillar and could grow large, so it is staged: build the core first, then the thinnest version.

## Idea
- Decided: players develop friendships and rivalries.
- Decided: a friendly player gives a discount in free agency. A player who doesn't get minutes can lose minutes to (or resent) the player ahead of him in his position.
- Open: one signed value per pair of players (positive friendship, negative rivalry), only for pairs that interact: teammates, former teammates, mentor and mentee.
- Open: friendship grows from shared minutes and mentor links. Rivalry grows from competing at the same position (especially benched behind someone) and from matchups.
- Open: personal ambitions give rivalry a cause. For example a player who wants to be the best scorer gets "shut down" by another player. Keep the list small (scoring title, MVP, championship), each tied to something already tracked.
- Open: what the benched player loses: morale and willingness to re-sign, or also progression speed.

## Relationships as a story engine (Ola)
- Decided: relationships are not only morale modifiers, they drive stories. Examples: a player who clashes with a teammate or a coach (a Draymond and Curry or Kerr kind of drama), a rivalry between two stars, a mentor who brings a player along. The player sees these as headlines, so the value of the system is in what the media layer does with it.
- Open: the cheapest version is a record per pair (teammate, coach, rival, mentor) with a tag (mentor, clash, rivalry, friends) and a strength that grows and fades from events we already track: shared minutes, a role conflict over a starting spot, trades, playoff meetings. The media layer turns a change in a record into a headline. Mechanical effects (chemistry, minutes happiness, free agency) can be added later without changing the stories.
- Priority: the stories feed the media layer, so relationships move up to just after the media layer in the build order. They still need a season loop, since relationships need events over time to develop.

## Requirements
- Stable player IDs and a place for per-pair records in the save.
- Shutdown rivalries need matchup data from the match sim (who guarded whom). Without it, rivalry can only come from leaderboards and position competition.

## Staging
1. Build progression, mentors, contracts and the circuit first.
2. Add the thinnest version: one value per pair that only feeds the free agency score.
3. Only then add ambitions and matchup-based rivalry, if the game needs them.
