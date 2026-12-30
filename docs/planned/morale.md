# Morale: what is left (the finished part is in docs/built/morale.md)

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/built/morale.md, docs/planned/league.md (bars, promises), docs/planned/relationships.md, docs/planned/event-schema.md (the one event table).

## Not built
- Stored per game: the player's game morale at the end (`moraleEnd` in the box) so the season layer can read it. Not in the code today (grep 25 Dec).
- The proposed morale events and drift listed under "Proposed" in `docs/built/morale.md`.

## Changed by the rewrite (25 Dec)
- **One event table feeds form and game morale** (decided): a play has one definition of good and bad, `{ eventType, who, form delta, game-morale delta, expression }`. Morale moves ratings; form is view-only and never touches the odds. Detail in `event-schema.md`.
- **Clutch** is an attribute scaled by `leverage` (decided), so the original proposal's "clutch situations scale morale by his winning trait" is replaced.

## Open
- How strong the effect is: calibrate with the rest, after the match feels stable.
- Team morale: the average of the players and the coach (Ola, 25 Dec: "players and coach maybe"; to confirm the weights). Today team results against the journalists' expectations already move a team morale (`docs/built/morale.md`).
