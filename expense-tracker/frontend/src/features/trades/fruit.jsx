// One fruit per kind of holding, hanging from its stalk at 0,0 and about 28 tall. Coloured in = up, bare = down.
const BODY = {
  STOCK: (fill) => (
    <>
      <path className={fill} d="M0 7c-5-4-13-1-13 8 0 8 6 14 13 11 7 3 13-3 13-11 0-9-8-12-13-8Z" />
      <path d="M0 0v8M1 3q4-5 9-3-3 5-9 3" />
      <path className="la-line" d="M-9 15q0-4 3-5" />
    </>
  ),
  FUND: (fill) => (
    <>
      <path d="M0 0v7" />
      {[[-8, 9], [8, 9], [0, 9], [-4, 16], [4, 16], [0, 23]].map(([x, y]) => (
        <circle key={`${x},${y}`} className={fill} cx={x} cy={y} r="4.6" />
      ))}
    </>
  ),
  ETF: (fill) => (
    <>
      <path d="M0 0q-7 4-7 13M0 0q8 5 7 16" />
      <circle className={fill} cx="-7" cy="18" r="6" />
      <circle className={fill} cx="7" cy="21" r="6" />
      <path className="la-line" d="M-10 17q1-3 3-3M4 20q1-3 3-3" />
    </>
  ),
  GOLD: (fill) => (
    <>
      <path className={fill} d="M0 4c2 0 2 2 5 4 8 4 8 14 0 18-3 2-3 4-5 4s-2-2-5-4c-8-4-8-14 0-18 3-2 3-4 5-4Z" />
      <path d="M0 0v4" />
      <path className="la-line" d="M-7 16q1-4 4-5M3 22h.1M5 18h.1M2 14h.1" />
    </>
  ),
  OTHER: (fill) => (
    <>
      <path className={fill} d="M0 5c5 0 5 5 6 9 7 5 6 15-6 15s-13-10-6-15c1-4 1-9 6-9Z" />
      <path d="M0 0v5" />
      <path className="la-line" d="M-7 21q0-3 2-5" />
    </>
  ),
};

export function Fruit({ kind, ripe = true }) {
  return BODY[kind](ripe ? 'la-tint' : 'la-bg');
}

/** A small fruit for a list row. */
export function FruitIcon({ kind, ripe }) {
  return (
    <svg className="fruit-icon loan-art" viewBox="-15 -2 30 34" aria-hidden="true">
      <Fruit kind={kind} ripe={ripe} />
    </svg>
  );
}
