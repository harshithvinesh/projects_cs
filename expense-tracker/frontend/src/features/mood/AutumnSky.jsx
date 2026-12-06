// Autumn sky (spec: docs/superpowers/specs/2026-12-06-autumn-winter-skies-design.md). On the Autumn mood, a
// lo-fi exam-season study desk sits in the free space beside the Overview's welcome text: a window with an
// autumn tree dropping leaves, a lamp, a beanie cat asleep on the textbooks, and an iced latte whose level is
// the budget left this month (latteFor in lib/studyDesk.js). The sticky note shows the next to-do due. A tap
// takes a sip. Never shows an amount. CSS animates it all.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useMood } from '../../app/useMood';
import { latteFor, nextDueNote } from '../../lib/studyDesk';
import { useBudgetNumbers } from '../dashboard/useBudget';
import { useTasks } from '../dashboard/useDues';
import { skyAreaVars, useSkyArea, useTabHidden } from './useSkyArea';
import './autumn.css';

const VB = { w: 400, h: 230 };
const MIN_W = 150;
const BUBBLE_MIN_W = 260;
const SIP_MS = 2200;
const SIP_LINE = '*sip* ok, one more chapter';
const NOTE_TEXT_MAX = 58; // the sticky note is 66 wide

const MAPLE = 'M0,0 L-1,-6 L-9,-4 L-7,-8 L-12,-13 L-6,-13 L-7,-19 L-2,-15 L0,-23 L2,-15 L7,-19 L6,-13 L12,-13 L7,-8 L9,-4 L1,-6 Z';
const LEAF_CLS = ['autumn-leaf--1', 'autumn-leaf--2', 'autumn-leaf--3'];
const CLUMPS = [[232, 60], [292, 44], [324, 62], [266, 32], [246, 84], [306, 80]];

function seeded(n) {
  let x = n;
  return () => (x = (x * 9301 + 49297) % 233280) / 233280;
}
// [x, y, rotation, class] for the leaves on the tree, fixed so they never jump between renders.
const TREE_LEAVES = (() => {
  const r = seeded(21);
  const out = [];
  CLUMPS.forEach(([cx, cy], i) => {
    for (let k = 0; k < 9; k += 1) out.push([cx + (r() * 2 - 1) * 15, cy + (r() * 2 - 1) * 11, r() * 360, LEAF_CLS[(k + i) % 3]]);
  });
  return out;
})();
// Where each gust leaf flies on a sip.
const GUST = CLUMPS.map((_, i) => ({ dx: -40 - ((i * 17) % 40), dy: 70 + ((i * 23) % 40), rot: 200 + ((i * 67) % 200), dur: 1400 + i * 120 }));

const leafTransform = (x, y, rot, s) => `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(0)}) translate(0 11) scale(${s})`;

/** The desk's box: right-aligned in the free area, as wide as fits the room and the height. */
function deskBox(area) {
  if (!area) return null;
  const width = Math.min(area.right - area.left, (area.height * VB.w) / VB.h);
  if (width < MIN_W) return null;
  return { left: Math.round(area.right - width), top: 0, width: Math.round(width), height: Math.round((width * VB.h) / VB.w) };
}

function Bubble({ x, y, text }) {
  const w = Math.round(text.length * 6.1 + 22);
  const h = 26;
  const tx = x + 14;
  return (
    <g className="autumn-bubble">
      <path className="autumn-bubble__shape" d={`M${tx},${y + h - 2} L${tx - 6},${y + h + 9} L${tx + 10},${y + h - 2} Z`} />
      <rect className="autumn-bubble__shape" x={x} y={y} width={w} height={h} rx="13" />
      <rect className="autumn-bubble__patch" x={tx + 1} y={y + h - 3} width="9" height="3" />
      <text className="autumn-bubble__text" x={x + w / 2} y={y + 17} textAnchor="middle">
        {text}
      </text>
    </g>
  );
}

/** Two lines for the sticky note: the title, then when ("in 6d", "today", "late"). */
function noteLines(note) {
  const at = note.lastIndexOf(' · ');
  if (at >= 0) return [note.slice(0, at), note.slice(at + 3)];
  const space = note.lastIndexOf(' ');
  return [note.slice(0, space), note.slice(space + 1)];
}

