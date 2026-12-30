# The round avatar (built 25 Dec 2026)

The card avatar is a round figure: a body in the kit colours, big round floating hands, the shoes in front of the body, no arms, legs or neck. The old figure is in `archive/avatar-v1/` (and `AVATAR_BODY_STYLE = "classic"` still draws it).

## Files
- `data/player/bodyShapeConfig.js`: every number. `BODY_SHAPES` (16 shapes), `BODY_SHAPE_RULE` and `BODY_SHAPE_HOMES` (the pick), `FIGURE_SCALE` (height scale), `ROUND_FIGURE` (shoes, hands, towel), `AVATAR_BODY_STYLE`.
- `js/generation/bodyShape.js`: `pickBodyShape(player)`, `getBodyShapeCandidates(player)`, `getBodyShapeOfLook(look)`.
- `js/shared/avatarRound.js`: the body paths, `drawRoundBody`, `drawRoundShoes`, `drawRoundHand`, `drawRoundTowel`, `scaleFigure`, `getFigureScale`.
- `js/shared/avatar.js`: `createAvatarSvg` calls `createRoundAvatarSvg` when `AVATAR_BODY_STYLE` is "round". New options: `shoesOnly`, `height`.
- `js/generation/look.js`: `look.bodyShape` and `look.height` are set when a look is made; `getLook` adds them to a look saved before (from the player's weight and height).

## The shapes
pill, spindle, skittle, inverted egg, egg, peanut, A-line, barrel, teardrop, wide pear, block, giant, dome, bell, ball A, ball B. The widest point of egg, wide pear, bell and teardrop is mid-body, so the shorts are not wider than the jersey (measured). Lean-forward bean is not a shape (a possible random quirk later).

## The pick
Only BMI and height count. zMass = (BMI - 24.4) / 1.7, zHeight = (height - 200) / 9. Each shape has a home (mass, height); its weight falls with the distance (height counts 0.6 as much as mass, reach 0.7); shapes under 12% of the best weight are dropped; a seeded draw from the player's identity (id, name, height, weight) picks one. Fixed for life, no Math.random. On 3000 generated players every shape is used (ball A about 2%) and players within 2 cm and 0.4 BMI share a shape 14% of the time.

## Height scale
The whole figure is scaled by height, 0.85 at 170 cm to 1.15 at 226 cm, all standing on one baseline. The picture is made for the tallest, so the tallest fills it and everyone else is drawn smaller from the baseline. A look without a height is drawn as 200 cm. The court tokens do not use it yet.

## What changed for the other parts
- No arms: arm gear (elbow pad) is not drawn; sleeves and wristbands were already off.
- Hand design (Ola, 25 Dec): no fingers. A hand is a plain ball in the skin colour; only the thumbs up has a thumb nub with two creases (`drawRoundHandAt`). Tried and dropped: club fingers, glove, box, white glove, stubs, beads, shaded/gleam/wristband/tape details. Poses that needed fingers (peace, shush, point up) were dropped from `ROUND_POSES`. Poses (all approved by Ola, 25 Dec): thumbsUp, thumbsDown, wave, salute (flat hand above the eye), handsOnHead, handOnForehead, armsWide, flex, earCup, followThrough, crown, pointingAtYou, handsOnCheeks, calmDown, coverMouth, facepalm, headScratch. Thanks, time-out T and shrug were dropped; the two shrug portraits became cheeks-disbelief and calm-frustrated (player only). Thumbs up, wave and point-type poses sit in front of the head by the ear (`front: true`).
- Hands: wide shapes push the hands out (`getHandSpread`); a hand never sits further out than `handMaxX`, so cheer, point, fist and rest are not cut off.
- Towel: shifted left and down so it does not cover the number.
- Seated (bench, throne): the body cut at the bottom of the picture, no shoes. The cup poster draws the shoes only (`shoesOnly`) in front of the throne.

## Coaches, referees and commentators (25 Dec)
They use the same body shapes, hands and shoes (`createRoundCoachSvg` in `js/shared/coachAvatar.js`, the outfit details in `getRoundOutfitDetails`): jacket, shirt V and tie, vest, polo, zip jacket, referee shirt with black side stripes and a whistle; trousers are the lower part of the body; black shoes. They have a build but no height or weight, so `getPersonBody` (js/generation/bodyShape.js) draws a shape from the pool of the build (`PERSON_SHAPE_POOLS`) and a height around 184 cm (`PERSON_HEIGHT`) from their identity; `getCoachLook` adds both, also to a look saved before.

## Picture boxes
`AVATAR_BOX_FULL` and `AVATAR_BOX_SEATED` (js/shared/avatar.js) are the boxes of the round figure (220 wide); the posters and the pose portraits use them instead of the old 184 wide boxes.

## Not done yet
- The throne figure and the bench look short because the seat covers the round body; needs a look from Ola.
- Court tokens: the token torso is still the old one and the tokens are not scaled by height (decided, see planned/players.md).
- The old body code (`BUILD_PARTS`, `drawJersey`, the old coach parts and so on) stays behind `AVATAR_BODY_STYLE = "classic"` until it is removed.
- Poses were only checked on the egg and a few shapes; the clap pose looks rough with the round hands. The crossed pose was dropped (Ola, 25 Dec).
