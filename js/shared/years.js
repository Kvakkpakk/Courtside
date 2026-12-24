import { FIRST_YEAR } from "../../data/league/seasonConfig.js";

// The calendar year on a trophy (Ola, 24 Dec): a season runs over the turn of the year (2026-27), so it carries the year it ends: season n is FIRST_YEAR + n.
export function getYearLabel(year) {
  return String(FIRST_YEAR + year);
}

// The whole season, "2026-27".
export function getSeasonLabel(year) {
  const start = FIRST_YEAR + year - 1;
  return start + "-" + String(start + 1).slice(2);
}
