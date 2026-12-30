import { POSES, LAYOUTS, STORY_PORTRAITS, CARD_MOODS } from "../../data/media/poseConfig.js";
import { createAvatarSvg, AVATAR_BOX_FULL, AVATAR_BOX_SEATED } from "../shared/avatar.js";
import { createCoachSvg } from "../shared/coachAvatar.js";
import { getLook, getCoachLook } from "../generation/look.js";
import { getKits } from "../generation/kit.js";
import { getRosterPlayers } from "../league/rosters.js";
import { hashText, createSeededRandom } from "../shared/seeded.js";

// Portraits from the pose database (data/media/poseConfig.js): one pose for a player card, or several people in one picture for a front page
// (the most impactful players and the coach of a team that is doing great).

const FULL_BOX = AVATAR_BOX_FULL;
const BUST_BOX = AVATAR_BOX_SEATED;

function pickPose(random, mood, kind, framing, cardOnly) {
  let pool = POSES.filter(function (pose) {
    return pose.moods.includes(mood) && (pose.who === "both" || pose.who === kind) && (framing === undefined || pose.framing === framing) && (cardOnly !== true || pose.card === true);
  });
  if (pool.length === 0) {
    pool = POSES.filter(function (pose) { return pose.moods.includes("neutral") && (pose.who === "both" || pose.who === kind) && pose.framing === "full" && (cardOnly !== true || pose.card === true); });
  }
  return pool[Math.floor(random() * pool.length)];
}

// An avatar svg with its own position and width inside a bigger picture (the outer svg tag is rewritten, the clip ids stay unique).
function placeSvg(svg, box, x, y, width) {
  const height = (width * box[3]) / box[2];
  return svg.replace(/<svg class="avatar" viewBox="[^"]*"/, '<svg class="avatar" x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" viewBox="' + box.join(" ") + '"');
}

function drawSubject(subject, pose) {
  const box = pose.framing === "bust" ? BUST_BOX : FULL_BOX;
  const options = { expression: pose.expression, pose: pose.arms, prop: pose.prop, age: subject.entity.age, seated: false, items: subject.entity.holds };
  let svg;
  if (subject.kind === "coach") {
    svg = createCoachSvg(getCoachLook(subject.entity), Object.assign(options, { tieColor: subject.kit.jersey }));
  } else {
    svg = createAvatarSvg(getLook(subject.entity), Object.assign(options, { kit: subject.kit }));
  }
  return { svg: svg, box: box };
}

// The most impactful players of a team (by value, the way the rosters are ordered).
export function getTeamStars(save, team, count) {
  return getRosterPlayers(save.playerDatabase, team.id).slice(0, count);
}


// A single player in a pose of the database, as an svg string. mood: see MOODS; seed: any text (the same text gives the same pose).
// cardOnly: only the poses that may be the default of a player card (pose.card); with a fixed seed each player keeps the same pose.
export function createPlayerPortrait(player, team, mood, seed, framing, cardOnly) {
  const random = createSeededRandom(hashText("pose|" + seed + "|" + player.id));
  const pose = pickPose(random, mood, "player", framing, cardOnly);
  const kit = team ? getKits(team).home : undefined;
  const drawn = drawSubject({ kind: "player", entity: player, kit: kit }, pose);
  return { svg: drawn.svg, pose: pose };
}

// The mood of a player card: how the player is doing.
export function getCardMood(player, progress) {
  if (player.nickname !== undefined && player.nickname !== null) {
    return CARD_MOODS.hot;
  }
  return CARD_MOODS.default;
}

// A group picture for a story about a team: a layout from the story's preferences that the team can fill (a trio needs three players and the coach), the
// most impactful players in front, the coach where the layout has one. Returns an svg string or null.
export function createStoryPortrait(save, story, seed) {
  const config = STORY_PORTRAITS[story.type];
  if (config === undefined) {
    return null;
  }
  const random = createSeededRandom(hashText("story|" + seed + "|" + story.type + "|" + story.headline));
  const mood = config.mood[Math.floor(random() * config.mood.length)];
  if (config.subject === "player") {
    const player = save.playerDatabase.find(function (entry) { return entry.id === story.playerId; });
    if (player === undefined) {
      return null;
    }
    const team = save.teams.find(function (entry) { return entry.id === player.teamId; });
    const drawn = createPlayerPortrait(player, team, mood, seed, undefined);
    return '<svg class="portrait portrait--solo" viewBox="0 0 400 300" role="img" aria-label="Portrait">' + placeSvg(drawn.svg, drawn.pose.framing === "bust" ? BUST_BOX : FULL_BOX, 100, 0, 200) + "</svg>";
  }
  const team = save.teams.find(function (entry) { return entry.id === story.teamId; });
  if (team === undefined) {
    return null;
  }
  const coach = save.coaches.find(function (entry) { return entry.id === team.coachId; });
  const stars = getTeamStars(save, team, 3);
  const kit = getKits(team).home;
  const layouts = config.prefer.map(function (id) { return LAYOUTS.find(function (layout) { return layout.id === id; }); }).filter(function (layout) {
    const needsCoach = layout.slots.some(function (slot) { return slot.role === "coach"; });
    const players = layout.slots.filter(function (slot) { return slot.role !== "coach"; }).length;
    return (!needsCoach || coach !== undefined) && players <= stars.length;
  });
  if (layouts.length === 0) {
    return null;
  }
  // The first preference most of the time, the others for variety.
  const layout = layouts[random() < 0.65 ? 0 : Math.floor(random() * layouts.length)];
  const order = { star: 0, second: 1, third: 2 };
  const parts = [];
  for (const slot of layout.slots) {
    const subject = slot.role === "coach" ? { kind: "coach", entity: coach, kit: kit } : { kind: "player", entity: stars[order[slot.role]], kit: kit };
    const pose = pickPose(random, mood, subject.kind, layout.slots.length > 1 ? "full" : undefined);
    const drawn = drawSubject(subject, pose);
    parts.push({ slot: slot, svg: placeSvg(drawn.svg, drawn.box, slot.x, slot.y, slot.width) });
  }
  // The ones behind first.
  parts.sort(function (a, b) { return (a.slot.front ? 1 : 0) - (b.slot.front ? 1 : 0); });
  return '<svg class="portrait" viewBox="0 0 400 300" role="img" aria-label="Portrait">' + parts.map(function (part) { return part.svg; }).join("") + "</svg>";
}

export function createPortraitElement(svg) {
  const template = document.createElement("template");
  template.innerHTML = svg;
  return template.content.firstElementChild;
}
