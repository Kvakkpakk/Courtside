# Match3 calibration (built, 30 Dec 2026, Ola)

What the engine's numbers are and why. Every value is a named constant in a config file (the file is named per line). The checks that guard the rules are in `tools/match3Check.mjs`; the log of each step is in `docs/planned/rewrite-status.md` (entries of 30 Dec). The NBA figures used are in `docs/planned/nba-check.md` ("Checked against the engine, 30 Dec").

## Principles (Ola)
- **Every style is viable.** The mix of shot kinds (rim, mid, three, post) is not tuned to the NBA's mix; the NBA is a check, not a target. Post shots are 8.6 a team in the engine against about 3 post-up possessions in the NBA (an estimate), and stay.
- **Do not tune toward the old engine's profile** and not toward any target Ola has not agreed. Tuning acts on causes (a rating base, a foul chance), not on shares.
- **The shot chance feeds the option values.** Changing a level moves the shot mix and with it the points; this coupling is why level changes loop, so they are made in small steps with the profile (`node tools/matchProfile3.mjs --games 24`, about 46 s) after each batch.
- **Quality first, simulations decide.** A basketball claim is a hypothesis until measured.

## Shot chance (`data/match/outcomeConfig.js`, `js/match3/plays/shotOdds.js`)
The chance = base by rating (`shotChanceRange`, from the minimum to the maximum rating) + open bonus or contest penalty + level offsets + defender terms + cards + after-screen and lob bonuses + the three-point zone offset; kept between 0.05 and 0.95.

| Constant | Was | Now | Why |
|---|---|---|---|
| `shotChanceRange.three` | 0.25 / 0.54 | 0.23 / 0.52 | three-point level toward the NBA bands (option A, 13:04); the cut was −0.05, then +0.04 and −0.01 |
| `shotChanceRange.mid` | 0.32 / 0.58 | 0.37 / 0.63 | raised with the three (points had fallen to 93) |
| `shotChanceRange.rim` | 0.42 / 0.80 | 0.47 / 0.85 | half of the first +0.10 step (which made the rim 69% of the shots) |
| `shotChanceRange.post` | 0.40 / 0.68 | 0.46 / 0.74 | +0.06 (Ola) |
| `OPEN_BONUS.three` | 0.04 | 0.01 | with the lower three level |
| `THREE_ZONE_OFFSET` | none | corner 0, wings −0.01, top −0.01 | NBA order corner > wing > top; offsets only, the base unchanged (Ola) |
| `passiveBonuses.cornerSpecialist.bonus` | 0.04 | 0.02 | the corner is already the easiest three |

Blocks are left as they are (about 14.6% of rim shots, NBA level per shot; Ola: "Block is fine").

## Pace (30 Dec, Ola: B from `docs/planned/questions.md`)
A pass inside a zone or to a neighbouring zone (`OFF_BALL_NEIGHBOURS`, `data/match/offBallConfig.js`) costs `SHORT_PASS_UNITS` 1 s (`data/match3/timeConfig.js`); other passes stay at `PASS_UNITS` 2 s. `getPassUnits(from, to)` in `js/match3/drive/passing.js` is the one place that prices a pass: the clock, the ball's flight seconds, the pass option's cost (`plays/pass.js`), the closeout and intercept minimum seconds and the lane gamble's lunge (`pass.units`). The kick-out of a drive, the carry loss and the transition spot value still use `PASS_UNITS` (no pass is known there). Effect (24 games, per team, before then after; the numbers of the first mirroring run of 30 Dec 18:25 are in `rewrite-status.md`, points 110.6 and 3P% .372 after it): points 103.8 -> 117.8 (NBA about 118), FGA 74.9 -> 85.2 (about 89), possessions a game 207 -> 231, mean sequence 13.9 -> 12.5 s, assists 24.9 -> 28.5, turnovers 14.4 -> 15.6, fouls 20.4 -> 21.6, steals 9.2 -> 10.3, FTA 24.9 -> 25.9, FG% .501 -> .508, three share .331 -> .342, 3P% .403 -> .417. Possessions counted the NBA way (sequences less offensive rebounds, kept balls and period ends): about 90 a team before, about 101 after; NBA about 99 to 100 (`docs/planned/nba-check.md`). Not tuned further.

