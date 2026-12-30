import { COURT_CHECK } from "./courtChecksConfigV1.js";

// The court checks (see docs/animation-checks.md): run every frame while on, they find what looks unreal by number: a figure too fast or jumping, someone upside down, the ball lost,
// players on top of each other, a player far out of bounds, a referee on the bench side, an event that ends with the ball with the wrong man. Used by the Shift+D overlay
// (courtDebug.js) and by checks/run_checks.mjs. They read the picture only and change nothing.

const HALF_WIDTH_FEET = 25;
const BASELINE_NEAR = 32;
const BASELINE_FAR = -62;

function kindOf(id, group) {
  const key = String(id);
  if (key.startsWith("referee-")) {
    return "referee";
  }
  if (key.startsWith("coach-")) {
    return "coach";
  }
  return group.classList.contains("court__token--bench") ? "bench" : "person";
}

// A figure that is still walking to his place (a glide that has not ended) is not checked for where he stands, only for how he moves.
function gliding(group) {
  return group._glide !== undefined && group._glide.playState === "running";
}

function place(group) {
  const matrix = new DOMMatrix(getComputedStyle(group).transform);
  return { x: matrix.e, y: matrix.f };
}

export function createChecks(court) {
  const checks = {
    violations: [],
    counts: {},
    frames: 0,
    last: new Map(),
    lastBall: undefined,
    lastTime: 0,
    lastSerial: -1,
    since: new Map(),
    reported: new Map(),
    checkedDraws: new Set(),
  };

  function add(now, type, id, detail) {
    const key = type + ":" + id;
    const before = checks.reported.get(key);
    checks.counts[type] = (checks.counts[type] || 0) + 1;
    if (before !== undefined && now - before < 1000) {
      return;
    }
    checks.reported.set(key, now);
    const log = court.drawLog === undefined ? undefined : court.drawLog[court.drawLog.length - 1];
    checks.violations.push({ at: Math.round(now), type, id: String(id), detail, index: log === undefined ? undefined : log.index, possession: log === undefined ? undefined : log.possession, event: log === undefined ? undefined : log.type });
    if (checks.violations.length > COURT_CHECK.maxViolations) {
      checks.violations.shift();
    }
  }

  // A condition that must hold for a time before it is reported: returns true when it has lasted ms.
  function lasts(now, key, condition, ms) {
    if (!condition) {
      checks.since.delete(key);
      return false;
    }
    if (!checks.since.has(key)) {
      checks.since.set(key, now);
    }
    return now - checks.since.get(key) >= ms;
  }

  // After a possession has been played on the court: each kind of event the engine counted in it (shots made and missed, blocks, free throws, rebounds, turnovers, fouls,
  // timeouts, substitutions) must have been drawn that many times. Only a possession that was played from the one before (not reached by a jump of the slider).
  const COUNTED = ["shot", "freeThrows", "rebound", "turnover", "foul", "inboundFoul", "missedFoul", "timeout", "substitution"];
  function reconcile(now, possession) {
    if (court.eventsRef === undefined || court.drawLog === undefined) {
      return;
    }
    // (A timeout or a substitution is drawn on the picture before it, so the possession it belongs to is the one of the event, not of the picture.)
    const owner = (entry) => (entry.stoppageKey !== undefined && court.eventsRef[entry.stoppageKey] !== undefined ? court.eventsRef[entry.stoppageKey].possession : entry.possession);
    const played = court.drawLog.some((entry) => owner(entry) === possession - 1) && court.drawLog.some((entry) => owner(entry) === possession);
    if (!played) {
      return;
    }
    const expected = {};
    for (const event of court.eventsRef) {
      if (event.possession === possession && COUNTED.includes(event.type)) {
        const key = event.type === "shot" ? (event.blocked ? "shot:blocked" : event.made ? "shot:made" : "shot:missed") : event.type;
        expected[key] = (expected[key] || 0) + 1;
      }
    }
    const drawn = {};
    const seen = new Set();
    for (const entry of court.drawLog) {
      if (owner(entry) !== possession || !COUNTED.includes(entry.type)) {
        continue;
      }
      const key = entry.type === "shot" ? (entry.blocked ? "shot:blocked" : entry.made ? "shot:made" : "shot:missed") : entry.type;
      const id = key + "#" + (entry.stoppageKey !== undefined ? entry.stoppageKey : entry.index);
      if (!seen.has(id)) {
        seen.add(id);
        drawn[key] = (drawn[key] || 0) + 1;
      }
    }
    for (const key of Object.keys(expected)) {
      if ((drawn[key] || 0) < expected[key]) {
        add(now, "books", possession + ":" + key, "possession " + possession + ": the engine counted " + expected[key] + " " + key + ", the court drew " + (drawn[key] || 0));
      }
    }
  }

  checks.step = function (now) {
    checks.frames += 1;
    const dt = now - checks.lastTime;
    const measure = checks.lastTime > 0 && dt > 4 && dt < COURT_CHECK.frameMaxMs && court.drawSerial === checks.lastSerial;
    const benchSign = court.benchMirrored ? -1 : 1;
    const people = [];
    for (const [id, group] of court.tokens) {
      const kind = kindOf(id, group);
      const at = place(group);
      const before = checks.last.get(id);
      if (before !== undefined && measure) {
        const speed = (Math.hypot(at.x - before.x, at.y - before.y) / dt) * 1000;
        if (speed > COURT_CHECK.personFeetPerSecond) {
          const glide = group._glide;
          const timing = glide === undefined ? undefined : glide.effect.getTiming();
          add(now, "speed", id, kind + " " + Math.round(speed) + " ft/s, from (" + before.x.toFixed(1) + "," + before.y.toFixed(1) + ") to (" + at.x.toFixed(1) + "," + at.y.toFixed(1) + "), glide " + (glide === undefined ? "none" : glide.playState + " " + Math.round(glide.currentTime) + "/" + Math.round(Number(timing.duration)) + " ms delay " + Math.round(Number(timing.delay || 0)) + (glide === undefined ? "" : ", easing " + timing.easing + ", keyframes " + glide.effect.getKeyframes().map((k) => k.transform).join(" -> "))));
        }
      }
      checks.last.set(id, at);
      // Upright: the figure's own group turned the other way than the court, so on the screen it is straight.
      const spin = group._spin;
      if (spin !== undefined && spin.getScreenCTM !== undefined) {
        const matrix = spin.getScreenCTM();
        const root = court.svg.getScreenCTM();
        if (matrix !== null && root !== null) {
          let angle = (Math.atan2(matrix.b, matrix.a) - Math.atan2(root.b, root.a)) * 180 / Math.PI;
          angle = ((angle + 540) % 360) - 180;
          if (Math.abs(angle) > COURT_CHECK.uprightDegrees) {
            add(now, "upright", id, kind + " " + Math.round(angle) + " deg");
          }
        }
      }
      if (kind === "referee" && Math.abs(at.x) > 8 && Math.sign(at.x) === benchSign) {
        add(now, "refSide", id, "referee on the bench side (x " + Math.round(at.x) + ")");
      }
      if (kind === "person") {
        people.push({ id, at, moving: gliding(group) });
        const outside = !gliding(group) && Math.abs(at.x) > HALF_WIDTH_FEET + COURT_CHECK.outFeet || at.y > BASELINE_NEAR + COURT_CHECK.outFeet || at.y < BASELINE_FAR - COURT_CHECK.outFeet;
        if (lasts(now, "out:" + id, outside, COURT_CHECK.outMs)) {
          add(now, "outOfBounds", id, "x " + Math.round(at.x) + " y " + Math.round(at.y));
        }
      }
    }
    for (let a = 0; a < people.length; a++) {
      for (let b = a + 1; b < people.length; b++) {
        const close = !people[a].moving && !people[b].moving && Math.hypot(people[a].at.x - people[b].at.x, people[a].at.y - people[b].at.y) < COURT_CHECK.minGapFeet;
        if (lasts(now, "gap:" + people[a].id + ":" + people[b].id, close, COURT_CHECK.minGapMs)) {
          add(now, "overlap", people[a].id + "+" + people[b].id, "on top of each other");
        }
      }
    }
    // Nothing is drawn in place of something else: a timeout or a substitution is shown on the picture of an event only after that event itself was drawn (its motion played).
    const newest = court.drawLog === undefined ? undefined : court.drawLog[court.drawLog.length - 1];
    if (newest !== undefined && newest.serial !== checks.lastLogSerial) {
      checks.lastLogSerial = newest.serial;
      if ((newest.type === "timeout" || newest.type === "substitution") && newest.index !== undefined && newest.index >= 0) {
        const shownBefore = court.drawLog.some((entry) => entry !== newest && entry.index === newest.index && entry.type !== "timeout" && entry.type !== "substitution");
        // (A stoppage on a picture with no event of its own, e.g. after a jump in the slider, has nothing to replace: only a picture that has an event is checked.)
        const playing = court.drawLog.some((entry) => entry.index !== newest.index && entry.possession === newest.possession);
        if (!shownBefore && playing && newest.hadEvent === true) {
          add(now, "replaced", newest.index, newest.type + " drawn in place of the event of picture " + newest.index + " (its own motion was never drawn)");
        }
      }
    }
    // The books: what the page counts (the score, the box score, the timeouts, the lineup changes) must be what the court showed (see reconcile).
    if (newest !== undefined && newest.possession !== undefined && newest.possession !== checks.currentPossession) {
      if (checks.currentPossession !== undefined) {
        reconcile(now, checks.currentPossession);
      }
      checks.currentPossession = newest.possession;
    }
    // The ball.
    const log = court.drawLog === undefined ? undefined : court.drawLog[court.drawLog.length - 1];
    const ball = court.ball;
    if (ball !== undefined && ball.parentNode !== null) {
      const at = place(ball);
      const flying = court.ballAnimations.some((animation) => animation.playState === "running");
      if (checks.lastBall !== undefined && measure) {
        const speed = (Math.hypot(at.x - checks.lastBall.x, at.y - checks.lastBall.y) / dt) * 1000;
        if (speed > COURT_CHECK.ballFeetPerSecond) {
          add(now, "ballSpeed", "ball", Math.round(speed) + " ft/s");
        }
      }
      checks.lastBall = at;
      // (A dead ball in a substitution, a timeout or a shot that is still on its way to the floor rests where it is: not checked.)
      const resting = log !== undefined && ["shot", "substitution", "timeout", "missedFoul", "freeThrows", "foul", "tip"].includes(log.type);
      if (!flying && !resting) {
        let nearest = Infinity;
        for (const entry of checks.last) {
          if (court.tokens.has(entry[0]) && kindOf(entry[0], court.tokens.get(entry[0])) === "person") {
            nearest = Math.min(nearest, Math.hypot(at.x - entry[1].x, at.y - entry[1].y));
          }
        }
        const hoops = [-62 + 4, 32 - 4].map((y) => Math.hypot(at.x, at.y - y));
        // (The man the picture gives the ball to is still on his way to it, e.g. a substitute who walks in from the bench after a jump in the slider: the ball waits for him.)
        const holderToken = log === undefined ? undefined : court.tokens.get(String(log.ballId));
        const waiting = holderToken !== undefined && gliding(holderToken);
        const lost = !waiting && nearest > COURT_CHECK.ballNearFeet && Math.min(...hoops) > COURT_CHECK.hoopNearFeet;
        if (lasts(now, "ballLost", lost, COURT_CHECK.ballLostMs)) {
          const holder = log === undefined ? undefined : court.tokens.get(String(log.ballId));
          const holderAt = holder === undefined ? undefined : place(holder);
          add(now, "ballLost", "ball", "nobody within " + Math.round(nearest) + " ft; ball (" + Math.round(at.x) + "," + Math.round(at.y) + "), the picture's holder " + (log === undefined ? "?" : log.ballId) + (holderAt === undefined ? " (no token)" : " (" + Math.round(holderAt.x) + "," + Math.round(holderAt.y) + ")") + ", ball motion " + (court.ballAnimations.length) + " animations");
        }
      } else {
        checks.since.delete("ballLost");
      }
    }
    // The end of an event's motion: the ball is with the man it should be with.
    if (log !== undefined && log.expect !== undefined && !checks.checkedDraws.has(log.serial) && now >= log.endsAt - COURT_CHECK.endCheckBeforeMs) {
      checks.checkedDraws.add(log.serial);
      const ballAt = ball === undefined ? undefined : place(ball);
      for (const expect of log.expect) {
        const group = expect.id === undefined ? undefined : court.tokens.get(String(expect.id));
        const target = expect.hoop !== undefined ? expect.hoop : group === undefined ? undefined : place(group);
        if (target !== undefined && ballAt !== undefined) {
          const distance = Math.hypot(ballAt.x - target.x, ballAt.y - target.y);
          if (distance > COURT_CHECK.endNearFeet[expect.kind]) {
            const glide = group === undefined ? undefined : group._glide;
            const timing = glide === undefined ? undefined : glide.effect.getTiming();
            const left = glide === undefined ? "no glide" : glide.playState + ", " + Math.round(Number(timing.duration) + Number(timing.delay || 0) - glide.currentTime) + " ms left";
            const ballRuns = court.ballAnimations.filter((animation) => animation.playState === "running").length;
            add(now, "eventEnd", log.index, expect.kind + ": the ball is " + distance.toFixed(1) + " ft from " + (expect.id === undefined ? "the hoop" : expect.id) + " (the man: " + left + "; ball animations running " + ballRuns + "; the check is " + Math.round(log.endsAt - now) + " ms before the end of the draw)");
          }
        }
      }
    }
    checks.lastTime = now;
    checks.lastSerial = court.drawSerial;
  };

  checks.summary = function () {
    return { frames: checks.frames, counts: { ...checks.counts }, violations: checks.violations.slice() };
  };
  return checks;
}

// Starts the checks on a court (each frame), once.
export function startChecks(court) {
  if (court.checks !== undefined) {
    return court.checks;
  }
  court.checks = createChecks(court);
  const loop = function (now) {
    try {
      court.checks.step(now);
    } catch (error) {
      court.checks.error = String(error);
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return court.checks;
}
