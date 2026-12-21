// Points a player earns for a slot when the default assignment picks who goes where.
// Position points: the first preferred position of the slot, then the second.
export const POSITION_POINTS = [3, 2];

// Points for each playtype in the player's loadout that suits the slot.
export const PLAYTYPE_POINTS = 1;

// For slots in a three-point zone, a player earns points for his three-point rating above the baseline.
// A shooting big earns the corner in 5-out, and a non-shooter doesn't. Set the points to 0 to switch it off.
export const SHOOTING_BASELINE = 40;
export const SHOOTING_POINTS_PER_RATING = 0.05;
// The best shooting rating a player realistically has. Used as the ceiling when scoring how well a set fits.
export const SHOOTING_CEILING = 88;

// Shapes: a shape is the set of 5 different zones a set uses, and a shape and its left-right mirror are the same shape.
// Zones nobody starts a possession in (standing under the basket is a 3-second violation). The rim is an arrival zone.
export const NON_STARTING_ZONES = ["rim"];
// The number of players in a shape.
export const SHAPE_SIZE = 5;
