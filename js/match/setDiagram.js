import { zones } from "../../data/match/zones.js";
import { zoneLabels } from "../../data/match/zoneLabels.js";
import {
  DIAGRAM_MIN_X_FEET,
  DIAGRAM_WIDTH_FEET,
  DIAGRAM_HEIGHT_FEET,
  DIAGRAM_BASELINE_Y_FEET,
  DIAGRAM_BASELINE_HALF_WIDTH_FEET,
  KEY_WIDTH_FEET,
  KEY_LENGTH_FEET,
  HOOP_Y_FEET,
  THREE_POINT_RADIUS_FEET,
  THREE_POINT_CORNER_X_FEET,
  PLAYER_RADIUS_FEET,
  SHOT_TYPE_CLASSES,
} from "../../data/match/diagramConfig.js";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

export function createSvgElement(tagName, attributes) {
  const element = document.createElementNS(SVG_NAMESPACE, tagName);
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  return element;
}

// The y in the picture for a height in feet from the baseline (the picture counts down).
export function toPictureY(feetFromBaseline) {
  return DIAGRAM_BASELINE_Y_FEET - feetFromBaseline;
}

// The lines of the half court: the baseline, the key and the three-point line.
export function createCourtLines() {
  const group = createSvgElement("g", { class: "set-diagram__lines" });
  const baselineY = toPictureY(0);

  group.append(
    createSvgElement("line", {
      x1: -DIAGRAM_BASELINE_HALF_WIDTH_FEET,
      y1: baselineY,
      x2: DIAGRAM_BASELINE_HALF_WIDTH_FEET,
      y2: baselineY,
    }),
    createSvgElement("rect", {
      x: -KEY_WIDTH_FEET / 2,
      y: toPictureY(KEY_LENGTH_FEET),
      width: KEY_WIDTH_FEET,
      height: KEY_LENGTH_FEET,
    }),
  );

  // Where the straight corner lines meet the arc.
  const cornerY =
    HOOP_Y_FEET + Math.sqrt(THREE_POINT_RADIUS_FEET ** 2 - THREE_POINT_CORNER_X_FEET ** 2);
  const x = THREE_POINT_CORNER_X_FEET;
  const arcY = toPictureY(cornerY);
  const path =
    "M" + -x + " " + baselineY + "V" + arcY +
    "A" + THREE_POINT_RADIUS_FEET + " " + THREE_POINT_RADIUS_FEET + " 0 0 1 " + x + " " + arcY +
    "V" + baselineY;
  group.append(createSvgElement("path", { d: path }));

  return group;
}

// The other half of the court and the middle line, for the full court view: the half court lines turned around the middle of the court
// (94 feet long, so the middle is 47 feet from the baseline).
export function createFarCourtLines(lengthFeet = 94) {
  const middleY = toPictureY(lengthFeet / 2);
  const group = createSvgElement("g", { class: "set-diagram__lines" });
  const turned = createCourtLines();
  turned.setAttribute("transform", "translate(0," + 2 * middleY + ") scale(1,-1)");
  group.append(
    turned,
    createSvgElement("line", { x1: -DIAGRAM_BASELINE_HALF_WIDTH_FEET, y1: middleY, x2: DIAGRAM_BASELINE_HALF_WIDTH_FEET, y2: middleY }),
    createSvgElement("circle", { cx: 0, cy: middleY, r: 6 }),
  );
  return group;
}

// Draws a shape (a list of 5 zones) as a half court with a dot in each zone.
// A dot's colour shows the shot type of its zone (three-point, mid-range, inside).
// options.labels is optional: an object with a short text for some zones, such as { top: "PG" }.
// options.className is added to the picture, options.title is its description (default: the zone names).
export function createSetDiagram(shape, options = {}) {
  const svg = createSvgElement("svg", {
    class: options.className ? "set-diagram " + options.className : "set-diagram",
    viewBox: [DIAGRAM_MIN_X_FEET, 0, DIAGRAM_WIDTH_FEET, DIAGRAM_HEIGHT_FEET].join(" "),
    role: "img",
    "aria-label": options.title ?? shape.map((id) => zoneLabels[id]).join(", "),
  });
  svg.append(createCourtLines());

  for (const id of shape) {
    const zone = zones[id];
    const cx = zone.x;
    const cy = toPictureY(zone.y);
    const dot = createSvgElement("circle", {
      class: "set-diagram__player set-diagram__player--" + SHOT_TYPE_CLASSES[zone.shotType],
      cx,
      cy,
      r: PLAYER_RADIUS_FEET,
    });
    svg.append(dot);

    const label = options.labels?.[id];
    if (label !== undefined) {
      const text = createSvgElement("text", {
        class: "set-diagram__label",
        x: cx,
        y: cy,
        "text-anchor": "middle",
        "dominant-baseline": "central",
      });
      text.textContent = label;
      svg.append(text);
    }
  }

  return svg;
}
