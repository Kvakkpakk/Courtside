import { schemes, defaultSchemeId } from "../../../data/match/schemes.js";

// The row of the scheme the defence plays in this possession (data/match/schemes.js; `context.defense.scheme` is set by flow/runGame.js makeSetup), the standard row with none.
export function getSchemeRow(context) {
  const id = context.defense === undefined ? undefined : context.defense.scheme;
  return schemes[id] === undefined ? schemes[defaultSchemeId] : schemes[id];
}
