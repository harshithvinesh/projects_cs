// One drawing per mood for the Subscriptions card (F33, demo: docs/design/mood-demos/subscriptions-seasons.html).
// back: what runs behind every item, art: what hangs there, bit: what falls from (x, y), ground: what it lands on.
// fall: ms in the air, fast / slow: ms between two for the dearest / cheapest. Styles: subscriptions.css.
const LEAF = (
  <>
    <path d="M8 0c7 5 9 13 0 20c-9-7-7-15 0-20z" />
    <path d="M8 3v19" fill="none" />
  </>
);
const PETAL = <path d="M8 22C-2 17-2 5 4 1l4 4 4-4c6 4 6 16-4 21z" />;
const DROP = (
  <svg viewBox="0 0 16 22">
    <path d="M8 0c1 6 6 8 6 13a6 6 0 0 1-12 0C2 8 7 6 8 0z" />
  </svg>
);
const FROST = 'sub-frost';

const art = (body) => (
  <svg className="tap__art" viewBox="0 0 100 110">
    {body}
  </svg>
);
const rail = (body) => (
  <svg className="sub-rail" viewBox="0 0 100 60" preserveAspectRatio="none">
    {body}
  </svg>
);

// A pile that looks the same every time.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pile = (shape, fill) =>
  Array.from({ length: 26 }, (_, i) => (
    <i
      key={i}
      style={{
        left: `${i * 3.85 - 5 + rnd() * 2}%`,
        top: i % 2 ? rnd() * 8 - 13 : rnd() * 22 + 4,
        transform: `rotate(${rnd() * 360}deg)`,
      }}
    >
      <svg viewBox="0 0 16 22" style={{ fill: fill() }}>
        {shape}
      </svg>
    </i>
  ));

// Keyframes: grow until `go` (0 to 1), then fall `far` px.
const splash = (far, go) => [
  { transform: 'scale(0)', opacity: 1 },
  { transform: 'scale(1)', opacity: 1, offset: go, easing: 'cubic-bezier(.5,0,.9,.6)' },
  { transform: `translateY(${far}px)`, opacity: 1 },
];
const flutter = (far, go) => {
  const sway = (k, x, turn) => ({
    transform: `translate(${x}px,${far * k}px) rotate(${turn}deg)`,
    opacity: 1,
    offset: go + (1 - go) * k,
    easing: 'ease-in-out',
  });
  return [
    { transform: 'scale(0)', opacity: 1 },
    { transform: 'scale(1)', opacity: 1, offset: go, easing: 'ease-in-out' },
    sway(0.27, 20, -55),
    sway(0.52, -16, 50),
    sway(0.77, 12, -40),
    { transform: `translate(0,${far}px) rotate(80deg)`, opacity: 1 },
  ];
};
const current = (far, go) => [
  { transform: 'none', opacity: 0 },
  { transform: 'none', opacity: 0, offset: go - 0.01 },
  { transform: 'none', opacity: 1, offset: go },
  { transform: `translateY(${far}px)`, opacity: 1 },
];
const circle = () =>
  Array.from({ length: 5 }, (_, i) => ({
    transform: `rotate(${i * 90}deg) translateX(${i % 2 ? 24 : 34}px) rotate(${-i * 90}deg)`,
    opacity: 1,
  }));

// Twig leaves: x, y of the stalk, then its angle.
const TWIG = [[50, 28, 70], [50, 36, -70], [51, 48, 58], [49, 56, -58], [51, 68, 40], [49, 74, -40], [50, 82, 0]];
// Petals: open angle, closed angle.
const FLOWER = [[180, 0], [108, 16], [-108, -16], [36, 9], [-36, -9]];

