import { loadAppearance, applyAppearance } from "./appearance.js";

// Loaded by every page: the player's colors, now and when the Settings page in another tab changes them.
applyAppearance(loadAppearance());
window.addEventListener("storage", function () {
  applyAppearance(loadAppearance());
});
