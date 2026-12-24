// Fills the {slots} of a text bank entry. A slot with no value stays out (the text is then dropped by the caller, which checks for "{").
export function fillSlots(template, slots) {
  const text = template.replace(/\{(\w+)\}/g, function (match, name) {
    return slots[name] === undefined ? match : String(slots[name]);
  });
  // "Reactors's" is written "Reactors'".
  return text.replace(/s's\b/g, "s'");
}

// True when a text still has an unfilled slot.
export function hasOpenSlot(text) {
  return /\{\w+\}/.test(text);
}

// A text bank entry that fits the slots, picked by index so the same event never reads the same twice in a row: used[key] lists the indexes already shown,
// and the bank starts again when all have been shown.
export function pickVariant(bank, slots, random, used, key) {
  const fitting = [];
  bank.forEach(function (template, index) {
    if (!hasOpenSlot(fillSlots(template, slots))) {
      fitting.push(index);
    }
  });
  if (fitting.length === 0) {
    return null;
  }
  const seen = used[key] || [];
  let fresh = fitting.filter(function (index) { return !seen.includes(index); });
  if (fresh.length === 0) {
    fresh = fitting;
    used[key] = [];
  }
  const index = fresh[Math.floor(random() * fresh.length)];
  used[key] = (used[key] || []).concat(index);
  return fillSlots(bank[index], slots);
}
