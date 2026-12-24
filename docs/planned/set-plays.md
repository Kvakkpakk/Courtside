# Natural plays in each set shape

Not built yet (the finished part is in docs/built/). Before building from this doc, also read: docs/planned/match.md (sets and zones), docs/planned/coaching.md (playbook), data/match/playLibrary.js.

Made by `node tools/setPlays.js` (200 possessions per shape, average players). Counts are per 100 possessions. A play is listed when its signature is met at least 3 times per 100 possessions.

## High pick and roll

A guard and a big at the top: the big sets the screen above the arc.

Shapes where it happens naturally: 42 of 132

## Elbow pick and roll (Horns)

The screener starts at an elbow or high post, the ball handler at the top.

Shapes where it happens naturally: 3 of 132

## Side pick and roll

A screen on a wing, with the rest of the floor spaced.

Shapes where it happens naturally: 49 of 132

## Low post isolation

A big on the block with the ball.

Shapes where it happens naturally: 15 of 132

## Isolation

One player against his man with the floor cleared.

Shapes where it happens naturally: 68 of 132

## High-post hub

The ball goes to the high post and the others cut or shoot around it.

Shapes where it happens naturally: 8 of 132

## Dribble drive and kick

A drive from the wing or top with shooters spaced.

Shapes where it happens naturally: 80 of 132

## Backdoor cut

A wing cuts behind his defender to the rim.

Shapes where it happens naturally: 65 of 132

## Cut off the high post (UCLA cut)

A guard passes to the high post and cuts off him to the rim.

Shapes where it happens naturally: none

## Down screen / pin-down

A player on the baseline or block screens for a shooter moving up to the wing.

Shapes where it happens naturally: 70 of 132

## Flare / stagger screens

Off-ball screens for a shooter on the perimeter, from the wings and elbows.

Shapes where it happens naturally: 121 of 132

## Elevator doors

Two screeners open and close on a shooter running between them.

Shapes where it happens naturally: 29 of 132

## Spain pick and roll

A pick and roll where a third player screens the screener's defender.

Shapes where it happens naturally: 76 of 132

## Five-out spacing

Nobody inside; the floor is stretched to the arc.

Shapes where it happens naturally: 1 of 132

## Per shape

