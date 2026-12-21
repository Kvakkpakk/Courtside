// How many playtypes a player can carry. Shoot and Pass are default cards and don't use a slot.
export const LOADOUT_SLOTS = 3;

// How strongly stat fit steers the random pick. Higher means players get their best-fit playtypes more often.
// 0 would make every playtype equally likely.
export const FIT_EXPONENT = 5;

// Chance that the next slot is left empty at generation, by how many slots are already filled.
// The more cards a player already has, the more likely he stops. Once a slot is empty, the rest stay empty.
// The first slot is always filled.
export const EMPTY_SLOT_CHANCES = [0, 0.15, 0.3];

// Swapping a playtype takes this many tournaments, or the older cost for older players.
export const SWAP_TOURNAMENTS = 3;
export const SWAP_TOURNAMENTS_OLDER = 4;

// Players this age or older use the older cost. Still open, 30 is a placeholder.
export const OLDER_AGE = 30;

// An active mentor cuts a swap by this many tournaments (no stacking).
export const MENTOR_SWAP_REDUCTION = 1;
