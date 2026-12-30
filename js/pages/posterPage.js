import { enableFit } from "../shared/fit.js";
import { loadCurrentGame } from "../shared/storage.js";
import { drawCupPoster } from "../posters/cupPoster.js";
import { drawEvergreenPoster } from "../posters/evergreenPoster.js";
import { drawFrostPoster } from "../posters/frostPoster.js";
import { drawBloomPoster } from "../posters/bloomPoster.js";
import { drawLightPoster } from "../posters/lightPoster.js";

// The poster of a tournament (docs/planned/cutscenes.md): poster.html?kind=cup | evergreen | frost | bloom | light
const POSTERS = { cup: drawCupPoster, evergreen: drawEvergreenPoster, frost: drawFrostPoster, bloom: drawBloomPoster, light: drawLightPoster };
enableFit();
const save = loadCurrentGame();
const root = document.getElementById("poster-page");
const kind = new URLSearchParams(window.location.search).get("kind") || "cup";
if (save === null || save === undefined) {
  root.textContent = "No game loaded.";
} else if (POSTERS[kind] === undefined) {
  root.textContent = "No such poster.";
} else {
  root.innerHTML = POSTERS[kind](save);
}
