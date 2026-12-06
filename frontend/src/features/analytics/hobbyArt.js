// Seasonal hobbies for the Analytics hero on every mood but Autumn (Autumn keeps PressedLeaves.jsx).
// Demo: docs/design/mood-demos/analytics-hobbies.html. Each month is one piece of the hobby, drawn from
// the share of earnings kept (full at 40%), like the pressed leaves. The SVG strings are built from
// numbers only (never user text), so they are safe to inject.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const full40 = (p) => clamp((p ?? 0) / 40, 0, 1);
const f2 = (n) => n.toFixed(2);

export const HOBBIES = {
  RAINY: {
    title: ['Paper', 'boats'],
    head: 'KEPT, AS PAPER BOATS',
    hint: '% of earnings kept · tap a boat',
    legend: ['floats higher the more you kept', 'capsized: spent more than earned'],
    empty: 'Your first boat sets sail at the end of this month.',
    scale: 1.5,
    move: 'hb-bob',
  },
  SUNNY: {
    title: ['Sea', 'shells'],
    head: 'KEPT, AS SHELLS ON THE SAND',
    hint: '% of earnings kept · tap a shell',
    legend: ['bigger and coloured in up to the share kept (full at 40%)', 'broken: spent more than earned'],
    empty: 'Your first shell washes up at the end of this month.',
    scale: 1.55,
    move: 'an-month__swing',
  },
  SPRING: {
    title: ['Seed', 'tray'],
    head: 'KEPT, AS SEEDLINGS',
    hint: '% of earnings kept · tap a pot',
    legend: ['sprout under 10%, leaves, in flower from 25%', 'wilted: spent more than earned'],
    empty: 'Your first seedling comes up at the end of this month.',
    scale: 1.5,
    move: 'an-month__swing',
  },
  WINTER: {
    title: ['Knitting a', 'scarf'],
    head: 'KEPT, ONE STRIPE A MONTH',
    hint: '% of earnings kept · tap a stripe',
    legend: ['stitches in colour up to the share kept (all at 40%)', 'dropped stitch: spent more than earned'],
    empty: 'Your first stripe is knitted by the end of this month.',
    scale: 1,
    move: '',
  },
  NIGHT: {
    title: ['Star', 'chart'],
    head: 'KEPT, AS STARLIGHT',
    hint: '% of earnings kept · tap a star',
    legend: ['brighter star the more you kept (full at 40%)', 'clouded over: spent more than earned'],
    empty: 'Your first star comes out at the end of this month.',
    scale: 1.3,
    move: '',
  },
  CLASSIC: {
    title: ['Stamp', 'album'],
    head: 'KEPT, AS STAMPS',
    hint: 'Value on the stamp = % kept · tap a stamp',
    legend: ['hatched in up to the share kept (full at 40%)', 'red postmark: spent more than earned'],
    empty: 'Your first stamp goes in the album at the end of this month.',
    scale: 1.35,
    move: '',
  },
};

/** The panel's line for a month on a hobby mood. pct: % kept or null. */
export function hobbyLine(mood, pct, isCurrent) {
  const bad = pct !== null && pct < 0;
  const none = pct === null;
  const lines = {
    RAINY: [bad ? 'Capsized: you spent more than you earned.' : pct >= 25 ? 'Floating high and dry.' : pct >= 10 ? 'Sailing steady.' : 'Sitting low and taking on water.', ' Still afloat till the month ends.'],
    SUNNY: [bad ? 'A broken shell: you spent more than you earned.' : pct >= 25 ? 'A big, bright one. One of your best months for keeping money.' : pct >= 10 ? 'A good shell for the jar.' : 'A small shell: most of what came in went out.', ' It goes in the jar at the end of the month.'],
    SPRING: [bad ? 'Wilted: you spent more than you earned.' : pct >= 25 ? 'In flower.' : pct >= 10 ? 'Putting out leaves.' : 'Just a sprout.', ' Still growing this month.'],
    WINTER: [bad ? 'A dropped stitch: you spent more than you earned.' : `${Math.round(full40(pct) * 12)} of 12 stitches in colour.`, ' Still on the needles.'],
    NIGHT: [bad ? 'A dim star behind a cloud: you spent more than you earned.' : pct >= 40 ? 'Shining at full brightness.' : pct >= 20 ? 'A bright star.' : 'A faint star.', ' Still rising this month.'],
    CLASSIC: [bad ? 'Returned to sender: you spent more than you earned.' : `A ${pct}% stamp.`, ' Still in the tweezers; it goes in the album at the end of the month.'],
  }[mood];
  if (none) return isCurrent ? 'Nothing recorded yet this month.' : 'Nothing recorded this month.';
  return lines[0] + (isCurrent ? lines[1] : '');
}

