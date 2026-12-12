// A tear-off day calendar beside the name on the Overview (demo: docs/design/mood-demos/six-more.html,
// idea 2). It shows today. The first Overview of a new day (per account on this device; the demo account
// per tab) opens on yesterday's sheet: a quick note of what went out is written on it ("−₹2,449" or "no spend ✓"), then it tears off.
// Effects off or reduced motion: just today's sheet.
import { useEffect, useRef, useState } from 'react';
import { useCurrentUser } from '../../app/useAuth';
import { effectsAllowed } from '../../lib/celebrate';
import { istDayKey } from '../../lib/dates';
import { formatINR } from '../../lib/money';
import { useSummary } from './useDashboard';

const IST_MS = 5.5 * 3600 * 1000;
const DAY_MS = 86400000;
const fmt = (opts) => new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...opts });
const weekday = fmt({ weekday: 'short' });
const longDate = fmt({ weekday: 'long', day: 'numeric', month: 'long' });

// Midnight in India for a day key, as a UTC instant.
const istMidnight = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - IST_MS;
};

function seenStore(userId, isDemo) {
  if (!userId) return null;
  const store = isDemo ? sessionStorage : localStorage;
  const key = `kym:day-cal:${userId}`;
  return { get: () => store.getItem(key), set: (v) => store.setItem(key, v) };
}

// A torn top edge, the same on every render.
const RAGGED = `polygon(0 100%, 100% 100%, ${Array.from({ length: 11 }, (_, i) => `${100 - i * 10}% ${i % 2 ? 2 : 6 + (i % 3)}%`).join(', ')})`;

function Sheet({ ms, note, className = '', sheetRef }) {
  const d = new Date(ms + IST_MS); // shifted so the UTC formatters read India's date
  return (
    <span ref={sheetRef} className={`daycal__sheet ${className}`} style={{ clipPath: RAGGED }}>
      <span className="daycal__wd">{weekday.format(d)}</span>
      <span className="daycal__d">{d.getUTCDate()}</span>
      {note && <span className="daycal__note">{note}</span>}
    </span>
  );
}

export default function DayCalendar() {
  const { data: user } = useCurrentUser();
  const [now] = useState(() => new Date());
  const today = istDayKey(now);
  const todayMs = istMidnight(today);
  const userId = user?.id;
  const isDemo = Boolean(user?.isDemo);
  const store = seenStore(userId, isDemo);
  const [torn, setTorn] = useState(false);
  const due = Boolean(store) && store.get() !== today && !torn;
  const play = due && effectsAllowed();
  const yesterday = useSummary({ from: new Date(todayMs - DAY_MS).toISOString(), to: new Date(todayMs).toISOString() });
  const top = useRef(null);
  const [writing, setWriting] = useState(false);
  const ready = yesterday.isSuccess || yesterday.isError;

  // Not playing (effects off, or already seen today): just note the day.
  useEffect(() => {
    if (due && !play) store.set(today);
  }, [due, play, store, today]);

  useEffect(() => {
    if (!play || !ready) return undefined;
    const write = setTimeout(() => setWriting(true), 500);
    let anim;
    const tear = setTimeout(() => {
      const el = top.current;
      if (!el) return;
      anim = el.animate(
        [
          { transform: 'none', opacity: 1 },
          { transform: 'rotate(2deg)', opacity: 1, offset: 0.14 },
          { transform: 'rotate(-1deg)', opacity: 1, offset: 0.24 },
          { transform: 'translate(-14px, 70px) rotate(-24deg)', opacity: 0 },
        ],
        { duration: 1000, easing: 'cubic-bezier(.5,0,.75,.4)', fill: 'forwards' },
      );
      anim.finished
        .then(() => {
          seenStore(userId, isDemo)?.set(today);
          setTorn(true);
        })
        .catch(() => {});
    }, 1600);
    return () => {
      clearTimeout(write);
      clearTimeout(tear);
      anim?.cancel();
    };
  }, [play, ready, userId, isDemo, today]);

  const spent = yesterday.data?.spentPaise;
  const note = yesterday.isSuccess ? (
    spent ? (
      <span className="num">&minus;{formatINR(spent).replace(/\.00$/, '')}</span>
    ) : (
      'no spend ✓'
    )
  ) : null;

  return (
    <span className="daycal" role="img" aria-label={`Today, ${longDate.format(new Date(todayMs + IST_MS))}`}>
      <span className="daycal__ring" aria-hidden="true" />
      <Sheet ms={todayMs} />
      {play && <Sheet ms={todayMs - DAY_MS} note={note} className={`is-yesterday${writing ? ' is-writing' : ''}`} sheetRef={top} />}
    </span>
  );
}
