import { NICKNAME_TIER_MIN, SKILL_NICKNAMES, COMBO_NICKNAMES, PRODUCTION_NICKNAMES, NAME_NICKNAMES, PLAIN_NICKNAMES } from "../../data/media/nicknameConfig.js";
import { fillSlots } from "./text.js";

// Nicknames (docs/planned/media.md): the journalists give them. chooseNickname makes the list of nicknames that fit a player (the qualifiers decide who can have which)
// and draws one, weighted toward the thing he is best at.

// The start of a last name that can take an ending: up to 4 letters, one more if it stops on a vowel.
function getLastShort(lastName) {
  const letters = lastName.replace(/[^A-Za-zÀ-ÿ]/g, "");
  let end = Math.min(4, letters.length);
  while (end < letters.length && end < 6 && /[aeiouyåæøäöü]/i.test(letters.charAt(end - 1))) {
    end += 1;
  }
  return letters.slice(0, end);
}

function nameSlots(player) {
  return { first: player.firstName, last: player.lastName, firstInitial: player.firstName.charAt(0).toUpperCase(), lastInitial: player.lastName.charAt(0).toUpperCase(), lastShort: getLastShort(player.lastName) };
}

function meetsWhen(player, when) {
  if (when.ageMin !== undefined && player.age < when.ageMin) { return false; }
  if (when.ageMax !== undefined && player.age > when.ageMax) { return false; }
  if (when.heightMin !== undefined && player.height < when.heightMin) { return false; }
  if (when.heightMax !== undefined && player.height > when.heightMax) { return false; }
  if (when.stat !== undefined && player[when.stat] < when.min) { return false; }
  return true;
}

// The best stats of a player, for the weight of a nickname that names one of them.
function getTopStats(player, count) {
  const names = Object.keys(SKILL_NICKNAMES);
  return names.slice().sort(function (a, b) { return player[b] - player[a]; }).slice(0, count);
}

// perGame is { points, assists, rebounds, steals, blocks } per game from the tournament in the news (may be missing).
export function getNicknameCandidates(player, perGame) {
  const list = [];
  const top = getTopStats(player, 3);
  for (const stat of Object.keys(SKILL_NICKNAMES)) {
    const rating = player[stat];
    const tiers = SKILL_NICKNAMES[stat];
    const focus = top.includes(stat) ? 2 : 1;
    if (rating >= NICKNAME_TIER_MIN[1]) {
      for (const text of tiers[1]) { list.push({ text: text, kind: "skill", weight: 3 * focus }); }
    }
    if (rating >= NICKNAME_TIER_MIN[0]) {
      for (const text of tiers[0]) { list.push({ text: text, kind: "skill", weight: (rating >= NICKNAME_TIER_MIN[1] ? 0.7 : 1.5) * focus }); }
    }
  }
  for (const combo of COMBO_NICKNAMES) {
    if (combo.needs.every(function (need) { return player[need[0]] >= need[1]; })) {
      for (const text of combo.texts) { list.push({ text: text, kind: "skill", weight: 3 }); }
    }
  }
  if (perGame !== undefined) {
    for (const entry of PRODUCTION_NICKNAMES) {
      if (perGame[entry.field] >= entry.perGame && entry.needs.every(function (need) { return player[need[0]] >= need[1]; })) {
        for (const text of entry.texts) { list.push({ text: text, kind: "skill", weight: 4 }); }
      }
    }
  }
  const slots = nameSlots(player);
  for (const entry of NAME_NICKNAMES) {
    if (meetsWhen(player, entry.when)) {
      list.push({ text: fillSlots(entry.text, slots), kind: "name", weight: 1.2 });
    }
  }
  for (const text of PLAIN_NICKNAMES) {
    list.push({ text: text, kind: "plain", weight: 0.35 });
  }
  return list.filter(function (entry) { return entry.text.length <= 24 && !/\{/.test(entry.text); });
}

// Draws one for the player, never one that someone already has. Returns { text, kind } or null.
export function chooseNickname(player, perGame, taken, random) {
  const candidates = getNicknameCandidates(player, perGame).filter(function (entry) { return !taken.has(entry.text.toLowerCase()); });
  const total = candidates.reduce(function (sum, entry) { return sum + entry.weight; }, 0);
  if (total <= 0) {
    return null;
  }
  let roll = random() * total;
  for (const entry of candidates) {
    roll -= entry.weight;
    if (roll < 0) {
      return { text: entry.text, kind: entry.kind };
    }
  }
  return candidates[candidates.length - 1];
}
