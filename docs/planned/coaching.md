# Coaching

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/built/coaching.md and docs/built/league.md (tags, minutes, hiring), docs/planned/match.md (sets, zones), docs/planned/set-plays.md (named plays), docs/planned/players.md (loadout and swaps), docs/planned/morale.md.

## Coach reputation and morale
- Decided (idea from Ola): coaches have a reputation.
- Decided: reputation drops when the team wins less than expected.
- Decided: a team that loses more than expected takes a morale hit, and the hit is larger the lower the coach's reputation is.
- Decided (idea from Ola): "expected" comes from a ranking posted by the top journalists. An aggregate of their estimates gives the expected wins or rank.
- Decided: overperforming that expectation improves the coach's reputation and the team's morale.
- Decided: journalists get a reputation too. Those whose rankings were closer to the real result gain reputation, and the ones further off lose it.
- Open: how journalists make their rankings (from team strength, with some noise per journalist), and whether a better-reputed journalist moves the aggregate more.
- Open: how fast reputation moves.
- Open: what morale does in the match (for example effects on the decision engine or stamina).

## Coaching decisions
- Decided: the coach can change a player's loadout cards. A swap takes 3 tournaments, or 4 for older players. A mentor cuts it by one. See players.md.
- Decided: the coach AI uses the same decision engine as the players.
- Open: schemes and plays the coach can set.
- Open: playing time (promised minutes tie into free agency and progression).
- Open: the coaching screen where swaps, minutes and schemes are set.

## Schemes and playbooks (Ola's notes)
- Decided: coaches come with their own playbook, and you pick from it. See "Set playbook, loadout and mastery" below for how it works.
- Decided: offensive and defensive schemes are separate, with a few transition options (push, balanced, retreat). You change schemes at quarter breaks.
- Decided: your levers in a match are the play call, the optional slot override, and the schemes at quarter breaks.
- Open: defense beyond a focus area (for example take away pick-and-roll). Double teams and full-court press come later, and could be scheme options.

## Set playbook, loadout and mastery (Ola, still to build)
- Decided: the 132 set shapes (see match.md) all exist as data, but a coach owns a small playbook of them and brings 3 to each game, like the players' 3 loadout cards. The playbook and the 3 slots are the coach's strategy.
- Decided (Ola): players drifting into other zones (off-ball movement, see match.md) can make up for a small playbook, so the playbook can stay restrictive.
- Decided (Ola): the playbook stays small, so a coach cannot cover every roster. Many options would weaken the fit between coach and team. Working number: about 5 to 6 sets (open: the exact cap and the starting playbook from the coach's archetype).
- Decided: the 3 slots are free, with no required roles. A coach can bring three variants of one idea. A role-covering loadout would be a rigid coach. A specialist's cost is that he is easier to scout and counter.
- Decided (Ola): the loadout is picked in the preseason and sets the 3 sets for the start of the season. After each tournament the coach can swap one set for another from his playbook, which stands for practice between tournaments. Open: whether the swap also applies before the Cup (up to 4 swaps a season as it stands, after tournaments 1 to 3 and before the Cup). The playbook itself only changes in the offseason, and a new set replaces an old one.
- Decided (Ola): mastery is a value per player per set, for the sets his team runs (about 5 to 6 values each, stored only for sets he has touched). A set's effective mastery in a match is the average of the five on the floor, weighted by the set's zones. It acts as an execution bonus on set fit. A new signing starts cold, a stable core is an asset, and a trade costs fluency as well as talent. A player keeps his values when he moves to a team that does not run the set, since he might return to one that does.
- Decided (Ola): mastery builds from official games played with the set, the way progression bars fill from minutes. The coach's skill and experience with a set set how fast the squad masters it (learning rate only).
- Decided (Ola): mastery of unused sets decays over time. A set locked for a tournament improves after the run and the other sets get worse. Decay is symmetric: a set falls from max to zero in the same time it takes to reach max. The coach's skill does not slow decay (my default, open).
- Decided (Ola): sets in a similar group of a locked set keep a floor. An unused set does not decay below a share of the player's mastery in a similar set that is locked, and a new set in a familiar group starts above zero. My proposed mechanism covers both: a set's mastery is the higher of the player's own value and a transfer share of his best value in a similar set. Swapping inside a group is then a cheap tweak, and swapping across groups is a pivot that starts cold.
- Open (Ola is thinking about it): how similar is defined. Hand-made groups are coarse and need upkeep (the 3-1-1 family alone is 30 shapes that play differently). My lean is similarity from zone overlap, the number of shared zones after the best left-right mirror, which is computed for all 132 shapes with no hand-made list. Ola wants to look at the sets first.
- Decided (Ola): mastery stays with the squad when a coach leaves. The coach brings only the speed of learning. A new coach with the same set in his playbook inherits the team's fluency, and a different style starts over.

## Coach AI and sim mode
- Decided: players can sim matches instead of choosing each possession. This needs a coach AI that also runs the opponents.
- Decided: its rules are weighted play selection with a fatigue penalty, stamina-based substitutions, and quarter-break scheme swaps.
- Open: building a good coach AI is the main challenge.

## Learning rate of sets (Ola, changed in conversation)
- Decided: the speed at which a squad learns an offensive set follows the coach's Offense stat, and the speed of a defensive style his Defense stat (they only touch the play through learning, see match.md).
- Open (Ola is not sure): whether the coach's experience with a specific set also counts. The earlier line "skill and experience with a set" is on hold: for now the rate is the rating only.

## Defensive cards: what is left (Ola, 24 Dec)
- Built: 6 of the 10 proposed cards (rim anchor, closeout artist, ball hawk, stopper, glass cleaner, screen navigator), 3 slots per player, 3 offensive cards added (see docs/built/coaching.md).
- Not built: roamer (leaves his man to help and jump lanes), wall (draws charges, holds position), post denier (fronts the post), switch defender (stays with any man after a switch).
- Not built: zone variants (Ola's idea): a card tied to a zone or side (corner specialist left or right, post up from the left or right block, a defender extra good on one wing or in the corner), with the bonus only there.
