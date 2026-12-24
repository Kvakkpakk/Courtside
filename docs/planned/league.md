# League

Not built yet. The finished parts are in docs/built/league.md (section "Moved from planned/league.md"). Before building from this doc, also read: docs/built/league.md, docs/planned/coaching.md (coach hiring screens, playbook), docs/planned/media.md (rumors, storylines), docs/planned/players.md (contracts, loadout), docs/planned/relationships.md (relations beyond coach and owner).

## Season, trades and draft
- Match schedule beyond the four tournaments and the Cup, awards, anything else that runs the season.
- Trade rumors first in each window, then the trades, so the paper stories lead into the real moves and the deadline gets its own front page (see media.md). Windows exist; the rumors do not.
- Team valuation should also read the set fit score (match.md): how well a player fits the coach's sets. Not built; the rest of the valuation is.
- Rounds for trades (like the rounds of free agency), and trade offers to a human seat.
- No draft pick is guaranteed a roster spot (Ola): a pick is a right to sign the player at the rookie scale, and the team may decline, so he goes to the pool. Not built: the draft signs every pick. Open: how long the rights last, and whether a declined first-rounder is worth anything in a trade before he is declined. Considered and not chosen: guaranteed contracts, an academy stash, non-guaranteed deals with dead cap.
- Open: the free-agency class at season end is much larger than the standing pool, since it holds every expiring contract plus new graduates.
- Option (Ola, keep open): the quality of the pool could come from what level of player a team is willing to leave unsigned, instead of a price that falls over time.
- Open: personality could decide who gives up in the pool (a growing chance each year), which keeps the pool thin and the total stable.

## Fairness and the circuit
- Leaderboards (MVP, scoring champion) from winners-bracket stats only, plus a separate losers leaderboard. The stats are stored per bracket; the pages are not built.
- Training and mentor links change only at breaks. Check that against `js/progression/progression.js` before building anything on it.
- Playoff teams get a small experience bump in performance. Not built.
- Team reputations read from the honors history by tournament ("a Frost team", "Winter specialist but June flop", many top fours but no wins), used by media, expectations and fans. The honors data is built; the labels are not.
- Open, far future: owner archetypes and 20-year franchise rebrands.
- The "penta" (four circuit titles plus the final playoff in one season, like several grand slams). Not built; its rarity depends on parity, matchups and seeding.
- AI picks by exception: wild owners, GMs or coaches who want to beat a specific team. Not built.
- Repeat meetings feeding storylines (media.md).

## Seats and staff
- A setting to turn off the chance of being fired. Not built.
- In player mode minutes are a request to the coach, depending on the relationship, not a control. Not built; the contract minutes term and the minutes promise are the groundwork. Later (Ola, not designed): the player interacts with coaches, GMs, owners, journalists and other players.
- A journalist as a seat the player can take, making the headlines he finds interesting; a controlled journalist would set the expectations the coach reputation rule uses (coaching.md). Sandbox control of academies and papers. Not designed.
- The three-layer organization (owner, manager, workers) built once and used by teams, academies and papers. The teams use it; academies and papers do not.
- Staff below the three main seats (scouts, assistant coaches) later; scouting is a GM/scouting job and opponent scouting stays with the coach (match.md).
- Later (Ola): agents between a player and the GM who handle contracts.
- Qualifiers for the roles (minimum age, years in the role below, reputation, past roles, as constants per role); the AI hiring and the player picking a seat should use the same check. Not built.
- Coach and GM hiring and firing screens (the engine side is built).

## Offers in rounds: what is not built yet (Ola, 24 Dec)
- Not built: the player-seat offers screen (loyalty, financial, winning, playing time, adjustable after each season), the season summary for the player (performance, journalist opinions and quotes, owner/GM/coach opinions, standout stats), and rounds for trades.
- Renegotiation of the other contract terms (salary, years) after free agency, the same way the minutes term is renegotiated. Not built.

- League meetings: the owners meet (every year, and at once in a fan crisis) and can change the rules listed in `data/league/ruleConfig.js` (salary cap, minutes cap of tournament 3, fouls to foul out, hard-foul strictness, Cup format, tournament 4 multiplier, roster size, draft order, longest contract, trade windows, action clock). Not built: the voting (owner traits decide), the agenda from `save.leagueCrisis.worst`, and the effect on the constants (they are config constants now; a save would have to carry overrides).

- League meeting: first version built (docs/built/league.md). Not built: the other rules in `MEETING_RULES` (salary cap, foul-out limit, Cup format, and so on), a player seat that sits in the meeting, owners trading votes (negotiation trait), team effects for the other rules. Open: the incidental step (floor 1) touches few fouls because the engine makes about 24 of 30 fouls on shots; widening it (ordinary contest fouls on jumpers) is a decision.
