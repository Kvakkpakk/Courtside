import { createCoachElement } from "../shared/coachAvatar.js";
import { getCoachLook, getLook, createLook } from "../generation/look.js";

// The commentators at their desk under the court. The benches and the coaches are on the court itself now, at the side line (js/court3/).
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

