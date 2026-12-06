// Seasonal hobbies for the Analytics hero on every mood but Autumn (Autumn keeps PressedLeaves.jsx).
// Demos: docs/design/mood-demos/analytics-hobbies.html (pieces), hobby-holders.html (what holds them). Each month is one piece of the hobby, drawn from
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
    tilt: 0,
  },
  SUNNY: {
    title: ['Sea-glass', 'jars'],
    head: 'KEPT, AS SEA GLASS IN JARS',
    hint: '% of earnings kept · tap a jar',
    legend: ['filled with sea glass up to the share kept (full at 40%)', 'cracked and empty: spent more than earned'],
    empty: 'Your first jar starts filling at the end of this month.',
    scale: 1.3,
    move: '',
    tilt: 0,
  },
  SPRING: {
    title: ['Seed', 'tray'],
    head: 'KEPT, AS SEEDLINGS',
    hint: '% of earnings kept · tap a pot',
    legend: ['sprout under 10%, leaves, in flower from 25%', 'wilted: spent more than earned'],
    empty: 'Your first seedling comes up at the end of this month.',
    scale: 1.5,
    move: 'an-month__swing',
    tilt: -1.4,
  },
  WINTER: {
    title: ['Knitting a', 'scarf'],
    head: 'KEPT, ONE STRIPE A MONTH',
    hint: '% of earnings kept · tap a stripe',
    legend: ['stitches in colour up to the share kept (all at 40%)', 'dropped stitch: spent more than earned'],
    empty: 'Your first stripe is knitted by the end of this month.',
    scale: 1,
    move: '',
    tilt: 0.8,
  },
  NIGHT: {
    title: ['Star', 'chart'],
    head: 'KEPT, AS STARLIGHT',
    hint: '% of earnings kept · tap a star',
    legend: ['brighter star the more you kept (full at 40%)', 'clouded over: spent more than earned'],
    empty: 'Your first star comes out at the end of this month.',
    scale: 1.3,
    move: '',
    tilt: 0,
  },
  CLASSIC: {
    title: ['Stamp', 'album'],
    head: 'KEPT, AS STAMPS',
    hint: 'Value on the stamp = % kept · tap a stamp',
    legend: ['hatched in up to the share kept (full at 40%)', 'red postmark: spent more than earned'],
    empty: 'Your first stamp goes in the album at the end of this month.',
    scale: 1.35,
    move: '',
    tilt: -1,
  },
};

