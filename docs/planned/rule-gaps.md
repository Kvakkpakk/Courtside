# Rule gaps

Before building, also read `docs/planned/rule-inventory.md`. Every engine rule marked carry or change in the inventory is named in a comment in `js/` or `data/` (`// Rules (rule-inventory): ...`) or listed here. A rule listed here is built under another tag or outside those folders, or was replaced on purpose; the line says which. Run `node tools/ruleCoverageCheck.mjs` after building a rule.

## Built, but not tagged in `js/match3` or `data/match3`
- **OUT-18, POS-29** Blocks: built (`plays/block.js`, `data/match3/blockConfig.js`, taken in `drive/finish.js takeShot`).
- **GAME-20, GAME-03** Posterizing dunk and the shaken defender: built (`data/match3/posterizerConfig.js`, `finish.js`, `flow/morale.js`, `core/ratings.js`). **GAME-17** grievances: built (`season/readers/gameGrievances.js` incl. posterized). The shaken defenders in the timeout's regroup gain are still left out (`timeoutConfig.js`).
- **SET-01, SET-02, POS-19** Built: the coach's settings step per player (drift, screening, shooting) limited by coachability, annoyed stubborn players, the shooting nudge on the handler's own shots, and the human coach's settings prompt (`flow/settingsStep.js`). Open: MORALE_HIT for stubborn men.
- **POS-44** The offense's timeout request at its pick prompt: replaced by the coach prompt `coachTimeout` at stops.
- **POS-45** The locked defender's gap or sag stance: built as the prompt kind `stance` (`stance:default`, `stance:home`, `stance:sag`), asked once a half-court possession per man of a locked defender (`flow/floorReaders.js`, `movers/moverModel.js`).
- **POS-06** Built (`flow/breakSwitch.js`): the defence switches men on a break from the rim-threat table with defensiveIQ noise and a cost per foot between man and defender.

## Replaced on purpose (the design changed the rule)
- **POS-04, POS-07, POS-05** The open-feet patch, the clear-runner finish and the brute-force runner assignment are not carried (`flow-plan.md`, "Transition": real places and the shot value decide).
- **POS-42, GAME-07** Eight actions a possession and the replayed possession after a foul-out: the integer clock decides how many actions fit (`core/clock.js`).
- **POS-12, GAME-19** The usage rule (defenders give a high-usage shooter less room). Dropped: heavy usage is balanced by stamina, and a shooter who shoots a lot is only a threat if he scores a lot. Nothing keys on shot volume.
- **DRV-07** The handler seeing the lanes in turn: every lane is an option of the one decision rule (`core/decide.js`).
- **GAME-24** The way back for the replay: `stepGame` (`flow/runGame.js`) is all or nothing for a game with a door (it plays on a copy); `markGame`/`rewindGame` keep the place an undo comes back to.

## Not built or not carried as worded
- **FRM-01, FRM-02, FRM-03** Form and heat: match3 keeps no form value per player and the court draws no heat expression. Not built.
- **PRM-03** The timeout option on the pick prompt: replaced by the coach prompt `coachTimeout` at stops (as POS-44).
- **PRM-10, PRM-11, PRM-12** The noisy read of the words (misread band, misread offset): the prompt words are exact; the handler's IQ blurs the value he perceives (`core/decide.js`), not the words.
- **LOG-02** Hiding what a missed gamble cost from the other team while a human plays: not built.

