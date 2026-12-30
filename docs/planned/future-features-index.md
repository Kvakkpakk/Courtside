# Future features index

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: all docs.

Things we have talked about and decided on, but not built yet. One file per part of the game. When something is built, move it out of its file (or delete the line).

- [league.md](league.md): circuit, tournaments, cup, draft, trades, salary cap, free agency
- [players.md](players.md): progression, potential, mentors, relationships, contracts, loadout
- [match.md](match.md): possessions, cards, openness, defense, stamina, play-by-play
- [world.md](world.md): fictional academies, classes, academy leaders
- [media.md](media.md): newspapers, journalists, the rumor mill
- [relationships.md](relationships.md): friendship, rivalry, ambitions (staged, later)
- [coaching.md](coaching.md): coach reputation, morale, loadout swaps, coach AI
- [technical.md](technical.md): saves, tuning, packaging, UI work

## The rewrite (match3 and court3), 25 Dec
Read in this order: [redo-and-refactor.md](redo-and-refactor.md) (plan and steps), [rewrite-status.md](rewrite-status.md) (where it stands), [rewrite-scorecard.md](rewrite-scorecard.md) (the before numbers), [quality-review.md](quality-review.md), [rule-inventory.md](rule-inventory.md) and [rule-inventory-app.md](rule-inventory-app.md), [scope-intake.md](scope-intake.md), [engine-interface.md](engine-interface.md), [event-schema.md](event-schema.md), [engine-v3-design.md](engine-v3-design.md), [nba-check.md](nba-check.md), [court-model-v3.md](court-model-v3.md), [court-model-v3-schema.md](court-model-v3-schema.md), [court-model-v3-build-plan.md](court-model-v3-build-plan.md). Open design questions with defaults: [questions.md](questions.md).

## Conflicts between the gameplay notes and the card design
- **Play call vs cards.** Decided: the card design wins. The ball handler chooses Shoot, Pass or Drive. Lines in match.md about picking a play that fills slots are the older model.
- **3 slots vs 4 playtypes.** Decided: 3 shared slots.
- **How a playtype is learned.** Decided: the swap (3 tournaments, 4 for older players, mentor cuts one). The training bar model in players.md is the older model.
- **Defense.** Decided 25 Dec (rewrite scope intake): defenders are movers with an assignment and a role derived at each decision; a pick-and-roll coverage is a choice per screen by the two defenders (ICE and the screener's level added), and the coach's scheme adds a bonus to its own coverages. See `engine-v3-design.md` section 5.
- **Playtype list.** Decided 25 Dec: play types are never inputs. A classifier names each possession by its finishing action and the scorecard measures share and points per possession; a harness checks that a team built around any type can be good (`nba-check.md`, `event-schema.md`).

Each line is either **Decided** (we agreed on it) or **Open** (a question we still have to answer).
