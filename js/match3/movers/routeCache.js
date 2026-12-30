// The route cache (Ola, 26 Dec): one object for a league, shared by every game (live, simulated, replayed). It only remembers the answer of a search for the exact situation, so
// it never changes a result; see getCachedDetour in pathPlanner.js. A full cache is emptied (speed is lost, no result changes).
import { ROUTE_CACHE_LIMIT } from "../../../data/match3/moverConfig.js";

export function createRouteCache(limit) {
  return { map: new Map(), limit: limit === undefined ? ROUTE_CACHE_LIMIT : limit, hits: 0, misses: 0 };
}

export function getRouteCacheStats(cache) {
  const total = cache.hits + cache.misses;
  return { entries: cache.map.size, hits: cache.hits, misses: cache.misses, hitShare: total === 0 ? 0 : cache.hits / total };
}

// The part of a figure's timing that goes into a key: his minimum seconds and his speed numbers, exactly.
export function getSpeedKey(minSeconds, speed) {
  return [minSeconds, speed.top, speed.accel].join("/");
}