## Fouls and free throws
| Constant | Was | Now | Why |
|---|---|---|---|
| `FREE_THROW_CHANCE` (`outcomeConfig.js`) | 0.55 / 0.92 | 0.61 / 0.95 | league free-throw % about 77 (the engine was 76.7 after) |
| `FOULED_SHOT_MAKE_FACTOR` (`data/match3/shootingFoulConfig.js`) | none | 0.45 | the foul is rolled before the shot; a fouled shot goes in 0.45 as often (and-ones were 63% of shooting fouls, the NBA's 28.2%, now 27%) |
| `SHOOTING_FOUL_CHANCE` (rim 0.20, post 0.17, mid 0.06, three 0.03) | | unchanged | Ola: "Leave it" |
| `SPOT_FOUL_CHANCE.handCheck` (`data/match3/playFoulConfig.js`) | none | 0.03 | new: the defender on the ball hand-checks or reaches after a drive, isolation, low post or high post (cause "reach") |
| `SPOT_FOUL_CHANCE.offBallHold` | none | 0.01 | new: the defender chasing a cutter or a man off a screen holds or bumps him (new cause "hold", skills lateralQuickness and defensiveIQ, `data/match/foulHardnessConfig.js`) |

A fouled shot that misses is no field-goal attempt in the box (`flow/boxScore.js`, the NBA rule). The split of fouls by type was not found by search, so only the total is matched to the NBA.

## Passes and turnovers
| Constant | Was | Now |
|---|---|---|
| `PASS_BASE_FAIL` (`data/match3/driveAndKickConfig.js`) | 0.015 | 0.012 (0.008 first, raised with the rating spread) |
| `PASS_FAIL_PER_RATING` | 0.0006 | 0.0003 (the pick-up check needs a spread by rating) |
| `LANE_FAIL_PER_DEFENDER`, `BALL_PRESSURE_FAIL` (`data/match3/defensePressureConfig.js`) | 0.03 each (0.015 on the way) | 0.008 each |
| `PICKED_UP_PASS_FAIL` (`data/match3/passConfig.js`) | 0.06 | 0.03 |
| `BAD_PASS_HIT_AT_LINE` | 0.8 | 1.0 (a bad pass with a defender in the way is picked off, so fewer go out of bounds: 1.4 a team, NBA about 1.6) |
| `MAX_STEAL_CHANCE` (lane gamble) | 0.07 | 0.04 |
| `LOB_STEAL_FACTOR` | 0.4 | 0.2 |
| `DRIVE_TURNOVER_BASE` (`driveAndKickConfig.js`) | none | 0.04: a drive can lose the ball, by his ball handling and the defender's hands, like the other dribbling actions (`drive/ballLoss.js`; lost-ball turnovers 2.4 a team, NBA 2.7) |

## Where it stands (24 games, per team; NBA in brackets; FT% is from the 16:55 run)
Points 103.8 (about 118); possessions about 103 (99 to 100); field-goal attempts 74.9 (about 89); FG% .501; three-point share .331 (about .42); 3P% .403 (.36); free-throw attempts 24.9 (about 22); FT% 76.7 (about 77); turnovers 14.4 (about 14.5); steals 9.2 (about 7.5); assists 24.9; fouls 20.4 (about 20; teams run from 18.3 to 22); Ola, 16:59: "I think we're good where we are". Open gaps: points and attempts, three-point share, three-point %, steals; the engine has no travelling.

## Engine fixes found on the way (each with a built scenario in the quick check)
- A drive that, planned again after a missed gamble, no longer fits the shot clock is not played: the handler picks up the ball and picks again from his shot and his passes (`drive/driveResolve.js`; scenario `drive and clock`). A possession had run 25 units on a 24 clock.
- A step-back from the very edge of a zone no longer steps out of it (`plays/stepback.js getEndPoints`; scenario `step-back: a handler at the very edge`).

## Checks loosened on purpose (Ola, 15:08: "keep them loose")
- `help: shooter gravity`: poor-shooter higher in at least 10% of cases and at least three times as often as the other way round (a rotation cover that closes out better than the man's own defender makes help more attractive when the man is elite).
- `bring-up: a defender far from his man`: the bound is the deepest designed stance (21.8 ft), not 13 ft.
