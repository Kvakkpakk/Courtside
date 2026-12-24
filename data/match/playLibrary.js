// Real basketball plays by signature (Ola, 24 Dec: analyze every set shape, see what moves happen in it, then link the moves to real plays; a set then shows the plays
// that happen naturally in it). A play is a name and a test on the counts per 100 possessions that tools/setPlays.js measures for a shape ("pickAndRoll:from:<zone>" is a
// pick and roll with the screener starting in that zone, "offBallScreen:from:<zone>" an off-ball screen from that zone, "cut:from:<zone>", "drive:left/right", ...).
// Signatures are first guesses made of what the engine can measure now; plays that need moves it does not have yet are listed at the end with "needs".
function sum(counts, prefix, zones) {
  return zones.reduce(function (total, zone) { return total + (counts[prefix + zone] || 0); }, 0);
}
const ELBOWS = ["elbowLeft", "elbowRight", "highPost"];
const BLOCKS = ["blockLeft", "blockRight"];
const WINGS = ["wingLeft", "wingRight"];
const CORNERS = ["cornerLeft", "cornerRight"];
const THRESHOLD = 3;

export const PLAYS = [
  { label: "High pick and roll", text: "A guard and a big at the top: the big sets the screen above the arc.", matches: (c) => sum(c, "pickAndRoll:from:", ["top", "wingLeft", "wingRight"]) >= THRESHOLD * 2 },
  { label: "Elbow pick and roll (Horns)", text: "The screener starts at an elbow or high post, the ball handler at the top.", matches: (c) => sum(c, "pickAndRoll:from:", ELBOWS) >= THRESHOLD },
  { label: "Side pick and roll", text: "A screen on a wing, with the rest of the floor spaced.", matches: (c) => sum(c, "pickAndRoll:from:", WINGS) >= THRESHOLD },
  { label: "Low post isolation", text: "A big on the block with the ball.", matches: (c) => (c.lowPost || 0) >= THRESHOLD * 2 },
  { label: "Isolation", text: "One player against his man with the floor cleared.", matches: (c) => (c.isolation || 0) >= THRESHOLD * 2 },
  { label: "High-post hub", text: "The ball goes to the high post and the others cut or shoot around it.", matches: (c) => (c.highPost || 0) >= THRESHOLD },
  { label: "Dribble drive and kick", text: "A drive from the wing or top with shooters spaced.", matches: (c) => (c.drive || 0) >= THRESHOLD * 3 },
  { label: "Backdoor cut", text: "A wing cuts behind his defender to the rim.", matches: (c) => sum(c, "cut:from:", WINGS.concat(CORNERS)) >= THRESHOLD },
  { label: "Cut off the high post (UCLA cut)", text: "A guard passes to the high post and cuts off him to the rim.", matches: (c) => (c.highPost || 0) >= THRESHOLD && sum(c, "cut:from:", ["top", "wingLeft", "wingRight"]) >= THRESHOLD },
  { label: "Down screen / pin-down", text: "A player on the baseline or block screens for a shooter moving up to the wing.", matches: (c) => sum(c, "offBallScreen:from:", BLOCKS.concat(CORNERS)) >= THRESHOLD },
  { label: "Flare / stagger screens", text: "Off-ball screens for a shooter on the perimeter, from the wings and elbows.", matches: (c) => sum(c, "offBallScreen:from:", WINGS.concat(ELBOWS)) >= THRESHOLD * 2 },
  { label: "Elevator doors", text: "Two screeners open and close on a shooter running between them.", matches: (c) => sum(c, "offBallScreen:from:", BLOCKS) >= THRESHOLD * 2 },
  { label: "Spain pick and roll", text: "A pick and roll where a third player screens the screener's defender.", matches: (c) => (c.pickAndRoll || 0) >= THRESHOLD * 2 && (c.offBallScreen || 0) >= THRESHOLD * 2 },
  { label: "Five-out spacing", text: "Nobody inside; the floor is stretched to the arc.", matches: (c, shape) => shape.filter((z) => !BLOCKS.includes(z) && !ELBOWS.includes(z) && !z.startsWith("rim")).length === 5 },
];

// Plays decided but not measurable yet (they need moves the engine does not have): the flop (an off-ball screen into a curl), the "ghost screen" (slip), a handoff action.
export const NEEDS = ["The flop", "Hand-off action (dribble hand-off)", "Ghost screen / slip", "Zipper cut"];
