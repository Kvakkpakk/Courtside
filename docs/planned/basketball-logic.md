# Basketball logic (how it should work) - 26 Dec 2026

Before building, also read: `engine-v3-design.md` (the engine this feeds), `rewrite-status.md` (what is built), `nba-check.md` (the NBA-check rule), `questions.md`.

This file holds the basketball rules the engine must follow, one section per action. Code that models an action carries a comment pointing at its section here (for the ball screen: `js/match3/plays/ballScreen.js`, `data/match3/ballScreenConfig.js`). **Decided** is Ola's. **Source** is from web search (hypothesis, the simulation decides). **Proposal** is mine and waits for him. Nothing in sections 2 to 4 is built yet; the slice's ball screen models only the part marked "In the slice".

## 1. Decisions for every choice a player makes (IQ)

Earlier decisions this builds on: nobody is perfect, the misread chance never reaches zero, not even for a 99 (`match.md`, `READ_ERROR_FLOOR` in `data/match/readConfig.js`); the coverage on a screen is a choice per screen by the two defenders, the coach's scheme a bias limited by their coachability (`engine-v3-design.md` section 5, "Defense coverage on a screen"). The read factor below reuses that floor: a maximum-IQ player still misses part of the situation.

Decided (26 Dec):
- One shared decision rule for every player choice (handler's pick, defenders' coverage, closeouts). No special IQ cases inside plays.
- A player decides on **perceived values**. His own strengths are always seen in full (a shooter knows he is a shooter, so a one-skill player stays predictable). What the situation changes (a blitz, a hedge, a closeout, a help defender, whether the screener pops) is seen in proportion to his IQ. A low-IQ handler can shoot into a blitz.
- Between similar-valued options IQ decides how often he picks the better one (the margin is a named config constant). A clear best option is taken whatever the IQ.
- A mismatched defensive pair (one hedges, the other goes under) comes from IQ alone. No team-continuity term.
- Traits are public: an on-ball defender knows a slow-footed big cannot hedge and recover, and plays as if he gets a drop.
- Pass IQ (decided by Ola, 26 Dec, not built in match3): besides which teammates he sees (the old vision roll) and the best-handler score, it also sets how hard he judges a pass to be and how open he thinks a teammate is: both are situation parts in the read share. On-ball IQ does the same for shots and drives.
- Specialists: a defender who is great at one coverage sees it in full and goes for it nearly every time.

## 2. Ball screen (pick and roll): the four roles

Source: Basketball Action Dictionary (identifying coverages, low man, x-out), Basketball Insiders (Prada: trap, drop, switch), Bleacher Report, Eurohoops, sportplan, Ignatius drill book, FIBA WABC.

**On-ball defender:** over, under (under one: the screener only; under two: screener and his defender), fight through, switch, ice (push to the sideline). Going over is the most used in the NBA. Over or under depends on whether the handler is a shooter.

**Screener's defender (names the coverage):** drop (stays below the level, backpedals with both in front; allows mid-range and pull-up threes; 2-on-2 without help), hedge or show and recover (at or above the level; slows the handler, then recovers; a slow recovery leaves the **roller** open), blitz or trap (both defenders attack the handler), switch, ice, weak (forces the handler away from the screen), catch hedge (at the level). Three factors tell coverages apart: where the on-ball defender channels the handler, where the screener's defender stands when the screen is set, and how long he pressures the ball.