export const SCENES = {
  RAINY: {
    x: 15, y: 107, fall: 520, fast: 1150, slow: 5000, ring: true, bit: DROP, move: splash,
    back: <div className="sub-pipe" />,
    art: art(
      <>
        <path d="M45 18h6v16h-6z" />
        <g className="sub-wheel">
          <rect x="24" y="9" width="48" height="9" rx="4.5" />
          <circle cx="24" cy="13.5" r="6" />
          <circle cx="72" cy="13.5" r="6" />
        </g>
        <path d="M37 62v12c0 13 10 17 19 17v8h18V84c0-9-15-8-15-17v-5z" />
        <path d="M53 98h24v7H53z" />
        <path className="sub-hot" d="M34 34h28q4 0 4 4v22q0 4-4 4H34q-4 0-4-4V38q0-4 4-4z" />
        <path d="M41 72l5-6M43 79l8-10M48 84l7-9" strokeWidth="1" opacity=".55" />
      </>,
    ),
  },
  SUNNY: {
    x: 4, y: 102, fall: 560, fast: 1300, slow: 5500, ring: true, bit: DROP, move: splash,
    back: rail(<path d="M0 8Q50 22 100 8" />),
    ground: (
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M0 8C17 0 33 0 50 8S83 16 100 8V100H0z" />
        <path d="M0 8C17 0 33 0 50 8S83 16 100 8" />
      </svg>
    ),
    art: art(
      <>
        <path d="M45 10h10v26H45z" />
        <path d="M42 7h16v8H42z" />
        <path d="M50 7v8" />
        <path className="sub-soft sub-hot" d="M38 32h24q11 0 11 11v32q0 21-23 21T27 75V43q0-11 11-11z" />
        <path d="M42 45v24M58 45v24" fill="none" strokeWidth="5" opacity=".3" />
        <path className="sub-melt" d="M27 78q5 4 9 1t8 3q5 5 9 1t9-2 11-4q-2 11-11 14l-1 5q-2 4-4 0l-1-2q-2 7-5 7t-3-6q-18-2-21-17z" />
        <path className={FROST} d="M34 30v-10M29.7 22.5l8.6 5M38.3 22.5l-8.6 5M80 58V46M74.8 49l10.4 6M85.2 49l-10.4 6M20 70v-8M16.5 64l7 4M23.5 64l-7 4" />
      </>,
    ),
  },
  AUTUMN: {
    x: 0, y: 88, fall: 2300, fast: 2700, slow: 7000, bit: <svg viewBox="0 0 16 22">{LEAF}</svg>, move: flutter,
    back: rail(
      <>
        <path d="M0 12C16 6 34 18 52 12S84 18 100 12V20C82 26 70 20 52 21S18 14 0 20z" fill="var(--faint)" stroke="none" />
        <path d="M0 12C16 6 34 18 52 12S84 18 100 12M0 20C18 14 34 22 52 21S82 26 100 20" />
      </>,
    ),
    ground: pile(LEAF, () => `color-mix(in srgb, var(--tint) ${Math.round(55 + rnd() * 45)}%, var(--surface))`),
    art: art(
      <>
        <path d="M50 17c4 18-3 34 0 66" fill="none" strokeWidth="2.2" />
        {TWIG.map(([x, y, angle], i) => (
          <g key={y} className="sub-leaf" style={{ '--i': i, '--drop': `${130 - y}px` }}>
            <g className="sub-soft sub-hot" transform={`translate(${x} ${y}) rotate(${-angle}) translate(-8 0)`}>
              {LEAF}
            </g>
          </g>
        ))}
      </>,
    ),
  },
  SPRING: {
    x: 16, y: 44, fall: 2300, fast: 2700, slow: 7000, bit: <svg viewBox="0 0 16 22">{PETAL}</svg>, move: flutter,
    back: <div className="sub-stem" />,
    ground: pile(PETAL, () => (rnd() < 0.35 ? 'var(--blush)' : 'var(--petal)')),
    art: art(
      <>
        <path className="sub-green" d="M50 124c-20 0-27-9-29-20c17-1 27 6 29 20zM50 106c17 0 25-8 26-18c-15 0-24 6-26 18z" />
        <g transform="translate(50 36)">
          {FLOWER.map(([open, shut]) => (
            <g key={open} className="sub-petal" style={{ '--open': `${open}deg`, '--shut': `${shut}deg` }}>
              <path d="M0 0C-16-6-17-24-6-31l6 6 6-6C17-24 16-6 0 0z" />
              <path d="M0-3C-5-7-5-13 0-18C5-13 5-7 0-3z" />
            </g>
          ))}
          <circle className="sub-eye" r="5.5" />
          <path className="sub-green sub-cup" d="M-9-9Q-8 4 0 5Q8 4 9-9L4-4 0-11-4-4z" />
        </g>
      </>,
    ),
  },
  WINTER: {
    x: 6, y: 102, fall: 460, fast: 1300, slow: 5500, ring: true, bit: DROP, move: splash,
    back: <div className="sub-ledge" />,
    ground: (
      <svg viewBox="0 0 150 18">
        <path d="M14 9l5-6h20l7 6-6 5H20zM104 9l4-5h13l5 5-5 4h-12z" />
      </svg>
    ),
    art: art(
      <>
        <path className="sub-puddle" d="M18 91q7-7 16-4 16-5 30 0 12-4 18 4z" />
        <g className="sub-slump">
          <path d="M32 66L17 55m5 4l-6 2M68 66l15-11m-5 4l6 2" fill="none" />
          <circle cx="50" cy="71" r="20" />
          <circle cx="50" cy="40" r="14" />
          <path className="sub-soft sub-hot" d="M38 50q12 7 24 0v7q-12 6-24 0zM55 55l8 15-7 2-6-14z" />
          <path className="sub-soft sub-hot" d="M41 26V10h18v16z" />
          <path d="M35 26h30" />
          <path d="M45 37v1M55 37v1M50 68v1M50 77v1" strokeWidth="3" />
          <path className="sub-lamp" d="M50 41l11 3-11 2z" strokeWidth="1" />
        </g>
        <path className={FROST} d="M20 34V22M14.8 25l10.4 6M25.2 25l-10.4 6M82 40v-8M78.5 34l7 4M85.5 34l-7 4" />
      </>,
    ),
  },
  NIGHT: {
    x: 0, y: 86, fast: 1500, slow: 6500, move: circle,
    bit: (
      <svg viewBox="0 0 14 10">
        <path d="M7 5C4-1 0 0 0 3s3 5 7 3c4 2 7 0 7-3S10-1 7 5z" />
      </svg>
    ),
    back: (
      <>
        {rail(<path d="M0 1H100" />)}
        <div className="sub-beam" />
        <div className="sub-pool" />
      </>
    ),
    art: art(
      <>
        <path d="M50 1v24" fill="none" />
        <path d="M45 22h10v6H45z" />
        <circle className="sub-lamp" cx="50" cy="54" r="9" />
        <path className="sub-hot" d="M38 28h24l16 25H22z" />
        <path d="M34 47l7-14" strokeWidth="1" opacity=".55" />
        <g className="sub-pull">
          <path d="M68 53v28" fill="none" />
          <circle cx="68" cy="84" r="3.2" />
        </g>
      </>,
    ),
  },
  CLASSIC: {
    x: 0, y: 84, fall: 700, fast: 1000, slow: 5000, move: current,
    bit: (
      <svg viewBox="0 0 10 10">
        <circle cx="5" cy="5" r="5" />
      </svg>
    ),
    back: (
      <>
        <div className="sub-board" />
        <div className="sub-cable" />
      </>
    ),
    art: art(
      <>
        <g className="sub-plug">
          <path d="M42 40h4v14h-4zM54 40h4v14h-4z" />
          <path className="sub-soft sub-hot" d="M33 52h34v11q0 11-10 13v8H43v-8q-10-2-10-13z" />
          <path d="M43 60v7M50 60v7M57 60v7" strokeWidth="1" opacity=".55" />
        </g>
        <path d="M24 11h52v32H24z" />
        <path d="M31 16h16v22H31z" />
        <path className="sub-rock" d="M33.5 18h11v9h-11z" />
        <circle className="sub-lamp" cx="62" cy="27" r="4.5" />
      </>,
    ),
  },
};
