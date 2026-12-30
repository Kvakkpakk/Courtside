// In-game injuries (27 Dec; CALL-04, GAME-18, POS-39; the numbers are the old engine's in data/match/foulHardnessConfig.js). A called foul of a hard or worse level can hurt the fouled man: the chance is the level's
// (FOUL_LEVELS[level].injury) times a factor that rises as his stamina falls under HURT_STAMINA_REFERENCE (HURT_STAMINA_PER_POINT per point, between 1 / HURT_STAMINA_MAX_FACTOR and HURT_STAMINA_MAX_FACTOR) and his
// physical resilience factor. Minor or severe by HURT_SEVERE_SHARE. His athletic ratings fall for the rest of the game by the loss of the severity times the resilience factor (no season-long injuries, decided).
// He leaves at the next stop only if a physical stat falls under HURT_LEAVE_FLOOR; otherwise the coach judges him by his lowered ratings and a star may play on.
export const HURT_STAMINA_REFERENCE = 60;
export const HURT_STAMINA_PER_POINT = 0.02;
export const HURT_STAMINA_MAX_FACTOR = 2;
export const HURT_SEVERE_SHARE = 0.3;
export const HURT_LOSS = { minor: 0.1, severe: 0.25 };
export const HURT_LEAVE_FLOOR = 32;
export const HURT_PHYSICAL_STATS = ["strength", "speed", "lateralQuickness", "vertical"];
