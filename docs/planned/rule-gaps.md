# Rule gaps (27 Dec, from `tools/ruleCoverageCheck.mjs`)

Before building, also read `docs/planned/rule-inventory.md`. Every engine rule marked carry or change in the inventory is named in a comment in `js/match3` or `data/match3` (`// Rules (rule-inventory): ...`) or listed here. A rule listed here is not in the match3 code as the inventory says it; the line says why. Run `node tools/ruleCoverageCheck.mjs` after building a rule.

## Not built (the old engine had it; match3 does not yet)
- **OUT-18, POS-29** Blocks: built 29 Dec (`plays/block.js`, `data/match3/blockConfig.js`, taken in `drive/finish.js takeShot`); see `rewrite-status.md`.
- **GAME-20, GAME-03** Posterizing dunk and the shaken defender: built 29 Dec (`data/match3/posterizerConfig.js`, `finish.js`, `flow/morale.js`, `core/ratings.js`). **GAME-17** grievances: built (`season/readers/gameGrievances.js` incl. posterized). The shaken defenders in the timeout's regroup gain are still left out (`timeoutConfig.js`).
- **SET-01, SET-02, POS-19** Built 29 Dec: the coach's settings step per player (drift, screening, shooting) limited by coachability, annoyed stubborn players, the shooting nudge on the handler's own shots, and the human coach's settings prompt (`flow/settingsStep.js`). Open: MORALE_HIT for stubborn men.
- **POS-44** The offense's timeout request at its pick prompt: replaced by the coach prompt `coachTimeout` at stops (29 Dec, `questions.md`).
- **POS-45** The locked defender's gap or sag stance: built 29 Dec as the prompt kind `stance` (`stance:default`, `stance:home`, `stance:sag`), asked once a half-court possession per man of a locked defender (`flow/floorReaders.js`, `movers/moverModel.js`).
- **POS-06** Built 29 Dec (`flow/breakSwitch.js`): the defence switches men on a break from the rim-threat table with defensiveIQ noise and a cost per foot between man and defender.

## Replaced on purpose (the design changed the rule)
- **POS-04, POS-07, POS-05** The open-feet patch, the clear-runner finish and the brute-force runner assignment are not carried (`flow-plan.md`, "Transition": real places and the shot value decide).
- **POS-42, GAME-07** Eight actions a possession and the replayed possession after a foul-out: the integer clock decides how many actions fit (`core/clock.js`).
- **POS-12, GAME-19** The usage rule (defenders give a high-usage shooter less room). Dropped by Ola, 27 Dec: heavy usage is balanced by stamina, and a shooter who shoots a lot is only a threat if he scores a lot. Nothing keys on shot volume.
- **DRV-07** The handler seeing the lanes in turn: every lane is an option of the one decision rule (`core/decide.js`).
- **GAME-24** The snapshot after each possession for the replay: `flow/gameCheckpoint.js` copies the game machine at the start of a possession.

## Built outside `js/match3`
- **POS-08, GAME-04** The half-court matchup (the coach's assignment by position on position, held until someone subs) is made by `matchDefenders` in `js/match/matchTeam.js` and handed in as `setup.matchup`. That file stays after the old engine is archived; it should move under `js/match3` or `js/shared` at the cutover.
