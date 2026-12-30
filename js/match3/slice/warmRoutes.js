// An optional warm-up (Ola, 26 Dec): run throwaway possessions for each set on a fixed seed so the first real possessions already find their routes. It changes no result
// (the cache is exact), so it may run behind a loading or lineup screen, or not at all. The caller may spread the work over frames: `warmRoutes` takes the setups and a first and last
// index (all of them by default), so a screen can run a slice per frame.
import { runSlicePossession } from "./runSlicePossession.js";
import { ROUTE_WARM_POSSESSIONS_PER_SET } from "../../../data/match3/moverConfig.js";

export const WARM_SEED = 4242;

// setups: one per set a team brings into the game (and per side that has the ball): { team, offense, defense, matchup }, without seed and possession.
export function warmRoutes(cache, setups, from, to) {
  const count = setups.length * ROUTE_WARM_POSSESSIONS_PER_SET;
  const last = to === undefined ? count : Math.min(count, to);
  for (let i = from === undefined ? 0 : from; i < last; i++) {
    const setup = setups[i % setups.length];
    runSlicePossession({ ...setup, seed: WARM_SEED, possession: i, routeCache: cache });
  }
  return last;
}
