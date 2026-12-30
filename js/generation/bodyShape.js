import { BODY_SHAPE_RULE as RULE, BODY_SHAPE_HOMES, BODY_SHAPES, BUILD_TO_SHAPE, DEFAULT_BODY_SHAPE, PERSON_SHAPE_POOLS, PERSON_HEIGHT } from "../../data/player/bodyShapeConfig.js";
import { createSeededRandom, hashText } from "../shared/seeded.js";
import { getBodyMassIndex } from "./size.js";

// The shapes a player could have: every shape whose home is near enough to his BMI and height, with a weight that falls with the distance.
export function getBodyShapeCandidates(player) {
  const bmi = getBodyMassIndex(player);
  if (bmi === undefined) {
    return [{ name: DEFAULT_BODY_SHAPE, weight: 1 }];
  }
  const zMass = (bmi - RULE.massAverage) / RULE.massSpread;
  const zHeight = Math.max(-RULE.heightZLimit, Math.min(RULE.heightZLimit, (player.height - RULE.heightAverage) / RULE.heightSpread));
  const list = Object.keys(BODY_SHAPE_HOMES).map(function (name) {
    const home = BODY_SHAPE_HOMES[name];
    const dm = zMass - home.mass;
    const dh = (zHeight - home.height) * RULE.heightWeight;
    return { name: name, weight: Math.exp(-(dm * dm + dh * dh) / (2 * RULE.reach * RULE.reach)) };
  });
  const best = Math.max(...list.map(function (c) { return c.weight; }));
  return list.filter(function (c) { return c.weight >= best * RULE.minShare; });
}

// The body shape of a player: a draw among the candidates from his identity, not Math.random, so it is fixed for life and no other number of the
// generation changes. A player without weight gets the default shape.
export function pickBodyShape(player) {
  const list = getBodyShapeCandidates(player);
  if (list.length === 1) {
    return list[0].name;
  }
  const total = list.reduce(function (sum, c) { return sum + c.weight; }, 0);
  const random = createSeededRandom(hashText("bodyShape|" + [player.id, player.firstName, player.lastName, player.height, player.weight].join("|")));
  let roll = random() * total;
  for (const c of list) {
    roll -= c.weight;
    if (roll <= 0) {
      return c.name;
    }
  }
  return list[list.length - 1].name;
}

// The shape to draw for a look: its own, else one from its build (an old save), else the default.
export function getBodyShapeOfLook(look) {
  if (look.bodyShape !== undefined && BODY_SHAPES[look.bodyShape] !== undefined) {
    return look.bodyShape;
  }
  return BUILD_TO_SHAPE[look.build] || DEFAULT_BODY_SHAPE;
}

// The body of a coach, referee or commentator: a shape from the pool of his build and a height, both drawn from his identity (fixed for life).
export function getPersonBody(person, build) {
  const random = createSeededRandom(hashText("personBody|" + [person.id, person.firstName, person.lastName].join("|")));
  const pool = PERSON_SHAPE_POOLS[build] || PERSON_SHAPE_POOLS.average;
  const shape = pool[Math.floor(random() * pool.length)];
  const bell = random() + random() + random() + random() - 2; // about -1.7 to 1.7, spread about 0.58
  const height = Math.round(Math.max(PERSON_HEIGHT.min, Math.min(PERSON_HEIGHT.max, PERSON_HEIGHT.average + (bell / 0.58) * PERSON_HEIGHT.spread)));
  return { bodyShape: shape, height: height };
}
