# Match3 calibration (built)

What the engine's numbers are and why. Every value is a named constant in a config file (the file is named per line). The checks that guard the rules are in `tools/quickCheck.mjs` (its list of checks); the log of each step is in `docs/planned/rewrite-status.md` (the calibration entries). The NBA figures used are in `docs/planned/nba-check.md` ("Checked against the engine").

## Principles
- **Every style is viable.** The mix of shot kinds (rim, mid, three, post) is not tuned to the NBA's mix; the NBA is a check, not a target. Post shots are 8.6 a team in the engine against about 3 post-up possessions in the NBA (an estimate), and stay.
- **Do not tune toward the old engine's profile** and not toward any target that is not agreed. Tuning acts on causes (a rating base, a foul chance), not on shares.
- **The shot chance feeds the option values.** Changing a level moves the shot mix and with it the points; this coupling is why level changes loop, so they are made in small steps with the profile (`node tools/matchProfile3.mjs --games 24`, about 46 s) after each batch.
- **Quality first, simulations decide.** A basketball claim is a hypothesis until measured.

## Shot chance (`data/match/outcomeConfig.js`, `js/match3/plays/shotOdds.js`)
The chance = base by rating (`shotChanceRange`, from the minimum to the maximum rating) + open bonus or contest penalty + level offsets + defender terms + cards + after-screen and lob bonuses + the three-point zone offset; kept between 0.05 and 0.95.

| Constant | Was | Now | Why |
|---|---|---|---|
| `shotChanceRange.three` | 0.25 / 0.54 | 0.23 / 0.52 | three-point level toward the NBA bands (option A, 13:04); the cut was −0.05, then +0.04 and −0.01 |
| `shotChanceRange.mid` | 0.32 / 0.58 | 0.37 / 0.63 | raised with the three (points had fallen to 93) |
| `shotChanceRange.rim` | 0.42 / 0.80 | 0.47 / 0.85 | half of the first +0.10 step (which made the rim 69% of the shots) |
| `shotChanceRange.post` | 0.40 / 0.68 | 0.46 / 0.74 | +0.06 |
| `OPEN_BONUS.three` | 0.04 | 0.01 | with the lower three level |
| `THREE_ZONE_OFFSET` | none | corner 0, wings −0.01, top −0.01 | NBA order corner > wing > top; offsets only, the base unchanged |
| `passiveBonuses.cornerSpecialist.bonus` | 0.04 | 0.02 | the corner is already the easiest three |

Blocks are left as they are (about 14.6% of rim shots, NBA level per shot).

## Pace
Since 2 Jan 2027 the clock is in tenths of a second and a pass costs the time it takes: `PASS_RELEASE_UNITS` 3 (0.3 s) plus the ball's flight over the distance at `BALL_FEET_PER_SECOND` 45 (`data/match3/passConfig.js`), rounded up to a tenth; `SHORT_PASS_UNITS` and `PASS_UNITS` are gone (the older text is in `docs/planned/rewrite-log.md`). `getPassUnits(from, to)` in `js/match3/drive/passing.js` is still the one place that prices a pass: the clock, the ball's flight seconds, the pass option's cost (`plays/pass.js`), the closeout and interception.

