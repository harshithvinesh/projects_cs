import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import BoardCard from './BoardCard';
import WidgetLibrary from './WidgetLibrary';
import { useMood } from '../../../app/useMood';
import { glintsFor, rainOnWater } from '../../../lib/sky';
import { useWeather } from '../useWeather';
import { skyNow } from '../../../lib/skyClock';
import { createWaterFx } from './water';
import { WIDGETS } from './widgets';
import {
  COLS,
  GAP_PX,
  ROW_PX,
  SIZES,
  WIDE_MIN_PX,
  addWidget,
  compact,
  moveInStack,
  placeWidget,
  removeWidget,
  stackedOrder,
} from './layout';
import { cssZoom } from '../../../lib/zoom';
import './board.css';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    list.addEventListener('change', update);
    update();
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

function useWidth(ref) {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    setWidth(el.getBoundingClientRect().width / cssZoom(el));
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

// The editable Overview board (spec: docs/superpowers/specs/2026-12-04-editable-overview-design.md).
// From 1100 px: a 12-column grid with drag and resize. Below: the stacked order, 2 or 1 columns.
export default function Board({ layout, editing, onChange, ctx }) {
  const wide = useMedia(`(min-width: ${WIDE_MIN_PX}px)`);
  const boardRef = useRef(null);
  const width = useWidth(boardRef);
  const cardRefs = useRef({});
  const layoutRef = useRef(layout);
  const dragRef = useRef(null);
  const [dragging, setLive] = useState(null); // { id, left, top, width, height } while dragging
  const [announce, setAnnounce] = useState('');
  const focusRef = useRef(null); // id to bring into view and focus after the next render
  useLayoutEffect(() => {
    layoutRef.current = layout;
  });

  const colW = (width - GAP_PX * (COLS - 1)) / COLS;
  const px = (i) => ({
    left: i.x * (colW + GAP_PX),
    top: i.y * (ROW_PX + GAP_PX),
    width: i.w * colW + (i.w - 1) * GAP_PX,
    height: i.h * ROW_PX + (i.h - 1) * GAP_PX,
  });
  const title = (id) => WIDGETS[id].title;
  const itemOf = (l, id) => l.desktop.find((i) => i.id === id);

  // After adding or removing a widget, bring the right card into view and focus it.
  useEffect(() => {
    const id = focusRef.current;
    if (!id) return;
    focusRef.current = null;
    const el = cardRefs.current[id];
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  });

  const add = (id) => {
    onChange(addWidget(layoutRef.current, id));
    setAnnounce(`${title(id)} added at the top`);
    focusRef.current = id;
  };
  // Removing a card (× or Delete) moves focus to the next card, or the one before it.
  const remove = (id) => {
    const order = stackedOrder(layoutRef.current);
    const next = order[order.indexOf(id) + 1] || order[order.indexOf(id) - 1];
    onChange(removeWidget(layoutRef.current, id));
    setAnnounce(`${title(id)} removed`);
    if (next) focusRef.current = next;
  };
  const describe = (id, l, resized) => {
    const i = itemOf(l, id);
    return resized ? `${title(id)} resized to ${i.w} columns by ${i.h} rows` : `${title(id)} moved to column ${i.x + 1}, row ${i.y + 1}`;
  };

  // ---------- pointer drag / resize (wide grid) ----------
  function startDrag(e, id, mode) {
    if (e.button !== 0) return;
    e.preventDefault();
    const card = cardRefs.current[id];
    card.setPointerCapture?.(e.pointerId);
    const start = px(itemOf(layoutRef.current, id));
    const z = cssZoom(boardRef.current); // pointer moves are in screen pixels, the grid in CSS pixels
    dragRef.current = { id, mode, start, sx: e.clientX, sy: e.clientY, z, before: layoutRef.current, last: null };
    setLive({ id, ...start });
    const move = (ev) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = (ev.clientX - d.sx) / d.z;
      const dy = (ev.clientY - d.sy) / d.z;
      const item = itemOf(layoutRef.current, id);
      let rect;
      let shown;
      if (mode === 'resize') {
        const w = Math.max(colW, d.start.width + dx);
        const h = Math.max(ROW_PX, d.start.height + dy);
        shown = { ...d.start, width: w, height: h };
        rect = { x: item.x, y: item.y, w: Math.round((w + GAP_PX) / (colW + GAP_PX)), h: Math.round((h + GAP_PX) / (ROW_PX + GAP_PX)) };
      } else {
        const left = d.start.left + dx;
        const top = d.start.top + dy;
        shown = { ...d.start, left, top };
        rect = { x: clamp(Math.round(left / (colW + GAP_PX)), 0, COLS - item.w), y: Math.max(0, Math.round(top / (ROW_PX + GAP_PX))), w: item.w, h: item.h };
      }
      setLive({ id, ...shown });
      const key = `${rect.x},${rect.y},${rect.w},${rect.h}`;
      if (key !== d.last) {
        d.last = key;
        onChange(placeWidget(layoutRef.current, id, rect));
      }
    };
    const end = (cancelled) => {
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerup', up);
      card.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', esc, true);
      const d = dragRef.current;
      dragRef.current = null;
      setLive(null);
      if (!d) return;
      if (cancelled) {
        onChange(d.before);
        setAnnounce(`${title(id)} put back`);
      } else if (d.last) {
        const settled = compact(layoutRef.current); // close the gap the drop left
        onChange(settled);
        setAnnounce(describe(id, settled, mode === 'resize'));
      }
    };
    const up = () => end(false);
    const cancel = () => end(true);
    const esc = (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        end(true);
      }
    };
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerup', up);
    card.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', esc, true);
  }

  // ---------- pointer reorder (stacked order, below 1100 px) ----------
  // Mouse drags at once; touch needs a short press first so the page can still scroll.
  function startStackDrag(e, id) {
    if (e.button !== 0) return;
    const card = cardRefs.current[id];
    const pointerId = e.pointerId;
    const touch = e.pointerType === 'touch';
    let active = false;
    let timer = 0;
    const sx = e.clientX;
    const sy = e.clientY;
    const before = layoutRef.current;

    const activate = () => {
      active = true;
      dragRef.current = { id, stack: true };
      setLive({ id });
      try {
        card.setPointerCapture?.(pointerId);
      } catch {
        // the pointer already ended; the drag simply stops at the next pointerup
      }
    };
    const blockScroll = (ev) => {
      if (active && ev.cancelable) ev.preventDefault();
    };
    const move = (ev) => {
      if (!active) {
        if (touch && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) cleanup(); // a scroll, not a press
        return;
      }
      // Over another card? Take its place.
      const l = layoutRef.current;
      const order = stackedOrder(l);
      const target = order.find((other) => {
        if (other === id) return false;
        const r = cardRefs.current[other]?.getBoundingClientRect();
        return r && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
      });
      if (!target) return;
      const delta = order.indexOf(target) - order.indexOf(id);
      let next = l;
      for (let k = 0; k < Math.abs(delta); k += 1) next = moveInStack(next, id, Math.sign(delta));
      onChange(next);
    };
    const finish = (cancelled) => {
      const wasActive = active;
      cleanup();
      if (!wasActive) return;
      if (cancelled) {
        onChange(before);
        setAnnounce(`${title(id)} put back`);
      } else {
        const order = stackedOrder(layoutRef.current);
        setAnnounce(`${title(id)} is now number ${order.indexOf(id) + 1} of ${order.length}`);
      }
    };
    const up = () => finish(false);
    const cancel = () => finish(true);
    const esc = (ev) => {
      if (ev.key === 'Escape' && active) {
        ev.preventDefault();
        ev.stopPropagation();
        finish(true);
      }
    };
    function cleanup() {
      clearTimeout(timer);
      active = false;
      dragRef.current = null;
      setLive(null);
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerup', up);
      card.removeEventListener('pointercancel', cancel);
      card.removeEventListener('touchmove', blockScroll);
      window.removeEventListener('keydown', esc, true);
    }

    card.addEventListener('pointermove', move);
    card.addEventListener('pointerup', up);
    card.addEventListener('pointercancel', cancel);
    card.addEventListener('touchmove', blockScroll, { passive: false });
    window.addEventListener('keydown', esc, true);
    if (touch) timer = setTimeout(activate, 300);
    else {
      e.preventDefault();
      activate();
    }
  }

  function moveInList(id, delta) {
    const next = moveInStack(layoutRef.current, id, delta);
    onChange(next);
    const order = stackedOrder(next);
    setAnnounce(`${title(id)} is now number ${order.indexOf(id) + 1} of ${order.length}`);
    focusRef.current = id;
  }

  // ---------- keyboard ----------
  function onKeyDown(e, id) {
    if (e.target !== e.currentTarget) return; // a tool button has focus
    const l = layoutRef.current;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      remove(id);
      return;
    }
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!arrows[e.key]) return;
    e.preventDefault();
    const [dx, dy] = arrows[e.key];
    if (!wide) {
      if (!dy) return;
      moveInList(id, dy);
      return;
    }
    const i = itemOf(l, id);
    const resized = e.shiftKey;
    const rect = resized ? { x: i.x, y: i.y, w: i.w + dx, h: i.h + dy } : { x: i.x + dx, y: Math.max(0, i.y + dy), w: i.w, h: i.h };
    const next = placeWidget(l, id, rect);
    onChange(next);
    setAnnounce(describe(id, next, resized));
  }

  // ---------- edit-mode water (spec §5.6) ----------
  // One water system per edit session; each card gets its own water as it appears.
  const fxRef = useRef(null);
  const wiredRef = useRef(new Map()); // this edit session's card element → { water, off }
  // Summer glints are picked when an edit session starts and kept for that session.
  const { mood, effects } = useMood();
  const step = useWeather(); // the Rainy sky's step: rain falls on the water only when it rains up there
  const moodRef = useRef({ mood, effects, step });
  useEffect(() => {
    moodRef.current = { mood, effects, step };
  }, [mood, effects, step]);
  const cardIds = (wide ? layout.desktop.map((i) => i.id) : stackedOrder(layout)).join(',');
  useEffect(() => {
    if (!editing) return undefined;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fx = createWaterFx({
      glints: glintsFor({ ...moodRef.current, reducedMotion, date: skyNow() }),
      rain: rainOnWater({ ...moodRef.current, reducedMotion }),
    });
    const wired = new Map(); // its own map, so a late cleanup never touches the next session's cards
    wiredRef.current = wired;
    fxRef.current = fx;
    return () => {
      const { x, y } = fx.pointer();
      for (const { water, off } of wired.values()) {
        off();
        water.leave(x, y, false);
      }
      fxRef.current = null;
      setTimeout(() => {
        for (const { water } of wired.values()) water.destroy();
        wired.clear();
        fx.destroy();
      }, 500); // let the water drain before it's removed
    };
  }, [editing]);
  useEffect(() => {
    const fx = fxRef.current;
    if (!editing || !fx) return;
    const wired = wiredRef.current;
    const present = new Set(cardIds.split(',').filter(Boolean).map((id) => cardRefs.current[id]).filter(Boolean));
    for (const [el, { water, off }] of wired) {
      if (!present.has(el) || !el.isConnected) {
        off();
        water.destroy();
        wired.delete(el);
      }
    }
    for (const el of present) {
      if (wired.has(el)) continue;
      const water = fx.attach(el);
      const isMouse = (e) => e.pointerType !== 'touch';
      const handlers = {
        pointerenter: (e) => isMouse(e) && water.enter(e.clientX, e.clientY),
        pointerleave: (e) => isMouse(e) && !dragRef.current && water.leave(e.clientX, e.clientY),
        pointermove: (e) => (dragRef.current ? water.move(e.clientX, e.clientY) : water.stir(e.clientX, e.clientY)),
        pointerdown: (e) => {
          water.enter(e.clientX, e.clientY);
          water.move(e.clientX, e.clientY);
        },
        pointerup: (e) => {
          water.endMove();
          if (!isMouse(e)) water.leave(e.clientX, e.clientY, false);
          else setTimeout(() => !el.matches(':hover') && water.leave(fx.pointer().x, fx.pointer().y), 300); // after it snaps
        },
        // a touch turned into a scroll, or the browser took the pointer: dry off
        pointercancel: (e) => {
          water.endMove();
          water.leave(e.clientX, e.clientY, false);
        },
        focus: (e) => {
          if (e.target !== el || !el.matches(':focus-visible')) return;
          const r = el.getBoundingClientRect();
          water.enter(r.left + r.width / 2, r.top + r.height / 2);
        },
        blur: (e) => {
          if (e.target !== el || el.matches(':hover')) return;
          const r = el.getBoundingClientRect();
          water.leave(r.left + r.width / 2, r.top + r.height / 2, false);
        },
      };
      for (const [type, fn] of Object.entries(handlers)) el.addEventListener(type, fn);
      const off = () => {
        for (const [type, fn] of Object.entries(handlers)) el.removeEventListener(type, fn);
      };
      wired.set(el, { water, off });
    }
  }, [editing, cardIds, wide]);

  // ---------- render ----------
  const live = editing ? dragging : null;
  const order = stackedOrder(layout);
  const empty = layout.desktop.length === 0;
  const liveItem = live && itemOf(layout, live.id);
  const height = layout.desktop.reduce((m, i) => Math.max(m, i.y + i.h), 0) * (ROW_PX + GAP_PX) - GAP_PX;

  const entries = empty
    ? []
    : wide
      ? layout.desktop.map((i) => {
          const p = live?.id === i.id ? live : px(i);
          return { id: i.id, grid: true, style: { left: p.left, top: p.top, width: p.width, height: p.height } };
        })
      : order.map((id) => {
          const item = itemOf(layout, id);
          const h = item?.h ?? SIZES[id].h;
          // A full-width card (the Budget card) spans both columns of the stack too.
          const full = (item?.w ?? SIZES[id].w) >= COLS;
          return { id, grid: false, style: { '--card-h': `${h * ROW_PX + (h - 1) * GAP_PX}px`, ...(full && { gridColumn: '1 / -1' }) } };
        });

  return (
    <>
      <div ref={boardRef} className={`board ${wide ? 'board--grid' : 'board--stack'} ${editing ? 'is-editing' : ''}`}>
        {empty ? (
          <p className="board__empty">Nothing here yet. Use Edit layout to add widgets.</p>
        ) : (
          (!wide || width > 0) && (
            <div className="board__canvas" style={wide ? { height: Math.max(height, 0) } : undefined}>
              {liveItem && <div className="board__slot" style={px(liveItem)} aria-hidden="true" />}
              {entries.map(({ id, grid, style }) => (
                <BoardCard
                  key={id}
                  ref={(el) => {
                    cardRefs.current[id] = el;
                  }}
                  title={title(id)}
                  editing={editing}
                  live={live?.id === id}
                  style={style}
                  resizable={grid}
                  onGripDown={grid ? (e, mode) => startDrag(e, id, mode) : (e) => startStackDrag(e, id)}
                  onMove={grid ? undefined : (delta) => moveInList(id, delta)}
                  onKeyDown={(e) => onKeyDown(e, id)}
                  onRemove={() => remove(id)}
                >
                  {WIDGETS[id].render(ctx)}
                </BoardCard>
              ))}
            </div>
          )
        )}
      </div>
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
      {editing && <WidgetLibrary layout={layout} onAdd={add} />}
    </>
  );
}
