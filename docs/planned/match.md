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
- Decided: zones are named for the place, not for a playtype. The two low blocks (`blockLeft`, `blockRight`) cover both the low post and the dunker spot.
- Decided: each zone has a default shot type. Inside: blocks and rim. Mid-range: elbows and high post. Three-point: corners, wings and top. The Shoot card picks its stat from the shooter's zone. A drive or pull-up can change his zone for the next action.
- Open: a small bonus for corner threes, since they are shorter.
- Decided: the map has 11 zones. Sides (left and right): corner, wing, elbow, block. Center: top, high post, rim. Slot and short corner were considered and left out (the slot adds only an angle that the wing and top already cover, and the short corner has no set that uses it yet). Add them back with a few lines in `data/zones.js` when a set needs them.
- Built: `data/zones.js` (11 zones, each with a position in feet, a shot type and a congestion value), `js/zoneMap.js` (distance from straight-line feet, turned into 0 to 4 by cutoffs of 20, 31 and 38 feet), `js/seededRandom.js`, `data/visionConfig.js` and `js/vision.js` (the vision roll), `data/passConfig.js` and `js/passDifficulty.js` (pass difficulty and its label). Not connected to any screen yet. Vision thresholds: a teammate at distance 2 needs pass IQ 50, distance 3 needs 70, distance 4 needs 85, and the roll adds up to 15. These are first guesses.
- Decided: distances come from each zone's position on the court in feet, not from counting steps along links (that made the elbow and the wing equally far from the opposite corner). The cutoffs are config levers.
- Decided (idea from Ola): each zone has a congestion value, for how busy and hectic it is. The rim is highest, then the high post and the blocks, then the elbows. It does two things: from a busy zone, far teammates (2 or more zones away) are harder to spot (+8 pass IQ needed per point), and a pass into a busy zone is harder to complete (0.5 difficulty per point). A longer pass is also harder. Both effects have a weight constant, and setting it to 0 switches the effect off.
- Decided: pass IQ is mental mapping, which is how well you know where teammates are. The passing stat is execution, and it matters most on long passes.
- Decided (idea from Ola): congestion should depend only on how many players are around a zone, attackers and defenders, not on a fixed value per zone. The rim is not always busy: when a stretch big pulls the rim protector out, the rim is empty. By default each defender stands with his man, and a help recovery moves a defender toward the ball and makes that zone busier. Which defenders sag to the rim comes from the defensive scheme. This needs the positions of the five attackers and the defenders, so it is built together with the sets and the defense work. The fixed congestion per zone in `data/zones.js` is a temporary stand-in until then.
- Decided (Ola): the assignment of players to a set is a default only. The user is free to swap players in a set. Swapping a player who is already in the set trades the two places, and swapping in a bench player replaces the one in that slot.
- Built: `data/match/sets.js` (5 sets: Horns, 5-out, 4-out 1-in, High-low, Box, each with 5 slots of zone, preferred positions and suited playtypes), `data/match/setConfig.js` (the points) and `js/match/setAssignment.js` (default assignment by position and loadout, swapping, and the zones for the vision code). Not connected to any screen yet.
- Decided (Ola): a set is a formation, and a play is an action run out of it. The flop, Spain pick and roll, elevator doors and the UCLA cut are plays, to be designed later. The off-screen shooter, screener, roller and popper cards already cover parts of them.
- Built: the default assignment adds points for the three-point rating on three-point slots, so a shooting big gets the corner in 5-out and a non-shooter does not. `getSetFit` and `rankSetsByFit` score how well a set fits a group of players (0 to 100). The scores are not calibrated across sets yet: in 80 random 12-man teams, Box was the best fit for 58, High-low for 11 and Horns for 9.
- Open: a non-shooting center in 5-out also clogs the rim through congestion, since his defender stays at the rim. That needs the dynamic congestion.
- Built (defender movement, Ola chose it over a one-beat delay or remembering openness): defenders carry a position in feet, not a zone. A possession starts with every defender in place (`createDefenders`). After a pass the receiver is the ball handler and each defender moves up to `DEFENDER_SPEED_FEET` (12) toward where he should be now (`advanceDefenders`), so a sagged defender needs two actions to get back from the block to the corner (14.9 ft), and the catch is open. The same goes the other way: the passer's man sags off again. `getDistanceFromMan` gives how far a defender is from his man, and the match page shows "defender sagging off" or "defender closing in" next to a player when his defender is 2 ft or more off (texts and the 2 ft in `defenseConfig.js`). A shot or an on-ball card ends the possession and resets the defenders. Open: the speed is the same for everyone, `perimeterDefense` or `defensiveIQ` can scale it later, and the distance from his man is the natural input for the openness ladder.
- Built (dynamic congestion, first version): `data/match/defenseConfig.js` (`SAG_THREE_POINT_BELOW = 50`, `SAG_ZONES`), `js/match/defense.js` (man-to-man, sag rule), `data/match/laneConfig.js` (`LANE_WIDTH_FEET = 8`, linear falloff), `js/match/lane.js` (weighted count of defenders near the line from passer to receiver). `passDifficulty.js` now adds `LANE_DIFFICULTY_WEIGHT` (0.5) per lane defender, the receiver's own defender included. `vision.js` adds `LANE_VISION_PENALTY` (8 pass IQ) per lane defender for teammates 2+ zones away, leaving out the defenders of the passer and the receiver. The match page draws the defenders (D, orange when sagging). Measured: a lane with one defender in the middle cuts the chance of seeing a far teammate from about 67% to 13% at the margin, and the effect is gone about 12 IQ above the need. Pass difficulty also adds ball pressure (Ola): the passer's own defender adds `PASSER_PRESSURE_WEIGHT` (0.25) when he stands on the passer, fading to 0 at 8 ft, so an open passer pays nothing; vision still leaves him out. The weight is kept below the lane weight so an open nearby receiver can still be an Easy pass. The old `CONGESTION_*` constants and the zone congestion values are no longer used.
- Decided (dynamic congestion design, design):
  - Default defense is man-to-man: each defender stands in his man's zone, with a default sag rule on top. If the man is in a three-point zone and his `threePoint` is below a threshold, his defender sags to the nearest inside zone (block, high post or rim). The ball handler is never sagged off. Threshold and sag zone are named constants, so a defensive scheme can override them later. This gives the non-shooting center in 5-out clogging the rim, and the stretch big emptying it.
  - Only defenders count, never attackers. A defender on the receiver's man matters most for pass difficulty.
  - Congestion is computed per action, from the zones of the five attackers and the defenders (a pure function of that state, with defenders keeping their positions between actions). Cuts, screens and help recovery change the state.
  - Pass difficulty uses the defenders in the passing line (a corridor around the straight line from passer to receiver), not the congestion of the target zone. Difficulty is distance plus defenders in the lane times a weight, plus an optional bonus when the receiver's own defender is close.
  - Vision uses the same lane test instead of clutter around the passer: far teammates are easier to see when fewer players stand between. Replaces the passer-zone congestion penalty in `visionConfig.js`.