## Fouls and free throws
| Constant | Was | Now | Why |
|---|---|---|---|
| `FREE_THROW_CHANCE` (`outcomeConfig.js`) | 0.55 / 0.92 | 0.61 / 0.95 | league free-throw % about 77 (the engine was 76.7 after) |
| `FOULED_SHOT_MAKE_FACTOR` (`data/match3/shootingFoulConfig.js`) | none | 0.45 | the foul is rolled before the shot; a fouled shot goes in 0.45 as often (and-ones were 63% of shooting fouls, the NBA's 28.2%, now 27%) |
| `SHOOTING_FOUL_CHANCE` (rim 0.20, post 0.17, mid 0.06, three 0.03) | | unchanged | left as it is |
| `SPOT_FOUL_CHANCE.handCheck` (`data/match3/playFoulConfig.js`) | none | 0.03 | new: the defender on the ball hand-checks or reaches after a drive, isolation, low post or high post (cause "reach") |
| `SPOT_FOUL_CHANCE.offBallHold` | none | 0.01 | new: the defender chasing a cutter or a man off a screen holds or bumps him (new cause "hold", skills lateralQuickness and defensiveIQ, `data/match/foulHardnessConfig.js`) |

A fouled shot that misses is no field-goal attempt in the box (`flow/boxScore.js`, the NBA rule). The split of fouls by type was not found by search, so only the total is matched to the NBA.

## Passes and turnovers
| Constant | Was | Now |
|---|---|---|
| `PASS_BASE_FAIL` (`data/match3/driveAndKickConfig.js`) | 0.015 | 0.012 (0.008 first, raised with the rating spread); removed 1 Jan 2027 (see below the table) |
| `PASS_FAIL_PER_RATING` | 0.0006 | 0.0003 (the pick-up check needs a spread by rating) |
| `LANE_FAIL_PER_DEFENDER`, `BALL_PRESSURE_FAIL` (`data/match3/defensePressureConfig.js`) | 0.03 each (0.015 on the way) | 0.008 each; 1 Jan 2027: the lane alone, 0.0325 (see below the table) |
| `PICKED_UP_PASS_FAIL` (`data/match3/passConfig.js`) | 0.06 | 0.03 |
| `BAD_PASS_HIT_AT_LINE` | 0.8 | 1.0 (a bad pass with a defender in the way is picked off, so fewer go out of bounds: 1.4 a team, NBA about 1.6) |

1 Jan 2027 (Ola, "lane cost higher and reduce/remove the other ones"): the only thing that makes a pass go bad is now the defenders in the lane, in tiles (`movers/laneGap.js`): `LANE_FAIL_PER_DEFENDER` 0.0325 on the line, falling to 0 three tiles from it. `PASS_BASE_FAIL`, `BALL_PRESSURE_*` and the length term (`DISTANCE_*`) are gone; the passer's own man close to him counts as a lane defender. The average chance a thrown pass goes bad held at about 3.5% (six seeded games: 3.46% before, 3.19% at lane 0.03, so 0.0325 is set by ratio and not run).
| `MAX_STEAL_CHANCE` (lane gamble) | 0.07 | 0.04 |
| `LOB_STEAL_FACTOR` | 0.4 | 0.2 |
| `DRIVE_TURNOVER_BASE` (`driveAndKickConfig.js`) | none | 0.04: a drive can lose the ball, by his ball handling and the defender's hands, like the other dribbling actions (`drive/ballLoss.js`; lost-ball turnovers 2.4 a team, NBA 2.7) |

## Where it stands (24 games, per team; NBA in brackets; FT% is from the 16:55 run)
Points 103.8 (about 118); possessions about 103 (99 to 100); field-goal attempts 74.9 (about 89); FG% .501; three-point share .331 (about .42); 3P% .403 (.36); free-throw attempts 24.9 (about 22); FT% 76.7 (about 77); turnovers 14.4 (about 14.5); steals 9.2 (about 7.5); assists 24.9; fouls 20.4 (about 20; teams run from 18.3 to 22); left as it is. Open gaps: points and attempts, three-point share, three-point %, steals; the engine has no travelling.

## Engine fixes found on the way (each with a built scenario in the quick check)
- A drive that, planned again after a missed gamble, no longer fits the shot clock is not played: the handler picks up the ball and picks again from his shot and his passes (`drive/driveResolve.js`). A possession had run 25 units on a 24 clock.
- A step-back from the very edge of a zone no longer steps out of it (`plays/stepback.js getEndPoints`; scenario `step-back: a handler at the very edge`).

## Checks loosened on purpose
- `help: shooter gravity`: poor-shooter higher in at least 10% of cases and at least three times as often as the other way round (a rotation cover that closes out better than the man's own defender makes help more attractive when the man is elite).
- `bring-up: a defender far from his man`: the bound is the deepest designed stance (21.8 ft), not 13 ft.
- After the passer cards changed the loadouts: `help: shooter gravity` now "at least twice as often" (37 against 13 of 111); `hand-check` runs 1000 possessions in the quick run and allows 15% of drives, isolations and post-ups without a reach foul (kick-out drives are the cases); `bring-up` looks at up to 150 bring-ups and needs 100 (it found the bring-up man's defender standing at the man's zone, fixed in `flow/advance.js`).

## Passing
- The passer's rating scales the whole pass failure chance (`PASS_FAIL_SCALE_PER_RATING` 0.02, limits 0.3 and 1.7) and the lane-steal chance (`drive/passSkill.js`). +10 passing on a whole team about +2.5 points a game, -10 about -3.7 (200 games).
- Cards `dimer` and `transitionPasser`: +.03 on the caught shot of the man who caught the card holder's pass (`plays/shotOdds.js getPasserBonus`).
- A step-back's shot kind is taken where the step ends (a step back over the arc is a three); the check accepts a point within 0.05 ft of the edge.
- `tools/quickCheck.mjs` runs the court3 checks only when a file they read changed (ball, dunk or view changes skip `humanGameCheck` and `game3PageCheck`); the human game, crew, reader and ring-visual checks play short games (`quarterUnits` 240).
