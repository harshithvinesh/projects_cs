import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router';
import { ArrowDownLeft, ArrowUpRight, CalendarPlus, Plus } from 'lucide-react';
import { scrollStep } from '../../lib/tabBar';
import './TabBar.css';

const HOLD_MS = 380;
const SHORTCUTS = [
  { mode: 'EXPENSE', label: 'Expense', icon: ArrowUpRight },
  { mode: 'INCOME', label: 'Income', icon: ArrowDownLeft },
  { mode: 'CONSULTATION', label: 'Session', icon: CalendarPlus },
];

/** True while the page is scrolled down. Remembered per page, so every page opens with the full bar. */
function useCompact(pathname) {
  const [compactOn, setCompactOn] = useState(null);
  useEffect(() => {
    let state = { anchor: window.scrollY, compact: false };
    const onScroll = () => {
      state = scrollStep(state, window.scrollY);
      setCompactOn(state.compact ? pathname : null);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);
  return compactOn === pathname;
}

/**
 * Phone navigation: a floating pill with two pages either side of +. It shrinks to icons on scroll.
 * Tap + for Quick add; hold it (or press ↑ on a keyboard) and the pill grows into Expense · Income · Session.
 */
export default function TabBar({ tabs, onNavigate, onAdd }) {
  const { pathname } = useLocation();
  const compact = useCompact(pathname);
  const [open, setOpen] = useState(false);
  const addRef = useRef(null);
  const firstRef = useRef(null);
  const timer = useRef(0);
  const held = useRef(false);
  const byKeyboard = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (open && byKeyboard.current) firstRef.current?.focus();
    byKeyboard.current = false;
  }, [open]);

  const active = tabs.findIndex((t) => (t.end ? pathname === t.to : pathname === t.to || pathname.startsWith(`${t.to}/`)));
  const half = tabs.length / 2;

  const startHold = (e) => {
    held.current = false;
    if (e.button !== 0 || open) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      held.current = true;
      setOpen(true);
      navigator.vibrate?.(10);
    }, HOLD_MS);
  };
  const endHold = () => clearTimeout(timer.current);

  const handleAdd = (e) => {
    endHold();
    // Letting go after a hold also fires a click: that one only ends the hold. (detail 0 = keyboard)
    if (held.current && e.detail !== 0) {
      held.current = false;
      return;
    }
    if (open) setOpen(false);
    else onAdd('EXPENSE');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape' && open) {
      setOpen(false);
      addRef.current?.focus();
    } else if (e.key === 'ArrowUp' && e.target === addRef.current) {
      e.preventDefault();
      byKeyboard.current = true;
      setOpen(true);
    }
  };

  const choose = (mode) => {
    setOpen(false);
    addRef.current?.focus(); // Quick add hands focus back here when it closes
    onAdd(mode);
  };

  const link = ({ to, label, icon: Icon, end }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      className="tabbar__link"
      onClick={(e) => {
        setOpen(false);
        onNavigate(e, to, end);
      }}
    >
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );

  return (
    <>
      {open && <div className="tabbar-scrim" aria-hidden="true" onClick={() => setOpen(false)} />}
      <nav
        className={`tabbar${compact && !open ? ' is-compact' : ''}${open ? ' is-open' : ''}`}
        aria-label="Main navigation"
        onKeyDown={handleKeyDown}
      >
        <div className="tabbar__menu" id="tabbar-shortcuts" role="group" aria-label="Add" inert={!open}>
          <div className="tabbar__shortcuts">
            {SHORTCUTS.map(({ mode, label, icon: Icon }, i) => (
              <button key={mode} ref={i === 0 ? firstRef : null} type="button" className="tabbar__shortcut" onClick={() => choose(mode)}>
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="tabbar__row">
          {active >= 0 && (
            <span
              className="tabbar__marker"
              style={{ transform: `translateX(${(active < half ? active : active + 1) * 100}%)` }}
              aria-hidden="true"
            />
          )}
          {tabs.slice(0, half).map(link)}
          <button
            ref={addRef}
            type="button"
            className="tabbar__add"
            aria-label={open ? 'Close add menu' : 'Add'}
            aria-expanded={open}
            aria-controls="tabbar-shortcuts"
            onPointerDown={startHold}
            onPointerUp={endHold}
            onPointerCancel={endHold}
            onPointerLeave={endHold}
            onContextMenu={(e) => e.preventDefault()}
            onClick={handleAdd}
          >
            <Plus size={24} aria-hidden="true" />
          </button>
          {tabs.slice(half).map(link)}
        </div>
      </nav>
    </>
  );
}
