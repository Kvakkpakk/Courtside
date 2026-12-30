import { CAUSES } from "../../../data/match3/causes.js";

// One reason for an event (data/match3/causes.js): { cause, ...fields }. A cause that is not in the registry, or a missing field, is an error here, so a typo cannot reach the log.
export function makeBecause(cause, fields) {
  const row = CAUSES[cause];
  if (row === undefined) {
    throw new Error("Unknown cause: " + cause);
  }
  for (const name of row.fields) {
    if (fields[name] === undefined) {
      throw new Error("Cause " + cause + " needs the field " + name);
    }
  }
  const because = { cause };
  for (const name of row.fields) {
    because[name] = fields[name];
  }
  return because;
}
