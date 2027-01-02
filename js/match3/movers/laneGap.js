import { getHexLine, getHexDistance, pointToHex, hexToPoint } from "../hex/hexGrid.js";
import { HEX_WIDTH_FEET } from "../../../data/match3/hexConfig.js";

// Rules (rule-inventory): OUT-16.
// How near a man stands to a pass, in tiles. The pass runs over the tiles of the straight line from the passer's tile to the receiver's (both ends in); a man's gap is the steps
// from his tile to the nearest of them: 0 on the line, 1 next to it. Anything with x and y is a man.
export function getLaneTiles(from, to) {
  return getHexLine(pointToHex(from), pointToHex(to));
}

// Whether a defender counts as a man in the lane of a pass: anyone but the two who guard the passer and the receiver, who always stand by the ends of the line. The receiver's
// man counts when he denies the pass (plays/deny.js): he then stands on the line. `receiverId` may be undefined (a pass that names no receiver).
export function isLaneDefender(context, defenderId, passerId, receiverId) {
  if (defenderId === context.matchup[passerId]) {
    return false;
  }
  return receiverId === undefined || defenderId !== context.matchup[receiverId] || (context.denying !== undefined && context.denying[defenderId] === true);
}

// { hexes (the gap in tiles), feet (the same gap as whole tiles of feet, for the steal chance), at (the middle of the line's nearest tile) } from one man to the lane.
export function getLaneGap(mover, laneTiles) {
  const tile = pointToHex(mover);
  let nearest = laneTiles[0];
  let hexes = Infinity;
  for (const laneTile of laneTiles) {
    const steps = getHexDistance(tile, laneTile);
    if (steps < hexes) {
      hexes = steps;
      nearest = laneTile;
    }
  }
  return { hexes, feet: hexes * HEX_WIDTH_FEET, at: hexToPoint(nearest) };
}
