# Rule inventory

Every decided rule of the engine before the rewrite, once: what it says, the design doc that decided it, the file that carries it now, and what happened to it (**carry** = same rule in the new code, **change** = changed on purpose with the reason, **drop** = removed on purpose with the reason). The section headings name the files of the earlier engine the rules were read from; those files no longer exist.

The **Code** column is generated from the tags in the code: a comment `// Rules (rule-inventory): OUT-03, ...` in `js/` or `data/` (`node tools/ruleCoverageCheck.mjs` checks that every carried rule is tagged or listed in `rule-gaps.md`). "not tagged" means no tag names the rule (only POS-09, which is retired). IDs are stable: a new rule gets the next number in its area.

## OUT: `js/match/outcomes.js` (read in full)
| ID | Rule | Decided in | Code | Status |
|---|---|---|---|---|
| OUT-01 | A rating becomes 0 to 1 between the lowest and highest possible rating. | players.md | `core/ratings.js` | carry |
| OUT-02 | Shot kind from the shooter's zone: three, mid, post (blocks, hook or fadeaway) or rim. Only the rim zone is a finish at the rim. Nobody starts in the rim zone. | match.md (zones) | `plays/shotOdds.js` | carry |
| OUT-03 | A shot rating is the weighted sum of the stats of that kind. | match.md | `plays/shotOdds.js` | carry |
| OUT-04 | Base chance: a straight mix between the chance at the lowest and the highest rating, per kind. | match.md | `plays/shotOdds.js` | carry |
| OUT-05 | Openness is the defender's distance over `OPEN_DISTANCE_FEET`, 0 to 1, a straight line. | match.md (shot value by distance) | `plays/shotOdds.js` | **change**: a table by distance, read on the open distance in hexes (`getOpenFeet`) (flat to about 4 ft, then steep; real data in match.md). Corner modifier about +1.5 points goes with it. |
| OUT-06 | Open bonus and contest penalty per kind, scaled by openness. For a rim shot the contest penalty is also scaled by the contact factor. | match.md | `plays/shotOdds.js` | carry |
| OUT-07 | Contact factor: stronger shooters lose less on contact, weaker more. A heavier defender costs more, a lighter less. Clamped. | players.md (strength, weight) | `plays/shotOdds.js` | carry |
| OUT-08 | A pull-up (three or mid off the dribble, not caught) is harder than a catch-and-shoot, less so with high offTheDribble. | match.md | `plays/shotOdds.js` | carry |
| OUT-09 | The defender's stat for the kind (rim protection, post defense, perimeter defense) and his defensive IQ against a reference lower the chance, scaled by how contested the shot is. | match.md | `plays/shotOdds.js` | carry |
| OUT-10 | Passive card bonuses: a card applies for a kind of shot, a situation (caught, after a pick and roll) and optionally a set of zones; the bonus is flat when the card is in his cards and, for some, scales with how contested the shot is. | match.md (corner specialist, passive cards) | `plays/shotOdds.js` | carry; the zone check reads the player's assigned spot. |
| OUT-11 | A rim finish gains from a good leaper (vertical mixed with wingspan) when contested. | players.md | `plays/shotOdds.js` | carry |
| OUT-12 | Rim and post shots lose chance to rim protection: the best protector within the radius of the rim plus a crowd penalty, scaled by the contact factor. | match.md | `plays/shotOdds.js` | carry |
| OUT-13 | Shot chance is clamped to 5 to 95 percent. | none (a magic number) | `plays/shotOdds.js` | carry, name the numbers |
| OUT-14 | Shooting foul chance by kind, higher when contested. | fouls (match.md, built/) | `fouls/shootingFoul.js` | carry |
| OUT-15 | Free throw chance from the average of the three-point and mid-range stats. | built (`freeThrow` stat) | `fouls/freeThrows.js` | **change**: its own free throw stat. |
| OUT-16 | A pass completes with a base chance, minus difficulty, plus the passer's passing, times the defender's steal factor. | match.md | `drive/passing.js` | carry |
| OUT-17 | Steal factor: the defender's hands (dribble) or passing lanes (pass), part of it replaced by his wingspan; clamped. | players.md | `drive/passing.js` | carry |
| OUT-18 | Block chance: every defender within reach of the shooter has a chance from his block rating (block stat, vertical, height, wingspan), how close he is and a rim anchor card; the chances are combined. | match.md | `data/blockConfig.js`, `plays/block.js` | carry; compare players by id, not identity. |
| OUT-19 | Separation from an on-ball card: the card's fit against the defender's post or perimeter defense, plus a lateral quickness difference for some cards. Never below 0. | match.md (cards) | `plays/highPost.js`, `plays/isolation.js`, `plays/lowPost.js` | carry; the constants 25, 50 and 1.5 become named. |
| OUT-20 | Rebound rating: the rebounding stat, part replaced by size (height, wingspan, strength, vertical, weight); for offensive rebounds also part off-ball IQ. | players.md | `rebound/boardRating.js` | carry |

### Dropped on purpose from `outcomes.js`
- **Old-save guards** (14 `undefined` checks: strength, weight, vertical, wingspan, missing stat parts "an old save"). Old saves are refused, so every stat exists.

### Findings for the design
- `outcomes.js` is a clean formula library: pure, config driven, no possession counts, no state. It is the best-shaped file in `js/match/` and most of it carries over.
- Two couplings to cut: it imports `calculatePlaytypeFit` from `js/generation/loadoutGenerator.js` and `getStatValue` from `js/generation/size.js` (card strength and size live in generator files; they belong with the cards and the player model); and it reads the shooter's position from the zone table (`zones[situation.zone]` in `getBlockers`), where match3 passes x and y.
- `getBlockers` compares players by object identity (`entry.player === situation.defender`); use ids.
- `getShotChance` crashes if `situation.defender` is missing (no guard), where other functions guard. Decide one rule: the situation always has a defender.

## POS: `js/match/possession.js` (read in full; 2,118 lines)
"Doc" links (which decided doc each rule comes from) are filled in during the scope intake; this pass records the code. New homes are the files named in `redo-and-refactor.md` section 2, under `js/match3/`.

### Setup, first touch and matchups
| ID | Rule | Code | Status |
|---|---|---|---|
| POS-01 | Best ball handler score = ballHandling 0.5 + passing 0.3 + passIQ 0.2. | `core/handlerScore.js`, `data/flowConfig.js` | carry; weights to config |
| POS-02 | The bring-up man is the one the coach set (if on the floor), else the best ball handler. | `flow/entryRoles.js` | carry |
| POS-03 | First touch goes to the player whose first action is worth the most, counting the chance that the carry and entry pass succeed (`starter: "value"`); other modes: best handler, random (harness), fixed id. After a steal the stealer gets it. | `flow/advance.js`, `flow/entryRoles.js` | carry |
| POS-04 | Transition: a runner's open feet = (defender's race seconds minus runner's) x runner top speed x share, clamped; plus the transitionRunner card; a steal gives the stealer a breakaway with a chance (0.6) and 4 extra feet. | rule-gaps.md | carry, from real positions |
| POS-05 | Runners are assigned to the fast-break zones that maximise the sum of their shot values (with a bonus for staying in the set zone), by trying every permutation. | rule-gaps.md | carry; replace brute force (120 evaluations of the shot value per transition) |
| POS-06 | The defense switches men on a fast break where that lowers the offense's best shots, with noise from each defender's defensiveIQ. | `data/breakConfig.js`, `flow/breakSwitch.js` | carry |
| POS-07 | A clear runner (ahead of all five defenders in the race to the rim by a margin) goes to the rim and finishes with no block, no foul and a chance bonus. | rule-gaps.md | carry |
| POS-08 | Half-court matchup: the coach picks the assignment from position on position, changing it only when another looks better by more than a threshold; noise from the coach's Defense stat; coach assignments hold while both players are on the floor. | `team/matchTeam.js` | carry |
| POS-09 | When a possession ends, everyone's place is recorded (offense zone plus retreat feet, defense x/y plus leak-ahead feet) to start the next transition. | not tagged | **retire**: replaced |