const CLOUD = (x, y, s = 1) =>
  `<path class="ink-f" transform="translate(${x},${y}) scale(${s})" d="M-11,0 C-15,0 -15,-6 -10,-6 C-10,-11 -3,-12 -1,-8 C1,-13 9,-12 9,-6 C14,-7 15,0 10,0 Z"/>`;
const fillUp = (id, d, h, f) =>
  `<clipPath id="${id}"><rect x="-30" y="${f2(-h * f)}" width="60" height="${f2(h * f + 1)}"/></clipPath>` +
  `<path class="ink-f" d="${d}"/><path class="tintf" clip-path="url(#${id})" d="${d}"/><path class="ink" d="${d}"/>`;

function spiral(cx, cy, r0, turns) {
  let d = '';
  for (let k = 0; k <= 60; k += 1) {
    const t = k / 60, a = t * turns * 2 * Math.PI, r = r0 * (1 - t);
    d += `${k ? 'L' : 'M'}${f2(cx + r * Math.cos(a))},${f2(cy + r * Math.sin(a))}`;
  }
  return d;
}
const SHELLS = [
  {
    d: 'M0,0 L-3,-3 L-13,-14 C-11,-23 11,-23 13,-14 L3,-3 Z',
    h: 21,
    v: [-45, -30, -15, 0, 15, 30, 45].map((a) => { const r = (a * Math.PI) / 180; return `M0,-2 L${f2(16 * Math.sin(r))},${f2(-2 - 16 * Math.cos(r))}`; }).join(' '),
    extra: '<path class="ink-f" d="M-3,-3 L-8,-1 L-7,-5 Z M3,-3 L8,-1 L7,-5 Z"/>',
  },
  { d: 'M0,0 C-10,-1 -11,-22 0,-25 C11,-22 10,-1 0,0 Z', h: 25, v: 'M0,-2 C-2,-9 2,-16 0,-23 M-1.5,-6 h-2 M-1.5,-10 h-2 M-1.5,-14 h-2 M-1.5,-18 h-2 M1.5,-8 h2 M1.5,-12 h2 M1.5,-16 h2', extra: '' },
  { d: 'M-11,-2 C-14,-12 -8,-22 1,-22 C10,-22 13,-13 11,-6 C9,-1 3,0 -11,-2 Z', h: 22, v: spiral(1, -11, 9, 2.4), extra: '' },
];
const MOTIFS = [
  'M-11,-18 L-5,-26 L0,-21 L5,-28 L11,-18 M3,-33 m-3,0 a3,3 0 1,0 6,0 a3,3 0 1,0 -6,0',
  'M-9,-19 L9,-19 L6,-16 L-6,-16 Z M0,-19 L0,-36 L8,-21 Z M0,-34 L-7,-21 L0,-21 M-11,-15 q3,-1.5 6,0 t6,0 t6,0 t6,0',
  'M-11,-18 C-4,-20 4,-19 11,-22 M-3,-20 C-5,-25 -1,-29 3,-28 C6,-27 6,-23 3,-21 M3,-28 L7,-29 L3,-26 M-4,-24 L-10,-30 L-6,-24',
  'M-3,-16 L-2,-33 L2,-33 L3,-16 Z M-3,-33 L3,-33 L0,-37 Z M-2,-27 L2,-27 M-2.5,-22 L2.5,-22 M2,-35 L11,-38 M2,-34 L11,-31 M-11,-15 q3,-1.5 6,0 t6,0 t6,0 t6,0',
];
export const NIGHT_DY = [-30, -18, -38, -24, -40, -20, -34, -22, -38, -26, -16, -32];

