import { UNITS_PER_SECOND } from "./timeConfig.js";
// Numbers the season layer's readers of a match3 result use (js/season/readers/, js/progression/resultUnits.js). The engine knows nothing of them.
// Seconds in a minute: a player's minutes are his units on the floor divided by this (the time model: one unit is one second).
export const UNITS_PER_MINUTE = 60 * UNITS_PER_SECOND;
// The progression bars fill per possession on the floor (progressionConfig POSSESSION_USE). Both teams' possessions are about 200 in the 2,880 seconds of a game, so
// one possession stood for about 14.4 units; the engine has no fixed possession count, so a man's floor units are divided by this to get the same fill.
export const PROGRESSION_UNITS_PER_POSSESSION = 14.4 * UNITS_PER_SECOND;
// How a turnover cause maps to the steal that earns a bar: a pass taken in the lane, or the ball taken from the handler.
export const STEAL_LANE_CAUSES = ["intercepted"];
