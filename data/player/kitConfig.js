// Kits of the teams: every team has a home kit and an away kit with a pattern and trim (Ola's design). Colors are hex strings.

// Team colors: the primary color of the home kit.
export const KIT_PRIMARY_COLORS = ["#1b2a5c", "#2c63c4", "#6cb4e8", "#c8232c", "#8c1a2b", "#e8782a", "#f2b82a", "#1f8a4c", "#0e4d34", "#6a3cb0", "#16a0a0", "#1d1d1d", "#e86aa8", "#7a8590", "#4a3a2a"];

// Trim and pattern colors: picked to differ from the jersey.
export const KIT_TRIM_COLORS = ["#ffffff", "#f2c230", "#1d1d1d", "#e24b4a", "#24467a", "#f58a38", "#9be83a", "#6cb4e8", "#c9a06a"];

// The away jersey is a light color.
export const KIT_LIGHT_COLORS = ["#ffffff", "#ffffff", "#f4efe0", "#e3ebf5"];

// Two jerseys on the court must differ at least this much (distance in Lab color space, see js/generation/kit.js).
export const KIT_MIN_DIFFERENCE = 40;
// A trim must differ at least this much from the jersey it sits on.
export const KIT_MIN_TRIM_DIFFERENCE = 30;
