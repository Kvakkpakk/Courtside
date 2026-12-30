// The next choice of a play. A play that ends by asking for the next choice (pass, handoff, dribble, ball screen) calls
// pickNext; pickPlay.js, which imports the plays, registers itself here when it loads. This keeps the plays from importing
// pickPlay.js (an import circle: pickPlay -> plays -> pickPlay).
let picker = null;

export function setPicker(fn) {
  picker = fn;
}

export function pickNext(context, helpers) {
  if (picker === null) {
    throw new Error("pickNext called before pickPlay.js was loaded");
  }
  return picker(context, helpers);
}
