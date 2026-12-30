import { registerPlay } from "./playRegistry.js";
import { driveAndKick } from "./driveAndKick.js";
import { ballScreen } from "./ballScreen.js";

// The one list of plays. A new play is a file in this folder and a line here.
let done = false;
export function registerAllPlays() {
  if (done) {
    return;
  }
  registerPlay(driveAndKick);
  registerPlay(ballScreen);
  done = true;
}