- Open: the corridor width and the weights. Whether a head count near a zone is still needed anywhere (for example for shot difficulty at the rim), and if so radius in feet with falloff or zone distance (leaning feet with a linear falloff, capped at 3). The fixed congestion in `zones.js` stays as a stand-in until then.
- Open: the passing stat is not yet tested against the difficulty.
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
- To do (Ola): calibrate set fit scores across sets. Box still wins most random teams. Parked on purpose. The plan is to build actual point generation first (the possession outcome chain), then adjust the set points and weights from what the sets produce on the court. Candidate fixes if needed then: scale each set against its own typical fit, or tune the point values by hand.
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
- Built (match.html): a team, a set (ranked by fit) and a ball handler are chosen at the top, and a half court shows the five in their zones. The default cards are Shoot and Pass. Shoot changes version with the handler's zone (three-point shot, mid-range shot, finish at the rim, in `data/match/shootVersions.js`). The handler's on-ball loadout cards (isolation, pick and roll, low post) appear as cards, passive ones do not. Pass rolls vision (seeded by team, set and possession, so the same possession gives the same roll), shows the roll label and only the teammates seen, then a confirm step shows the pass difficulty label. Every choice only writes a line to "What happened" for now, there is no outcome, defense or clock yet. The ball handler defaults to the first slot, the page does not yet pick the likeliest handler.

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
