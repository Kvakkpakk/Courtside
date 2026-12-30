# Players

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/built/players.md, docs/planned/league.md (contracts, offseason), docs/planned/coaching.md (loadout swaps, mentors), docs/planned/match.md.

## Attributes
- Decided: 17 stats are in the game now (see `data/playerConfig.js`). Rebounding is split into offensive and defensive rebounding.
- Decided: overalls stay "flat", and specialties should stand out.
- Decided: off the dribble sets the size of the penalty relative to catch and shoot. Elite creators have a small penalty.
- Open: grouped columns in the player table, waiting until the stat list is settled.
- Open: what on-ball IQ does exactly. The idea is the same role as pass IQ: spotting and choosing a good shot (see match.md).

## Progression
- Decided: per-stat bars filled by minutes played.
- Decided: age sets the bar size and the roll quality.
- Decided: potential grade A to F per stat.
- Decided: involvement scales progression, so decoys don't farm minutes.
- Decided (Ola): progression and maintenance come only from official games, not from practice or the gym. A stat develops or holds in proportion to its impact on the court, so a stat that is used a lot (a shooter's three) is built or kept faster than one that is not.
- Decided: a skill that is never used does not develop (for example a hook with no low-post card).
- Decided: the rating scale stays 25 to 99, and 99 is a limit that almost nobody reaches. A cap that players hit is a problem, so there is no clamp pile-up.
- Decided: the starting league ("the universe") is a snapshot of players at every career stage. Its normal top is the high 80s for every stat, not just three-point. Players generated later enter young with a lower baseline and earn their way up through development.
- Decided: a rare outlier can exist, a Jordan-type in one stat. A tiny chance per player (about 0.4%, a config value) pushes one stat to about 90 to 92, a few points above the normal top of the high 80s. The rest of his stats are generated as usual. A league with no outlier is a normal case.
- Decided and built: the rare outlier is a hidden S grade. `POTENTIAL_BANDS` has a top band, S at 90 and above, above the A band (82 to 88). Normal generation never reaches S, only the outlier does, and an S is per stat (an "S shooter"). It is hidden like every ceiling. Open: it shows when the stat is maxed out (needs the maxed marker). Measured over 300 leagues: S is 0.02% of stat ceilings, about 0.7 players per league. See media.md for the "next S" claims.
- Built: starting ratings follow age. See the generation model under Built in this section.
- Decided: each player gets his own peak age, drawn from a range (about 24 to 31, to be tuned), and his growth and decline curve is built around it. A label derived from the peak age (early peaker, standard, late bloomer) is shown on the player card. The cutoffs for the labels go in the config.
- Decided: growth and decline follow an Aging Profile built from each player's own peak age. G, the total gain to peak, is a share of the distance from the minimum rating to each stat's ceiling, so it is tuned in the config and later by the career simulation.
- Open: diminishing returns in progression (each point costs more bar the higher the stat). Risk: it rewards spreading points across many stats. The fixes are the minutes-filled bars (an unused skill does not develop) and a potential grade per stat that sets each player's own ceiling.
- Decided (Ola): the potential grade (A to F) is a hidden ceiling per player per stat, not the size of the gain. Rough bands: A about 82 to 88, B 74 to 81, C 66 to 73, D 58 to 65, F below 58 (to be tuned). A player's gain is the distance from his current rating to his ceiling, so growth varies: a high-floor player has less to grow. Draft prospects are uncertain, "he's a bust" can happen, and scouting, academies and mentors have something to act on.
- Open: rolls that scale with the distance left to the ceiling would give diminishing returns without a separate rule.
- Open: when a stat reaches its ceiling the player card shows it as maxed out, which also reveals the ceiling for that stat. A training focus on a maxed stat is flagged at the next Progression Break.
- Open (Ola's idea): a focus on a maxed or declining stat becomes maintenance for older players (after about 30): the yearly decline on that stat is reduced, for example halved. One focus per player, so the choice is which stat to protect. For a young player still before his decline, a focus on a maxed stat is just flagged as wasted. Maintenance fills with minutes, so a starter protects a stat better than a bench veteran.
- Open (proposal): decline by stat type. Athletic stats start declining around 31 at 2 to 3 a year, skill stats around 33 at about 1 a year, IQ stats around 34 at 0 to 1 a year. By 38 that is about 15 to 20 lost in athletic stats, 8 to 10 in skill and 3 to 5 in IQ.

### Built: generation model
- Built: every stat has a hidden ceiling (`ceilings`, from the position's base rating plus a bell variation). The current rating is the ceiling minus what is still to grow at the player's age, minus what age has taken. The ceiling grade bands (A 82+, B 74+, C 66+, D 58+, F) are in `data/player/developmentConfig.js`, with `getPotentialGrade` in `js/generation/development.js`.
- Built: every stat is scaled on its own so its highest base over the positions is `BASE_TOP_RATING` (78, in `playerConfig.js`; it was 74). Over 12 generated leagues the best player of each stat averages 85.8-89.5 (before: 77-87, avg 83.5). The engine was tuned on the old ranges, so points per team rose from about 112 to 124 (calibration item).
- Built: each player has a peak age (24 to 31, bell around 27) and a label from it (early peaker 25 and under, late bloomer 29 and over, `getPeakLabel`). Growth runs from age 18 to the peak with a share of the gap drawn per stat (15 to 40%), fast early and slower near the peak.
- Built: decline after the peak by stat type (`agingType` per stat in `playerConfig.js`): athletic stats start 3 years after the peak and lose 2.5 a year, skill stats start after 5 years and lose 1.5, IQ stats after 6 years and 0.75. In tests, players 34 and older and well past their peak had lost about 15 (athletic), 6 (skill) and 2.5 (IQ) points.
- Built: the outlier. A 0.4% chance per player that one of his three best stats gets a ceiling of 90 to 92. About 0.77 per league, and 46% of leagues have none. Free agents never get one.
- Built (24 Dec, first version, numbers are first guesses): progression. `data/player/progressionConfig.js`, `js/progression/progression.js`. Official matches add units to the bars of the stats the player used (shots by kind, assists, passes, drives and their defenders, rebounds, blocks, steals, screens and cuts, plus a small amount per possession on the floor for stamina, defensive IQ and so on), so a decoy fills nothing. A Progression Break (after tournaments 2 and 4) pays out: every full bar rolls a share of the distance to what the stat can reach (ceiling minus what age has taken), the share and the bar size set by age band (young: small bars, big rolls). Bars can fill several times, a maxed stat wastes the rest. `isMaxed` is the maxed marker (the card does not show it yet). The year's end (`agePlayer`) takes the decline by stat type from the existing aging profile, reduced by maintenance for a focus stat from age 30 (more units, less decline), and empties the bars. One training focus per player fills its bar 2 times faster (the AI picks the stat with the most room that he uses most); a mentor adds 0.6 to that multiplier (`canMentor` is the HHS rule; no screen assigns mentors yet). Retirement from 34 with a growing chance. Measured over 3 seasons: 18 to 21 gain about 1.7, 0.9 and 0.6 in average strength a year, 22 to 24 about 0.6, 0.3, 0.3, 25 to 27 about 0.2 and 0.1, 28 and older about 0.
- Not built: the player card (peak label, grades, maxed marker), the screen for focus and mentors, playtype bars.

## Mentors
- Decided: bench mentors are allowed ("locker room guys"). No rotation requirement. The cost is salary and a roster slot.
- Decided: declined veterans are wanted as mentors for what they bring, not for their current rating.
- Decided: a veteran mentors one rookie at a time, and only a stat where his Highest Historical Stat (HHS) is above the rookie's current stat and his potential grade matches or beats the rookie's.
- Decided: the mentor speeds up how fast the rookie's targeted bar fills per minute. He doesn't change potential. The boost ends when the link is cut, the mentor retires or is traded.
- Decided: links can only be reassigned at Progression Breaks.
- Open (my proposal): a mentor lock for loadout swaps. A mentor only cuts a swap if he stays linked to that player from the start of the swap to the end. Moving him cancels the cut, so one mentor can't be passed around to boost everyone. This reuses the one-mentee rule and the Progression Break rule.

## Strength and height (Ola)
- Decided: two new physical stats, strength and height. The game had only skill stats before (17), so size only showed through stats like hook and offensiveRebounding.
- Decided: they are meant to feed rebounding, post offense and defense, rim protection and the high post card (see match.md), and size becomes a real requirement for those roles, not a stand-in.
- Decided (Ola): height is fixed after the first generation, except for players in an academy under 18, who can still grow. Strength progresses and declines with age like the other stats. A center is taller than a point guard, so the base values per position get their own height and strength numbers.
- Decided (Ola): sizes are shown in a unit the player picks. The numbers are stored in one unit (cm and kg) and converted when shown, so a settings choice (metric or imperial, ft-in and lb) is easy to add. It belongs with the Settings screen (see technical.md).
- Open: the scale used inside the formulas (a 25 to 99 rating like the rest, derived from the real size), how strength is split between athletic and skill ageing, how both enter the stat bars and ceilings, and the loadout weights of the cards that use them. Touches the generator, the database table and `playerConfig.js`.
- Decided (Ola): the game gets two more athletic stats, speed and lateral quickness (the word Ola chose; it covers the first step and the lateral change together). Speed (top speed) sets feet per action in the clock and for carries, entry runs and closeouts, replacing the flat `DEFENDER_SPEED_FEET` of 12. Lateral quickness decides how well a defender stays in front, how much of a closeout offset he removes and how a handler beats his man on a drive. Both age as athletic stats. That makes 21 stats (17, plus strength and height, plus these two). Ola prefers more stats to fewer, because more stats create more variety. Built: off-ball IQ (OIQ, an iq stat, base per position = average of passIQ and onBallIQ), strength (STR), speed (SPD) and lateral quickness (LQ) are ordinary athletic stats in `playerConfig.js` with a base value per position (strength rises from pg to c, speed and lateral quickness fall). Height (cm) is a fixed value per player, drawn per position in `data/player/sizeConfig.js` (bell curve, average 188 pg to 211 c, spread 4) and never changed by the generator. `getHeightRating` in `js/generation/size.js` turns it into a 25 to 99 rating for formulas. `js/shared/units.js` formats it (cm, or feet and inches when the unit setting is imperial; no Settings screen yet, it reads the key `unitSystem` and defaults to metric). Old saves have none of these values and show a dash in the table (saveVersion stays 1). Open: the formulas that read them, and the label and abbreviation may still change.
- Decided (Ola): a screen navigation stat (SNV, a skill stat). It decides how well a defender gets through a screen and stays attached to his man, so how far behind he ends up after a pick (over the top, under, or lost). Built as a stat with base values per position (pg 66, sg 66, sf 62, pf 52, c 44). The pick and roll reads it (the gap the handler's defender trails by). It will also cover off-ball screens. That makes 22 rated stats plus height.

## Behavior values and coachability (Ola)
- Built: each player has `drift` and `screening`, levels 0 to 4 (none, low, medium, high, very high), and a `coachability` type. Nothing in the match reads them yet. All numbers are in `data/player/behaviorConfig.js`, the draw is in `js/generation/behavior.js`.
- Decided: the levels are the player's own values, drawn with stat weights plus noise (not computed). First weights: drift from off-ball IQ and speed, screening from strength, the height rating and off-ball IQ. A weighted rating of 40 or lower averages level 0 and 80 or higher averages level 4, with noise of about 1.1 levels.
- Decided: coachability types are immovable (cannot be nudged), stubborn (one level, with a morale hit), normal (one level) and coachable (two levels). Target shares 5, 20, 65 and 10 percent. Ego tilts with quality: the better a player ranks in the league (by the same strength measure as the team labels), the more likely he is stubborn and the less likely coachable. It is a weight on the draw (`EGO_TILT`), not a rule.
- Measured over 200 leagues: whole league 4.9 immovable, 20.0 stubborn, 60.0 normal, 15.1 coachable; starters 5.9, 24.3, 58.8, 10.9, which is 0.55 coachable starters per lineup. The base shares were set so the starters land near 10 percent coachable, so the league as a whole has more coachable players than the starters do.
- Open: coachability drifting during the game toward a target set by league rating rank (rises faster than it falls), traits such as egomaniac and extremely humble, rookies' draw, the morale hit, and the coach's nudge itself.

## Relationships
- Decided: friendship and rivalry should develop. See relationships.md.

## Free agency and contracts (details)
- Decided: veterans may want longer deals, and giving one is a strategic choice.
- Open: players rank offers by a utility of money, years, promised minutes, team quality and relationships to other players.
- Open: signing a rookie long and cheap lets you keep his development surplus until the deal ends, then he renegotiates at his new rating.
- Decided (Ola): because development comes only from minutes, a good team that stashes young players on its bench loses their growth. Prospects are worth less to a deep team than to a team that can play them, which discourages hoarding and sends prospects to teams that give them minutes.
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
- Decided (Ola, 27 Dec): **a passive card is a flat bonus when its situation holds** (spot-up +.05 caught three, popper +.04, roller +.10, lob finisher +.07, cutter 3.5 ft, off-screen shooter 2 ft, screener 1.5 ft), not scaled by how well his stats fit the card. The stats set the base for everyone (shot odds, screen gap); the card adds the table amount if it is in his cards. The fit only describes how good he is at it (the card levels on the player card). Cards are open: anyone can pick a passive card at generation, so a short, weak man can become a good screener with the card (NBA: Draymond Green); no thresholds. Generation stays as it is (weighted by fit^5, `FIT_EXPONENT` 5; in a 112-player league 94% of cards had fit 45+, none under 30). Built in match3: `getPassiveCardOn` (`plays/cardRating.js`) returns 1 or 0. The old engine (`js/match/`) still scales by fit until the cutover.
- Decided (Ola, 27 Dec): the **off-screen shooter** card adds its feet only when he moves off a screen to a mid-range or three-point zone (not to the rim or the blocks): to be built. The **lob finisher** gives the passer the option of a lob pass or a regular pass to a man at the rim: to be built (it replaces the 06:13 decision that a lob is not an option).
- Decided: no stat requirement for a card. Low stats just make the card bad.
- Decided: at generation, cards are picked by weighted random from stat fit, so players don't all become the same. Empty slots are allowed.
- Decided: swapping a card takes 3 tournaments, or 4 for older players. A mentor active during the swap cuts it by one (no stacking). The old card stays active until the swap is done. One swap at a time per player.
- Open: the age cutoff for "older". Both costs and the cutoff go in the config.
- Decided: the pick and roll has separate cards for its other end: roller and popper (pick and pop). They are passive like the other off-ball ones. When the ball handler runs a pick and roll, passing to a roller leads to the layup or dunk context, and passing to a popper leads to catch and shoot.
- Decided: two more passive playtypes, off-screen shooter and transition runner. Cutter helps a player get open inside, off-screen shooter helps a player get open outside.
- Open: the playtype list is currently isolation, pick and roll (handler), low post (on-ball), and spot-up, cutter, screener, roller, popper, off-screen shooter, transition runner (passive). Decided: screener stays as its own card. It helps with screens in general, and roller and popper are separate cards that enhance the finish after the screen (a player like Anthony Davis can carry both). Open: how a screener helps an off-screen shooter. One idea is a single screen quality that applies to any screen, pick and roll or off-ball, so a good screener in the lineup raises the openness gain of the shooter coming off it.
- Decided (Ola): coverage rule, at generation only (the start of the game). Later, a stat only develops by being used and cards change through swaps, so the rule is not needed during play. A player who is very good in a stat has to have a card that uses it, since a stat only gets that good by being used. Built in `loadoutGenerator.js`: after the random pick, the generator looks at the player's best stat among `LOADOUT_COVERAGE_STATS` (the offensive ones). If its rating is at or above `LOADOUT_COVERAGE_MIN_RATING` and no card uses it with weight 0.25 or more, the card with the lowest fit is replaced by a card that does, picked by weighted fit like the first pick, so similar players don't all get the same card. Only the single best stat is covered, and the loadout never changes size. The threshold is 76, between the A band (82) and B (74). Over 300 leagues, 26% of players have such a stat, a card was replaced for about 10%, the best stat was covered for every affected player, and the loadout size shares stayed at the rule-free ones (about 15%, 25%, 60%). Among players whose best stat is three-point, the card held was spot-up for 54%, off-screen shooter 47%, popper 46%, so the cards still vary.
- Decided (Ola): there will be more cards than the current ten, because cards bring personality to the game. More cards means the random pick covers a given stat less often, so the coverage rule will fire more, and the stat-to-card mapping matters more.
- Open: card diversity. A lower threshold forces more players into cards by their stats and makes players more alike. Revisit when the card pool is more settled.
- Open: which card belongs to which stat. The rule now reads it from the playtype weights (a stat counts if its weight in the card is 0.25 or more). It should be defined explicitly when the card pool is settled.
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

- Vertical leap (VRT, `vertical`): added for the tip-off, with the other athletic stats. Base by position pg 66, sg 74, sf 72, pf 66, c 58 (first guesses). Other uses later (rebounds, blocks, dunks) are open.

- Stat names changed (Ola; labels and abbreviations only, the keys in code are the same): Off the dribble is now "Pull-up" (PUL), Vertical leap is "Vertical" (VRT), Hands is "On-ball steal" (OBS: "Hands" means catching in basketball, the stat is taking the ball off the man he guards), Passing lanes is "Interception" (INT).


## Attribute ideas (25 Dec, suggestions, nothing decided)
What exists today in the Athleticism group: speed, lateral quickness, strength, vertical, stamina, plus height, wingspan and weight in cm and kg (the avatar build comes from weight and height). Ideas that would plug into something already built:
- **Acceleration**, separate from top speed. The transition race model (`js/match/race.js`, `data/match/transitionConfig.js`) already has a top speed and a race time. Burst over the first steps would let quick guards win short sprints and fast bigs win long ones. Lateral quickness mixes the first step and the sideways change in one stat today.
- **Recovery rate.** Stamina is how much energy a player has, recovery is how fast he regains it on the bench. The substitution logic and the coach's fatigue estimates are built on energy.
- **Free throw** as its own stat (decided 25 Dec; **built 26 Dec**: `freeThrow`, label Free throw, FT, aging type skill; in `playerConfig.js`, the card's Shooting column, training by free throw attempts `FREE_THROW_USE`). Base ratings per position are the mean of the position's three-point and mid-range bases (pg 70, sg 74, sf 68, pf 60, c 50, scaled with the others). **Generation rule (Claude's default, flagged for Ola):** the ceiling's variation is `FREE_THROW_SHOOTING_TIE` 0.6 of the player's own shooting variation (three-point and mid-range) and the rest his own, so a good shooter is usually good at the line and sometimes not (measured: 0.6 correlation inside a position, about 5 points standard deviation between the stat and his shooting mean). Both engines read it (`getFreeThrowChance`). Its weight in the player value is 0 until `tools/ratingFit.js` is run on the new engine.
- **Balance or body control**: finishing through contact, and-ones, being knocked off a post spot, landing after a shot. Post control mentions balance, but only for the post.
- **Motor or hustle**: loose balls, closeouts, getting back in transition, offensive-rebound pursuit. Separates role players from stars with the same ratings.
- **Consistency and clutch.** Heat gives streaks, but nobody is steadier or shakier by nature. Consistency would shrink or widen the swings, and clutch would matter in close endings.
- **Durability**: only if kept to in-game injuries (no season-long injuries is decided).
- Priority if built: free throw and recovery first (both change real games with little new engine code).

## Avatar redesign (prototype, 25 Dec, not built, game files untouched)
Ola finds the current arms look like long balloons. Prototypes were made in a temp copy of `js/shared/avatar.js`. Of the versions tried (a tapered arm, mitten hands, floating hands and feet with the shorts kept, fully limbless), small adjustments of the current arms and legs did not beat the current ones, so the prototype direction (not a final decision) is a new design in the style of Rayman and Teeworlds, as Ola asked to commit to something clearly different:
- No arms, legs or neck. The head (the card avatar's head, kept as it is, it is the best-liked part of the design), a round body, two big round floating hands and two floating feet.
- The body is a pear shape: jersey on top (pattern, number), shorts-colored base under a curved seam. The shoes are the current shoe designs, drawn **in front** of the body, with a 2-unit gap below the shorts (decided for now; tune by eye on the court tokens).
- **Body shape follows build** (liked): the leanest is a tall pill (thick I) with full round ends, the average a pear, strong a wider pear, heavy a wide, short dumpling or bell with a flatter base (a sphere rounds off too fast). The balloon (tall oval) needs to be thicker and have room for the shorts. Other shapes to try: inverted egg or bowling pin (broad shoulders, for strong), barrel or squircle, peanut, teardrop.
- Open: should shape come only from build and height, or should every player also get a random body quirk (for example 1 in 10)? Strength could be a second axis (a broad-shouldered shape for a strong player at the same weight).
- **Decided (Ola, 25 Dec): tokens on the court have different heights** (the whole figure is drawn bigger or smaller by the player's height, not only a longer body). Heights run 170 to 226 cm (`data/player/sizeConfig.js`), a true ratio of 0.75, which is too much for a readable court. Default to try: a compressed range, scale 0.85 at 170 cm to 1.15 at 226 cm, as named constants in `data/match/courtViewConfig.js`. Open: whether the head scales as much as the body (faces are the best-liked part, so a small guard's face should not shrink much; default to try: the head scales half as much). The spread and minimum-gap rules (`COURT_SPREAD_FEET`, `COURT_MIN_GAP_FEET`) need the scale in them, and the court checks (ball distance, overlap) must use the scaled sizes.
- Hands: round, about torso-sized at the sides of the body, as seen in the Rayman and Teeworlds designs. Idle floating hands look odd unless they have something to do (a ball), so each pose needs a purposeful hand position. Raised-arm poses (cheer) are left to animation: "we will use animations that fit the design".
- Not tested yet: court-token size (ten figures, thinner outlines, the 2-unit gap may close up), the bench seated view, and the staff and referee looks.
- Rules from the research: soft, round shapes (no hard elbows), thin coloured outlines on small parts, big hands and feet carry the weight, keep the silhouette readable at a distance.

- **Decided (Ola, 25 Dec): body shapes.** Balloon is dropped; the inverted egg is what it wanted to be. Eight shapes stay: pill, egg/pear, wide pear, bell, inverted egg, barrel, peanut, teardrop (teardrop made thicker at the top). Shorts area increased (seam moved up by 0.10 of body height). Prototype only, not built.

- **Decided (Ola, 25 Dec): body shape roster (prototype, 15 shapes).** Pill, egg/pear, wide pear (longer), bell (longer), inverted egg, barrel, giant (barrel, wider and longer), peanut, teardrop, ball A (circle 92 across), ball B (circle 104 across, starts 6 higher), spindle, skittle, dome, block. Widest point of egg/pear, wide pear, bell and teardrop moved up so the shorts are not wider than the jersey (measured half-widths at chest vs shorts zone). Mapping from build/height/weight to shape is not decided.

- **Decided (Ola, 25 Dec): A-line joins the roster (16 shapes).** Lean-forward bean stays out as a shape; it is a possible random quirk.
- **Body shape rule (prototype, 25 Dec, not built; numbers are named constants in a config).** Inputs: BMI (weight and height) and height only. Wingspan, strength, speed and age are not used. Steps:
  1. zMass = (BMI - 24.4) / 1.7 and zHeight = (height - 200) / 9, height clamped to +-2.5.
  2. Every shape has a home point (zMass, zHeight). A shape's weight = exp(-(distance squared) / (2 * reach squared)), where the height difference counts 0.6 as much as the mass difference. reach = 0.7.
  3. Shapes under 12% of the best shape's weight are dropped; the player gets one of the rest by a seeded draw from his identity (id, name, height, weight), so the shape is fixed for life and the same in every save of the world.
  - Homes (mass, height): pill -1.7, 0.8; spindle -1.3, -0.1; skittle -1.0, -0.9; inverted egg -0.5, 0.4; egg/pear -0.1, -0.5; peanut 0.0, -1.1; A-line 0.1, 0.3; barrel 0.4, 0.6; teardrop 0.5, -0.7; wide pear 0.6, -0.2; block 0.8, -1.3; giant 0.9, 1.5; dome 1.1, -0.9; bell 1.4, 0.2; ball A 1.5, -1.2; ball B 1.9, -0.5.
  - Result on 3000 generated players: every shape is used (ball A 2%, ball B 3%, the most common about 10%); players within 2 cm and 0.4 BMI of each other share a shape 14% of the time; a lean player never gets a ball and a heavy one never gets a pill. A typical player has about 9 candidate shapes.
  - Build (lean/average/strong/heavy) is replaced by the shape on the avatar; BMI still decides what the player looks like through the shape.
  - Prototype files: rule and config in `/tmp/armproto/rule/` (not in the repo).

- **Decided (Ola, 25 Dec): the whole avatar figure is scaled by height** (head and body together), from 0.85 at 170 cm to 1.15 at 226 cm, with all figures standing on a common baseline. It is the same range as the court tokens; both should read the same named constants (`data/match/courtViewConfig.js` or a shared size config). Body length per shape is not stretched by height. Prototype sheet: `t2.png`; not built.

- **Built (25 Dec): the round avatar, shape rule and height scale on the card.** What is built and what is left is in `docs/built/avatar-round.md`; the court tokens and the coaches are not done.

- Hands (Ola, 25 Dec): plain balls, no fingers; only the thumbs up gets a thumb nub. Peace, shush and point up dropped. See docs/built/avatar-round.md.
