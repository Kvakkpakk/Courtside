import { zones } from "../../data/match/zones.js";
import { LANE_WIDTH_FEET } from "../../data/match/laneConfig.js";

// Distance in feet from a point to the straight line segment between two points.
export function distanceToSegment(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;

  let along = 0;
  if (lengthSquared > 0) {
    along = ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared;
    along = Math.max(0, Math.min(1, along));
  }

  const closestX = start.x + along * dx;
  const closestY = start.y + along * dy;
  return Math.hypot(point.x - closestX, point.y - closestY);
}

// How many defenders stand in the passing lane between two zones (a weighted count, so it can be 0.4 or 1.7).
// The defender guarding the passer is left out, since he is not between the two.
// The defender guarding the receiver is left out too when receiverId is given (vision does this, since he is
// not between them). Pass difficulty leaves receiverId out so the receiver's own defender counts.
// defenders: [{ manId, x, y }], from createDefenders or advanceDefenders.
export function getLaneDefenders(fromZone, toZone, defenders, passerId, receiverId) {
  const start = zones[fromZone];
  const end = zones[toZone];

  let count = 0;
  for (const defender of defenders) {
    if (defender.manId === passerId || defender.manId === receiverId) {
      continue;
    }
    const distance = distanceToSegment(defender, start, end);
    count += Math.max(0, 1 - distance / LANE_WIDTH_FEET);
  }
  return count;
}
