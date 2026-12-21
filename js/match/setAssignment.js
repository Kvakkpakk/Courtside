import { sets } from "../../data/match/sets.js";
import { zones } from "../../data/match/zones.js";
import { POSITION_POINTS, PLAYTYPE_POINTS, SHOOTING_BASELINE, SHOOTING_POINTS_PER_RATING, SHOOTING_CEILING } from "../../data/match/setConfig.js";

// How well a player suits a slot: points for his position and for playtypes in his loadout.
function scorePlayerForSlot(player, slot) {
  let score = 0;

  const positionRank = slot.positions.indexOf(player.positions[0]);
  if (positionRank !== -1 && positionRank < POSITION_POINTS.length) {
    score += POSITION_POINTS[positionRank];
  }

  for (const playtypeId of slot.playtypes) {
    if (player.loadout.includes(playtypeId)) {
      score += PLAYTYPE_POINTS;
    }
  }

  if (zones[slot.zone].shotType === "threePoint") {
    score += Math.max(0, player.threePoint - SHOOTING_BASELINE) * SHOOTING_POINTS_PER_RATING;
  }

  return score;
}

// The most points anyone could earn for a slot, used to turn a score into a percentage.
function getMaxSlotScore(slot) {
  let maxScore = POSITION_POINTS[0] + slot.playtypes.length * PLAYTYPE_POINTS;
  if (zones[slot.zone].shotType === "threePoint") {
    maxScore += (SHOOTING_CEILING - SHOOTING_BASELINE) * SHOOTING_POINTS_PER_RATING;
  }
  return maxScore;
}

// Finds the best way to place players in the slots of a set.
// players: the players on the court or the whole roster.
// Returns { assignment, score }: one player id per slot, and its points.
// Tries every way to fill the slots, which is fast enough for a roster of 12 (95,040 ways).
function findBestAssignment(setId, players) {
  const slots = sets[setId].slots;
  let bestAssignment = [];
  let bestScore = -1;

  function tryFillingSlot(slotIndex, usedIds, score, assignment) {
    if (slotIndex === slots.length) {
      if (score > bestScore) {
        bestScore = score;
        bestAssignment = [...assignment];
      }
      return;
    }

    for (const player of players) {
      if (usedIds.includes(player.id)) {
        continue;
      }
      assignment.push(player.id);
      usedIds.push(player.id);
      tryFillingSlot(slotIndex + 1, usedIds, score + scorePlayerForSlot(player, slots[slotIndex]), assignment);
      usedIds.pop();
      assignment.pop();
    }
  }

  tryFillingSlot(0, [], 0, []);
  return { assignment: bestAssignment, score: bestScore };
}

// Creates the default assignment for a set: one player id per slot.
export function createDefaultAssignment(setId, players) {
  return findBestAssignment(setId, players).assignment;
}

// How well a set fits a group of players, from 0 to 100, with the best assignment for it.
// Use the whole roster, or the best starting five, to score a team.
export function getSetFit(setId, players) {
  const result = findBestAssignment(setId, players);
  let maxScore = 0;
  for (const slot of sets[setId].slots) {
    maxScore += getMaxSlotScore(slot);
  }
  return { assignment: result.assignment, fit: Math.round((100 * result.score) / maxScore) };
}

// Scores every given set and returns them from the best fit to the worst.
export function rankSetsByFit(setIds, players) {
  return setIds
    .map(function (setId) {
      return { setId: setId, ...getSetFit(setId, players) };
    })
    .sort(function (a, b) {
      return b.fit - a.fit;
    });
}

// Puts a player in a slot. If he already stands in another slot, the two players swap places.
// If he is not in the set (for example from the bench), he replaces the player in that slot.
// Returns a new assignment and leaves the old one unchanged.
export function swapPlayerIntoSlot(assignment, slotIndex, playerId) {
  const newAssignment = [...assignment];
  const otherSlotIndex = newAssignment.indexOf(playerId);

  if (otherSlotIndex !== -1) {
    newAssignment[otherSlotIndex] = newAssignment[slotIndex];
  }
  newAssignment[slotIndex] = playerId;

  return newAssignment;
}

// The zone each player stands in, for the vision and pass difficulty code: [{ id, zone }].
export function getPlayerZones(setId, assignment) {
  return assignment.map(function (playerId, slotIndex) {
    return { id: playerId, zone: sets[setId].slots[slotIndex].zone };
  });
}
