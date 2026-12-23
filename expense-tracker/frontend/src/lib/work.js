// F16: is this work money? Its own side, else its category's; without either, income is work and spending is personal.
// Same rule in backend/src/lib/work.js.
export const isWork = (t) => t.business ?? t.category?.business ?? t.type === 'INCOME';

/** Where each thing stands in its bag: the biggest `max` per side, [{ key, name, from, x, y, turn, scale }]. */
export function pack(items, max = 6) {
  const most = Math.sqrt(Math.max(1, ...items.map((i) => i.spentPaise)));
  return [true, false].flatMap((business) => {
    const side = items.filter((i) => i.business === business).slice(0, max);
    // In a fixed order, so a thing keeps its place when only its amount changes.
    side.sort((a, b) => a.name.localeCompare(b.name));
    const step = Math.min(50, 130 / Math.max(1, side.length - 1));
    return side.map((i, n) => ({
      ...i,
      key: `${i.categoryId}:${business}`,
      from: `${i.categoryId}:${!business}`, // the same thing in the other bag
      x: (business ? 185 : 444) + (n - (side.length - 1) / 2) * step,
      y: 166,
      turn: ((i.name.length * 7) % 11) - 5,
      scale: 0.8 + 0.45 * (Math.sqrt(i.spentPaise) / most),
    }));
  });
}

/** "Rent, Food and 3 more" */
export function namesOf(items, max = 2) {
  const names = items.map((i) => i.name);
  if (names.length > max + 1) return `${names.slice(0, max).join(', ')} and ${names.length - max} more`;
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');
}
