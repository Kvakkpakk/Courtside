# Relationships

Friendship and rivalry between players. We agreed it is its own pillar and could grow large, so it is staged: build the core first, then the thinnest version.

## Idea
- Decided: players develop friendships and rivalries.
- Decided: a friendly player gives a discount in free agency. A player who doesn't get minutes can lose minutes to (or resent) the player ahead of him in his position.
- Open: one signed value per pair of players (positive friendship, negative rivalry), only for pairs that interact: teammates, former teammates, mentor and mentee.
- Open: friendship grows from shared minutes and mentor links. Rivalry grows from competing at the same position (especially benched behind someone) and from matchups.
- Open: personal ambitions give rivalry a cause. For example a player who wants to be the best scorer gets "shut down" by another player. Keep the list small (scoring title, MVP, championship), each tied to something already tracked.
- Open: what the benched player loses: morale and willingness to re-sign, or also progression speed.

## Requirements
- Stable player IDs and a place for per-pair records in the save.
- Shutdown rivalries need matchup data from the match sim (who guarded whom). Without it, rivalry can only come from leaderboards and position competition.

## Staging
1. Build progression, mentors, contracts and the circuit first.
2. Add the thinnest version: one value per pair that only feeds the free agency score.
3. Only then add ambitions and matchup-based rivalry, if the game needs them.
