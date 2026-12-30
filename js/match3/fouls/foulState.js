// The fouls of a game as it runs: personal fouls per player, team fouls per period and who is out (GAME-15, FOUL-01). The box score reads the events, not this; this is what the
// rules need while the game goes on (the bonus, who may come on).
export function createFoulState(limit) {
  return { limit: limit === undefined ? 6 : limit, personal: {}, team: { home: 0, away: 0 }, out: {}, stays: {} };
}

// A foul by `fouler` of `side`. A defensive foul counts as a team foul, an offensive one does not. Returns the counts after it.
export function addFoul(state, fouler, side, offensive) {
  state.personal[fouler] = (state.personal[fouler] || 0) + 1;
  if (!offensive) {
    state.team[side] += 1;
  }
  return { personal: state.personal[fouler], team: state.team[side] };
}

export function resetTeamFouls(state) {
  state.team.home = 0;
  state.team.away = 0;
}

// A man who may not play on: fouled out or ejected (the reason is the event's name).
export function markOut(state, id, reason) {
  state.out[id] = reason;
}

export function isOut(state, id) {
  return state.out[id] !== undefined;
}

// A man one foul from the limit is in trouble (the coach's own risk rule, FOUL-02, waits for the coach layer).
export function isInTrouble(state, id) {
  return (state.personal[id] || 0) >= state.limit - 1;
}

// A man who fouled out with nobody to replace him stays on the floor (NBA rule 3, section I: no team may be reduced below five): he is no longer out, and every personal foul he commits
// from then on is also a technical foul, one free throw for the other team.
export function keepOnFloor(state, id) {
  delete state.out[id];
  state.stays[id] = true;
}

export function staysOn(state, id) {
  return state.stays[id] === true;
}
