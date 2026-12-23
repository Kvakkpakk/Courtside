import { createAvatarElement } from "../shared/avatar.js";
import { createCoachElement } from "../shared/coachAvatar.js";
import { getCoachLook, getLook, createLook } from "../generation/look.js";
import { COMMENTATORS } from "../../data/player/coachLookConfig.js";

// The sidelines under the court (Ola): each team's bench (the coach standing, the players who are not on the court sitting, with their towels) and the two
// commentators at their desk. context: { home: { coach, kit, coachExpression, players: [{ look, age, expression, heat }] }, away: {...}, commentatorExpression }.
function figure(className, element, title) {
  const box = document.createElement("div");
  box.className = className;
  box.title = title === undefined ? "" : title;
  box.append(element);
  return box;
}

function benchRow(key, team) {
  const row = document.createElement("div");
  row.className = "sidelines__bench sidelines__bench--" + key;
  row.append(figure("sidelines__coach", createCoachElement(getCoachLook(team.coach), { age: team.coach.age, tieColor: team.kit.jersey, expression: team.coachExpression, clipboard: true }), "Coach " + team.coach.lastName));
  const chairs = document.createElement("div");
  chairs.className = "sidelines__chairs";
  for (const player of team.players) {
    chairs.append(figure("sidelines__seat", createAvatarElement(player.look, { kit: team.kit, age: player.age, heat: player.heat, expression: player.expression, seated: true }), player.name));
  }
  row.append(chairs);
  return row;
}

export function drawSidelines(container, context) {
  container.replaceChildren(benchRow("home", context.home));
  const desk = document.createElement("div");
  desk.className = "sidelines__desk";
  for (const person of COMMENTATORS) {
    desk.append(figure("sidelines__commentator", createCoachElement(getCoachLook(person), { age: person.age, headset: true, seated: true, expression: context.commentatorExpression }), person.firstName + " " + person.lastName));
  }
  const label = document.createElement("span");
  label.className = "sidelines__label";
  label.textContent = "Commentators";
  desk.append(label);
  container.append(desk, benchRow("away", context.away));
}

// The commentators react to the last play: a big shot or a posterizer, a steal or a block, a fouled-out player.
export function getCommentatorExpression(event) {
  if (event === undefined) {
    return undefined;
  }
  if (event.type === "foulOut") {
    return "shocked";
  }
  if (event.type === "shot") {
    if (event.posterized || (event.made && event.points === 3)) {
      return "celebrating";
    }
    if (event.blocked) {
      return "shocked";
    }
  }
  if (event.type === "turnover" && event.cause === "steal") {
    return "disbelief";
  }
  return undefined;
}
