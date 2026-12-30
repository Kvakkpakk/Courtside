// The defenders where they stand now ([{ id, x, y, player }]). One definition for the plays and the flow.
export function getDefendersNow(context) {
  return context.floor.movers.filter(function (mover) { return mover.side === "defense"; }).map(function (mover) { return { id: mover.id, x: mover.x, y: mover.y, player: context.defense.byId[mover.id] }; });
}
