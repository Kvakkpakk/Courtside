import { createCoachElement } from "../shared/coachAvatar.js";
import { getCoachLook, getLook, createLook } from "../generation/look.js";

// The commentators at their desk under the court (Ola). The benches and the coaches are on the court itself now, at the side line (js/court/courtRender.js, COURT_BENCH).
// context: { commentatorExpression, commentators }.
function figure(className, element, title) {
  const box = document.createElement("div");
  box.className = className;
  box.title = title === undefined ? "" : title;
  box.append(element);
  return box;
}

export function drawSidelines(container, context) {
  container.replaceChildren();
  const desk = document.createElement("div");
  desk.className = "sidelines__desk";
  for (const person of context.commentators) {
    desk.append(figure("sidelines__commentator", createCoachElement(getCoachLook(person), { age: person.age, headset: true, seated: true, expression: context.commentatorExpression }), person.firstName + " " + person.lastName));
  }
  const label = document.createElement("span");
  label.className = "sidelines__label";
  label.textContent = "Commentators";
  desk.append(label);
  container.append(desk);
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
