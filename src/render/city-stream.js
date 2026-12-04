const size = 400;
const first = -400;
const final = 14400;

// Ahead sectors have several seconds to finish in the background before becoming visible.
export function streamCity({ viewDistance, load, prepare, unload }) {
  const sectors = new Set();
  let previousStart, previousLast;
  function update(distance) {
    const start = Math.max(first, Math.floor((distance - 220) / size) * size);
    const last = Math.min(final, Math.ceil((distance + viewDistance) / size) * size - size);
    if (start === previousStart && last === previousLast) return;
    previousStart = start;
    previousLast = last;
    for (const key of sectors) {
      if (key < start || key > last) {
        unload(key);
        sectors.delete(key);
      }
    }
    for (let key = start; key <= last; key += size) {
      if (!sectors.has(key)) {
        load(key);
        sectors.add(key);
      }
    }
    if (last < final) prepare?.(last + size);
  }
  function dispose() {
    for (const key of sectors) unload(key);
    sectors.clear();
  }
  return { update, dispose };
}