- cornerLeft-wingLeft-elbowLeft-top-elbowRight (cornerLeft, wingLeft, elbowLeft, top, elbowRight): High pick and roll, Side pick and roll, Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-top-wingRight (cornerLeft, wingLeft, elbowLeft, top, wingRight): Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-top-cornerRight (cornerLeft, wingLeft, elbowLeft, top, cornerRight): High pick and roll, Side pick and roll, High-post hub, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-top-blockLeft (cornerLeft, wingLeft, elbowLeft, top, blockLeft): Isolation, Dribble drive and kick
- cornerLeft-wingLeft-elbowLeft-top-blockRight (cornerLeft, wingLeft, elbowLeft, top, blockRight): High pick and roll, Side pick and roll, Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-top-highPost (cornerLeft, wingLeft, elbowLeft, top, highPost): Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens
- cornerLeft-wingLeft-elbowLeft-elbowRight-wingRight (cornerLeft, wingLeft, elbowLeft, elbowRight, wingRight): High pick and roll, Side pick and roll, Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-elbowRight-cornerRight (cornerLeft, wingLeft, elbowLeft, elbowRight, cornerRight): Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-elbowRight-blockLeft (cornerLeft, wingLeft, elbowLeft, elbowRight, blockLeft): Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Elevator doors
- cornerLeft-wingLeft-elbowLeft-elbowRight-blockRight (cornerLeft, wingLeft, elbowLeft, elbowRight, blockRight): Backdoor cut, Down screen / pin-down, Flare / stagger screens, Elevator doors
- cornerLeft-wingLeft-elbowLeft-elbowRight-highPost (cornerLeft, wingLeft, elbowLeft, elbowRight, highPost): Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-wingRight-cornerRight (cornerLeft, wingLeft, elbowLeft, wingRight, cornerRight): Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-wingLeft-elbowLeft-wingRight-blockLeft (cornerLeft, wingLeft, elbowLeft, wingRight, blockLeft): High-post hub, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-wingRight-blockRight (cornerLeft, wingLeft, elbowLeft, wingRight, blockRight): High pick and roll, Side pick and roll, Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-wingRight-highPost (cornerLeft, wingLeft, elbowLeft, wingRight, highPost): High pick and roll, Side pick and roll, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-cornerRight-blockLeft (cornerLeft, wingLeft, elbowLeft, cornerRight, blockLeft): Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-wingLeft-elbowLeft-cornerRight-blockRight (cornerLeft, wingLeft, elbowLeft, cornerRight, blockRight): Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-cornerRight-highPost (cornerLeft, wingLeft, elbowLeft, cornerRight, highPost): High pick and roll, Side pick and roll, Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-blockLeft-blockRight (cornerLeft, wingLeft, elbowLeft, blockLeft, blockRight): Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-blockLeft-highPost (cornerLeft, wingLeft, elbowLeft, blockLeft, highPost): High pick and roll, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowLeft-blockRight-highPost (cornerLeft, wingLeft, elbowLeft, blockRight, highPost): Low post isolation, Isolation, Dribble drive and kick, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-top-elbowRight-wingRight (cornerLeft, wingLeft, top, elbowRight, wingRight): Side pick and roll, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-wingLeft-top-elbowRight-cornerRight (cornerLeft, wingLeft, top, elbowRight, cornerRight): Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens
- cornerLeft-wingLeft-top-elbowRight-blockLeft (cornerLeft, wingLeft, top, elbowRight, blockLeft): Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-wingLeft-top-elbowRight-blockRight (cornerLeft, wingLeft, top, elbowRight, blockRight): High pick and roll, Side pick and roll, Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-top-elbowRight-highPost (cornerLeft, wingLeft, top, elbowRight, highPost): High pick and roll, Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-top-wingRight-cornerRight (cornerLeft, wingLeft, top, wingRight, cornerRight): High pick and roll, Dribble drive and kick, Five-out spacing
- cornerLeft-wingLeft-top-wingRight-blockLeft (cornerLeft, wingLeft, top, wingRight, blockLeft): High pick and roll, Low post isolation, Isolation, Dribble drive and kick
- cornerLeft-wingLeft-top-wingRight-blockRight (cornerLeft, wingLeft, top, wingRight, blockRight): High pick and roll, Side pick and roll, Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-top-wingRight-highPost (cornerLeft, wingLeft, top, wingRight, highPost): High-post hub, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-wingLeft-top-cornerRight-blockLeft (cornerLeft, wingLeft, top, cornerRight, blockLeft): High pick and roll, Low post isolation, Isolation, Dribble drive and kick, Backdoor cut
- cornerLeft-wingLeft-top-cornerRight-blockRight (cornerLeft, wingLeft, top, cornerRight, blockRight): Isolation, Dribble drive and kick, Backdoor cut
- cornerLeft-wingLeft-top-cornerRight-highPost (cornerLeft, wingLeft, top, cornerRight, highPost): Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-top-blockLeft-blockRight (cornerLeft, wingLeft, top, blockLeft, blockRight): Isolation, Down screen / pin-down, Elevator doors, Spain pick and roll
- cornerLeft-wingLeft-top-blockLeft-highPost (cornerLeft, wingLeft, top, blockLeft, highPost): Down screen / pin-down, Flare / stagger screens
- cornerLeft-wingLeft-top-blockRight-highPost (cornerLeft, wingLeft, top, blockRight, highPost): Side pick and roll, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowRight-wingRight-blockLeft (cornerLeft, wingLeft, elbowRight, wingRight, blockLeft): Low post isolation, Isolation, Dribble drive and kick, Flare / stagger screens
- cornerLeft-wingLeft-elbowRight-wingRight-blockRight (cornerLeft, wingLeft, elbowRight, wingRight, blockRight): Isolation, Dribble drive and kick, Flare / stagger screens
- cornerLeft-wingLeft-elbowRight-wingRight-highPost (cornerLeft, wingLeft, elbowRight, wingRight, highPost): Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-wingLeft-elbowRight-cornerRight-blockLeft (cornerLeft, wingLeft, elbowRight, cornerRight, blockLeft): Dribble drive and kick, Backdoor cut, Down screen / pin-down, Elevator doors
- cornerLeft-wingLeft-elbowRight-cornerRight-blockRight (cornerLeft, wingLeft, elbowRight, cornerRight, blockRight): Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-wingLeft-elbowRight-cornerRight-highPost (cornerLeft, wingLeft, elbowRight, cornerRight, highPost): Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens
- cornerLeft-wingLeft-elbowRight-blockLeft-blockRight (cornerLeft, wingLeft, elbowRight, blockLeft, blockRight): Side pick and roll, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- cornerLeft-wingLeft-elbowRight-blockLeft-highPost (cornerLeft, wingLeft, elbowRight, blockLeft, highPost): Isolation, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-elbowRight-blockRight-highPost (cornerLeft, wingLeft, elbowRight, blockRight, highPost): High pick and roll, Side pick and roll, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-wingRight-cornerRight-blockLeft (cornerLeft, wingLeft, wingRight, cornerRight, blockLeft): Low post isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-wingRight-cornerRight-highPost (cornerLeft, wingLeft, wingRight, cornerRight, highPost): Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down
- cornerLeft-wingLeft-wingRight-blockLeft-blockRight (cornerLeft, wingLeft, wingRight, blockLeft, blockRight): Isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors
- cornerLeft-wingLeft-wingRight-blockLeft-highPost (cornerLeft, wingLeft, wingRight, blockLeft, highPost): High pick and roll, Side pick and roll, Isolation, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-wingRight-blockRight-highPost (cornerLeft, wingLeft, wingRight, blockRight, highPost): High pick and roll, Side pick and roll, Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-cornerRight-blockLeft-blockRight (cornerLeft, wingLeft, cornerRight, blockLeft, blockRight): Dribble drive and kick, Backdoor cut, Down screen / pin-down, Spain pick and roll
- cornerLeft-wingLeft-cornerRight-blockLeft-highPost (cornerLeft, wingLeft, cornerRight, blockLeft, highPost): Side pick and roll, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-cornerRight-blockRight-highPost (cornerLeft, wingLeft, cornerRight, blockRight, highPost): High pick and roll, Side pick and roll, Isolation, Flare / stagger screens, Spain pick and roll
- cornerLeft-wingLeft-blockLeft-blockRight-highPost (cornerLeft, wingLeft, blockLeft, blockRight, highPost): Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-top-elbowRight-wingRight (cornerLeft, elbowLeft, top, elbowRight, wingRight): Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-elbowLeft-top-elbowRight-cornerRight (cornerLeft, elbowLeft, top, elbowRight, cornerRight): Side pick and roll, Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-top-elbowRight-blockLeft (cornerLeft, elbowLeft, top, elbowRight, blockLeft): Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-top-elbowRight-blockRight (cornerLeft, elbowLeft, top, elbowRight, blockRight): Side pick and roll, Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- cornerLeft-elbowLeft-top-elbowRight-highPost (cornerLeft, elbowLeft, top, elbowRight, highPost): Side pick and roll, Isolation, Dribble drive and kick, Down screen / pin-down, Flare / stagger screens
- cornerLeft-elbowLeft-top-wingRight-blockLeft (cornerLeft, elbowLeft, top, wingRight, blockLeft): Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-elbowLeft-top-wingRight-blockRight (cornerLeft, elbowLeft, top, wingRight, blockRight): Dribble drive and kick, Down screen / pin-down, Flare / stagger screens, Elevator doors
- cornerLeft-elbowLeft-top-wingRight-highPost (cornerLeft, elbowLeft, top, wingRight, highPost): High pick and roll, Side pick and roll, Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-top-cornerRight-blockLeft (cornerLeft, elbowLeft, top, cornerRight, blockLeft): High pick and roll, Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-top-cornerRight-blockRight (cornerLeft, elbowLeft, top, cornerRight, blockRight): Dribble drive and kick, Down screen / pin-down, Flare / stagger screens, Elevator doors
- cornerLeft-elbowLeft-top-cornerRight-highPost (cornerLeft, elbowLeft, top, cornerRight, highPost): Side pick and roll, High-post hub, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-top-blockLeft-blockRight (cornerLeft, elbowLeft, top, blockLeft, blockRight): Isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- cornerLeft-elbowLeft-top-blockLeft-highPost (cornerLeft, elbowLeft, top, blockLeft, highPost): Isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors
- cornerLeft-elbowLeft-top-blockRight-highPost (cornerLeft, elbowLeft, top, blockRight, highPost): Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Elevator doors
- cornerLeft-elbowLeft-elbowRight-wingRight-blockLeft (cornerLeft, elbowLeft, elbowRight, wingRight, blockLeft): Low post isolation, Dribble drive and kick, Flare / stagger screens
- cornerLeft-elbowLeft-elbowRight-wingRight-blockRight (cornerLeft, elbowLeft, elbowRight, wingRight, blockRight): Side pick and roll, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-elbowLeft-elbowRight-wingRight-highPost (cornerLeft, elbowLeft, elbowRight, wingRight, highPost): Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens
- cornerLeft-elbowLeft-elbowRight-cornerRight-blockLeft (cornerLeft, elbowLeft, elbowRight, cornerRight, blockLeft): Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens
- cornerLeft-elbowLeft-elbowRight-cornerRight-highPost (cornerLeft, elbowLeft, elbowRight, cornerRight, highPost): Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-elbowRight-blockLeft-blockRight (cornerLeft, elbowLeft, elbowRight, blockLeft, blockRight): High pick and roll, Side pick and roll, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-elbowRight-blockLeft-highPost (cornerLeft, elbowLeft, elbowRight, blockLeft, highPost): Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-elbowRight-blockRight-highPost (cornerLeft, elbowLeft, elbowRight, blockRight, highPost): Low post isolation, Isolation, High-post hub, Dribble drive and kick, Backdoor cut, Flare / stagger screens
- cornerLeft-elbowLeft-wingRight-blockLeft-blockRight (cornerLeft, elbowLeft, wingRight, blockLeft, blockRight): High pick and roll, Side pick and roll, Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowLeft-wingRight-blockLeft-highPost (cornerLeft, elbowLeft, wingRight, blockLeft, highPost): High pick and roll, Side pick and roll, Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- cornerLeft-elbowLeft-wingRight-blockRight-highPost (cornerLeft, elbowLeft, wingRight, blockRight, highPost): Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- cornerLeft-elbowLeft-cornerRight-blockLeft-blockRight (cornerLeft, elbowLeft, cornerRight, blockLeft, blockRight): Isolation, Dribble drive and kick, Flare / stagger screens
- cornerLeft-elbowLeft-cornerRight-blockLeft-highPost (cornerLeft, elbowLeft, cornerRight, blockLeft, highPost): Isolation, Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens
- cornerLeft-elbowLeft-cornerRight-blockRight-highPost (cornerLeft, elbowLeft, cornerRight, blockRight, highPost): Dribble drive and kick, Backdoor cut, Down screen / pin-down, Flare / stagger screens
- cornerLeft-elbowLeft-blockLeft-blockRight-highPost (cornerLeft, elbowLeft, blockLeft, blockRight, highPost): Side pick and roll, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- cornerLeft-top-elbowRight-wingRight-blockLeft (cornerLeft, top, elbowRight, wingRight, blockLeft): Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-top-elbowRight-wingRight-blockRight (cornerLeft, top, elbowRight, wingRight, blockRight): Dribble drive and kick, Backdoor cut
- cornerLeft-top-elbowRight-wingRight-highPost (cornerLeft, top, elbowRight, wingRight, highPost): High pick and roll, Side pick and roll, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-top-elbowRight-blockLeft-blockRight (cornerLeft, top, elbowRight, blockLeft, blockRight): High pick and roll, Side pick and roll, Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- cornerLeft-top-elbowRight-blockLeft-highPost (cornerLeft, top, elbowRight, blockLeft, highPost): Isolation, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-top-elbowRight-blockRight-highPost (cornerLeft, top, elbowRight, blockRight, highPost): Flare / stagger screens
- cornerLeft-top-wingRight-blockLeft-blockRight (cornerLeft, top, wingRight, blockLeft, blockRight): Dribble drive and kick, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-top-wingRight-blockLeft-highPost (cornerLeft, top, wingRight, blockLeft, highPost): Side pick and roll, Flare / stagger screens, Spain pick and roll
- cornerLeft-top-wingRight-blockRight-highPost (cornerLeft, top, wingRight, blockRight, highPost): High pick and roll, Side pick and roll, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-top-cornerRight-blockLeft-blockRight (cornerLeft, top, cornerRight, blockLeft, blockRight): Isolation, Dribble drive and kick
- cornerLeft-top-cornerRight-blockLeft-highPost (cornerLeft, top, cornerRight, blockLeft, highPost): Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens
- cornerLeft-top-blockLeft-blockRight-highPost (cornerLeft, top, blockLeft, blockRight, highPost): Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowRight-wingRight-blockLeft-blockRight (cornerLeft, elbowRight, wingRight, blockLeft, blockRight): High pick and roll, Side pick and roll, Isolation, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- cornerLeft-elbowRight-wingRight-blockLeft-highPost (cornerLeft, elbowRight, wingRight, blockLeft, highPost): Isolation, Flare / stagger screens
- cornerLeft-elbowRight-wingRight-blockRight-highPost (cornerLeft, elbowRight, wingRight, blockRight, highPost): Isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- cornerLeft-elbowRight-blockLeft-blockRight-highPost (cornerLeft, elbowRight, blockLeft, blockRight, highPost): Backdoor cut, Flare / stagger screens
- cornerLeft-wingRight-blockLeft-blockRight-highPost (cornerLeft, wingRight, blockLeft, blockRight, highPost): Side pick and roll, Isolation, Backdoor cut, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- cornerLeft-cornerRight-blockLeft-blockRight-highPost (cornerLeft, cornerRight, blockLeft, blockRight, highPost): Isolation, Flare / stagger screens, Spain pick and roll
- wingLeft-elbowLeft-top-elbowRight-wingRight (wingLeft, elbowLeft, top, elbowRight, wingRight): Low post isolation, Dribble drive and kick, Flare / stagger screens
- wingLeft-elbowLeft-top-elbowRight-blockLeft (wingLeft, elbowLeft, top, elbowRight, blockLeft): High pick and roll, Side pick and roll, Low post isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- wingLeft-elbowLeft-top-elbowRight-blockRight (wingLeft, elbowLeft, top, elbowRight, blockRight): High pick and roll, Side pick and roll, Isolation, Dribble drive and kick, Backdoor cut, Flare / stagger screens, Spain pick and roll
- wingLeft-elbowLeft-top-elbowRight-highPost (wingLeft, elbowLeft, top, elbowRight, highPost): High pick and roll, Side pick and roll, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- wingLeft-elbowLeft-top-wingRight-blockLeft (wingLeft, elbowLeft, top, wingRight, blockLeft): High pick and roll, Side pick and roll, Dribble drive and kick, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- wingLeft-elbowLeft-top-wingRight-blockRight (wingLeft, elbowLeft, top, wingRight, blockRight): High pick and roll, Side pick and roll, Low post isolation, Isolation, Dribble drive and kick, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- wingLeft-elbowLeft-top-wingRight-highPost (wingLeft, elbowLeft, top, wingRight, highPost): Dribble drive and kick, Flare / stagger screens
- wingLeft-elbowLeft-top-blockLeft-blockRight (wingLeft, elbowLeft, top, blockLeft, blockRight): High pick and roll, Side pick and roll, Dribble drive and kick, Down screen / pin-down, Flare / stagger screens, Spain pick and roll
- wingLeft-elbowLeft-top-blockLeft-highPost (wingLeft, elbowLeft, top, blockLeft, highPost): Isolation, Dribble drive and kick, Flare / stagger screens
- wingLeft-elbowLeft-top-blockRight-highPost (wingLeft, elbowLeft, top, blockRight, highPost): Isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors
- wingLeft-elbowLeft-elbowRight-wingRight-blockLeft (wingLeft, elbowLeft, elbowRight, wingRight, blockLeft): High pick and roll, Elbow pick and roll (Horns), Side pick and roll, High-post hub, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- wingLeft-elbowLeft-elbowRight-wingRight-highPost (wingLeft, elbowLeft, elbowRight, wingRight, highPost): Low post isolation, Dribble drive and kick, Flare / stagger screens
- wingLeft-elbowLeft-elbowRight-blockLeft-blockRight (wingLeft, elbowLeft, elbowRight, blockLeft, blockRight): High pick and roll, Elbow pick and roll (Horns), Side pick and roll, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- wingLeft-elbowLeft-elbowRight-blockLeft-highPost (wingLeft, elbowLeft, elbowRight, blockLeft, highPost): Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- wingLeft-elbowLeft-elbowRight-blockRight-highPost (wingLeft, elbowLeft, elbowRight, blockRight, highPost): High pick and roll, Elbow pick and roll (Horns), Side pick and roll, High-post hub, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- wingLeft-elbowLeft-wingRight-blockLeft-blockRight (wingLeft, elbowLeft, wingRight, blockLeft, blockRight): High pick and roll, Side pick and roll, Isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- wingLeft-elbowLeft-wingRight-blockLeft-highPost (wingLeft, elbowLeft, wingRight, blockLeft, highPost): Low post isolation, Isolation, Dribble drive and kick, Flare / stagger screens
- wingLeft-elbowLeft-wingRight-blockRight-highPost (wingLeft, elbowLeft, wingRight, blockRight, highPost): Side pick and roll, Isolation, Flare / stagger screens, Spain pick and roll
- wingLeft-elbowLeft-blockLeft-blockRight-highPost (wingLeft, elbowLeft, blockLeft, blockRight, highPost): Down screen / pin-down, Flare / stagger screens, Elevator doors, Spain pick and roll
- wingLeft-top-elbowRight-blockLeft-blockRight (wingLeft, top, elbowRight, blockLeft, blockRight): High pick and roll, Side pick and roll, Low post isolation, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- wingLeft-top-elbowRight-blockLeft-highPost (wingLeft, top, elbowRight, blockLeft, highPost): Down screen / pin-down, Flare / stagger screens, Elevator doors
- wingLeft-top-elbowRight-blockRight-highPost (wingLeft, top, elbowRight, blockRight, highPost): High pick and roll, Side pick and roll, Isolation, Flare / stagger screens, Spain pick and roll
- wingLeft-top-wingRight-blockLeft-blockRight (wingLeft, top, wingRight, blockLeft, blockRight): Down screen / pin-down, Flare / stagger screens, Elevator doors
- wingLeft-top-wingRight-blockLeft-highPost (wingLeft, top, wingRight, blockLeft, highPost): Dribble drive and kick, Flare / stagger screens
- wingLeft-top-blockLeft-blockRight-highPost (wingLeft, top, blockLeft, blockRight, highPost): Low post isolation, Flare / stagger screens, Spain pick and roll
- wingLeft-elbowRight-blockLeft-blockRight-highPost (wingLeft, elbowRight, blockLeft, blockRight, highPost): Isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors
- wingLeft-wingRight-blockLeft-blockRight-highPost (wingLeft, wingRight, blockLeft, blockRight, highPost): Low post isolation, Down screen / pin-down, Flare / stagger screens, Elevator doors
- elbowLeft-top-elbowRight-blockLeft-blockRight (elbowLeft, top, elbowRight, blockLeft, blockRight): High pick and roll, Side pick and roll, Isolation, High-post hub, Dribble drive and kick, Flare / stagger screens, Spain pick and roll
- elbowLeft-top-elbowRight-blockLeft-highPost (elbowLeft, top, elbowRight, blockLeft, highPost): Isolation, Dribble drive and kick, Flare / stagger screens
- elbowLeft-top-blockLeft-blockRight-highPost (elbowLeft, top, blockLeft, blockRight, highPost): High pick and roll, Side pick and roll, Isolation, Flare / stagger screens, Spain pick and roll
- elbowLeft-elbowRight-blockLeft-blockRight-highPost (elbowLeft, elbowRight, blockLeft, blockRight, highPost): High pick and roll, Side pick and roll, Isolation, Flare / stagger screens, Spain pick and roll
