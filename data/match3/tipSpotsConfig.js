// Where the ten stand at a jump ball (flow/tipOff.js). The attacker's frame of the team that wins the tip (x sideways from the middle, y feet from the baseline of the basket it
// attacks), the centre circle at y 47 with the radius 6: the two jumpers face each other at the centre, the other eight stand just outside the circle, the teams alternating
// (the same pattern as the old court view's COURT_TIP, now the engine's own).
export const TIP_SPOTS = {
  centre: { x: 0, y: 47 },
  winner: { x: -1.5, y: 47 },
  loser: { x: 1.5, y: 47 },
  around: {
    offense: [{ x: 6.9, y: 51 }, { x: -6.9, y: 51 }, { x: -6.9, y: 43 }, { x: 6.9, y: 43 }],
    defense: [{ x: 0, y: 55 }, { x: 0, y: 39 }, { x: 9, y: 47 }, { x: -9, y: 47 }],
  },
};
