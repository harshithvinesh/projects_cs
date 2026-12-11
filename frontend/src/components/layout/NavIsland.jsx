// Top navigation on tablets and computers (demo: docs/design/mood-demos/nav-blend.html). A floating bar with
// the pages, + and the menu. Pointing at a page grows the bar into a quick look at it; + grows into Expense ·
// Income · Session; the menu button grows it into the pages in the serif with profile, Settings and the
// switches. The bar's size and the tint marker move on springs, and the mood's tint runs a little ahead of
// the bar as it grows. It shrinks to the current page and + while scrolling down.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { Plus } from 'lucide-react';
import { useMood } from '../../app/useMood';
import { useSeasonKey } from '../../features/mood/useSeasonNav';
import { tabFx } from '../../lib/pageWipe';
import { AddPicks, NavMenu, PagePeek } from './NavPanels';
import { useCompact } from './useCompact';
import './NavIsland.css';

const OPEN_MS = 160; // a pass over the bar doesn't open it
const SWITCH_MS = 40; // already open: moving between tabs swaps the panel at once
const CLOSE_MS = 240;
const BAR = 56;
const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const isActive = (pathname, to, end) => (end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`));

// The small mark inside the tint marker, one per mood.
const SEASON = {
  rainy: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11Z" fill="currentColor"/>',
  sunny: '<circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M5 5l1.7 1.7M17.3 17.3 19 19M5 19l1.7-1.7M17.3 6.7 19 5"/>',
  spring: [0, 72, 144, 216, 288].map((a) => `<ellipse cx="12" cy="6.5" rx="3" ry="4" fill="currentColor" stroke="none" transform="rotate(${a} 12 12)"/>`).join(''),
  autumn: '<path d="M12 19C4 15 5 7 12 2c7 5 8 13 0 17Z" fill="currentColor"/><path d="M12 19v4"/>',
  winter: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17"/>',
  night: '<path d="M14 3a9 9 0 1 0 7 13A8 8 0 0 1 14 3Z" fill="currentColor"/>',
  classic: '<path d="M12 4c4 0 7 2.5 7 6.5 0 3-1.5 4-1 6.5.4 2-1.5 3.5-4 3-2-.4-2.5-2-5-2-3 0-5-2-5-5 0-5 4-9 8-9Z" fill="currentColor"/>',
};

const spring = (k, c) => ({ x: 0, v: 0, to: 0, k, c });

/** A fixed-step spring loop that writes straight to the DOM (no React renders while it moves). */
function useSprings(draw) {
  const s = useRef(null);
  if (!s.current) {
    s.current = {
      w: spring(250, 21),
      h: spring(230, 20),
      l: spring(300, 30),
      r: spring(300, 30),
      lw: spring(430, 25), // the tint layer: quicker and bouncier, so it shows at the bar's edge
      lh: spring(400, 23),
    };
  }
  const loop = useRef({ raf: 0, last: 0, carry: 0 });
  useEffect(() => () => cancelAnimationFrame(loop.current.raf), []);
  const all = () => Object.values(s.current);
  const frame = (now) => {
    const L = loop.current;
    L.carry += Math.min(0.05, Math.max(0, (now - L.last) / 1000));
    L.last = now;
    for (; L.carry >= 1 / 240; L.carry -= 1 / 240) {
      for (const p of all()) {
        p.v += ((p.to - p.x) * p.k - p.v * p.c) / 240;
        p.x += p.v / 240;
      }
    }
    const moving = all().some((p) => Math.abs(p.to - p.x) > 0.1 || Math.abs(p.v) > 2);
    if (!moving) all().forEach((p) => Object.assign(p, { x: p.to, v: 0 }));
    draw(s.current);
    L.raf = moving ? requestAnimationFrame(frame) : 0;
  };
  /** Moves every spring towards its target; jump = no animation. */
  return (targets, jump) => {
    const sp = s.current;
    const right = targets.r > sp.r.to; // the end in front is quicker, so the tint stretches like a drop
    if (Math.abs(targets.l - sp.l.to) > 2) {
      Object.assign(sp.l, right ? { k: 150, c: 22 } : { k: 420, c: 33 });
      Object.assign(sp.r, right ? { k: 420, c: 33 } : { k: 150, c: 22 });
    }
    Object.assign(sp.w, { to: targets.w });
    Object.assign(sp.h, { to: targets.h });
    Object.assign(sp.l, { to: targets.l });
    Object.assign(sp.r, { to: targets.r });
    Object.assign(sp.lw, { to: targets.w - 4 });
    Object.assign(sp.lh, { to: targets.h - 4 });
    if (jump || reducedMotion()) {
      all().forEach((p) => Object.assign(p, { x: p.to, v: 0 }));
      cancelAnimationFrame(loop.current.raf);
      loop.current.raf = 0;
      draw(sp);
    } else if (!loop.current.raf) {
      loop.current.last = performance.now();
      loop.current.carry = 0;
      loop.current.raf = requestAnimationFrame(frame);
    }
  };
}

export default function NavIsland({ pages, onNavigate, onAdd, menu }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const season = useSeasonKey();
  const { effects } = useMood();
  const compact = useCompact(pathname);

  // A clicked tab gets the marker straight away; the page itself changes after the mood's sweep.
  const [aimed, setAimed] = useState(null);
  const active = pages.find((p) => isActive(pathname, p.to, p.end))?.to ?? null;
  const current = aimed?.from === pathname ? aimed.to : active;

  const [view, setView] = useState(null); // null | a page's path | 'add' | 'menu'
  const [mounted, setMounted] = useState(() => new Set());
  const [hovering, setHovering] = useState(false);
  const small = compact && !view && !hovering;
  const pinned = useRef(false); // opened by a click (or key): stays until closed
  const muted = useRef(false); // just clicked a tab: no peeks until the pointer leaves
  const timer = useRef(0);

  const isleRef = useRef(null);
  const rowRef = useRef(null);
  const blobRef = useRef(null);
  const layerRef = useRef(null);
  const decoRef = useRef(null);
  const panels = useRef({});
  const firstRef = useRef(null);
  const byKey = useRef(false);

  const aim = useSprings((sp) => {
    const isle = isleRef.current, layer = layerRef.current, blob = blobRef.current;
    if (!isle) return;
    isle.style.width = `${sp.w.x}px`;
    isle.style.height = `${Math.max(BAR - 6, sp.h.x)}px`;
    layer.style.width = `${Math.max(0, sp.lw.x)}px`;
    layer.style.height = `${Math.max(BAR - 10, sp.lh.x)}px`;
    blob.style.transform = `translateX(${sp.l.x}px)`;
    blob.style.width = `${Math.max(0, sp.r.x - sp.l.x)}px`;
  });

  const measure = (jump) => {
    const row = rowRef.current;
    if (!row) return;
    const rowW = row.offsetWidth;
    const tab = current ? row.querySelector(`[data-to="${current}"]`) : null;
    const l = tab ? tab.offsetLeft : rowW / 2;
    const panel = view ? panels.current[view] : null;
    aim(
      {
        w: Math.max(rowW, panel?.offsetWidth ?? 0) + 2,
        h: BAR + (panel?.offsetHeight ?? 0),
        l,
        r: tab ? l + tab.offsetWidth : l,
      },
      jump,
    );
  };
  const measureRef = useRef(measure);
  useLayoutEffect(() => {
    measureRef.current = measure;
  });
  const first = useRef(true);
  useLayoutEffect(() => {
    measureRef.current(first.current);
    first.current = false;
  }, [view, small, current, mounted]);
  // Panels change height when their data arrives; fonts and window size change the tabs.
  useEffect(() => {
    const ro = new ResizeObserver(() => measureRef.current(false));
    Object.values(panels.current).forEach((p) => p && ro.observe(p));
    ro.observe(rowRef.current);
    const onResize = () => measureRef.current(true);
    window.addEventListener('resize', onResize);
    document.fonts?.ready.then(() => measureRef.current(true));
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // The mood's small extra when the marker moves to another tab.
  const prevTab = useRef(null);
  useLayoutEffect(() => {
    const now = current ? rowRef.current?.querySelector(`[data-to="${current}"]`) : null;
    if (effects && !reducedMotion() && prevTab.current && now && prevTab.current !== now) tabFx(season, decoRef.current, prevTab.current, now);
    prevTab.current = now;
  }, [current, effects, season]);

  useEffect(() => () => clearTimeout(timer.current), []);

  const open = (key, pin = false) => {
    clearTimeout(timer.current);
    pinned.current = Boolean(key) && pin;
    setView(key);
    if (key) setMounted((m) => (m.has(key) ? m : new Set(m).add(key)));
  };
  const close = () => open(null);

  // Keyboard: focus the first choice when + or the menu opened by key.
  useEffect(() => {
    if ((view === 'add' || view === 'menu') && byKey.current) firstRef.current?.focus();
    byKey.current = false;
  }, [view]);

  // Esc, a click elsewhere, or focus leaving the bar closes it.
  useEffect(() => {
    if (!view) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      const from = view === 'add' || view === 'menu' ? view : null;
      close();
      if (from) isleRef.current?.querySelector(`[data-key="${from}"]`)?.focus();
    };
    const onDown = (e) => {
      if (!isleRef.current?.contains(e.target)) close();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const hoverOpen = (key, e) => {
    if (e.pointerType !== 'mouse' || muted.current || pinned.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => open(key), view ? SWITCH_MS : OPEN_MS);
  };
  const toggle = (key, e) => {
    if (e.detail === 0) byKey.current = true;
    if (view === key && (pinned.current || e.detail === 0)) close();
    else open(key, true);
  };
  const go = (e, to, end) => {
    muted.current = true;
    close();
    onNavigate(e, to, end);
    if (e.defaultPrevented && pages.some((p) => p.to === to)) setAimed({ from: pathname, to });
  };
  const goFromPeek = (page, e) => {
    go(e, page.to, page.end);
    if (!e.defaultPrevented) navigate(page.to);
  };

  const panelKeys = [...pages.map((p) => p.to), 'add', 'menu'];
  const content = (key) => {
    if (key === 'add') return <AddPicks firstRef={firstRef} onPick={(mode) => (close(), onAdd(mode))} />;
    if (key === 'menu') return <NavMenu {...menu} pages={pages} firstRef={firstRef} onGo={go} />;
    return <PagePeek page={pages.find((p) => p.to === key)} />;
  };

  return (
    <>
      <div className={`isle-dim${view === 'menu' ? ' is-on' : ''}`} aria-hidden="true" />
      <span ref={layerRef} className="isle-layer" aria-hidden="true" />
      <nav
        ref={isleRef}
        className={`isle${small ? ' is-small' : ''}${view ? ' is-open' : ''}`}
        aria-label="Main navigation"
        onPointerEnter={(e) => {
          if (e.pointerType !== 'mouse') return;
          setHovering(true);
          if (view && !pinned.current) clearTimeout(timer.current);
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'mouse') return;
          setHovering(false);
          muted.current = false;
          clearTimeout(timer.current);
          if (!pinned.current) timer.current = setTimeout(close, CLOSE_MS);
        }}
        onBlur={(e) => {
          if (view && e.relatedTarget && !isleRef.current?.contains(e.relatedTarget)) close();
        }}
      >
        <div ref={rowRef} className="isle__row">
          <span ref={blobRef} className="isle__blob" aria-hidden="true" />
          {pages.map((p) => (
            <NavLink
              key={p.to}
              to={p.to}
              end={p.end}
              data-to={p.to}
              className={`isle__tab${current === p.to ? ' is-current' : ''}${view === p.to ? ' is-peek' : ''}`}
              onPointerEnter={(e) => hoverOpen(p.to, e)}
              onClick={(e) => go(e, p.to, p.end)}
            >
              <span className="isle__season" aria-hidden="true">
                <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: SEASON[season] ?? SEASON.classic }} />
              </span>
              {p.label}
            </NavLink>
          ))}
          <div ref={decoRef} className="isle__deco" aria-hidden="true" />
          <span className="isle__gap" aria-hidden="true" />
          <button
            type="button"
            data-key="add"
            className={`isle__btn isle__add${view === 'add' ? ' is-peek' : ''}`}
            aria-label="Add"
            aria-expanded={view === 'add'}
            aria-controls="isle-add"
            onPointerEnter={(e) => hoverOpen('add', e)}
            onClick={(e) => toggle('add', e)}
          >
            <Plus size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            data-key="menu"
            className="isle__btn isle__menu"
            aria-label="Menu"
            aria-expanded={view === 'menu'}
            aria-controls="isle-menu"
            onPointerEnter={(e) => hoverOpen('menu', e)}
            onClick={(e) => toggle('menu', e)}
          >
            <i aria-hidden="true" />
          </button>
        </div>
        {panelKeys.map((key) => {
          const page = pages.find((p) => p.to === key);
          return (
            <div
              key={key}
              id={page ? undefined : `isle-${key}`}
              ref={(el) => {
                panels.current[key] = el;
              }}
              className={`isle__panel${key === 'menu' ? ' isle__panel--menu' : ''}${view === key ? ' is-on' : ''}`}
              inert={view !== key}
              aria-hidden={page ? true : undefined}
              onClick={page ? (e) => goFromPeek(page, e) : undefined}
            >
              {mounted.has(key) && content(key)}
            </div>
          );
        })}
      </nav>
    </>
  );
}
