import { registerPlay } from "./playRegistry.js";
import { driveAndKick } from "./driveAndKick.js";
import { ballScreen } from "./ballScreen.js";
import { isolation } from "./isolation.js";
import { lowPost } from "./lowPost.js";
import { highPost } from "./highPost.js";
import { stepback } from "./stepback.js";
import { handoff } from "./handoff.js";
import { pass } from "./pass.js";

// The one list of plays. A new play is a file in this folder and a line here.
let done = false;
export function registerAllPlays() {
  if (done) {
    return;
  }
  registerPlay(driveAndKick);
  registerPlay(ballScreen);
  registerPlay(isolation);
  registerPlay(lowPost);
  registerPlay(highPost);
  registerPlay(stepback);
  registerPlay(handoff);
  registerPlay(pass);
  done = true;
}
