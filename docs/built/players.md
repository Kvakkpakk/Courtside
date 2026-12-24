# Players (built)

What is finished. The not-yet-built part of this topic is in docs/planned/players.md.

## Built: rating per position (24 Dec)
- Built (Ola: "simulate to find what stats are good in different positions, make a rating system per position"): `tools/ratingSamples.js` simulates games between random teams made of league players placed by position slot and writes the starters' stats and the margin; `tools/ratingFit.js` fits the margin on the stat differences of the five slots (ridge regression, first the six stat groups per position, then the stats inside a group as a shrunk deviation), keeps the non-negative weights, blends 40 percent equal weights in because the games are noisy, and writes `data/player/ratingWeights.js` (weights per position and a scale that keeps the value on the same mean and spread as the strength). The value of a player (`js/league/value.js`, used for salaries, trades, draft and free agency) is the weighted sum for his main position.
- Result from 5,000 games: held-out R2 0.094, against 0.045 for plain team strength. The weights lean as expected (the shooting guard on three-point shooting, the center on rebounding and rim stats) with noise in the middle. The value still correlates 0.95 with the old strength.
- Open: the weights are only as good as the engine they were measured on (margin sd about 27 per game, very concentrated shot selection). Run the two tools again after the match is calibrated: `node tools/ratingSamples.js <seed> 1500 out.json` twice or more, then `node tools/ratingFit.js a.json b.json --write`.
