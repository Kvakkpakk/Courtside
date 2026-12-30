// How the next possession starts, read from the events of the one that ended (docs/planned/flow-plan.md, "Steals and turnovers as starts"; GAME-08).
// A defensive rebound and a steal are live: the ball is in a man's hands and the break decision (flow/transition.js) comes first. A turnover nobody stole, a made basket and
// the rest are dead balls: they start with the inbound, which has no handler yet.
export function getNextStart(events, end) {
  if (end === "defensiveRebound") {
    const rebound = events.filter(function (event) { return event.type === "rebound"; }).pop();
    return { how: "defensiveRebound", handlerId: rebound.actor };
  }
  if (end === "turnover") {
    const lost = events.filter(function (event) { return event.type === "turnover"; }).pop();
    if (lost !== undefined && lost.stealerId !== null && lost.stealerId !== undefined) {
      // The two who lost it (the passer and the man he threw to) were watching the ball: they are late to turn and run (flow-plan.md, steals as starts).
      const pass = events.filter(function (event) { return event.type === "pass"; }).pop();
      const lostBy = [lost.actor].concat(pass !== undefined && pass.receiverId !== undefined && pass.actor === lost.actor ? [pass.receiverId] : []);
      return { how: "steal", handlerId: lost.stealerId, lostBy };
    }
    return { how: "deadBall" };
  }
  if (end === "keepBall") {
    return { how: "deadBall", keep: true };
  }
  return { how: end === "made" ? "madeBasket" : "deadBall" };
}