/** One month's piece, anchored at (0,0) and drawn upward. id: a unique prefix for clip paths. */
export function hobbyPiece(mood, { i, pct: p, isCurrent, id }) {
  const bad = p !== null && p < 0;
  const f = full40(p);
  switch (mood) {
    case 'RAINY': {
      const boat = '<path class="ink-f" d="M-7,-7 L0,-21 L7,-7 Z"/><path class="thin" d="M0,-21 L0,-7"/>' +
        '<path class="ink-f" d="M-15,-7 L15,-7 L10,0 L-10,0 Z"/><path class="ink-f" d="M-15,-7 L-10,-12 L-6,-7 Z M15,-7 L10,-12 L6,-7 Z"/>';
      let s = '';
      if (bad) {
        s += '<path class="bolt" d="M6,-34 L1,-27 L4,-27 L0,-20 L8,-28 L4.5,-28 Z"/>';
        s += `<g transform="translate(0,-5) rotate(168)">${boat}</g>`;
        s += '<circle class="ink" cx="-9" cy="-12" r="1.2"/><circle class="ink" cx="-5" cy="-16" r=".8"/><circle class="ink" cx="10" cy="-11" r="1"/>';
      } else {
        const [dy, rot] = p >= 25 ? [-3, 0] : p >= 10 ? [0, 0] : [3.5, 8];
        s += `<g transform="translate(0,${dy}) rotate(${rot})">${boat}</g>`;
        if (p < 10) s += '<path class="ink" d="M-13,-4 l-1,-3 M13,-5 l1,-3 M-9,-2 l-.5,-2"/>';
      }
      s += `<path class="water" d="M-20,-1 q5,-2.5 10,0 t10,0 t10,0 t10,0 L20,${bad ? 9 : 6} L-20,${bad ? 9 : 6} Z"/>`;
      if (bad || p < 10) s += '<ellipse class="ripple" cx="-15" cy="2" rx="3" ry="1"/><ellipse class="ripple" cx="14" cy="3" rx="2.5" ry=".8"/>';
      return s;
    }
    case 'SUNNY': {
      const sh = SHELLS[i % SHELLS.length];
      let s = `<g transform="scale(${f2(bad ? 0.85 : 0.72 + 0.4 * f)})">${sh.extra}`;
      if (bad) {
        s += `<path class="dry" d="${sh.d}"/><path class="thin" d="${sh.v}"/>`;
        s += '<path class="perf" d="M2,-26 L3,-19 L-1,-16 L4,-12 L2,-8 L16,-8 L16,-26 Z"/><path class="ink" d="M2,-24 L3,-19 L-1,-16 L4,-12 L2,-8"/>';
        s += '<path class="dry" d="M10,-3 L14,-6 L16,-2 L12,0 Z"/>';
      } else {
        s += fillUp(`${id}s${i}`, sh.d, sh.h, f) + `<path class="thin" d="${sh.v}"/>`;
      }
      return `${s}</g>`;
    }
    case 'SPRING': {
      let plant;
      if (bad) {
        plant = '<path class="ink" d="M0,-12 C0,-19 2,-23 7,-21"/><path class="dry" d="M7,-21 c2.5,1 3,4.5 1,5.5 c-2,-1.2 -2.3,-4 -1,-5.5 Z"/>';
      } else if (p === null || p < 10) {
        plant = '<path class="ink" d="M0,-12 L0,-19"/><path class="ink-f" d="M0,-19 c-2,-3 -6,-3 -7,-1 c2,2 5,2 7,1 Z"/><path class="tintf" d="M0,-19 c2,-3 6,-3 7,-1 c-2,2 -5,2 -7,1 Z"/><path class="ink" d="M0,-19 c2,-3 6,-3 7,-1 c-2,2 -5,2 -7,1 Z"/>';
      } else {
        const top = p >= 25 ? -32 : -27;
        const pairs = p >= 25 ? 3 : 1 + Math.min(2, Math.floor((p - 10) / 5));
        plant = `<path class="ink" d="M0,-12 C1,-18 -1,-24 0,${top}"/>`;
        for (let k = 0; k < pairs; k += 1) {
          const y = -16 - k * 5, side = k % 2 ? -1 : 1;
          const leaf = `M0,${y} c${3 * side},-3 ${7 * side},-2 ${8 * side},0 c${-2 * side},2 ${-6 * side},2 ${-8 * side},0 Z`;
          plant += `<path class="tintf" d="${leaf}"/><path class="ink" d="${leaf}"/>`;
        }
        if (p >= 25) {
          for (let k = 0; k < 5; k += 1) plant += `<ellipse class="tintf" cx="0" cy="-3.6" rx="2.4" ry="3.6" transform="translate(0,${top}) rotate(${k * 72})"/><ellipse class="ink" cx="0" cy="-3.6" rx="2.4" ry="3.6" transform="translate(0,${top}) rotate(${k * 72})"/>`;
          plant += `<circle class="dot" cx="0" cy="${top}" r="1.6"/>`;
        }
      }
      return plant +
        '<path class="ink-f" d="M-8,-9 L8,-9 L6,0 L-6,0 Z"/><path class="ink-f" d="M-9.5,-12.5 L9.5,-12.5 L9.5,-9 L-9.5,-9 Z"/>' +
        '<path class="soil" d="M-8.5,-12.5 Q0,-15 8.5,-12.5 Z"/><path class="ink-f" d="M5,-12.5 L5,-18 L9.5,-18 L9.5,-15 L5,-15"/>';
    }
    case 'WINTER': {
      const x0 = -35, w = 70, y0 = -50, h = 32, step = w / 12;
      let s = `<rect class="knit" x="${x0}" y="${y0}" width="${w}" height="${h}"/>`;
      const on = bad ? 0 : Math.round(f * 12);
      for (let c = 0; c < 12; c += 1) {
        for (let r = 0; r < 6; r += 1) {
          const x = x0 + step / 2 + c * step, y = y0 + 2.5 + r * 5;
          s += `<path class="st ${c < on ? 'on' : 'off'}" d="M${f2(x - 2.1)},${y} L${f2(x)},${y + 3.2} L${f2(x + 2.1)},${y}"/>`;
        }
      }
      if (bad) {
        const hole = 'M-8,-40 C-4,-44 5,-43 7,-38 C9,-33 3,-27 -3,-28 C-9,-29 -11,-36 -8,-40 Z';
        s += `<path class="perf" d="${hole}"/><path class="ink" d="${hole}"/><path class="ink" d="M-1,-28 C-3,-22 3,-20 1,-14 C0,-11 3,-9 2,-6"/>`;
      }
      if (i === 0) for (let k = 0; k < 6; k += 1) s += `<path class="ink" d="M${x0},${y0 + 3 + k * 5.4} l-7,${(k % 2) * 2 - 1}"/>`;
      if (isCurrent) {
        s += '<g class="an-month__swing"><path class="ink" d="M27,-62 L43,-10 M43,-62 L29,-10"/><circle class="ink-f" cx="27" cy="-63" r="2"/><circle class="ink-f" cx="43" cy="-63" r="2"/></g>';
        s += '<circle class="ink-f" cx="50" cy="-6" r="7"/><path class="thin" d="M44,-8 C48,-12 54,-11 56,-6 M44,-4 C48,-1 53,-1 56,-3 M47,-12 C50,-6 50,-2 48,0"/><path class="ink" d="M35,-30 C45,-26 42,-14 46,-12"/>';
      }
      return s;
    }
    case 'NIGHT': {
      const cy = NIGHT_DY[i];
      const star = (r) => {
        let d = '';
        for (let k = 0; k < 10; k += 1) {
          const a = ((k * 36 - 90) * Math.PI) / 180, rr = k % 2 ? r * 0.45 : r;
          d += `${k ? 'L' : 'M'}${f2(rr * Math.cos(a))},${f2(cy + rr * Math.sin(a))}`;
        }
        return `${d}Z`;
      };
      if (bad) return `<path class="ink-f" d="${star(4)}"/>${CLOUD(2, cy + 4, 0.75)}<path class="hatch" d="M-7,${cy + 6} l-2,4 M-2,${cy + 6} l-2,4 M3,${cy + 6} l-2,4"/>`;
      const r = 4 + 6 * f;
      let s = '';
      if (f > 0) s += `<g class="hb-twinkle"><circle class="tintf" cx="0" cy="${cy}" r="${f2(r * 1.9)}" opacity="${f2(0.06 + 0.12 * f)}"/></g>`;
      return `${s}<path class="${f > 0 ? 'tintf' : 'ink-f'}" d="${star(r)}"/><path class="ink" d="${star(r)}"/>`;
    }
    case 'CLASSIC': {
      let s = '<rect class="mount" x="-19" y="-47" width="38" height="46" rx="1"/><rect class="ink-f" x="-16" y="-44" width="32" height="40"/>';
      for (let x = -14; x <= 14; x += 4) s += `<circle class="perf" cx="${x}" cy="-44" r="1.2"/><circle class="perf" cx="${x}" cy="-4" r="1.2"/>`;
      for (let y = -40; y <= -8; y += 4) s += `<circle class="perf" cx="-16" cy="${y}" r="1.2"/><circle class="perf" cx="16" cy="${y}" r="1.2"/>`;
      s += '<rect class="ink" x="-12" y="-40" width="24" height="27"/>';
      if (!bad && f > 0) {
        let h = '';
        for (let k = -40; k < 30; k += 2.4) h += `M${f2(-12 + k)},-13 L${f2(-12 + k + 27)},-40 `;
        s += `<clipPath id="${id}c${i}"><rect x="-12" y="${f2(-13 - 27 * f)}" width="24" height="${f2(27 * f)}"/></clipPath><path class="hatch" clip-path="url(#${id}c${i})" d="${h}"/>`;
      }
      s += `<path class="ink" d="${MOTIFS[i % MOTIFS.length]}"/>`;
      s += `<text class="denom" x="-12" y="-6.5">${p === null ? '—' : bad ? '0' : p}</text><text class="denom denom--small" x="12" y="-6.5" text-anchor="end">INDIA</text>`;
      if (bad) {
        s += '<g transform="rotate(-14) translate(4,-28)"><circle class="postmark" r="9.5"/><circle class="postmark" r="7"/><text class="pm-text" y="-.6">RETURN TO</text><text class="pm-text" y="2.8">SENDER</text></g>';
        s += '<path class="postmark" d="M-22,-16 q4,-2.5 8,0 t8,0 t8,0 M-22,-11 q4,-2.5 8,0 t8,0 t8,0"/>';
      }
      if (isCurrent) s += '<g class="an-month__swing"><path class="ink" d="M7,-58 L2,-41 M12,-57 L4,-41 M7,-58 L12,-57"/></g>';
      return s;
    }
    default:
      return '';
  }
}

