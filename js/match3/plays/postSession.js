import { getHexKey, pointToHex } from "../hex/hexGrid.js";
import { DRIVE_POST_MOVE_NAMES } from "../../../data/match/driveConfig.js";
import { zoneOf } from "../movers/geometry.js";

// Rules (rule-inventory): OUT-19.
// The low-post session (plays/lowPost.js): `context.lowPost = { id, key, backedDown }` is set when the handler has entered the low post and lasts while he stands on the tile he is in.
// The post moves (the drop step and the spin, the drives from a block) are only his in a session: the post-up opens them.

// The stay of the handler recorded in `context[field]` (`{ id, key }` and more): set when he did the move, and it lasts while he stands on the tile he is in. Null when there is none.
export function getStay(context, field) {
  const session = context[field];
  const mover = context.floor.byId[context.handlerId];
  return session !== undefined && session.id === context.handlerId && session.key === getHexKey(pointToHex(mover)) ? session : null;
}

// The low-post session: he has entered the low post (the back-down is once in it).
export function getPostSession(context) {
  return getStay(context, "lowPost");
}

// The high post playmaking (plays/wait.js) and the face-up (plays/highPost.js) are each once for each stay on a tile.
export function getPlaymakingSession(context) {
  return getStay(context, "highPost");
}

export function getFaceUpSession(context) {
  return getStay(context, "faceUp");
}

// Are the steps of this man's zone post moves (a block)? They are his only in a session.
export function isPostMoveZone(point) {
  return DRIVE_POST_MOVE_NAMES[zoneOf(point)] !== undefined;
}
