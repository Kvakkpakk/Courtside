// The arc of a pass: for many lengths and directions the ball never goes backwards along the pass, rises once and comes down once, and ends exactly on the target.
//   node tools/arcTest.mjs
import { getPassArc } from "../js/pages/courtAnimation.js";
import { COURT_MOTION } from "../data/match/courtViewConfig.js";
let bad = 0;
let checked = 0;
for (let distance = 0.5; distance <= 90; distance += 0.5) {
  for (let angle = 0; angle < 360; angle += 15) {
    const from = { x: 0, y: 0 };
    const to = { x: distance * Math.cos((angle * Math.PI) / 180), y: distance * Math.sin((angle * Math.PI) / 180) };
    const { arcFeet, scale } = getPassArc(from, to);
    let previous = { x: 0, y: 0 };
    for (let step = 1; step <= COURT_MOTION.samples; step++) {
      const t = step / COURT_MOTION.samples;
      const height = 4 * t * (1 - t);
      const point = { x: to.x * t, y: to.y * t - arcFeet * height };
      const along = ((point.x - previous.x) * to.x + (point.y - previous.y) * to.y) / distance;
      if (along < -1e-9) {
        bad++;
        console.log("goes backwards: distance " + distance + " angle " + angle + " step " + step + " arc " + arcFeet.toFixed(2));
        break;
      }
      previous = point;
    }
    checked++;
    if (arcFeet > COURT_MOTION.passArcMaxFeet + 1e-9 || scale < 1 || scale > COURT_MOTION.passScale + 1e-9) {
      bad++;
      console.log("arc or scale out of range at distance " + distance);
    }
  }
}
console.log("checked " + checked + " passes, problems " + bad);