/** Squeezes a sticky-note line that is too wide for the note (wide letters, all caps). */
function NoteText({ className, y, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    el.removeAttribute('textLength');
    if (el.getComputedTextLength() > NOTE_TEXT_MAX) {
      el.setAttribute('textLength', NOTE_TEXT_MAX);
      el.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  }, [children]);
  return (
    <text ref={ref} className={className} x="33" y={y} textAnchor="middle">
      {children}
    </text>
  );
}

function Latte({ left, pctLeft, clipId, sip }) {
  const gx = 344;
  const top = 108;
  const bot = 196;
  const tw = 28;
  const bw = 20;
  const surf = bot - 4 - left * (bot - top - 10);
  const iy = left > 0 ? surf - 5 : bot - 16;
  const straw = `M${gx + 16},86 L${gx - 2},192`;
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <path d={`M${gx - tw + 1},${top} L${gx + tw - 1},${top} L${gx + bw - 1},${bot - 1} L${gx - bw + 1},${bot - 1} Z`} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {left > 0 && (
          <g className="autumn-latte__drink">
            <rect className="autumn-latte__coffee" x={gx - 30} y={surf} width="60" height={bot - surf} />
            <rect className="autumn-latte__milk" x={gx - 30} y={surf} width="60" height={Math.min(8, bot - surf)} />
          </g>
        )}
        <g className={sip ? 'autumn-ice is-jiggling' : 'autumn-ice'}>
          {[[gx - 10, iy, -12], [gx + 8, iy + 3, 14]].map(([x, y, a]) => (
            <g key={x} transform={`rotate(${a} ${x} ${y})`}>
              <rect className="autumn-ice__cube" x={x - 7} y={y - 7} width="14" height="14" rx="3.5" />
            </g>
          ))}
        </g>
        {sip > 0 && (
          <g key={sip} className="autumn-fizz">
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <circle
                key={k}
                className="autumn-fizz__bubble"
                cx={340 + (k % 3) * 1.5}
                cy="190"
                r={1.3 + (k % 3) * 0.6}
                style={{ '--fx': `${(k % 2 ? 1 : -1) * (k % 3)}px`, '--fy': `${-40 - k * 5}px`, animationDelay: `${k * 70}ms` }}
              />
            ))}
          </g>
        )}
      </g>
      <path className="autumn-ink autumn-ink--glass" d={`M${gx - tw},${top} L${gx - bw},${bot} L${gx + bw},${bot} L${gx + tw},${top}`} />
      <ellipse className="autumn-ink autumn-ink--glass" cx={gx} cy={top} rx={tw} ry="3.5" />
      <path className="autumn-paper" d={`M${gx - 24},156 L${gx + 24},156 L${gx + 23},174 L${gx - 23},174 Z`} />
      <path className="autumn-sleeve__band" d={`M${gx - 24},159 L${gx + 24},159`} />
      <text className="autumn-sleeve__pct" x={gx - 10} y="170" textAnchor="middle">
        {pctLeft}%
      </text>
      <path className="autumn-leaf autumn-leaf--1" d={MAPLE} transform={leafTransform(gx + 12, 172, 0, 0.42)} />
      <path className="autumn-straw__ink" d={straw} />
      <path className="autumn-straw__tint" d={straw} />
      <path className="autumn-straw__stripe" d={straw} />
    </g>
  );
}

