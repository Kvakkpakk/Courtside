import {
  UNIT_SYSTEMS,
  DEFAULT_UNIT_SYSTEM,
  UNIT_SYSTEM_STORAGE_KEY,
  CM_PER_INCH,
  INCHES_PER_FOOT,
  POUNDS_PER_KG,
} from "../../data/player/sizeConfig.js";

// The unit system the player picked ("metric" or "imperial"). Metric until a Settings screen sets it.
export function getUnitSystem() {
  try {
    const saved = localStorage.getItem(UNIT_SYSTEM_STORAGE_KEY);
    return UNIT_SYSTEMS.includes(saved) ? saved : DEFAULT_UNIT_SYSTEM;
  } catch (error) {
    return DEFAULT_UNIT_SYSTEM;
  }
}

export function setUnitSystem(unitSystem) {
  localStorage.setItem(UNIT_SYSTEM_STORAGE_KEY, unitSystem);
}

// A height in centimetres as text: "211 cm" or, in imperial, 6 feet 11 inches.
export function formatHeight(centimetres, unitSystem = getUnitSystem()) {
  if (centimetres === undefined) {
    return "–";
  }
  if (unitSystem === "imperial") {
    const totalInches = Math.round(centimetres / CM_PER_INCH);
    const feet = Math.floor(totalInches / INCHES_PER_FOOT);
    return feet + "'" + (totalInches % INCHES_PER_FOOT) + '"';
  }
  return Math.round(centimetres) + " cm";
}

// A weight in kilograms as text: "88 kg" or, in imperial, "194 lb".
export function formatWeight(kilograms, unitSystem = getUnitSystem()) {
  if (kilograms === undefined) {
    return "–";
  }
  return unitSystem === "imperial" ? Math.round(kilograms * POUNDS_PER_KG) + " lb" : Math.round(kilograms) + " kg";
}
