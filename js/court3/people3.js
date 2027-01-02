import { createCoachElement } from "../shared/coachAvatar.js";
import { getCoachLook } from "../generation/look.js";
import { COURT3_PERSON_FEET, COURT3_PERSON_SOLE_SHARE, COURT3_CREW, COURT3_CREW_OUT_VIEW, COURT3_LENGTH_FEET, COURT3_HALF_WIDTH_FEET, COURT3_BENCH_X, COURT3_BENCH, COURT3_COACH_BESIDE, COURT3_COACH_Y } from "../../data/match3/court3ViewConfig.js";
import { getCrewSpots } from "./referees3.js";

// A coach or a referee on the court3 view: the person avatar (js/shared/coachAvatar.js) in the same figure interface as the players' (player3.js): an element of its own, sized by
// setScale(pixelsPerFoot) and set down with place(px, py, courtY) with his soles on the spot. `options` as createCoachElement (age, tieColor...).
export function createPerson3(person, options) {
  const look = getCoachLook(person);
  let picture = createCoachElement(look, options);
  picture.removeAttribute("class");
  const box = (picture.getAttribute("viewBox") || "0 0 1 1").split(/\s+/).map(Number);
  const aspect = box[2] / box[3];
  let pose = null;
  const element = document.createElement("div");
  element.className = "court3__person";
  element.dataset.person = String(person.id);
  element.style.cssText = "position:absolute;left:0;top:0;will-change:transform;pointer-events:none";
  element.append(picture);
  let width = 0;
  let height = 0;
  return {
    id: "person-" + person.id,
    element,
    y: 0,
    setScale(pixelsPerFoot) {
      height = COURT3_PERSON_FEET * pixelsPerFoot;
      width = height * aspect;
      picture.setAttribute("width", width.toFixed(1));
      picture.setAttribute("height", height.toFixed(1));
    },
    // The hands of a round pose (a referee's signal; null: his own): the picture is drawn again only when the pose changes.
    setPose(name) {
      if (name === pose) { return; }
      pose = name;
      const next = createCoachElement(look, name === null ? options : { ...options, pose: name });
      next.removeAttribute("class");
      next.setAttribute("width", width.toFixed(1));
      next.setAttribute("height", height.toFixed(1));
      picture.replaceWith(next);
      picture = next;
    },
    // `py` is the picture's bottom, or with `onSoles` that moved down by COURT3_PERSON_SOLE_SHARE of its height, so his soles are on the spot (coaches and referees).
    place(px, py, courtY, onSoles) {
      this.y = courtY;
      element.style.transform = "translate(" + (px - width / 2).toFixed(1) + "px," + (py - height * (onSoles === true ? 1 - COURT3_PERSON_SOLE_SHARE : 1)).toFixed(1) + "px)";
    },
  };
}

// The coaches and the referees of a court (setup.coaches { home, away }, setup.referees): still people round the court, each with his place in the world's feet; they turn with the world like the
// figures and stay upright. Shared by the full court (render3.js) and the vertical half court (halfCourt3.js).
export function createCourtPeople3(setup, kits) {
  const people = [];
  for (const side of ["home", "away"]) {
    if (setup.coaches !== undefined && setup.coaches[side] !== undefined) {
      people.push({ person: createPerson3(setup.coaches[side], { age: setup.coaches[side].age, tieColor: kits[side].jersey }), x: COURT3_BENCH_X[side] + (side === "home" ? 1 : -1) * (COURT3_BENCH.length / 2 + COURT3_COACH_BESIDE), y: COURT3_COACH_Y, front: true });
    }
  }
  // The referees start where a crew stands at the right basket (the Looks page and a court with no record draw them so); `crew` in a drawn sample moves them (applyCrew).
  const start = getCrewSpots("right", 1);
  (setup.referees || []).forEach(function (referee, index) {
    if (index < start.length) {
      people.push({ person: createPerson3(referee, { age: referee.age }), x: start[index].x, y: start[index].y, referee: index });
    }
  });
  return people;
}

// The places of the three referees (referees3.js createCrewTrack3 at: [{ x, y }] for referees 0, 1, 2) given to the people of a court before it is drawn.
// The referee nearest to `signal` { pose, x, y } (or none: signal undefined) has that pose; the others have their own.
export function applySignal(people, signal) {
  const referees = people.filter(function (entry) { return entry.referee !== undefined; });
  const near = signal === undefined ? null : referees.reduce(function (best, entry) { return best === null || Math.hypot(entry.x - signal.x, entry.y - signal.y) < Math.hypot(best.x - signal.x, best.y - signal.y) ? entry : best; }, null);
  referees.forEach(function (entry) { entry.person.setPose(entry === near ? signal.pose : null); });
}

export function applyCrew(people, crew) {
  for (const entry of people) {
    if (entry.referee !== undefined && crew[entry.referee] !== undefined) {
      entry.x = crew[entry.referee].x;
      entry.y = crew[entry.referee].y;
    }
  }
}

// Where a person of the court is drawn in `view` ("full" or "half"): a referee on the walk (referees3.js, always COURT3_CREW.leadOut and sideOut out of bounds) is moved to the distance that view wants
// (COURT3_CREW_OUT_VIEW), baseline and sideline each on their own, so the corners keep to both. Everyone else stands where he is.
export function getPersonSpot(entry, view) {
  if (entry.referee === undefined) { return { x: entry.x, y: entry.y }; }
  const lead = COURT3_CREW.leadOut - COURT3_CREW_OUT_VIEW[view].lead;
  const side = COURT3_CREW.sideOut - COURT3_CREW_OUT_VIEW[view].side;
  const x = entry.x < 0 ? entry.x + lead : entry.x > COURT3_LENGTH_FEET ? entry.x - lead : entry.x;
  const y = Math.abs(entry.y) > COURT3_HALF_WIDTH_FEET ? entry.y - Math.sign(entry.y) * side : entry.y;
  return { x, y };
}