function AutumnScene({ effects }) {
  const ref = useRef(null);
  const area = useSkyArea(ref, true);
  const hidden = useTabHidden();
  const budget = useBudgetNumbers();
  const tasks = useTasks();
  const ids = useId().replace(/:/g, '');
  const [sip, setSip] = useState(0); // counts taps; restarts the sip animations
  const [sipping, setSipping] = useState(false);

  useEffect(() => {
    if (!sipping) return undefined;
    const t = setTimeout(() => setSipping(false), SIP_MS);
    return () => clearTimeout(t);
  }, [sipping, sip]);

  const motion = effects && !hidden;
  const calm = budget.loading || budget.error;
  const latte = latteFor(calm ? null : budget.ratio);
  const left = sipping && motion ? Math.max(0, latte.left - 0.04) : latte.left;
  const [noteTop, noteBottom] = noteLines(nextDueNote(tasks.data, new Date()));
  const box = deskBox(area);
  const line = sipping ? SIP_LINE : calm ? null : latte.line;
  const cls = ['autumn-sky', !effects && 'autumn-sky--still', hidden && 'autumn-sky--paused'].filter(Boolean);

  const takeSip = () => {
    setSip((n) => n + 1);
    setSipping(true);
  };

  return (
    <div ref={ref} className={cls.join(' ')} aria-hidden="true" style={skyAreaVars(area)}>
      {box && (
        <svg className="autumn-sky__drawing" viewBox={`0 0 ${VB.w} ${VB.h}`} style={box} onClick={takeSip}>
          <defs>
            <clipPath id={`${ids}win`}>
              <rect x="198" y="12" width="188" height="108" />
            </clipPath>
          </defs>
          {/* window: autumn outside */}
          <rect className="autumn-outside" x="196" y="10" width="192" height="112" />
          <g clipPath={`url(#${ids}win)`}>
            <circle className="autumn-sun" cx="360" cy="40" r="12" />
            <path className="autumn-hill" d="M196,106 C236,94 286,102 326,92 C356,86 378,94 392,90 L392,124 L196,124 Z" />
            <path className="autumn-trunk" d="M258,124 C256,104 256,84 262,58" />
            <path className="autumn-ink autumn-ink--faint" d="M258,124 C256,104 256,84 262,58" />
            <path
              className="autumn-branch"
              d="M259,90 C250,82 240,74 230,66 M261,72 C276,62 292,54 308,50 M262,60 C266,48 270,40 276,34 M259,98 C274,92 292,86 306,82"
            />
            {TREE_LEAVES.map(([x, y, rot, c]) => (
              <path key={`${x},${y}`} className={`autumn-leaf ${c}`} d={MAPLE} transform={leafTransform(x, y, rot, 0.55)} />
            ))}
            {CLUMPS.map(([cx, cy], i) => (
              <g key={`f${cx}`} transform={leafTransform(cx + 6, cy + 10, 30 * i, 0.5)}>
                <path
                  className={`autumn-leaf autumn-fall ${LEAF_CLS[i % 3]}`}
                  d={MAPLE}
                  style={{ animationDelay: `-${(i * 1.2).toFixed(1)}s`, animationDuration: `${6 + (i % 3)}s` }}
                />
              </g>
            ))}
            {sip > 0 && motion && (
              <g key={sip}>
                {CLUMPS.map(([cx, cy], i) => (
                  <g key={cx} transform={leafTransform(cx, cy, 0, 0.55)}>
                    <path
                      className={`autumn-leaf autumn-gust ${LEAF_CLS[i % 3]}`}
                      d={MAPLE}
                      style={{ '--gx': `${GUST[i].dx}px`, '--gy': `${GUST[i].dy}px`, '--gr': `${GUST[i].rot}deg`, animationDuration: `${GUST[i].dur}ms` }}
                    />
                  </g>
                ))}
              </g>
            )}
          </g>
          <rect className="autumn-ink autumn-ink--frame" x="196" y="10" width="192" height="112" />
          <path className="autumn-ink autumn-ink--mullion" d="M292,10 L292,122 M196,66 L388,66" />
          <rect className="autumn-paper" x="188" y="122" width="208" height="7" rx="2" />

          {/* sticky notes: the next to-do due, and a pep talk */}
          <g transform="translate(122 16) rotate(-7)">
            <rect className="autumn-note--warm" width="66" height="38" />
            <NoteText className="autumn-note__top" y="16">
              {noteTop}
            </NoteText>
            <NoteText className="autumn-note__bottom" y="30">
              {noteBottom}
            </NoteText>
          </g>
          <g transform="translate(78 42) rotate(6)">
            <rect className="autumn-paper autumn-paper--thin" width="44" height="34" />
            <rect className="autumn-tint" width="44" height="6" />
            <text className="autumn-note__pep" x="22" y="20" textAnchor="middle">
              u got
            </text>
            <text className="autumn-note__pep" x="22" y="30" textAnchor="middle">
              this
            </text>
          </g>

          {/* desk lamp and its warm cone */}
          <path className="autumn-cone" d="M140,140 L112,196 L222,196 Z" />
          <ellipse className="autumn-paper" cx="92" cy="194" rx="17" ry="4" />
          <path className="autumn-ink autumn-ink--arm" d="M92,193 L102,152 L134,130" />
          <circle className="autumn-paper" cx="102" cy="152" r="3" />
          <path className="autumn-tint autumn-tint--lined" d="M124,120 L154,128 L148,144 L120,134 Z" />
          <circle className="autumn-bulb" cx="139" cy="140" r="3.4" />

          {/* desk */}
          <rect className="autumn-desk" x="30" y="196" width="370" height="9" />
          <rect className="autumn-paper" x="44" y="205" width="7" height="22" />
          <rect className="autumn-paper" x="378" y="205" width="7" height="22" />

          {/* textbooks with the beanie cat asleep on top */}
          <rect className="autumn-tint autumn-tint--lined" x="146" y="184" width="86" height="12" rx="1.5" />
          <text className="autumn-book autumn-book--tint" x="189" y="193" textAnchor="middle">
            MATHS
          </text>
          <rect className="autumn-desk autumn-desk--book" x="152" y="173" width="76" height="11" rx="1.5" />
          <text className="autumn-book autumn-book--dry" x="190" y="181" textAnchor="middle">
            ECONOMICS
          </text>
          <rect className="autumn-paper" x="158" y="164" width="66" height="9" rx="1.5" />
          <path className="autumn-ink autumn-ink--pages" d="M162,167 L220,167 M162,170 L220,170" />
          <g transform="translate(192 164)">
            <path className="autumn-ink autumn-ink--tail" d="M19,-4 C30,-4 32,8 28,18" />
            <ellipse className="autumn-paper" cx="2" cy="-9" rx="22" ry="10" />
            <circle className="autumn-paper" cx="-15" cy="-12" r="10.5" />
            <path className="autumn-tint autumn-tint--lined" d="M-26,-14 C-26,-28 -4,-28 -4,-14 Z" />
            <rect className="autumn-paper" x="-27.5" y="-16" width="25" height="4" rx="2" />
            <circle className="autumn-tint autumn-tint--lined" cx="-15" cy="-27" r="3.2" />
            <path className="autumn-ink autumn-ink--eyes" d="M-21,-10 q2,2 4,0 M-14,-10 q2,2 4,0" />
            <ellipse className="autumn-blush" cx="-22" cy="-6" rx="2.4" ry="1.4" />
            <ellipse className="autumn-blush" cx="-8" cy="-6" rx="2.4" ry="1.4" />
            <text className="autumn-zz" x="-4" y="-24">
              z
            </text>
            <text className="autumn-zz autumn-zz--small" x="2" y="-30">
              z
            </text>
          </g>

          {/* open notebook and pencil */}
          <path className="autumn-paper" d="M240,196 L246,185 L272,185 L271,196 Z" />
          <path className="autumn-paper" d="M271,196 L272,185 L300,185 L304,196 Z" />
          <path className="autumn-ink autumn-ink--pages" d="M246,189 L268,189 M244,192 L268,192 M276,189 L298,189 M276,192 L300,192" />
          <g className="autumn-pencil">
            <path className="autumn-pencil__ink" d="M282,176 L296,190" />
            <path className="autumn-pencil__tint" d="M282,176 L296,190" />
            <path className="autumn-pencil__tip" d="M294,188 L298,193 L296,190 Z" />
          </g>

          {/* the iced latte = budget left */}
          <Latte left={left} pctLeft={latte.pctLeft} clipId={`${ids}cup`} sip={sipping && motion ? sip : 0} />

          {line && box.width >= BUBBLE_MIN_W && <Bubble key={line} x={6} y={96} text={line} />}
        </svg>
      )}
    </div>
  );
}

export default function AutumnSky() {
  const { mood, effects } = useMood();
  return mood === 'AUTUMN' ? <AutumnScene effects={effects} /> : null;
}
