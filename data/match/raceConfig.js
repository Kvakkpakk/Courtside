// How far a player gets in a short race, used by the transition (a run to the basket) and by the drive (a step toward the rim).
// Quickness matters in the first feet and in changing direction, speed matters after a certain distance (Ola). First guesses.
//   - The first RACE_ACCEL_FEET are the acceleration: RACE_ACCEL_SECONDS for the whole distance, less for a quicker player
//     (RACE_ACCEL_SECONDS_PER_QUICKNESS per lateralQuickness point above the reference, never below RACE_ACCEL_MIN_SECONDS).
//     A shorter distance takes less of it (time grows with the square root of the distance).
//   - The rest is run at RACE_TOP_SPEED feet per second, plus RACE_TOP_SPEED_PER_SPEED_POINT per speed point above the reference.
//   - A player who has to change direction (the defender) first loses RACE_TURN_SECONDS, less for a quicker player
//     (RACE_TURN_SECONDS_PER_QUICKNESS per point, never below RACE_TURN_MIN_SECONDS).
export const RACE_REFERENCE_RATING = 55;
export const RACE_ACCEL_FEET = 12;
export const RACE_ACCEL_SECONDS = 1.7;
export const RACE_ACCEL_SECONDS_PER_QUICKNESS = 0.012;
export const RACE_ACCEL_MIN_SECONDS = 0.9;
export const RACE_TOP_SPEED = 22;
export const RACE_TOP_SPEED_PER_SPEED_POINT = 0.2;
export const RACE_TURN_SECONDS = 0.35;
export const RACE_TURN_SECONDS_PER_QUICKNESS = 0.01;
export const RACE_TURN_MIN_SECONDS = 0.1;
