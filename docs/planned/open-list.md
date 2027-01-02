# Open list

Not built yet. For each item, read the docs named before building.

- Coach hiring and firing screens for the seats (the engine side is built: docs/built/league.md). Read: docs/planned/coaching.md, docs/planned/league.md.
- Playbook, loadout swaps and mastery for coaches. Read: docs/planned/coaching.md, docs/planned/players.md, docs/planned/set-plays.md.
- Named plays: tighten the loose signatures ("flare/stagger screens" matches 121 of 132 shapes) and run them from sets. Read: docs/planned/set-plays.md, docs/planned/match.md.
- Defensive cards left (roamer, wall, post denier, switch defender) and zone variants. Read: docs/planned/coaching.md, docs/built/coaching.md.
- Tournament 3 gimmick and names for T1, T3, T4 and the Cup (decisions: docs/planned/suggested-content.md). Read: docs/built/league.md.
- Player seat: the offers screen and the season summary. Read: docs/planned/league.md (Offers in rounds), docs/built/league.md.
- The rewrite (engine 3 and court 3 are live): status in `rewrite-status.md`, design in `engine-v3-design.md` and `court-model-v3-schema.md`. Also new from the design: arena and attendance (season layer, for the crowd), the coach's challenge, timeouts and challenges as league-meeting and new-game settings, the play-type viability harness.
- Calibration of the whole match once the structure is stable: shots, free throws, passes, turnovers and fouls are done. Left: pick and roll and isolation frequency, minutes, points (104 against about 118) and attempts (75 against about 89), travelling. Read: docs/planned/nba-check.md.
- Corner-three bonus, the stat "On top of the tip", full-court overlap and pressed inbound. Read: docs/planned/match.md.
- Save size and backup (about 1.1 MB at season end; saves live in IndexedDB, 10 slots, so the 5 MB limit no longer applies). Open: an export/backup button, needed for a phone version (iOS can clear site storage); a wrapped app should write saves as files. Read: docs/planned/technical.md, docs/planned/redo-and-refactor.md.
- Settings units, compare view, table pagination, rumor mill, GOAT conversation. Read: docs/planned/technical.md, docs/planned/media.md.
- The relationship baseline for coach-player and teammates feeds nothing but bars yet: teammate relations could drive chemistry, trades and free agency. Read: docs/planned/relationships.md, docs/built/league.md.
- Tournament posters (the journey to the throne): docs/planned/cutscenes.md (a still scene under the name and slogan banner at each tournament start, kept in an archive). Read: docs/built/league.md.
- Media awards (Player of the tournament and year, stat titles on the résumé, the league items stay the winners' honor): see docs/planned/media.md, last section.

- Seat character creation: when the player takes the owner, GM or coach seat, he builds that character instead of inheriting the one in the team, as player creation does for a player (name, age, look, a point budget over the role's bars: owner winning/financial/patience/development, GM winning/development/negotiation, coach offense/defense/development/fatigue management/tactics/reputation; unlimited in sandbox). The person who held the job leaves or moves. Before building, also read `docs/planned/league.md` (seats) and `js/league/pointBuy.js`. Decided: the new character starts as an unknown (reputation earned), but the budget can be spent on a starting reputation.

- No page scrolling: on a PC no page scrolls. Every page fits the window and is moved around with the keyboard and shortcuts (long lists are paged or tabbed, not scrolled; Tab/arrows/PageUp/PageDown/letters). Applies to every page: team, player database, settings, boards, season, news, office and the rest. Before building, also read the page's own planned doc.

- Court model v3: recipes as data, engine choreography, one world frame with a camera rig, checks and golden scenes first; plus directed camera, derived defense, height axis, poses and reactions, pacing, log marks, clips. Plan: `docs/planned/court-model-v3.md`. Before building, also read `docs/built/court-model.md` and `docs/animation-checks.md`.
- Court model v3 build plan (order, files, schemas, gates, rollback): `docs/planned/court-model-v3-build-plan.md`.
- Redo and refactor: hash script as safety net, split `possession.js` and `gameView.js`, positions for all ten players in the sim, rewrite of the defender tracking, a real time model (#78, #79), moves in the events, one-page shell only if the save load is slow. Read: `docs/planned/redo-and-refactor.md`.
- Rewrite evaluation: a "before" scorecard taken first, the same measurements after cutover, a verdict per area (improved, same, worse) and fix items for what is worse. Read: `docs/planned/redo-and-refactor.md` section 9.
- Rewrite extras: both engines selectable until cutover, a vertical-slice gate, cross-engine determinism (rounded comparisons; WebKit differs in last digits, outcomes matched in 30 of 30 games), a sim speed budget, save version with no migration (old saves are refused), recorded fixtures, a status board, time boxes. Read: `docs/planned/redo-and-refactor.md` section 10.
