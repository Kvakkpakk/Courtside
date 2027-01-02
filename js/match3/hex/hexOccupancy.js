import { getHexKey, getHexRing } from "./hexGrid.js";

// Who stands on which hex: one figure to a hex. Nobody can be put on a taken hex, so two bodies never overlap by construction.
export function createOccupancy(isOpen) {
  const byKey = new Map();
  const hexOf = new Map();
  const open = isOpen === undefined ? function () { return true; } : isOpen;
  const api = {
    idAt: function (hex) { const id = byKey.get(getHexKey(hex)); return id === undefined ? null : id; },
    hexOf: function (id) { return hexOf.has(id) ? hexOf.get(id) : null; },
    isFree: function (hex) { return open(hex) && !byKey.has(getHexKey(hex)); },
    // Puts a figure on a free hex (or moves him there); false, and nothing changes, if the hex is taken or not on the court.
    place: function (id, hex) {
      if (!api.isFree(hex) && byKey.get(getHexKey(hex)) !== id) { return false; }
      const was = hexOf.get(id);
      if (was !== undefined) { byKey.delete(getHexKey(was)); }
      byKey.set(getHexKey(hex), id);
      hexOf.set(id, hex);
      return true;
    },
    remove: function (id) {
      const was = hexOf.get(id);
      if (was !== undefined) { byKey.delete(getHexKey(was)); hexOf.delete(id); }
    },
    // The free hex nearest the wanted one (the hex itself if it is free), looking ring by ring; ties go to the first in the ring's order, so the same floor gives the same answer.
    nearestFree: function (hex, reach) {
      for (let d = 0; d <= reach; d++) {
        const found = getHexRing(hex, d).find(api.isFree);
        if (found !== undefined) { return found; }
      }
      return null;
    },
    size: function () { return hexOf.size; },
  };
  return api;
}
