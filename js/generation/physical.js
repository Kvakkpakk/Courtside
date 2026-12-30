import { clamp } from "../shared/utils.js";

// The foul and resilience stats (Ola, 24 Dec; data/match/foulHardnessConfig.js). Made in createPlayer before the loadout (26 Dec, Ola: fix at the source), because the foul magnet card is picked by foulDrawing.
// foulProneness and roughness lean against each other a little: a player who fouls a lot tends to foul softly, one who fouls rarely tends to foul hard.
function normal() {
  return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
}

export function addPhysicalProfile(player) {
  const prone = normal();
  const rough = -0.35 * prone + Math.sqrt(1 - 0.35 * 0.35) * normal();
  player.foulProneness = Math.round(clamp(50 + prone * 18, 5, 95));
  player.roughness = Math.round(clamp(50 + rough * 18, 5, 95));
  // Drawing fouls: foulDrawing raises the chance of contact when he shoots or drives; flopping is drawing fouls that were not fouls (a referee with a low IQ falls for it).
  const draw = normal();
  player.foulDrawing = Math.round(clamp(50 + draw * 18, 5, 95));
  player.flopping = Math.round(clamp(40 + (-0.1 * draw + normal()) * 20, 0, 95));
  player.resiliencePhysical = Math.round(clamp(50 + normal() * 17, 5, 95));
  player.resilienceMental = Math.round(clamp(50 + normal() * 17, 5, 95));
}