/** The panel's line for a month on a hobby mood. pct: % kept or null. */
export function hobbyLine(mood, pct, isCurrent) {
  const bad = pct !== null && pct < 0;
  const none = pct === null;
  const lines = {
    RAINY: [bad ? 'Capsized: you spent more than you earned.' : pct >= 25 ? 'Floating high and dry.' : pct >= 10 ? 'Sailing steady.' : 'Sitting low and taking on water.', ' Still afloat till the month ends.'],
    SUNNY: [bad ? 'A cracked, empty jar: you spent more than you earned.' : pct >= 40 ? 'Full to the lid. One of your best months for keeping money.' : pct >= 20 ? 'Over half full.' : pct >= 10 ? 'A good handful of sea glass.' : 'Just a few pieces: most of what came in went out.', ' Still filling till the month ends.'],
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
      // A jar on the shelf, filled with sea glass up to the share kept.
      const jar = 'M-6,-46 L6,-46 L6,-41 C13,-39 14,-35 14,-30 L14,-3 C14,-1 12,0 10,0 L-10,0 C-12,0 -14,-1 -14,-3 L-14,-30 C-14,-35 -13,-39 -6,-41 Z';
      let s = `<path class="ink-f" d="${jar}"/>`;
      if (!bad && f > 0) {
        const rnd = seeded(17 + i * 7);
        const top = -2 - 36 * f;
        let glass = '';
        for (let k = 0, n = Math.round(4 + 22 * f); k < n; k += 1) {
          const x = -11 + rnd() * 22, y = -3 - rnd() * (36 * f - 3);
          glass += `<path class="glass" opacity="${f2(0.45 + rnd() * 0.55)}" d="M${f2(x)},${f2(y)} l3.2,-1.6 2.6,2 -1.6,3.2 -3.6,0 Z"/>`;
        }
        s += `<clipPath id="${id}j${i}"><path d="${jar}"/></clipPath><g clip-path="url(#${id}j${i})">${glass}<path class="thin" d="M-14,${f2(top)} H14"/></g>`;
      }
      if (bad) s += '<path class="ink" d="M5,-36 L1,-28 L5,-23 L2,-14"/>';
      s += `<path class="ink" d="${jar}"/><rect class="${p === null ? 'ink-f' : 'ink'}" x="-7" y="-50" width="14" height="5" rx="1"/>`;
      s += '<path class="thin" d="M-9,-36 C-11,-30 -11,-20 -10,-12"/>';
      return s;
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
        '<path class="ink-f" d="M-11,-12.5 C-10.5,-3 -6,0 0,0 C6,0 10.5,-3 11,-12.5 Z"/><path class="thin" d="M-6,-10 l2,7 M0,-10 v8 M6,-10 l-2,7"/>' +
        '<ellipse class="soil" cx="0" cy="-12.5" rx="10.5" ry="2.2"/><path class="ink" d="M-11,-12.5 H11"/>';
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

/** Where each month sits: the usual grid, or (Night owl) a planisphere wheel. */
export function hobbyLayout(mood, { cols, SW, SH, X0, Y0, scale }) {
  const rows = 12 / cols;
  if (mood === 'NIGHT') {
    const W = X0 + cols * SW + 14;
    const H = Math.round(W * 0.92) + 20;
    const cx = W / 2, cy = H / 2 + 12, R = Math.min(W, H - 40) * 0.44;
    const at = (i, rr) => { const a = ((i * 30 + 15 - 90) * Math.PI) / 180; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; };
    const star = (i) => at(i, R * (0.66 - (i % 3) * 0.12));
    return {
      W, H, wheel: { cx, cy, R },
      slot: (i) => { const [x, y] = star(i); return [x, y - NIGHT_DY[i] * scale]; },
      star,
      label: (i) => at(i, R * 0.9),
    };
  }
  const W = X0 + cols * SW + 14;
  const H = Y0 + rows * SH + 10;
  const slot = (i) => [X0 + (i % cols) * SW + SW / 2, Y0 + Math.floor(i / cols) * SH + 72];
  return { W, H, slot, star: null, label: (i) => { const [x, y] = slot(i); return [x, y + 24]; } };
}

/** What holds the twelve pieces (the holder demos). bases: the y of each row's anchor; slots: [x, y] of each month's anchor. */
export function hobbyBackdrop(mood, { W, H, bases, slots, currentIndex, scale, wheel, X0 = 40, SW = 70 }) {
  let s = '';
  const right = W - 14;
  if (mood === 'RAINY') {
    const rnd = seeded(7);
    for (let k = 0; k < 80; k += 1) { const x = 20 + rnd() * (W - 40), y = 20 + rnd() * (H - 40); s += `<line class="drizzle" x1="${f2(x)}" y1="${f2(y)}" x2="${f2(x - 3)}" y2="${f2(y + 8)}"/>`; }
    bases.forEach((y) => {
      s += `<rect class="puddle" x="24" y="${y - 3}" width="${W - 48}" height="14" rx="7"/>`;
      for (let x = 60; x < W - 40; x += 70) s += `<ellipse class="ripple" cx="${x}" cy="${y + 6}" rx="6" ry="1.5"/>`;
    });
  } else if (mood === 'SUNNY') {
    // Two wooden shelves on brackets, one under each row of jars.
    bases.forEach((y) => {
      s += `<rect class="shelf" x="${X0 - 16}" y="${y + 1}" width="${right - X0 + 22}" height="6" rx="1"/>`;
      s += `<path class="ink" d="M${X0 - 4},${y + 7} l7,9 M${right - 8},${y + 7} l-7,9"/>`;
    });
  } else if (mood === 'SPRING') {
    // An egg-carton seed starter: one cardboard tray per row, a divider between cups.
    bases.forEach((y) => {
      s += `<path class="carton" d="M${X0 - 10},${y - 14} H${right - 4} L${right - 9},${y + 6} H${X0 - 5} Z"/>`;
      for (let k = 1; k < slots.length / bases.length; k += 1) { const x = X0 + k * SW; s += `<path class="hatch" d="M${x},${y - 14} v-6 M${x - 3},${y - 20} h6"/>`; }
    });
  } else if (mood === 'WINTER') {
    // A knitting pattern card: graph paper and a row counter.
    for (let x = 8; x < W - 4; x += 12) s += `<line class="gridl" x1="${x}" y1="6" x2="${x}" y2="${H - 6}"/>`;
    for (let y = 8; y < H - 4; y += 12) s += `<line class="gridl" x1="6" y1="${y}" x2="${W - 6}" y2="${y}"/>`;
    const n = Math.min(currentIndex, 11) + 1;
    s += `<rect class="ink-f" x="${right - 46}" y="8" width="44" height="24" rx="3"/><text class="counter" x="${right - 24}" y="17">ROW</text><text class="counter counter--big" x="${right - 24}" y="28">${n} / 12</text>`;
  } else if (mood === 'NIGHT') {
    // A planisphere: a rim with month ticks, the sky disc, and this year's stars joined up.
    const { cx, cy, R } = wheel;
    s += `<circle class="rim" cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(R + 8)}"/><circle class="disc" cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(R * 0.8)}"/>`;
    for (let t = 0; t < 72; t += 1) {
      const a = ((t * 5 - 90) * Math.PI) / 180, l = t % 6 ? 4 : 8;
      s += `<line class="thin" x1="${f2(cx + Math.cos(a) * (R + 8))}" y1="${f2(cy + Math.sin(a) * (R + 8))}" x2="${f2(cx + Math.cos(a) * (R + 8 - l))}" y2="${f2(cy + Math.sin(a) * (R + 8 - l))}"/>`;
    }
    const rnd = seeded(11);
    for (let k = 0; k < 46; k += 1) { const a = rnd() * Math.PI * 2, rr = rnd() * R * 0.78; s += `<circle class="sky-star" cx="${f2(cx + Math.cos(a) * rr)}" cy="${f2(cy + Math.sin(a) * rr)}" r="${rnd() < 0.2 ? 1.1 : 0.6}"/>`; }
    const last = Math.min(currentIndex, 11);
    const pts = slots.slice(0, last + 1).map(([x, y], i) => `${f2(x)},${f2(y + NIGHT_DY[i] * scale)}`);
    if (pts.length > 1) s += `<polyline class="cline" points="${pts.join(' ')}"/>`;
    s += `<circle class="ink-f" cx="${f2(cx)}" cy="${f2(cy)}" r="4"/><circle class="dot" cx="${f2(cx)}" cy="${f2(cy)}" r="1.4"/>`;
  } else if (mood === 'CLASSIC') {
    // A stamp album leaf: binder holes, a printed border and a clear mounting strip per row.
    s += `<rect class="ink" x="${X0 - 12}" y="8" width="${right - X0 + 18}" height="${H - 16}" opacity=".35"/>`;
    [0.2, 0.5, 0.8].forEach((t) => { s += `<circle class="ink-f" cx="14" cy="${f2(H * t)}" r="4.5"/>`; });
    bases.forEach((y) => {
      s += `<rect class="strip" x="${X0 - 6}" y="${y - 52}" width="${right - X0 + 6}" height="56"/><path class="thin" d="M${X0 - 6},${y - 52} H${right} M${X0 - 6},${y + 4} H${right}"/>`;
    });
  }
  return s;
}
