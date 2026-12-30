import { COURT_MS_PER_UNIT, COURT_MIN_SEGMENT_MS } from "../../data/match3/courtReaderConfig.js";

// court3's one provider of a game (court-model-v3-schema.md section 2): events and frames in, positions at a court time out. Vertical slice version: positions only.
// Court time is milliseconds from the start of the record. Between two frames the figures move in a straight line (the recipe curves per move kind come later).

// record: { events, frames } as the engine's log writes them. Returns { duration, keys, sample(ms), getEvents() }.
export function createGameRecord(record) {
  const keys = [];
  let at = 0;
  let previous = null;
  // The moves of the events, by the frame they end in: a move with via points is drawn along its polyline, not in a straight line.
  const movesByFrame = new Map();
  for (const event of record.events) {
    if (event.moves !== undefined && event.frameId !== null) {
      movesByFrame.set(event.frameId, event.moves);
    }
  }
  for (const frame of record.frames) {
    if (previous !== null) {
      const units = Math.max(0, frame.second - previous.second);
      // Two frames with nothing changed take no time (the start frame and the frame before a drive); anything that moved, the ball too (a shot in the air), takes at least the minimum.
      // A segment lasts at least as long as its slowest move needs by the player's own speed (the moves carry that in seconds), so no figure is drawn running faster than he can.
      const moves = movesByFrame.get(frame.id) || [];
      const slowest = moves.reduce(function (most, move) { return Math.max(most, move.seconds || 0); }, 0);
      at += units === 0 && samePicture(previous, frame) ? 0 : Math.max(COURT_MIN_SEGMENT_MS, units * COURT_MS_PER_UNIT, slowest * COURT_MS_PER_UNIT);
    }
    keys.push({ ms: at, frame, moves: movesByFrame.get(frame.id) || [] });
    previous = frame;
  }

  function samePicture(a, b) {
    const sameBall = a.ball === b.ball || (a.ball !== null && b.ball !== null && a.ball.x === b.ball.x && a.ball.y === b.ball.y);
    return sameBall && a.players.every(function (player, index) {
      return player.x === b.players[index].x && player.y === b.players[index].y;
    });
  }

  function sample(ms) {
    if (keys.length === 0) {
      return { players: [], ball: null };
    }
    if (ms <= keys[0].ms) {
      return copy(keys[0].frame);
    }
    // The first key strictly after this time: frames that share a time (no time between them) are skipped over, and a time at or after the last frame shows the last frame.
    for (let i = 1; i < keys.length; i++) {
      if (ms < keys[i].ms) {
        const a = keys[i - 1];
        const b = keys[i];
        const share = b.ms === a.ms ? 1 : (ms - a.ms) / (b.ms - a.ms);
        const players = a.frame.players.map(function (player, index) {
            const other = b.frame.players[index];
            const move = b.moves.find(function (entry) { return entry.playerId === player.id && entry.via !== undefined; });
            if (move !== undefined) {
              const place = alongPath([move.from, ...move.via, move.to], share);
              return { id: player.id, x: place.x, y: place.y, heading: other.heading };
            }
            return { id: player.id, x: player.x + (other.x - player.x) * share, y: player.y + (other.y - player.y) * share, heading: other.heading };
        });
        return { players, ball: sampleBall(a, b, share, players) };
      }
    }
    return copy(keys[keys.length - 1].frame);
  }

  // The ball between two frames: held by the same player at both ends (a dribble, a drive), it stays in his hands wherever his path goes; otherwise (a pass, a shot, a
  // loose ball) it flies in a straight line.
  function holderOf(frame) {
    if (frame.ball === null) {
      return null;
    }
    const holder = frame.players.find(function (player) { return Math.hypot(player.x - frame.ball.x, player.y - frame.ball.y) < 0.05; });
    return holder === undefined ? null : holder.id;
  }

  function sampleBall(a, b, share, players) {
    if (a.frame.ball === null || b.frame.ball === null) {
      return b.frame.ball;
    }
    const holder = holderOf(a.frame);
    if (holder !== null && holder === holderOf(b.frame)) {
      const hands = players.find(function (player) { return player.id === holder; });
      return { x: hands.x, y: hands.y };
    }
    return { x: a.frame.ball.x + (b.frame.ball.x - a.frame.ball.x) * share, y: a.frame.ball.y + (b.frame.ball.y - a.frame.ball.y) * share };
  }

  // A point a share (0 to 1) of the way along a polyline, by length.
  function alongPath(points, share) {
    let total = 0;
    for (let i = 1; i < points.length; i++) {
      total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    }
    let left = total * share;
    for (let i = 1; i < points.length; i++) {
      const length = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
      if (left <= length || i === points.length - 1) {
        const part = length === 0 ? 1 : Math.min(1, left / length);
        return { x: points[i - 1].x + (points[i].x - points[i - 1].x) * part, y: points[i - 1].y + (points[i].y - points[i - 1].y) * part };
      }
      left -= length;
    }
    return points[points.length - 1];
  }

  function copy(frame) {
    return { players: frame.players.map(function (player) { return { ...player }; }), ball: frame.ball === null ? null : { ...frame.ball } };
  }

  return { duration: keys.length === 0 ? 0 : keys[keys.length - 1].ms, keys, sample, getEvents: function () { return record.events; } };
}