### Shot situation and value
| ID | Rule | Code | Status |
|---|---|---|---|
| POS-10 | A cutter and a rolling screener shoot from the rim; everyone else from his zone. | `plays/ballScreen.js` | carry |
| POS-11 | Off-screen feet: the offScreenShooter card plus the best adjacent screener card, less the defender's screenNavigation. | `plays/offBeat.js` | **change:** the offScreenShooter card only boosts the shot off an off-screen; it adds no feet. The separation comes from the screen itself (less the defender's screenNavigation), and a screener with the screener card makes the screen stronger: that is a property of the screen, not of the shooter's card. |
| POS-12 | The defense gives a high-usage shooter less room (his share of the team's shots above a free share, capped). | rule-gaps.md | dropped |
| POS-13 | Defender distance = distance from his man + extra feet + bonus feet + off-ball scheme feet - late-clock feet - wingspan reach - defender card reach, never below 0. | `plays/shotOdds.js` | carry |
| POS-14 | A shot is valued in expected points: block chance, make chance, shooting-foul chance, free throws, and-one; late in a close game points go through a win-chance utility. | `drive/driveValue.js` | carry |
| POS-15 | A pass is valued by the receiver's shot after the defenders close out toward him. | `plays/pass.js` | carry |

### Options and the pick
| ID | Rule | Code | Status |
|---|---|---|---|
| POS-16 | The handler always can shoot; on the last action only shoot. Other options: isolation (card), low post (card and zone), drive (not for someone with a rim shot), high post (card and zone, once per possession), pick and roll (card, once), a pass to each teammate he sees. | `plays/pickPlay.js` | carry as a plays registry |
| POS-17 | Turnover multiplier of an on-ball card = (1.5 - ballHandling) x hands steal factor x scheme turnoverScale. | `drive/ballLoss.js` | carry; 1.5 to config |
| POS-18 | A pass's steal factor is the worse of the passer's defender and the receiver's defender (passingLanes). | `drive/passing.js` | carry |
| POS-19 | The coach's shooting setting nudges the value of the handler's own shots and isolations. | `flow/settingsStep.js`, `plays/pickPlay.js` | carry |
| POS-20 | The pick among options is a softmax over the values, with a temperature that falls as onBallIQ rises (clamped). | `core/decide.js` | carry; `Math.exp` needs rounding rule |
| POS-21 | A visible-teammates roll: the handler sees only some of his teammates, from a seed per possession plus a counter. | `plays/vision.js` | carry |

### Plays
| ID | Rule | Code | Status |
|---|---|---|---|
| POS-22 | **Drive:** the handler drives to the lanes the zone allows. Each lane has a stop chance, a turnover chance and a help plan (who helps when the drive beats the defender, separation is under the scheme's trigger or the target zone is a trigger zone; the helper makes the right call with a chance from his defensiveIQ; a rotator may cover). The handler reads the lanes best first with a chance from his read stat and takes the first he sees. A stopped drive costs half an action and may be a charge or a lost ball. | `drive/drivePlan.js` | carry; on real positions |
| POS-23 | ** **Low post:** separation from the card, smaller turnover and extra feet when doubled. The defense may double (scheme postDouble never/read/always): the doubler is the defender who leaves the least for the offense; with "read" the chance comes from the defenders' defensiveIQ noise; the post player is wary with his read chance. A controlled defender can double or stay. | `plays/double.js` | **change** (double team becomes a defensive decision not tied to the low post). **Low post built** (`plays/lowPost.js`, `data/match3/lowPostConfig.js`, `plays/dribbleAction.js` shared with isolation): card and block, room from the card against postDefense, loss chance, back-down on the floor in contact, then the shot or a drive from the block; the double team is **not built** (trigger and offense reaction still to specify) |
| POS-24 | **High post:** separation for his own shot, or the best cutter (cutter card strength) cuts to the rim with bonus feet; once per possession. | `data/offBeatConfig.js`, `plays/highPost.js` | carry |
| POS-25 | **Pick and roll:** every teammate within screening distance is a possible screener and the handler takes the best; feet = separation + screener card + screener weight, times scheme card scale; the handler's defender trails by the gap (reduced by his screenNavigation); the roller gets feet. The screener rolls or pops to a free zone one step away, chosen by softmax with a temperature falling as offBallIQ rises. The defense switches by scheme (switch always, standard never, read when it lowers the two matchups' value with noise from both defensiveIQs); the handler anticipates the switch with his read chance. The controlled defender can call the coverage. | `plays/ballScreen.js` | carry; on real positions |
| POS-26 | **Isolation:** separation from the card; with a chance the defender is knocked off to a side offset (the next drive reads it), otherwise plain extra feet. | `data/isolationConfig.js` | **change, built** (`plays/isolation.js`, `data/match3/isolationConfig.js`; the card gates it, a success roll from ballHandling against perimeterDefense, then a random offset or room, the size from the same two stats, a failed one gives nothing and may lose the ball; the zones are top, wings and elbows as match.md decided) |
| POS-27 | **Off-ball moves:** before each action (not in transition) up to a maximum number of moves a beat: a non-handler steps to a free tile within three hexes along the grid's six directions (the best tile of each other zone is his option; not back to where he came from), with or without a teammate's screen (a teammate walks to a free tile on the line his defender runs and the man waits until he is set; his leaving his own spot costs); the value is his catch value after minus before minus a cost, scaled by his drift and the screener's screen scale (coach settings); only moves above a minimum gain compete with doing nothing, picked with noise from offBallIQ. An illegal screen can foul. A move is an event (silent in the log when small). | `plays/offBeat.js` | carry; **built in match3 (`plays/offBeat.js`)**: one step a beat, value = the pass to him completed times his catch-and-shoot after minus before, drift and screening levels scale it, up to 2 moves, offBallIQ noise; coach settings, slips and an illegal-screen foul not built; on real positions and the time model |
| POS-28 | A pass: the pass completes with its chance, else a turnover (a bad pass that hits the defender in its way is a steal); on completion the defense closes out toward the receiver and the receiver has caught. | `plays/pass.js` | carry (the lane gamble that came first was removed 1 Jan 2027) |

### Shot, foul and rebound resolution
| ID | Rule | Code | Status |
|---|---|---|---|
| POS-29 | Blocked: block chance, not on a clear finish; the blocker is picked by each defender's own chance. | `data/blockConfig.js`, `plays/block.js` | carry |
| POS-30 | Shooting foul: contact = foul chance x defender contact scale x shooter draw scale, only if the defender may foul; the referee may miss it (IQ and skill against the referee); a flop (no contact, the shooter sells it) can fool the referee; the level is judged; it is called only at or above the league's floor level. The level sets extra free throws, whether the offense keeps the ball and the injury chance. | `fouls/shootingFoul.js` | carry; one foul path with `callFoul` |
| POS-31 | Make chance (clear finish adds a share of the missing chance); an assist when a caught shot is made and a passer is known; assists counted by the passer's zone; posterizer: a made rim dunk by a high-dunk shooter with the defender close. | `plays/driveAndKick.js` | carry |
| POS-32 | Free throws: 2 (3 for a three) plus extra by level; a made shot with a foul gives 1 plus extra. | `fouls/freeThrows.js` | carry |
| POS-33 | Rebounds: a controlled defender calls box or leak; an offensive player crashes or retreats; the contest decides defense or offense; a foul on the boards (defense or offense) can happen first (offensive foul = turnover, defensive foul in the bonus = free throws, otherwise the offense keeps the ball). | `fouls/playFouls.js`, `rebound/runRebound.js` | carry |
| POS-34 | Defensive rebound: picked by weights; the rebounder must get an outlet to a leaker (chance from his outlet rating and how many crashed); a failed outlet can be picked off (turnover for him, steal for the picker, offense continues). | `rebound/reboundCalls.js` | carry |
| POS-35 | Offensive rebound: the possession continues with the rebounder; everyone returns to the set spots, the defense resets, the clock is 4 actions. | `rebound/runRebound.js` | carry; the reset becomes a real return in the mover |
| POS-36 | Turnover: a steal credit with a chance (`TURNOVER_STEAL_SHARE`), shared between the handler's and the receiver's defender by steal factor and ballHawk card. | `data/passConfig.js`, `drive/ballLoss.js`, `drive/passing.js` | carry |
| POS-37 | Removed 1 Jan 2027 (Ola): there is no steal gamble, on the ball or in a lane. Steals are the ball lost on a dribble (`drive/ballLoss.js`, hands and the ball hawk card) and a bad pass that hits the defender in its lane (`drive/passing.js`, his passingLanes). | - | removed |
| POS-38 | Other fouls: charge on a stopped drive, reach, lane, screen, boards, inbound press. In the team bonus a defensive foul gives 2 free throws and ends the possession, otherwise it only stops play; an offensive foul is a turnover; a player at the personal foul limit cannot foul again and leaves at the stop. | `fouls/playFouls.js` | carry |
| POS-39 | A hard foul can injure the fouled player (an injury event, athletic ratings fall, a severe one takes him out of the game). | `data/injuryConfig.js` | carry |

### Getting into the possession
| ID | Rule | Code | Status |
|---|---|---|---|
| POS-40 | Inbound after a made basket or at the start of a period: the press level is chosen (coach, with tactics noise), the inbound options (room, clock saved, ball risk) are valued and the inbounder picks by onBallIQ; he can lose the ball; a press can foul (bonus = free throws, the possession ends). | `flow/inbound.js`, `flow/press.js` | carry |
| POS-41 | Entry: one man brings the ball up and passes into the first-touch zone, or carries it himself; the carry and the entry pass can lose the ball; it costs actions. | `flow/advance.js` | carry |
| POS-42 | A possession has 8 actions (4 after an offensive rebound); an action costs 1 unless the option says otherwise (drive step 0.5); the last action is shoot-only and the defender is closer on it. | `core/clock.js` | **change** |
| POS-43 | Live control: at decision points the game yields a prompt (offense: first pick or every pick; defense: lock to a defender or team mode with the on-ball defender only). Answer undefined = the engine's own choice. Without a controlled side it never stops and the play is the same: same rolls in the same order. | `core/decideDoor.js` | carry; the rolls-in-order contract changes (see findings) |
| POS-44 | The offense can ask for a timeout at its pick prompt (taken at the next stop). | rule-gaps.md | carry |
| POS-45 | A locked defender's off-ball stance (gap or sag) is asked once per half-court possession. | `flow/floorReaders.js` | carry |
| POS-46 | Each event carries a court frame (zones, defender x/y, the ball); silent "court" events carry the way into the set. | `events/eventWriter.js` | **retire** |

### Findings for the design (from the read)
1. **Valuation and action are one code path.** Values are computed by building hypothetical contexts (`{ ...context, ... }`) for every option, lane, helper, variant and switch; one decision builds dozens of context copies, and the old speed (1.08 games/s) is probably mostly this. Match3 separates a pure `value(state, option)` from `act(state, option, rolls)`.
2. **Rolls come from one numbered stream per possession** (`createRng(seed, possession)` hands out `getSeededRandom(seed, possession, rolls)` with a counter, 43 `rng()` calls in this file). Inserting one roll shifts every later roll in that possession. That is why "same rolls in the same order" is a contract. Named rolls (`roll(possession, "block", shooterId)`) would let a rule change without shifting everything else and make a diff of two engines readable. Open design question for the engine design, not decided.
3. **Offense has no position, only a zone.** Everything offense-side is a hop between zones (`zoneOf`); x and y come from the zone point. Defenders have real x/y. Every distance in the file mixes the two. The new position model gives all ten players x/y with zone derived.
4. **Presentation sits inside the rules:** 7 `flushFrames()` calls, silent "court" events, `makeCourtFrame` in the possession flow, and a transition coordinate flip (x to -x, y to length - y, a `+ 5.25` magic number) so that the previous possession's feet fit the new one. The world frame removes the flip.
5. **`runPossession` is one 345-line generator** doing inbound, entry, the clear-runner shortcut, off-ball moves, the pick, and an if-chain over the picked type. The plays registry replaces the chain: each play supplies `value`, `act` and `events`.
6. **Two foul paths:** the shooting foul is resolved inline in `takeShot` (about 50 lines) and the rest in `callFoul`. One path, in `possessionFouls`.
7. **The result is a bag of counters** (`result.gambles = (result.gambles || 0) + 1`, helps, rotations, doubles, drivesStopped...). Under the derivable-data rule these come from the events.
8. **A stale comment:** the drive read says "from his passIQ" (line 659); `drive.js` uses onBallIQ. The decided rule is onBallIQ (and it also covers shot choice).
9. **Old-save guards:** `screener.weight === undefined`, `defender.screenNavigation === undefined` ("old saves"). Drop (old saves are refused).
10. **Inline magic numbers:** handler score weights, the 1.5 in the turnover multiplier, three `rng() < 0.5` side picks, free throw counts (3 or 2) in two places.
11. **Brute-force transition assignment:** every transition possession tries all 120 permutations, each with a shot value.
12. **The double team is tied to the low post card** (`getLowPostOption`). Decided: a defensive decision from positions with a trigger, so it also covers a trap on a pick and roll and a switch double.
13. **Cross-engine safety:** `Math.exp` and `Math.sqrt` in the softmax and noise code (6 places) need the rounding rule.

## GAME: `js/match/game.js` (read in full; 748 lines)
Doc links are filled in during the scope intake. New homes are under `js/match3/flow/` (the game flow of the new engine).

### Teams and the court
| ID | Rule | Code | Status |
|---|---|---|---|
| GAME-01 | A game team needs a coach; the first five of the roster start. Each side carries energy, stints, fouls, minutes played, team fouls, shot counts, who is out, who is hurt, game morale, minute boosts, timeouts, coach settings, morale, shaken defenders. | `flow/runGame.js` | carry; one typed state object |
| GAME-02 | The players on the court play with their ratings lowered by tiredness, injury, being shaken and game morale (in that order). | `core/ratings.js` | carry |
| GAME-03 | A defender who was dunked on is shaken for a number of possessions: selected stats drop by a penalty that falls as the possessions pass; mental resilience counters it. | `core/ratings.js`, `data/posterizerConfig.js`, `flow/morale.js` | carry; counted in time units |
| GAME-04 | The matchup (who guards whom) is chosen once per pair of lineups (keyed by lineups, set and the coach's assignments) and stays until someone subs. | `team/matchTeam.js` | carry |
| GAME-05 | Tip-off: each team sends the player with the best tip score (height, wingspan, vertical, offensive rebounding); the higher score plus luck wins; the winner taps the ball to a teammate standing on a tile round the circle (the bring-up man; never the winner himself, a jumper may not catch the ball before a non-jumper has touched it); nobody breaks after the tip, the offence goes straight for its places in the set (the carry and the entry pass). Every overtime starts with a jump ball. Quarters 1 and 4 start with the tip winner, quarters 2 and 3 with the other team. | `flow/runGame.js`, `flow/tipOff.js` | carry |

### The flow of a game
| ID | Rule | Code | Status |
|---|---|---|---|
| GAME-06 | Four quarters of 25 possessions per team, alternating; a period start resets team fouls and the timeouts of the period (unused do not carry over; fewer in the last quarter; overtime has its own). Overtime while tied, up to a maximum, 10 possessions per team. | `flow/runGame.js` | **change**: 2,880 live time units; periods 720 each, overtime 300 |
| GAME-07 | After a foul-out or ejection stop the possession is played again by the same team once the replacement is in (`foulStop`: the loop counter steps back). | `core/clock.js` | **change**: with a clock there is no counter to step back; a restart kind (inbound from the sideline) |
| GAME-08 | What starts the next possession: after a timeout or a period start (Q2 to Q4) an inbound from the sideline; after a made basket from the baseline; after a dead ball or foul stop from the sideline; otherwise live. A turnover nobody stole is a dead ball. | `data/passConfig.js`, `flow/nextStart.js`, `flow/runGame.js` | carry as typed restart kinds (`ended` strings today) |
| GAME-09 | A fast break for the defense after a steal (a chance) or after a defensive rebound (a base chance plus a share per crasher and per leaker times the outlet chance); a keyed roll decides. | `flow/transition.js` | carry |
| GAME-10 | Late in a close game (contested, few possessions left, not tied) the defense switches to the leading or trailing scheme and press. | `flow/schemePicks.js` | carry; "possessions left" becomes time left |
| GAME-11 | Timeouts: before a possession the team with the ball may call first, then the other. The engine's coach values it in points: the rest his five regain against the other five (energies as he sees them, noise from fatigue management), shaken defenders regrouped, the set play on the inbound (more when contested), less the cost of giving up a timeout (falls through the period), plus noise from tactics. A human's request is taken at the next stop. A timeout recovers energy, clears shaken defenders, lets both coaches re-read the scheme, calms morale and shows the human coach's settings screen. | `flow/timeouts.js` | carry; only at dead balls under the time model |
| GAME-12 | At a break (quarter break, halftime, before overtime): energy recovery (halftime more than a quarter break), substitutions, each coach picks a defensive scheme from what the other team did in the period (noise from tactics), the human coach's settings screen. | `flow/schemePicks.js` | carry |

### After each possession (the event loop)
| ID | Rule | Code | Status |
|---|---|---|---|
| GAME-13 | Every event is copied with period, possession, team, running score (the score at that moment) and, for fouls, the player's foul count. | `flow/gameLog.js`, `flow/runGame.js` | carry |
| GAME-14 | The box score counts shots, threes, free throws, assists, rebounds (a defensive rebound belongs to the defense; a picked-off outlet is the defense's turnover and the offense's steal), turnovers, steals and blocks (on the defending side), fouls, possessions played, plus-minus. | `flow/boxScore.js`, `flow/runGame.js` | **change**: one path (today a second one, `getBoxAt`, rebuilds the box from events and snapshots) |
| GAME-15 | Fouls: a personal foul counts for the fouler; a defensive foul also counts as a team foul in this period (an offensive foul does not); level 3 (flagrant) ejects at once; reaching the personal limit puts him out. | `fouls/foulState.js` | carry |
| GAME-16 | Game morale (temporary) moves on events: made shot, made three, assist, posterizing/posterized, blocked/block made, fouled/foul committed, turnover, steal. The table is an if-chain inline in the loop. | `data/gameMoraleConfig.js` | **change**: the table is data |
| GAME-17 | Grievances (for grudges): being posterized, a foul by true level on the victim (not a flop), a teammate's turnover (every other player in the lineup). | `js/season/readers/gameGrievances.js` | carry |
| GAME-18 | An injury event sets the severity; the player leaves only when a physical rating falls below the floor, otherwise the coach judges him with the lower ratings. | `flow/injuryStop.js`, `fouls/injuries.js` | carry |
| GAME-19 | Shot counts per player and per team feed the usage rule (defenses key on high-usage shooters). | rule-gaps.md | dropped (with POS-12) |
| GAME-20 | Shaken counters tick down each possession; a posterizing dunk shakes the defender. | `data/posterizerConfig.js`, `flow/morale.js` | carry; time units |
| GAME-21 | Everyone on the court played the possession: possessions, plus-minus, stint length, minutes; game morale settles; energy updates from the events. | `flow/energy.js` | **change**: minutes become real time; stamina by minutes (#78) |
| GAME-22 | Substitutions after every possession and at breaks: first the foul changes (a fouled-out man leaves, a man in foul trouble sits); then the coach's energy-based changes with his perceived energy (noise from fatigue management) and win chance; late in a close game also the lineup that fits what the team needs; a stubborn or immovable starter sat for foul trouble is annoyed (morale hit). Starters' stints reset; the team is rebuilt (the set fits the new five). | `data/gameMoraleConfig.js`, `flow/coachSubs.js`, `flow/lineups.js` +2 | carry; one place for the four rule files |
| GAME-23 | A tournament minute cap per player is a share of the game in possessions. | `data/coachStageConfig.js`, `flow/coachStages.js` | **change**: a cap in time units |
| GAME-24 | A snapshot after each possession (lineups, energy, scheme, set, timeouts, score, event count) for the replay. | rule-gaps.md | carry |
| GAME-25 | Live control: the human controls one side in lock (one player) or team mode; the game yields the prompts of the possession and the coach prompts (timeout, break, overtime); a changed setting annoys a stubborn or immovable player. | `core/decideDoor.js`, `flow/coachDoor.js` | carry |
| GAME-26 | The result: seed, score, periods, events, box, sides, snapshots, possessions, grievances. | `flow/runGame.js` | carry |

### Findings for the design
1. **Possession counts are used as time in at least eight places** (the minute cap, `possessionsAfter` computed in two functions with the same formula, the timeout horizon, `periodLeft`, `possessionsLeft` for substitutions and fouls, the shaken counters, stints, and `box.possessions` as the minutes proxy). All become seconds left under the time model.
2. **The per-event loop is a hub**: box, fouls, morale (about 60 lines of if-chain), grievances, injuries, shot counts and shaken, all inline in `playPeriod`. The decided "event consumers" idea (redo plan section 7) fits: each is a consumer of the event stream.
3. **`playGame` is a closure of closures**: `askCoach`, `setTimeouts`, `takeSnapshot` and `playPeriod` sit inside it and share about 15 mutable variables (events, score, sides, box, periods...). A typed game state object plus flow functions replaces this.
4. **Two box-score paths** (live `addToBox`, and `getBoxAt` rebuilding from events and snapshots, with minutes taken from snapshot differences). One path from the events.
5. **The restart reason is a string** (`previousEnded`: "made", "deadBall", "foulStop"...) read in one long expression for `inbound`. A typed restart kind.
6. **Game-level rolls are already keyed** (`getSeededRandom(seed, possession, "transition")`, the tip luck, `getSeededNoise` for coach noise). Only the possession's rolls are numbered. Named rolls in match3 extend what this file already does.
7. **`substitute` is a 70-line function** with views and lineups built twice; the substitution rules are spread over `game.js`, `fouls.js`, `coach.js` and `lateLineup.js`.
8. **The `foulStop` replay steps the loop counter back (`i--`)**; with a clock there is no counter.
9. **The prompt payload carries the whole game object** each time (events, box, sides, snapshots); fine by reference, but the contract (what a prompt contains) is implicit.

## MOVE: `defense.js`, `lane.js`, `help.js`, `drive.js` (read in full; 132 + 40 + 127 + 190 lines)
These four files are the old movement and geometry code. In match3 they become one mover (positions for all ten players, roles derived from the ball, the man and the scheme; decided). The rules below are what the mover and the roles must keep.

### Defenders (`defense.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| DEF-01 | Each defender guards one offensive player (his man) and stands at a position in feet; by default he stands on his man's zone point. | `flow/settling.js`, `movers/moverModel.js` | carry; the man's real position, not his zone point |
| DEF-02 | Sag: an off-ball defender whose man stands in a three-point zone with a three-point rating under the scheme's `sagBelow` drops toward the paint (a sag zone per man's zone). | `data/moverConfig.js`, `movers/moverModel.js` | carry |
| DEF-03 | Gap: an off-ball defender stands a few feet from his man toward the rim: feet by the zone distance between his man and the ball, times a threat factor from his man's three-point rating, times the scheme's gap scale, never closer to the rim than a minimum. | `data/moverConfig.js`, `movers/moverModel.js` | carry |
| DEF-04 | A locked defender's call for his man overrides the scheme: "home" (on him, no gap, no sag), "gap" (gap even against a poor shooter), "sag" (drop off even against a good shooter). | `data/moverConfig.js` | carry |
| DEF-05 | A defender moves toward where he should be, a limited distance per action: base feet plus his speed against a reference, never below a minimum; a defender closing out on the man who just got the ball also adds lateral quickness. Defenders move when the ball handler changes (a pass) and after off-ball moves. | `movers/moverSpeed.js` | **change**: speed in feet per second times the time of the action, plus a reaction delay (defender IQ) |
| DEF-06 | How open a man is = the distance from his defender to the man's zone point (0 = on him). | `movers/geometry.js` | **change**: to the man's real position |

### Passing lanes (`lane.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| LANE-01 | The number of defenders in a passing lane is a weighted count: each defender adds `1 - gap / LANE_WIDTH_HEXES` (0 if farther) by his gap in tiles to the line of tiles between the passer's tile and the receiver's (`movers/laneGap.js`). The passer's defender is never counted; the receiver's defender is counted only when he denies the pass (1 Jan 2027: the same for pass difficulty, the defender in the way and vision). | `data/defensePressureConfig.js`, `drive/passing.js` | carry; segment between real positions |

### Help and rotation (`help.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| HELP-01 | The helper on a drive is the off-ball defender nearest to a spot `HELP_AIM_FEET` toward the rim from the handler, within `HELP_MAX_FEET` times the scheme's help reach; he moves a share of his step toward the spot. | `drive/helpChain.js` | carry |
| HELP-02 | A helper makes the right call (help when it is right, stay when it is not) with a chance from his defensiveIQ, clamped. | `drive/helpChain.js` | carry |
| HELP-03 | A helper near the shooter lowers the shot chance: the best of `HELP_CONTEST_MAX` x closeness x a factor from his stat for the shot kind. Only helpers (flagged) count. | `drive/helpChain.js` | carry |
| HELP-04 | The rotation after a help: the defender (not the handler's, not the helper) nearest the helper's open man, within `HELP_ROTATE_MAX_FEET`, closes out a step toward him; the helper takes the rotator's man. | `drive/helpChain.js` | carry |
| HELP-05 | The helping flag lasts until the next pass (the defenders are rebuilt without it). | `drive/helpChain.js` | **change**: derived each decision, not a flag |

### Drive (`drive.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| DRV-01 | A handler can drive only from zones with drive targets (left, center, right zones); a target occupied by a teammate is not a way, except the screener of a pick and roll. | `plays/driveAndKick.js` | carry; assigned spots |
| DRV-02 | The handler reads his defender against the line to the rim: how far ahead and across. A defender standing on his man counts as a step in front. "Beaten" = ahead by no more than a threshold. | `drive/drivePlan.js` | carry |
| DRV-03 | Rating feet: from a post zone (speed, lateral quickness, strength, post control, weight) against the defender's (post defense, strength, weight); from elsewhere ball handling against perimeter defense. | `drive/drivePlan.js` | carry |
| DRV-04 | Lane feet: how clear the lane to a side is (a defender off to one side leaves the other open); then post base plus offset, or beaten base plus extra, or offset x clearness minus block x (1 - clearness); plus rating feet; plus the burst (a race over the step: quickness decides a short step, speed a long one, measured against two average players); minus the recovery of a beaten defender. | `drive/drivePlan.js` | carry |
| DRV-05 | Separation is clamped to the maximum; a stop chance when the feet are negative. | `drive/drivePlan.js` | carry |
| DRV-06 | After a step the handler is at the target zone and his defender stands behind him on the line back by the separation; the handler's earlier separation is gone; the step costs `DRIVE_STEP_COST` actions. | `drive/driveResolve.js` | **change**: cost in time units |
| DRV-07 | The handler sees each lane in turn, best first, with a chance from his onBallIQ; the last lane if he sees none. | `core/decide.js` | carry |
| DRV-08 | A good isolation pushes the defender sideways (the next drive reads the offset); a screen puts the handler's defender behind the handler by the gap, keeping any sideways offset he already has. | `data/isolationConfig.js` | isolation part built: the defender's mover is moved on the floor (`offBalance` sideways or `backOff`), and the next drive and shot read the floor; the screen part is the ball screen |

### Findings for the design
1. **Offense stands on zone points, defenders have x and y.** Every distance mixes the two (`getDistanceFromMan`, the help aim, the lane, the rotator). The mover gives all ten x and y; zone is derived.
2. **The same geometry is written four times:** the unit vector toward the rim in `getAxes` (drive), `getAim` (help), the gap in `getTarget` (defense), and about 30 inline `Math.hypot(a.x - b.x, a.y - b.y)` across the engine. One geometry module.
3. **Defenders are small objects with flags** (`sagging`, `gap`, `helping`, `rotating`) that mean a role; `advanceDefenders` creates new objects and drops some flags. The decided design derives the role at each decision point instead.
4. **Movement is per action, not per second.** A step is `DEFENDER_SPEED_FEET` plus ratings per action, and defenders move only when the ball changes hands or at certain events. With the time model this is feet per second times the time the action takes, with a reaction delay.
5. **Hypotheticals allocate:** every valuation of a drive, help, rotation or pick and roll calls `advanceDefenders`, `applyHelp` or `displaceDefender`, each returning a new array of new objects. This is part of the old engine's cost.
6. **Old-save guards:** `rating(value)` defaults, `weight === undefined` in the post rating. Drop.
7. **Good parts to keep:** the race idea (`getBurstFeet` with `race.js`: quickness for short, speed for long), the gap and sag rules, and the lane weight.
8. **Drive lanes are hard-wired by zone** (`DRIVE_TARGETS`: at most left, center, right). With assigned spots this stays workable; a direction-based drive can be a later improvement and is not needed for the slice.

## REB, ENT, INB, PASS, VIS: `rebound.js`, `entry.js`, `inbound.js`, `passDifficulty.js`, `vision.js` (read in full; 166 + 77 + 73 + 39 + 65 lines)

### Rebounds (`rebound.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| REB-01 | The ball comes down on the hex of one of the men within reach of a ring round the rim (no landing roll); the ring radius depends on the shot kind (two thirds of `REBOUND_LANDING_RADIUS_FEET`). | `rebound/runRebound.js` | **change**: the landing spot is where the man who gets it stands, so the chase for a loose ball is gone. |
| REB-02 | A player's closeness to the ring where the ball comes down: inside his close radius (a base plus terms from height, wingspan and leap) he has it; beyond it his lateral quickness sets how fast it falls over a step zone, and beyond that his speed (exponential decay). | `rebound/boardRating.js` | carry; measured from the ring, with real positions |
| REB-03 | A player's weight = his rebounding rating (stat mixed with size, plus off-ball IQ for an offensive board) to a power, times closeness. Offense weights also get the box-out factor and an offense multiplier; defense weights get the glassCleaner card. | `rebound/boardRating.js` | carry |
| REB-04 | Box-out: the share of an offensive player's weight that is left after his defender boxes him out: how far the defender is ahead (nearer the rim, plus a defensive IQ bonus) over a full-box distance, times a loss that grows with the defender's strength, weight and defensive IQ advantage. | `rebound/boardRating.js` | carry |
| REB-05 | (Decided: the noise comes from defensive IQ, the gamble against defending; off-ball IQ is in the rebound rating, REB-03.) Each offensive player in turn chooses crash or retreat: the putback value he adds (change in the team's board chance times putback points) against the break he allows (times points), plus noise that falls with his IQ, scaled by the coach's crashing setting; a controlled player's call replaces it. A retreater keeps a share of his weight. | `rebound/reboundCalls.js` | carry |
| REB-06 | Each defender in turn chooses box out or leak out, the mirror gamble: the fast break he starts (times the outlet chance, times the coach's pushing setting) against the board he gives up and the outlet risk; same noise rule; a leaker keeps a share of his weight. | `rebound/reboundCalls.js` | carry |
| REB-07 | One draw over the men within `BOARD_ELIGIBLE_FEET` of the ring, by weight (the offense's weights times `REBOUND_OFFENSE_MULTIPLIER`); nobody within reach: the nearest man to the ring. | `rebound/runRebound.js` | **change**: one draw, no side roll and no clamp. |
| REB-08 | The outlet chance of the rebounder = a base plus his passing over a reference, minus a penalty per crasher, clamped. | `rebound/reboundCalls.js`, `rebound/runRebound.js` | carry |

### Getting into the set (`entry.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| ENT-01 | One man carries the ball from half court to the entry-pass position of the first-touch player's zone (a table by zone), or to his own zone if he is the first-touch player. | `flow/entryRoles.js` | carry |
| ENT-02 | Carry turnover = a rate per difficulty (feet x weight plus a penalty for inside zones) times the turnover multiplier, capped at 0.5. | `flow/advance.js` | carry |
| ENT-03 | The entry pass completes by the pass chance for its difficulty (distance, lane defenders including the receiver's, ball pressure) and the worse of the two defenders' passing-lane steal factors. | `flow/advance.js` | carry; one pass-difficulty function |
| ENT-04 | The entry costs clock: carry feet over a carry speed plus the bring-up man's travel to his own slot over a travel speed, never below a minimum number of actions left; an inbound that saves part of the carry shortens it. | `flow/entryRoles.js` | **change**: seconds from the mover |

### Inbound (`inbound.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| INB-01 | The inbound plan: the best ball handler cannot inbound; the inbounder is the best passer less a share of his handling; the two receivers are the best handlers of the rest; the runner for the long pass is the fastest of the rest; the second receiver is the screener. | `flow/inbound.js`, `flow/inboundRoles.js` | carry |
| INB-02 | Options: safe, quick, long, and the screen (a set play, only after a timeout). Turnover chance = press turnover x option scale x passer scale x receiver off-ball IQ scale x lane steal factor, capped at 0.6; gain feet = option gain x (open base + press stretch); value = points per foot and per carry saved, less turnover cost. The inbounder picks by onBallIQ. | `flow/inbound.js` | carry |
| INB-03 | The defense's press level (retreat, ball, deny, full) is the one with the best value for the defense: minus the offense's best option against it, less the energy and foul cost, plus a bonus for the scheme's own level, plus noise from the coach's tactics. | `flow/press.js` | carry |

### Passing (`passDifficulty.js`, `vision.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| PASS-01 | Pass difficulty = the zone distance + the weighted lane defenders + the passer's ball pressure (1 minus his defender's distance over a radius, 0 if far). A label from the difficulty (easy pass ... tight window). | `data/defensePressureConfig.js`, `drive/passing.js` | **change**: distance in feet between real positions |
| VIS-01 | The handler sees a teammate if his pass IQ plus a keyed roll (times the maximum roll bonus) reaches the IQ needed for that distance; for two zones or more the lane defenders raise it. | `plays/vision.js` | carry; distance in feet |
| VIS-02 | The see chance (the analytic mirror: the share of rolls that lift his IQ high enough) is used when valuing options; it agrees with the roll on average. | `plays/vision.js` | carry |

### Findings for the design
1. **The crash and the leak decision are the same gamble written twice** (offense in turn, defense in turn), with the same noise, the same override by a controlled player and the same weight-keeps-a-share rule, differing only in the sides. One function with a side parameter.
2. **Settled: the crash call is right as it is.** The call is a gamble between the offensive board and getting back on defense, so its noise comes from `defensiveIQ` (how well he judges the defensive side). Off-ball IQ belongs to the rebound itself: it is in his offensive rebounding rating (his chance to succeed and how likely he is to get one).
3. **Pass difficulty is computed in three places** (`passDifficulty.js`, the entry pass in `entry.js` with a fixed pressure distance, and inline in `getKickoutValue`-style code in `possession.js`); and the turnover multiplier `(1.5 - ballHandling) x hands x scale` is written in `possession.js` and `entry.js`.
4. **Offense positions are zone points everywhere here** (`zones[context.zoneOf[id]]` for the box-out and the closeness).
5. **Cross-engine safety:** `Math.exp`, `Math.pow`, `Math.cos`, `Math.sin` in the rebound weights and landing point (the rounding rule applies).
6. **Vision already uses a keyed roll** (`getSeededRandom(...seedParts, "vision", passer.id)`): a working example of the named-roll rule.
7. **Old-save guards** in the box-out (`strength !== undefined`, `weight !== undefined`) and `getRating`: drop.
8. **Time is hidden in feet-per-action speeds** (carry speed, travel speed, defender step): the time model turns them into feet per second.

### Prompts and the handler's reading (`prompts.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| PRM-01 | A prompt shows labels only, never the expected value of an option. The answer is the index of the option in `prompt.options`. | `js/log3/promptText.js` | carry |
| PRM-02 | The pick prompt lists the handler's options in engine order, except a drive with more than one lane is one option per lane, sorted left, center, right. Each option carries its engine index (and lane index) so the answer maps back. The lane's likelihood is (1 - stop chance) x (1 - turnover). | `js/log3/promptText.js` | carry (the lane chance comes from the engine, see finding 4) |
| PRM-03 | A timeout option is appended when the team may ask for one; it is taken at the next stop (engine index -1). | rule-gaps.md | carry |
| PRM-04 | Per option the handler sees: shot = label by kind, openness band, likelihood; pass = difficulty label, openness band, likelihood; drive = offset word, likelihood; cards = label, likelihood on the shot scale, the screener. | `js/log3/promptText.js` | carry |
| PRM-05 | Removed 1 Jan 2027 (the gamble prompt went with the gamble). | - | removed |
| PRM-06 | The double prompt: stay with your man, or leave him and double. | `js/log3/promptText.js` | change (the trigger and the offense's reaction are decided in the engine design, question 2) |
| PRM-07 | The coverage prompt for a screen on the ball: play the scheme, drop, hedge, switch, trap. | `js/log3/promptText.js` | carry |
| PRM-08 | The stance prompt for a locked defender off the ball: tight, gap, sag, with the scheme's own marked. | `js/log3/promptText.js` | carry |
| PRM-09 | The crash prompt (crash, get back) and the rebound prompt (box out, leak out). | `js/log3/promptText.js` | carry |
| PRM-10 | The chance of a misread falls with the rating: floor + (value at the reference - floor) x 2^(-(rating - reference) / half), clamped to a floor and a maximum. No rating = the reference. The handler reads with `onBallIQ`, a defender with `defensiveIQ`. | rule-gaps.md | carry (one accessor for the on-ball IQ) |
| PRM-11 | A read word is the true band, or with the misread chance the band next to it (side by a second roll), clamped. Rolls are keyed by the possession's vision seed, "read" or "readSide", actions left and the thing read, so the word stays the same while the call waits. | rule-gaps.md | carry (new key, see finding 2) |
| PRM-12 | The offset read: square when the offset is under a limit, else shaded left or right. A misread turns square into a random side, and a side into square or the other side. | rule-gaps.md | carry |
| PRM-13 | Openness words come from the distance in feet by band; likelihood words from the chance by band per kind (shoot, pass, drive, gamble); the risk word from the cost in points by band. | `js/log3/promptText.js` | carry |

Findings for the design:
1. **The prompts sit on the engine's option objects** (`candidates`, `step.stopChance`, `turnover`), so the words and the rules are tied together. In match3 the engine hands out neutral options (kind, chance, distances) and `read/` turns them into words. One reading layer for the handler and for the defenders.
2. **The read key uses `actionsLeft`.** With the time model that becomes the units left plus a decision counter per possession, so two reads in one possession never share a key by accident. The coach and the handler see the units left (buzzer rule).
3. **The lane's chance is computed in the prompt** (1 - stop chance) x (1 - turnover), a second copy of the drive formula. The engine supplies it once.
4. **Four near-copies of one read** (`readOpenness`, `readOffset`, `readWord`, `readLikelihood`). One `readBand` with the offset as the only special case (three states).
5. **The timeout option puts a sentence in the likelihood field** ("taken at the next stop"). A separate field.
6. **The labels are strings in the code** (`SHOT_LABELS`, the prompt labels, "Shaded left"). Move to a labels data file; this also makes a later translation one file.
7. **Cross-engine safety:** `Math.pow` in the read error. It is compared to a roll, so only an edge case differs; the rounding rule applies.
8. **Dead code:** the `zones` import is unused, and the pass difficulty label takes zones (positions in match3).

### Energy and fatigue (`stamina.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| STA-01 | Stamina factor = 1 at the reference rating, rising per rating point, clamped; times a weight factor (a heavier body tires faster), clamped. | `flow/energy.js` | carry |
| STA-02 | Drain = work x (1 + the stopper card's drain effect) / factor. Recovery = amount x factor. | `flow/energy.js` | carry |
| STA-03 | A tired player (energy under the fatigue start): every rating except stamina falls by max loss x tiredness x a share by aging type x his resilience (mental resilience for IQ ratings, physical for the rest), floor at the minimum rating. Returned as a copy of the player. | `core/ratings.js` | change (see finding 1) |
| STA-04 | Everybody starts a game at 100. | `flow/energy.js` | carry |
| STA-05 | After each possession the ten on the court lose a base drain plus the cost of what happened: a hard foul tires the fouled man, pressers on an inbound pay, each action costs the actor, the defender and the partner (screener or cutter), a shot costs more by kind. The bench recovers a fixed amount. | `flow/energy.js` | change (per live unit, see finding 2) |
| STA-06 | A break gives everybody a recovery. | `flow/energy.js` | carry |

### The coach (`coach.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| CCH-01 | Seeded noise: the sum of three keyed numbers, centered, times 2 x sd (roughly normal). | `flow/coachDoor.js`, `flow/coachSubs.js` | carry (named roll) |
| CCH-02 | The coach's error on a player's energy shrinks with Fatigue management; his error on the opponent shrinks with Tactics. Both with a floor. | `flow/coachSubs.js` | carry |
| CCH-03 | Substitutions by points per possession. A player is worth his strength at the energy he will have halfway through a horizon, times points per strength times a leverage scale, plus a minute boost, minus a rest cost for the stars. Leverage = 4 x win chance x (1 - win chance): a close game values strength, a decided game rests the stars (more with good Fatigue management). A man on court for a minimum stint is replaced by the bench player with the best gain after a position penalty and a change cost; one change per player. | `flow/coachSubs.js` | change (horizon in units, see finding 2) |
| CCH-04 | The defensive scheme for the next period, from what the opponent did: many threes = tight, many rim shots or drives = packed, post shots or post-ups = trap, many pick and rolls = drop (strong rim protection of the bigs), switch (quick feet), else hedge; too little to go on keeps the current one. The coach's read of the opponent has Tactics noise. | `flow/schemePicks.js` | carry |
| CCH-05 | The late lineup: close to the end of a contested game, a team that needs threes values the three-point shot, a leading team values safe hands (handling, passing, perimeter defense); fit = strength weight + that, with Tactics noise; a bench man replaces a floor man when his fit is higher by a margin. | `data/coachStageConfig.js`, `flow/coachStages.js` | carry |

### Win chance (`winChance.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| WIN-01 | The chance the team with the ball wins = a normal curve of the lead over (sd per possession x square root of the possessions left). With none left, the lead decides (a tie is half). | `rules/winChance.js` | change (units left, see finding 3) |
| WIN-02 | A utility: what the points of a possession are worth, as the change in win chance over the change at a reference, in points. None early in the game or when the game is decided (slope under a minimum). Used by the options valuation and the late lineup. | `rules/winChance.js` | carry |
| WIN-03 | A game is contested if a utility exists. | `rules/winChance.js` | carry |

### Fouls and the coach (`fouls.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| FOUL-01 | A player is out if he has the personal-foul limit, is marked out (injury, ejected) or has used his capped possessions. | `data/coachStageConfig.js`, `flow/coachStages.js`, `flow/substitutions.js` +1 | change (cap in units) |
| FOUL-02 | The foul risk: a foul rate from his fouls and time played with a prior; the coach sees it with Tactics noise; the risk = the chance he reaches the limit in the rest of the game (Poisson) x half the possessions he would then miss. The coach sits him when the risk is above the cost of sitting. | `data/coachStageConfig.js`, `flow/coachStages.js`, `fouls/foulState.js` | change (units) |
| FOUL-03 | The forced changes: the fouled out and those in trouble leave first; the replacement is not out, not in trouble, not already used, with enough energy unless forced; same position first, then the strongest. The change records why (injury, ejected, capped, foul out, foul trouble). | `flow/substitutions.js` | carry (reasons as ids) |

### Foul calls (`foulCalls.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| CALL-01 | Contact scale = proneness x a range by the skills of the cause x the ball hawk's reach-foul multiplier. | `fouls/contact.js` | carry |
| CALL-02 | The chance the referee misses a contact = a base plus a slope on (the player's skill for the cause minus the crew's IQ), scaled by strictness, clamped. | `fouls/refereeCalls.js` | carry |
| CALL-03 | The level of a foul by roughness: ordinary, hard, flagrant, ejection (three rolls). | `fouls/refereeCalls.js` | carry |
| CALL-04 | An injury from a foul: by level, stamina (tired or low-stamina men are hurt more) and physical resilience; severe or minor. | `fouls/injuries.js` | carry |
| CALL-05 | A hurt player: athletic ratings lower for the rest of the game by severity, less with resilience. | `core/ratings.js` | change (finding 1) |
| CALL-06 | The crew: three referees picked by the seed with a small number sequence; their average ruleIQ, positionIQ, strictness. No referees = a usual crew. | `fouls/refereeCalls.js` | carry (keyed pick) |
| CALL-07 | Draw scale = a range by foul drawing, times a bonus for the foul-magnet loadout. | `fouls/contact.js` | carry |
| CALL-08 | A flop: only for listed shot kinds; chance by flopping; the referee is fooled by flopping against his IQ, clamped. | `fouls/refereeCalls.js` | carry |
| CALL-09 | The judged level: a hard foul can look lighter, by the defender's skill against the referee's IQ. Returns the judged and the true level. | `fouls/refereeCalls.js` | carry |
| CALL-10 | Is a foul called under the foul floor setting (incidental causes are not called at floor 1; at higher floors by judged level). | `data/rulesDefaults.js`, `fouls/refereeCalls.js` | carry |

Findings for the design:
1. **Two copies of "the player with lowered ratings"** (tired, hurt) made per call (`{ ...player }` plus a loop over every attribute). One `ratings/effective` layer: effective ratings = base x fatigue x injury, computed when energy or injury changes and cached on the player's game state. Also the plug-in point for the later attributes (balance, motor).
2. **Energy, minutes and the horizon are counted in possessions** (drain per possession, stint of 12 possessions, horizon of 26, played, foul risk). In match3 energy drains per live unit on the court plus the action costs. Stints, horizon, cap and foul risk are in units. This is #78.
3. **The win chance is a function of "possessions after"**, which game.js computes from the fixed 25 per quarter. With the time model it takes units left and the sd per unit (or the average units per possession as a bridge).
4. **Defaults for missing values are written inline about 30 times** (`=== undefined ? 50`, 55, 40, 60 for stamina, referee, flopping). The old-save guards go; there is one default per stat in `playerConfig.js` only for generated rosters that lack a stat.
5. **The usual referee `{ 55, 55, 50 }` is written three times.** One constant.
6. **The substitution order is spread over four files** (fouls, subs, late lineup, win chance) and `substitute` in game.js stitches them with `moved` sets and copied views. One `coach/subs` with a staged pipeline: forced, then value, then late, each seeing the lineup of the stage before.
7. **Substitutions are checked after every possession,** also after live-ball changes (a defensive rebound). **Decided: match3 substitutes at stops only,** and the timeout value gets a sub-window term (see `questions.md`).
8. **The coach's read of a player's energy** uses a keyed noise per possession, so the same player's energy reads differently every possession. That is intended (his idea of it flickers); the key becomes the decision counter.
9. **Cross-engine safety:** `Math.exp` in the normal curve and the Poisson term; the rounding rule applies.

### Morale, form and coach settings (`morale.js`, `form.js`, `coachSettings.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| MOR-01 | Every rating but stamina moves by a factor: 1 + general morale (saved, -1 to 1) x its max effect + game morale (over its limit) x its max effect. A bad game morale is softened by mental resilience. No change under a tiny factor. Returned as a copy. | `core/ratings.js` | change (finding 1) |
| MOR-02 | A bad moment moves a player's game morale less with high mental resilience, more with low; clamped to the limit. | `data/gameMoraleConfig.js` | carry |
| MOR-03 | An event moves the game morale of the people in it by a table: a move for himself and a share for his teammates on the court (made, posterized, steal, block, turnover and so on). | `data/gameMoraleConfig.js` | carry |
| MOR-04 | Game morale settles toward 0 by a share each possession; a timeout calms the team by a share that grows with the coach's skill. | `data/gameMoraleConfig.js` | change (per unit of time, finding 2) |
| FRM-01 | Plays per event: who did something good or bad (drawn foul, block, assist, made or missed shot, steal, turnover, rebound, drive beaten or stopped, separation gained or given, screen set, failed gamble). | rule-gaps.md | carry |
| FRM-02 | Form per player, worked out from the events up to a point: decays per possession; a streak in one direction multiplies up to a maximum; a switch of direction cuts the opposite form; bad plays weigh by mental resilience. It never touches the odds. | rule-gaps.md | carry (view only) |
| FRM-03 | The heat level (-2..2) from form bands; the expression from: fouled out or annoyed (frustrated), then the last play a few possessions back, then gassed, then hot or cold. The coach's expression: frustrated after his player fouls out, intense after his timeout. | rule-gaps.md | carry |
| SET-01 | The coach's step (-2..2) per player for drift, screening, shooting is limited by his coachability (a max nudge), added to the player's own level (0..4), and maps to a value scale. Shooting steps add points to the value of his own shots, scaled by coachability. | `flow/settingsStep.js`, `plays/pickPlay.js` | carry |
| SET-02 | A stubborn or immovable player is annoyed by any nonzero step. The screen's settings are cleaned to known players and steps. | `flow/settingsStep.js` | carry |

### Matchups and sets (`matchupChoice.js`, `setAssignment.js`, `shapes.js`, `matchTeam.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| MAT-01 | A defender's read of a matchup's value is off by noise that shrinks with defensive IQ; the same noise shape (sum of three rolls) is used in the gamble. | `rules/matchupChoice.js` | carry (one noise function, finding 3) |
| MAT-02 | The switch threshold = a base times the coach's switching level. The chance the defense switches = the chance that the gain they see is over the threshold (normal curve). | `rules/matchupChoice.js` | carry |
| MAT-03 | The best assignment of defenders to runners: the usual matchup (identity) changes only if another assignment is better by more than the threshold; the coach's fixed pairs stay. Search over all permutations. | `rules/matchupChoice.js` | carry |
| MAT-04 | When the teams meet: defenders are matched to attackers by position, minimum total distance in position order (brute force over 120 permutations). | `team/matchTeam.js` | change (one assignment function for both, finding 4) |
| SETA-01 | A player's fit in a set slot = points for his position rank + points per playtype in his loadout + (for a three-point slot) points per rating over a baseline. | `team/setAssignment.js` | carry |
| SETA-02 | The best assignment of players to slots tries every way (95,040 for 12 players). The fit is 0..100 against the maximum possible. The sets are ranked by fit; a player can be swapped into a slot. | `team/setAssignment.js` | carry |
| SETA-03 | The team on the court takes the best-fitting set unless one is given; its zone per player is the slot's zone. | `team/setAssignment.js` | change (zone becomes the assigned spot, decided option C) |
| SHP-01 | All shapes: every way to pick 5 starting zones, mirrors counted once; grouped by family (three-point, mid, inside counts); a display direction. | `js/sets/shapes.js` | carry (it is a design tool, not a match rule) |

### Defensive cards and the gamble (`defCards.js`, `gamble.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| DCD-01 | A defensive card's strength = the weighted fit of its stats, from 0 at 40 to 1 at 90; none without the card. Cards give an effect scaled by strength, and feet nearer to a shooter (closeout artist, stopper) by kind. | `core/defenseCards.js`, `plays/shotOdds.js` | carry |
| GMB-01 | Removed 1 Jan 2027 (the steal gamble). The two steal stats live on: hands (On-ball steal) in the ball lost on a dribble, passingLanes (Interception) in what a defender does to a pass through his lane. | `drive/ballLoss.js`, `drive/passSkill.js` | removed |
| GMB-02 | Removed 1 Jan 2027 (a failed gamble left him out of position). | - | removed |
| GMB-03 | Removed 1 Jan 2027 (the decision to gamble). | - | removed |

### The log (`log.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| LOG-01 | One line of text per event, from a switch over 30 event types, with names, zone words and optional quality words ("Wide open, 41%."). | `js/log3/lineTable.js` | change (a table per event type, finding 5) |
| LOG-02 | What a missed gamble cost (the handler's half step, the open man) is hidden for the team that is not the gambler's while a human plays. | rule-gaps.md | carry |

Findings for the design:
1. **Four layers of "the player with lowered ratings" in a chain** (`getTiredTeam`: morale(shaken(hurt(tired(player))))), each a copy of the player with a loop over every attribute, rebuilt for the whole team at every possession. One `ratings/effective`: base x fatigue x injury x shaken x morale, as one factor per attribute group, updated when one of the four changes.
2. **Morale settles per possession** (x0.96). It becomes per unit of time (a possession is about 14 units).
3. **Three copies of the normal noise** (sum of three rolls): `getSeededNoise` (keyed), `sampleNoise` (from a stream), and the normal curve twice (`winChance`, `matchupChoice`). One `read/noise` module and one `normalCdf`.
4. **Defender matching is brute force twice** (120 permutations in `matchDefenders`, an assignment search in `chooseAssignment`). One assignment function with a cost table.
5. **The log is a 200-line switch.** A table of one function per event type, with the names and zone words from the labels file. The hidden-cost rule becomes a flag on the event, not an argument.
6. **Form is a view and is rebuilt from the whole event list at each call** (`getFormAt` loops events 0..n, called per frame in `gameView.js`). Keep it a view, make it incremental. It uses a module-level resilience lookup set from the page (`setFormResilience`): pass it in.
7. **Form and game morale react to the same plays with two separate tables.** Morale moves ratings; form only the faces. **Decided: one event table feeds both;** morale moves ratings, form stays view-only (see `questions.md`).
8. **`setAssignment` and `matchTeam` build the zone per player.** With option C (each offensive player has an assigned spot) the set gives a spot, and the mover takes him there.
9. **Old-save guards** (`defLoadout === undefined`, `weight === undefined`, `getStatValue(...) === undefined ? 50`): drop.

### Race, random numbers, zone distance, session, court phase, diagram (`race.js`, `seededRandom.js`, `zoneMap.js`, `gameSession.js`, `courtPhase.js`, `setDiagram.js`)
| ID | Rule | Code | Status |
|---|---|---|---|
| RACE-01 | Top speed in feet per second = a base plus a slope on the speed rating over a reference. | `movers/moverSpeed.js` | carry |
| RACE-02 | The seconds to run a distance from a standing start: an acceleration time (shorter with lateral quickness) times the square root of the share of the acceleration distance covered, plus the rest at top speed; a change of direction adds a turn time (shorter with quickness). | `movers/moverSpeed.js` | change (finding 1) |
| RNG-01 | A seeded number in [0, 1) depends only on its parts: the parts are joined with " | `getSeededRandom`, `hashText` | `core/rolls.js` | change (named rolls, decided) |
| ZM-01 | A distance between two zones is the feet between their points, turned into 0..4 by cutoffs, with a few manual overrides. Built once into a table. | `plays/vision.js` | change (cutoffs carry; the zone table goes, positions in) |
| SES-01 | A human game is the generator plus the list of answers; undo replays the whole game from the start with one answer fewer. No state is copied. | `flow/humanGame.js` | carry |
| CPH-01 | The way into the set is drawn from the engine's calculation without random numbers: the transition race, the carry, the entry pass. The old defense is the new offense and stands where it stood, seen from the other basket (x to -x, y to length - y). The inbounder stands behind the baseline; in the set play the screener goes to the receiver's defender plus 1.5 ft. | `flow/transition.js` | retire |
| SDG-01 | SVG helpers (an element builder, a picture-y), the half and full court lines, a set diagram with a dot per zone. | `js/view/diagram.js` | move (finding 4) |

Findings for the design:
1. **`race.js` already counts time in seconds** with a closed-form acceleration (distance as the square root of time). It is the seed of the mover's kinematics: the mover integrates a velocity (acceleration is a decided stat) and uses this formula as the check that a free run gives the same time.
2. **The random number is a string join and a hash on every roll** (43 calls per possession, plus the game-level ones). It is the hot path of a 1.08 games per second engine. The named roll keeps the same value; the hash can be done once per (seed, possession, name) and the actor mixed in. Measure in `matchProfile` before changing; any change of the hash changes every outcome (new fingerprint, expected at cutover).
3. **`zoneMap.js` is zone-first** (distance between two zones). With positions the distance is two points, and the zone is derived (`zoneOf`). Pass difficulty, vision and the lane code read feet.
4. **`setDiagram.js` is DOM code in `js/match/`** and is imported by `js/court/` and two pages. It belongs in a view folder, so that `js/match3/` imports nothing from the DOM.
5. **`courtPhase.js` is presentation inside the rules** (seven `flushFrames` calls and the coordinate flip with the `+ 5.25` constant in `possession.js`). Retired when the position model replaces the frames.
6. **Session undo replays the whole game.** Near the end of a game it costs a full game's time (about a second at the current speed). Fine for now; recorded fixtures give cheap checkpoints later if it hurts.
