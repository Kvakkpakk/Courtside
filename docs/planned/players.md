# Players

## Attributes
- Decided: 17 stats are in the game now (see `data/playerConfig.js`). Rebounding is split into offensive and defensive rebounding.
- Decided: overalls stay "flat", and specialties should stand out.
- Decided: off the dribble sets the size of the penalty relative to catch and shoot. Elite creators have a small penalty.
- Open: grouped columns in the player table, waiting until the stat list is settled.
- Open: what shot IQ does exactly. The idea is the same role as pass IQ: spotting and choosing a good shot (see match.md).

## Progression
- Decided: per-stat bars filled by minutes played.
- Decided: age sets the bar size and the roll quality.
- Decided: potential grade A to F per stat.
- Decided: involvement scales progression, so decoys don't farm minutes.
- Decided: a skill that is never used does not develop (for example a hook with no low-post card).

## Mentors
- Decided: bench mentors are allowed ("locker room guys"). No rotation requirement. The cost is salary and a roster slot.
- Decided: declined veterans are wanted as mentors for what they bring, not for their current rating.
- Decided: a veteran mentors one rookie at a time, and only a stat where his Highest Historical Stat (HHS) is above the rookie's current stat and his potential grade matches or beats the rookie's.
- Decided: the mentor speeds up how fast the rookie's targeted bar fills per minute. He doesn't change potential. The boost ends when the link is cut, the mentor retires or is traded.
- Decided: links can only be reassigned at Progression Breaks.
- Open (my proposal): a mentor lock for loadout swaps. A mentor only cuts a swap if he stays linked to that player from the start of the swap to the end. Moving him cancels the cut, so one mentor can't be passed around to boost everyone. This reuses the one-mentee rule and the Progression Break rule.

## Relationships
- Decided: friendship and rivalry should develop. See relationships.md.

## Free agency and contracts (details)
- Decided: veterans may want longer deals, and giving one is a strategic choice.
- Open: players rank offers by a utility of money, years, promised minutes, team quality and relationships to other players.
- Open: signing a rookie long and cheap lets you keep his development surplus until the deal ends, then he renegotiates at his new rating.
- Open: a promised-minutes clause in the contract (talented veterans on the bench paired with high-potential young players).
- Open: playing time as part of what a player asks for, so benching him has a cost.

## Rolls and decline
- Decided: when a stat bar fills it resets and rolls again, and it can fill several times in one break. Each stat has its own cap.
- Decided: one raw seeded draw per (player, roll counter) is turned into +1 to +4 by the stat's own weight table, so switching focus can't find a hidden +4. The result is clamped at the stat cap. Wasting the overflow is the simplest choice.
- Decided: positions have probability curves instead of hard walls, so a rare "unicorn" is possible.
- Decided: ratings decline with age through year-end Aging Profile shifts.
- Open: the weight table (potential, age, position) is tuned by simulating thousands of careers.
- Open: check that rookies don't reach their stat caps within one or two breaks.

## Contracts and roster
- Decided: no injuries.
- Decided: roster size is a config constant. Currently 5 per team, moving to 12 later by editing the roster template in `data/teamConfig.js`.

## Loadout
- Decided: 3 shared slots per player. Shoot and Pass are default cards and don't use slots.
- Decided: slot cards are the on-ball playtypes (isolation, pick and roll, low post) and the off-ball passive ones (spot-up, cutter, screener).
- Decided: off-ball playtypes are passive cards. They never show up as options, they give a bonus when the player is off the ball. Spot-up strengthens catch and shoot, cutter helps a pass into the paint, screener helps the pick and roll.
- Decided (Ola): on-ball cards are an unlock (without the card the option doesn't appear). Passive cards are a bonus: almost every player can do the role at a baseline (set a screen, cut, spot up), and the card marks the one who does it extra well. A set never needs a specific card to run.
- Decided: no stat requirement for a card. Low stats just make the card bad.
- Decided: at generation, cards are picked by weighted random from stat fit, so players don't all become the same. Empty slots are allowed.
- Decided: swapping a card takes 3 tournaments, or 4 for older players. A mentor active during the swap cuts it by one (no stacking). The old card stays active until the swap is done. One swap at a time per player.
- Open: the age cutoff for "older". Both costs and the cutoff go in the config.
- Decided: the pick and roll has separate cards for its other end: roller and popper (pick and pop). They are passive like the other off-ball ones. When the ball handler runs a pick and roll, passing to a roller leads to the layup or dunk context, and passing to a popper leads to catch and shoot.
- Decided: two more passive playtypes, off-screen shooter and transition runner. Cutter helps a player get open inside, off-screen shooter helps a player get open outside.
- Open: the playtype list is currently isolation, pick and roll (handler), low post (on-ball), and spot-up, cutter, screener, roller, popper, off-screen shooter, transition runner (passive). Decided: screener stays as its own card. It helps with screens in general, and roller and popper are separate cards that enhance the finish after the screen (a player like Anthony Davis can carry both). Open: how a screener helps an off-screen shooter. One idea is a single screen quality that applies to any screen, pick and roll or off-ball, so a good screener in the lineup raises the openness gain of the shooter coming off it.
- Built: playtype definitions (`data/playtypes.js`), loadout constants (`data/loadoutConfig.js`) and generation (`js/loadoutGenerator.js`). Each playtype's fit is a weighted average of the stats it uses, and the pick is weighted random by fit^5. The chance of stopping early grows with each filled slot (0%, 15%, 30% for slots 1 to 3), so some players have only one or two cards. The swap costs and the 30-year age cutoff (placeholder) are in the config but not used yet.
- Open: tuning. In a test of 300 leagues, 56% of players had at least one on-ball card, point guards mostly isolation and pick and roll (about 45% each), centers mostly low post (41%). The stat weights per playtype are my first guess.

## Stars and specialties (Ola's notes)
- Decided: overall ratings are flat, but players can stand out in single stats.
- Decided: high-overall players get a star, and specialties get their own marker (for example a three-point icon for an elite shooter).
- Decided: the playtype set is finite and small.

## Learning playtypes (older model, superseded by the swap in Loadout)
- A player's single training focus is either a stat or a playtype slot. A playtype bar fills with minutes, sized by age. When it fills, the playtype is added, replacing one if the player already has four.
- Mentors can teach playtypes, with the HHS rule carried over.
- Conflict with the loadout swap above: see README.