function seeded(n) {
  let x = n;
  return () => (x = (x * 9301 + 49297) % 233280) / 233280;
}

/** The page behind the twelve pieces. bases: the y of each row's anchor; slots: [x, y] of each month's anchor. */
export function hobbyBackdrop(mood, { W, H, bases, slots, currentIndex, scale }) {
  let s = '';
  if (mood === 'RAINY') {
    const rnd = seeded(7);
    for (let k = 0; k < 80; k += 1) { const x = 20 + rnd() * (W - 40), y = 20 + rnd() * (H - 40); s += `<line class="drizzle" x1="${f2(x)}" y1="${f2(y)}" x2="${f2(x - 3)}" y2="${f2(y + 8)}"/>`; }
    bases.forEach((y) => {
      s += `<rect class="puddle" x="24" y="${y - 3}" width="${W - 48}" height="14" rx="7"/>`;
      for (let x = 60; x < W - 40; x += 70) s += `<ellipse class="ripple" cx="${x}" cy="${y + 6}" rx="6" ry="1.5"/>`;
    });
  } else if (mood === 'SUNNY') {
    bases.forEach((y) => {
      s += `<path class="tide" d="M20,${y + 12} ${Array.from({ length: Math.ceil((W - 40) / 20) }, () => 'q10,-4 20,0').join(' ')}"/>`;
    });
    const rnd = seeded(5);
    for (let k = 0; k < 160; k += 1) s += `<circle class="sand" cx="${f2(22 + rnd() * (W - 44))}" cy="${f2(22 + rnd() * (H - 40))}" r="${f2(0.4 + rnd() * 0.6)}"/>`;
  } else if (mood === 'SPRING') {
    bases.forEach((y) => {
      s += `<rect class="tray" x="26" y="${y - 1}" width="${W - 52}" height="9" rx="2"/>`;
      for (let x = 34; x < W - 30; x += 6) s += `<line class="hatch" x1="${x}" y1="${y + 7}" x2="${x + 4}" y2="${y}"/>`;
    });
  } else if (mood === 'WINTER') {
    const rnd = seeded(3);
    for (let k = 0; k < 40; k += 1) s += `<circle class="snow" cx="${f2(30 + rnd() * (W - 60))}" cy="${f2(24 + rnd() * (H - 50))}" r="${f2(0.6 + rnd())}"/>`;
  } else if (mood === 'NIGHT') {
    const rnd = seeded(11);
    for (let k = 0; k < 46; k += 1) s += `<circle class="sky-star" cx="${f2(20 + rnd() * (W - 40))}" cy="${f2(20 + rnd() * (H - 40))}" r="${rnd() < 0.2 ? 1.1 : 0.6}"/>`;
    s += `<g transform="translate(${W - 58},30) rotate(-22)"><path class="ink-f" d="M0,-3 L22,-5 L22,5 L0,3 Z"/><path class="ink" d="M22,-6 L26,-6 L26,6 L22,6 M8,3 L4,16 M10,3 L12,16 M9,3 L9,16"/></g>`;
    const last = Math.min(currentIndex, 11);
    const pts = slots.slice(0, last + 1).map(([x, y], i) => `${x},${f2(y + NIGHT_DY[i] * scale)}`);
    if (pts.length > 1) s += `<polyline class="cline" points="${pts.join(' ')}"/>`;
  } else if (mood === 'CLASSIC') {
    for (let x = 28; x < W - 8; x += 10) s += `<line class="gridl" x1="${x}" y1="6" x2="${x}" y2="${H - 6}"/>`;
    for (let y = 16; y < H - 4; y += 10) s += `<line class="gridl" x1="6" y1="${y}" x2="${W - 6}" y2="${y}"/>`;
  }
  return s;
}
