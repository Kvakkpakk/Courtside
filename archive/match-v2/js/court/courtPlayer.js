import { createTimeline } from "./courtTimeline.js";
import { addEvents } from "./courtBuild.js";
import { sceneAt } from "./courtSample.js";
import { createCourtScreen, renderCourt, resetCourtScreen } from "./courtRender.js";

// The clock of the court (Ola, 25 Dec): the model (courtTimeline.js) is built from the game's events as they come, and this plays it: a clock t runs forward in real time and the screen
// draws the court at t. Showing "the picture after event n" is moving the clock to the end of that event's scene, either by playing there or by jumping.
//
//   const player = createCourtPlayer(container);
//   player.show({ events, key, context, index, play, maxScenes })   // key: changes when the game (or the people on the court) change, the timeline is then made again
//   player.remainingMs()                                           // how long until the clock gets where show() sent it
//   player.sceneOf(index)                                          // the scene of an event (or the last one before it that has one)

export function createCourtPlayer(container) {
  const court = createCourtScreen(container);
  const player = {
    court,
    tl: undefined,
    key: undefined,
    builtTo: 0,
    t: 0,
    goal: undefined,
    ctx: undefined,
    frame: undefined,
    last: undefined,
    sample: undefined,
  };

  function draw() {
    if (player.tl === undefined || player.tl.scenes.length === 0 || player.ctx === undefined) {
      return;
    }
    player.sample = renderCourt(court, player.tl, Math.min(player.t, player.tl.endT), player.ctx);
  }

  court.onResize = () => draw();

  function loop(now) {
    player.frame = undefined;
    const dt = player.last === undefined ? 0 : Math.min(100, now - player.last);
    player.last = now;
    if (player.goal !== undefined) {
      player.t = Math.min(player.goal, player.t + dt);
      if (player.t >= player.goal) {
        player.goal = undefined;
      }
    }
    draw();
    if (player.goal !== undefined) {
      player.frame = requestAnimationFrame(loop);
    } else {
      player.last = undefined;
    }
  }

  function start() {
    if (player.frame === undefined) {
      player.last = performance.now();
      player.frame = requestAnimationFrame(loop);
    }
  }

  player.sceneOf = (index) => {
    if (player.tl === undefined) {
      return undefined;
    }
    for (let at = index; at >= 0; at--) {
      const scene = player.tl.sceneOfEvent.get(at);
      if (scene !== undefined) {
        return scene;
      }
    }
    return undefined;
  };

  player.remainingMs = () => (player.goal === undefined ? 0 : player.goal - player.t);

  player.show = function (spec) {
    const { events, key, context, index, play, maxScenes } = spec;
    player.ctx = spec.ctx;
    const rebuilt = player.tl !== undefined && player.builtTo > 0 && (events.length < player.builtTo || events[player.builtTo - 1] !== player.lastEvent);
    if (player.key !== key || player.tl === undefined || rebuilt) {
      player.key = key;
      player.tl = createTimeline();
      player.builtTo = 0;
      player.index = undefined;
      player.t = 0;
      player.goal = undefined;
      resetCourtScreen(court);
    }
    if (events.length > player.builtTo) {
      addEvents(player.tl, events, player.builtTo, events.length, context);
      player.builtTo = events.length;
      player.lastEvent = events[events.length - 1];
    }
    if (player.index === index && player.shownKey === key && court.scene !== undefined) {
      if (player.goal === undefined) {
        draw();
      }
      return true;
    }
    player.index = index;
    player.shownKey = key;
    const scene = player.sceneOf(index);
    if (scene === undefined) {
      return false;
    }
    const end = scene.t1 - 0.5;
    const tl = player.tl;
    if (play === true && court.scene !== undefined && end > player.t) {
      let from = player.t;
      // (Only the last few pictures are played; a bigger jump goes straight to the start of those.)
      const limit = maxScenes === undefined ? Infinity : maxScenes;
      const current = sceneAt(tl, from);
      if (scene.number - current.number > limit) {
        from = tl.scenes[scene.number - limit].t0;
      }
      player.t = from;
      player.goal = end;
      start();
    } else {
      player.t = end;
      player.goal = undefined;
      draw();
    }
    return true;
  };

  player.redraw = draw;
  container._player = player;
  return player;
}