**Ball handler:** use the screen (straight-line attack), reject (defender overplays or shoots the gap), snake dribble, split (between the screener's defender and his own), pull-up (against going over), immediate jumper (against going under), pull-back or retreat dribble (against a hedge or trap), pass to the roller, the popper or a spot-up.

**Screener:** roll, pop (pick and fade), slip (before contact; against aggressive defenders or teams that switch), short roll (stops in the paint to make passing angles), re-screen, screen angle (45 degrees, step-up or flat).

## 3. Ball screen: the other three

Defense: help comes from the weak side, never out of the strong-side corner. The low man (weak-side defender nearest baseline and hoop) is the first layer of help and meets the roller ("trap the box"). Others may tag the roller by sinking off a shooter, which leaves the shooter open for a catch-and-shoot three. Sink and fill (help the helper), x-out (closeouts cross after a kick-out and matchups swap). Aggressive at the point of attack means aggressive behind the ball.

Offense: corner empty or filled (filled corners give the most spacing). The others exchange positions, replace the roller (roll/replace needs deep corner spacing, replaces opposite the ball and outside the roller, and replaces later rather than earlier), follow the handler to remove the low tag, or cut through to occupy or freeze a help defender.

## 4. Coverage choice and stats

Decided (26 Dec):
- Each defender picks his own option. The team scheme is a weight (a nudge), not a command. Fit (speed, lateral quickness, height) rules options in or out.
- Stats per option (hypotheses, weights in config, the harness decides):
  - Over: screen navigation, perimeter defense, lateral quickness, strength.
  - Under: lateral quickness, perimeter defense, recovery speed.
  - Hedge: lateral quickness, perimeter defense, wingspan, interception (`passingLanes`), plus a separate recovery speed term.
  - Blitz: on-ball steal (`hands`); interception to be settled when built.
  - Drop: height, wingspan, rim protection.
  - Switch is not a stat. Its value is computed from the two new pairings (whoever handler and screener are) against the old ones, plus a swap gap. New defender on the handler: perimeter defense, lateral quickness. On a rolling screener: post defense, rim protection, strength, height. On a popping screener: perimeter defense and the closeout run against his shooting.
- The open man on a hedge is the roller.

Proposal, order of building: coverage (drop, hedge, switch), over or under, handler reads, screener reads, low-man tag, then blitz and ice. Check how often each option wins per position before accepting the weights (a typical center has perimeter defense 50 against 74 for a guard, so hedging and switching on a popper will favor guards).

## 5. In the slice (built)

The shared decision rule of section 1 is built (`js/match3/core/decide.js`, the slice's pick goes through it); the coverage choices of section 4 are built in a first slice (27 Dec: drop, hedge, switch for the screener's defender; over or switch for the on-ball defender; see engine-v3-design.md), the rest is not.

Handler uses the screen. The screener walks to a point 2 ft from the on-ball defender on the side he stands, the defender goes over (round the screener) and loses extra feet (base plus screener strength minus screen navigation), the screener rolls, the screener's defender stays put (a drop). Then it is a drive and kick. Left out: pop, slip, pull-up, any coverage choice, switches, hedges, the screener's own choice, the other three's reactions.

The screen's strength (26 Dec, first numbers, `data/match3/ballScreenConfig.js`): the detour round the screener (`SCREEN_DETOUR_FEET` 0.5) is the main lever, then the base (0.5 ft) and the screener's strength (up to 2 ft) less the defender's screen navigation. With these about a third of screened drives are stopped, a screen is picked in 46% of possessions and a screened possession scores about 1.07 (NBA reference points per possession for a pick and roll are in section 7: 0.85 for a handler's own scoring, 0.9 to 1.0 for a roller; the slice's number includes kick-outs, so it is not the same measure). To bring it nearer, coverage (drop, hedge) and not the feet.

Contact is expected at a screen and on a stopped drive: handler, his defender and the screener may stand within 1.0 ft, all other pairs keep 1.3 ft (`tools/match3Check.mjs`).

## 6. Rules that hold for the whole drive game (decided)

- Without an advantage a set defender stops most drives; no shading to open a lane. Beaten rim drives come from an advantage play (the ball screen first).
- A stopped drive gets no closer to the rim.
- Help is a defender's choice by value (Ola, 26 Dec, built): the candidates are off-ball defenders whose man is within 16 ft of the rim and not in the strong-side corner (the NBA rule, `HELP_NOT_FROM_STRONG_CORNER`). The nearest first, each decides help or stay by the shared rule of section 1: the value is minus the points the offense then gets (the finish, or the kick-out if worth more); his own part is minus the finish alone (what his help does to the shot); the man he leaves open is the situation, seen in proportion to his defensiveIQ. The first to help is the helper. Because his man's shot is of the kind of his own zone (rim, mid-range or three), shooter gravity works through the shot odds of that kind, and a helper whose man is near the rim is judged by that man's rim or mid-range stats.
- **Help chains (Ola, 26 Dec, decided, built 26 Dec in `drive/helpChain.js`):** a defender who chooses to help is leaving his man, so the defender nearest to the helper's original man gets the same decision: does he move over to cover him (sink and fill, rotating to the open man)? If he does, that leaves his own man open and triggers the same decision for the defender nearest to him, and so on until someone stays or no one is left. Each link is a normal choice by the shared rule of section 1 (value of covering against the man he then leaves, seen in proportion to his defensiveIQ), so a low-IQ defender may fail to rotate and an open man appears, and a chain can end with one open shooter somewhere on the floor. Built with Ola's picks (26 Dec): the chain is valued by its expected value over the decisions (the chances of `getOptionChances`, pruned below `EXPECT_MIN_SHARE`), not by a one-step estimate, so what is valued is what is played; at most `HELP_CHAIN_MAX_LINKS` 3 links including the helper; the nearest `HELP_CHAIN_CANDIDATES` 2 defenders are asked at each level; each link starts `HELP_CHAIN_STEP_SECONDS` 0.2 after the one before. A defender asked to cover has two options: cover (value: minus the points the offense gets from the plan with him; the part he always sees: minus the open-shot threat of his own man, the man he leaves) or stay (the part he always sees: minus the threat of the man the one before him left); the rest he sees in proportion to his defensiveIQ. The kick-out is closed out by one of two defenders (Ola's pick, 26 Dec): the one who covers the man at the end of the chain (`plan.covering`) or the man's own defender (the one who left him; the X-out is the other one taking the pass), whichever leaves the shooter the worse shot by the shot's own value (the smaller chance, the covering defender on a tie). It is not rolled and not blurred by IQ yet; the corner is not a rule but comes through the shot value of the receiver. In a 2,000-possession run, 13% of the drives have a rotation behind the helper (1 link 222, 2 links 109, 3 links 82 of 1,495 drives).

## 7. NBA reference numbers and findings (web research, 25 to 26 Dec)

These are for the NBA check; the simulation decides, and none is a target to hit exactly. Searches were made on the dates above; recheck a figure before relying on it.

**Drives**
- NBA tracking defines a drive as a touch that starts at least 20 ft from the hoop and is dribbled to within 10 ft, fast breaks excluded.
- The top teams make about 55 to 61 drives per game. Team points from drives per game are about 22 to 34. By team, 48% to 59% of drives end in points. Field-goal percentage on drives is about 50% (the best about 55%).
- Defenders shade the handler toward the sideline or baseline and do not allow penetration inside the elbow. So the NBA's 50% on drives is a figure for drives taken **with an advantage**; a set defender with no advantage should stop most drives (Ola's point, 26 Dec, which settled this).
- How teams create drives: advantage from ball screens, drive-and-kick (5-out), handoffs, off-ball screens and closeouts. No published split of drives by origin was found; Cleaning the Glass tags a drive's context (for example "pick").

**Ball screens**
- The league ran 68.8 ball screens per 100 possessions in 2023-24.
- Some NBA teams used the pick and roll in more than half of their possessions between 2017 and 2022 (Under Armour playbook article).
- Coverage names are set by the movement of the screener's defender (Eurohoops). Prada groups coverages as trap, drop and switch (Basketball Insiders).
- Help rules (Cleaning the Glass, "How do NBA defensive rotations work?"): help from the weak side, no help out of the strong-side corner, the first line of defense at the rim is the low man.
- Phoenix targeted the low man in the help scheme and swung the ball to an open corner three when he got too much help (FiveThirtyEight, the Suns and Mavs).

**Pick and roll outcomes (NBA.com and Synergy, Nylon Calculus, Bleacher Report):** league average 0.850 points per possession for the ball handler's own scoring (2017); leaders 1.05 to 1.09 (2022); roll men 0.92 to 1.31 among those with 100 plays (2022); one Spurs team 0.88 handler and 0.97 roll man. Pick-and-roll ball handler plays are over 17% of all possessions (Synergy, 2022). No source for the feet a screen costs the defender was found.

**Old engine, for comparison:** 108.55 points per team game, 200.3 possessions, about 1.085 points per possession. Drives 29% stopped; a helper on 55% of the drives that were not stopped.

**Sources:** medium.com Basketball Action Dictionary ("How to Identify Pick-and-Roll Coverages", "Low Man", "X-Out", "Roll/Replace", "Drop"); basketballinsiders.com (Prada on coverages); bleacherreport.com (two pick-and-roll defense articles); eurohoops.net (Basketball 101: Pick-and-Roll Defense); sportplan.net (Pick and Roll Mastery); sites.google.com/ignatius.org (ball screens drill book); wabc.fiba.com (on-ball screens); fastmodelsports.com (The Other 3); lowmanhelp.substack.com (Pick And Roll 101); cleaningtheglass.com (defensive rotations); fivethirtyeight.com (Suns and Mavs); underarmour.com (mastering the pick and roll).

## 8. Calibration method (Ola, 26 Dec; for step 7, not built)

Calibration reads every result in two cuts, per play and per option:
1. **The strength of the offensive player at that play** (for a drive or a screen the handler's ball handling and speed, for a shot the shot stat of its kind, for a roll the screener's finishing), in bands.
2. **The gap** between him and the defender in the situation that was chosen: the offensive stat against the defender stat that play uses (the lists of section 4: perimeter defense and lateral quickness against a handler, post defense and rim protection against a roller, and so on).

For each cell: how often the option is chosen, how often it is stopped or beaten, points per possession, turnover and kick-out shares. Checks that follow from the table, none of them a target to hit exactly:
- Results rise smoothly with the gap and with the offensive strength (no cliffs: the screen detour went from 0% to 33% stopped between 1.0 and 0.5 ft, and for a rim drive no rating gap beat the defender at all; both would have shown as a flat or a jump in this table).
- A top handler's points per possession sits near the NBA leaders' (about 1.05 to 1.09, section 7), the league middle near 0.85 for the handler's own scoring.
- The choice share per cell is read only when the option sets are fuller (Ola, 26 Dec).
The tool reads the event log only (it needs the stat, the defender and the play on the events, which they already carry), so it can run on any seeded sample, and it is one of the scorecard's cuts (`rewrite-scorecard.md`).

## 9. Matchup table (Ola, 26 Dec; planned, not built)
A table of the rating gap for every offence/defence pair of the two squads (12 v 12 = 144 pairs, not only the starting matchups: switches, helpers and cross-matches need the others), kept per group of defender stat: jumpers (three and mid-range, defender stat `perimeterDefense`), rim (`rimProtection`), post (`postDefense`), and drives and screen navigation (speed against lateral quickness). Built from the player profile before tip-off; a change in one player's context (fatigue, cold, injury) rebuilds his row and column (24 pairs). It holds the rating part only: openness is a continuous value from the defender's distance (`getOpenness`), and the shot odds multiply the defender's part by (1 - openness), so a change in openness is only recomputed, never stored. Readers: the calibration of section 8 (the gap), the coach (mismatches, who guards whom), and first of all the defence decisions: a helper weighing "which of them is the bigger threat" looks up the table instead of estimating it every time (the help chain, section 6, and slice2-plan adjustment 3). The defender's IQ blurs the read (read share, section 1), so a low-IQ helper reads the table with noise. Built 26 Dec in `drive/matchupTable.js` as the lazy form: a pair and a shot kind are worked out the first time they are asked and kept for the life of the rating context object (a new object whenever a rating moves, as for the player profile). `getThreatOfKind(shooter, defender, kind, ratingContext)` is the open shot against that defender (worth in points, no help, openness 1); the help chain reads it, and so does the kick-out value as the ceiling (`getKickOptions` works out the receivers in the order of the most their shot could be worth and stops when the next cannot beat the best so far; a check shows the best kick is the same as without the pruning). The table with all 144 pairs filled before tip-off, the groups as views and the rebuild of one row and column are still planned (the calibration of section 8 and the coach read them).

