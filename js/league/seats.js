import { SEATS } from "../../data/league/seatConfig.js";

// What the player's seat gives him a hand in (docs/planned/league.md, staff seats). A save carries seat = { kind, teamIds, playerId }.

// The teams whose roster the player runs himself (GM, owner and sandbox).
export function getRosterTeamIds(save) {
  const seat = save.seat;
  return seat !== undefined && (seat.kind === "gm" || seat.kind === "sandbox") ? seat.teamIds : [];
}

// The players whose training focus the player chooses: his own player, or the players of a team he coaches or controls. The AI chooses for everyone else.
export function getFocusPlayerIds(save) {
  const seat = save.seat;
  if (seat === undefined) {
    return new Set();
  }
  if (seat.kind === "player") {
    return new Set(seat.retired ? [] : [seat.playerId]);
  }
  if (seat.kind === "coach" || seat.kind === "sandbox") {
    return new Set(save.playerDatabase.filter(function (player) { return seat.teamIds.includes(player.teamId); }).map(function (player) { return player.id; }));
  }
  return new Set();
}

export function getSeat(save) {
  return SEATS.find(function (seat) { return save.seat !== undefined && seat.id === save.seat.kind; });
}
