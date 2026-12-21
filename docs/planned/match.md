# Match

## Options (on the ball)
- Decided: Pass and Shoot are always available. These are the only default cards.
- Decided: Pass opens the list of the four teammates, each with small read-only labels of their 3 loadout cards, then a confirm step.
- Decided: Shoot is the jumper family. Its version follows context: off the dribble (start of possession, after iso or pick and roll), catch and shoot (after a pass), pull-up (after a drive).
- Decided: Drive is a default in iso and pick-and-roll contexts, and Layup is the default after a drive. A dunk is an outcome of the Layup card (dunk stat plus openness).
- Decided: Post-up opens the post moves (hook, fadeaway, drop step) plus Pass.
- Decided: threading passes. Pass IQ is seeing a teammate, the passing stat is executing the pass. A pass is harder the tighter the window is: a covered or smothered receiver, distance and defenders in the lane all add difficulty, and the passing stat is tested against it. A threaded pass into the paint pays more (a layup or dunk for a cutter or roller) and fails more, and a failed one is a deflection or turnover (turnovers wait for the defense work).
- Decided: the confirm step after choosing a teammate shows the difficulty as a label, such as "tight window" or "easy pass".
- Decided: the structure is a graph. Contexts hold cards, and each card ends the possession (a shot), moves to another context, or passes.

## Sets and zones
- Decided (idea from Ola): sets define where each player starts a possession. Players closer to the ball handler are easier to spot. A player far away is more likely to be open (the defender helps off), but harder for most players to see.
- Decided: a passer with low pass IQ simply does not see far players. They are missing from his Pass list, not listed with a penalty.
- Decided: the court is divided into zones, and distances between zones are easy to map.
- Open (my proposal): about 9 half-court zones: two corners, two wings, the top, two elbows, and the paint. The zones are an adjacency list in a config file, and the distance between two zones is the number of steps between them (a lookup table built from the adjacency list).
- Open: visibility is distance against pass IQ, and it stays soft: a close teammate is almost always seen, a far one is seen only by high-IQ passers, with some randomness.
- Open: the set could be the coach's layer (set from the playbook), with the ball handler's cards working inside it. That would settle the play-call versus cards conflict.
- Open: defenders helping off is a zone shift that raises a player's openness.
- Decided: an unseen teammate is hidden completely, with no hint. Everyone knows there are 4 players on the court, and the user can tell when his star shooter isn't showing up.
- Decided (idea from Ola): when the user clicks Pass, the vision roll happens right then and the result is shown as a quality label (for example top roll, excellent roll, medium), together with the number of players that became visible. It is not shown as raw numbers.
- Open (my proposal): one roll per pass decision sets the passer's reach in zones (pass IQ plus the roll, with the roll's bonus capped). Teammates within reach appear in the list. A top roll extends the reach by a zone or two, but a low pass IQ still caps it, so the last man can stay out of sight even on a top roll.
- Open: the roll is seeded by (match seed, possession index, decision type, actor), so clicking Pass again gives the same result.

## Openness
- Decided: the ladder is smothered, covered, slightly open, open. A possession starts at covered.
- Decided: a successful iso or pick and roll moves up one level (a big success, two). A failed play keeps the level and costs clock and stamina.
- Open: turnovers, waiting for the defense work.
- Open: a clock measured in actions, with a forced shot at zero as a suggestion.

## Decisions and IQ
- Decided: one generic decision engine: options, then an IQ perception filter, then a weighted random pick. Used for the ball handler, the defender's recovery and the coach AI.
- Decided: the filter is soft. A low pass IQ means he misses the better option some of the time, it doesn't force bad shots. A player like Sever (high shooting, low pass IQ) loses a little efficiency.
- Decided: pass IQ is spotting the open option, and passing is executing the pass.
- Open: shot IQ as the equivalent for shot choice.

## Defense (parked until the offense chain works)
- Open: defensive cards such as guard straight up, double team, switch.
- Decided: defensive IQ is how well the defense reads the ball handler. A high-IQ defense knows a player is unlikely to spot a pass and weights the double team higher against him. A low-IQ defense reads badly and can double a good passer and get burned.
- Open: a double team cuts the shooter's openness a level or two, but gives up an open teammate if the ball handler spots him.

## Later
- Posterizer as a situational card. It appears only at the rim with a high enough dunk stat, with higher payoff and more risk than a layup. Write its trigger and risk down when we build it.
- Off-ball playtype bonuses applied in the possession logic.
- Stamina effects over a match.

