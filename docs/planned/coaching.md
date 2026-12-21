# Coaching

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
- Decided: coaches come with their own playbook, and you pick from it.
- Decided: offensive and defensive schemes are separate, with a few transition options (push, balanced, retreat). You change schemes at quarter breaks.
- Decided: your levers in a match are the play call, the optional slot override, and the schemes at quarter breaks.
- Open: defense beyond a focus area (for example take away pick-and-roll). Double teams and full-court press come later, and could be scheme options.

## Coach AI and sim mode
- Decided: players can sim matches instead of choosing each possession. This needs a coach AI that also runs the opponents.
- Decided: its rules are weighted play selection with a fatigue penalty, stamina-based substitutions, and quarter-break scheme swaps.
- Open: building a good coach AI is the main challenge.
