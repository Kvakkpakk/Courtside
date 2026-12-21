// Gets a random item from an array
export function getRandomItem(list) {
  return list[Math.floor(Math.random() * list.length)];
}

// Gets a random integer in a range. Only used inside utils.js for now, so it isn't exported
function getRandomIntInRange(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Keeps a value between min and max.
export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// Average of two random numbers, so values land near the middle more often than at the edges.
export function randomBell(min, max) {
  return Math.round((getRandomIntInRange(min, max) + getRandomIntInRange(min, max)) / 2);
}

// Random number (not rounded) from a bell curve around the average.
// spread is the width of the bell: about two thirds of the values land within one spread of the average.
export function randomNormal(average, spread) {
  const u1 = 1 - Math.random();
  const u2 = Math.random();
  const standardNormal = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return average + standardNormal * spread;
}

// Random whole number from a bell curve around the average, kept between min and max.
export function randomBellAround(average, spread, min, max) {
  return clamp(Math.round(randomNormal(average, spread)), min, max);
}

// Lowercases and strips accents so "Ægir" matches "aegir" and "Lukáš" matches "lukas"
export function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/đ/g, "d")
    .replace(/ð/g, "d")
    .replace(/þ/g, "th")
    .replace(/ł/g, "l")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}