## Output
- Decided: seeded RNG keyed by (match seed, possession index, decision type, actor).
- Decided: the text play-by-play is the primary output, driven by event objects. Cutscene visuals would be layered SVG with CSS variables, driven by the same events.
- Open: update `match.html` to the new card model (versioned Shoot, Pass to teammate list, contexts).

## Direction (Ola's notes)
- Decided: less realistic, in favor of pacing and story. Story comes from building teams and experiencing matches, for example X breaks the opponent's ankles and misses the jumpshot, or Y dunks on Z.
- Decided: chess-like decisions. You decide every possession (through the ball handler's cards; the notes' "pick a play" model lost to the card design). The pieces are chosen before the game, so squad building is the opening and the match is the middlegame. A team that can't defend the low post failed before tip-off.
- Decided: match decisions are about attacking weaknesses. You pick plays that target weak defenders, and stamina moves the weak spot over time. This needs visibility of who guards whom and how tired they are.
- Decided: keep the dice weights modest, so good decisions pay off on average without guaranteeing a result.
- Decided: players are shown as sprite avatars.
- Decided: multiple playstyles are viable. A post player should dominate as much as a three-point shooter. Post play has a higher percentage and a higher foul chance, and each style is countered differently. Styles are equalized by lowering the overall value of a shot.
- Decided: defense is split into many stats.
- Decided: the number of playtypes stays low, and variation comes from how they combine. A pick-and-roll can add several screeners, and a player with the screener playtype boosts the screen.

## Match format (Ola's notes)
- Decided: simulated and turn-based, a basketball skin with your own rules underneath.
- Decided: 16 circuit matches a season, plus the Cup. Target about an hour per season, so roughly 3 to 5 minutes per match (to be tested once the sim exists).
- Decided: 4 short quarters with breaks between them. No timeouts for now. Save after every match.
- Superseded by the card design (kept for reference): a play defines slots and their court zones, and players go to their default slots. You can override who is in the key slot (ball handler or primary scorer), and the other slots fill by fit. Default assignments are set in the playbook, outside the match.
- Decided: the play resolves using the stats its playtype uses against the defender's, and writes a play-by-play line. Playtype effectiveness comes from underlying stats, with no separate playtype rating.
- Decided: spacing and lineup balance are soft negative modifiers.
- Decided: logged events feed matchup data, relationship bars and ambitions.
- Open: quirks, tags that change how a player runs a playtype. Do they change outcomes or are they only flavor? (Cut for now.)
- Open: whether repeated plays make defenses adapt.

## Stamina
- Decided: stamina drains during games and affects stats. It drains faster for the ball handler and the ball defender, so repeating the same play tires its main player.
- Open: recovery between matches.
- Decided (anti-decoy rule): progress per minute is the base rate times (floor + (1 - floor) x involvement). The floor is at or below the decoy's drain divided by the involved player's drain. Involvement must be worth more than the extra minutes a decoy can play. Check in the batch sim that a decoy never outdevelops an involved player over a full season. A baseline drain for everyone narrows the ratio and makes this easier.

## Match screen
- Decided: each player has a card per playtype, showing the stats relevant to that play. A player with three playtypes has three cards.
- Decided: the overview shows stamina. Clicking a player shows his cards plus a summary of his defender.
- Decided: stamina for both sides is a ring or bar around the pieces: green when high, yellow when medium, red when low.
- Decided: the density is learnable, as in Slay the Spire.

## Defensive breakdowns
- Decided: when a play beats the primary defender, he chooses a recovery option from the decision engine:
  - Help: a nearby defender rotates. Recovery depends on his defense stat and slot position, and it leaves his own man open.
  - Switch: defenders swap assignments, which risks a mismatch (a center on a guard).
  - Stay: no recovery, so the attacker gets the open look. It is the baseline, and right only when the alternatives cost more.
- Decided: against help, passing decides how costly helping is. Against stay, the attacker's finishing or shooting decides it.
- Decided: the ball handler can choose not to pass and shoot through the help, with a penalty.
- Decided: the play-by-play can say what the actor saw and chose (for example "didn't see the cutter").
- Decided: defensive IQ is how well he picks help, switch or stay, with the scheme weight biasing the choice.
- Decided: there are no per-possession defensive calls. Defense is the scheme chosen at quarter breaks plus the roster you built.
- Open: whether a single passing stat stays alongside pass IQ or is replaced by it.
- Cut for now: ambitions as a modifier on the shoot-or-pass choice.
