import { useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router";
import { Plus } from "lucide-react";
import { AddPicks, NavMenu, PagePeek } from "./NavPanels";
import { useCompact } from "./useCompact";
import "./NavIsland.css";
import "./TabBar.css";

const HOLD_MS = 380;
const isActive = (pathname, to, end) =>
  end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);

/**
 * Phone navigation: a floating pill with the pages either side of +. It shrinks to icons on scroll. It grows
 * upward into a panel (view): hold + (or press ↑ on a keyboard) for Expense · Income · Session, hold a page
 * for a quick look at it, or tap the menu button at the top for the menu. Tap + for Quick add.
 * view / setView live in AppShell, which owns the menu button.
 */
export default function TabBar({
  tabs,
  onNavigate,
  onAdd,
  view,
  setView,
  menu,
}) {
  const { pathname } = useLocation();
  const compact = useCompact(pathname);
  const open = view !== null;
  const addRef = useRef(null);
  const firstRef = useRef(null);
  const timer = useRef(0);
  const held = useRef(false);
  const byKeyboard = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (byKeyboard.current || view === "menu")
      firstRef.current?.focus({ preventScroll: true });
    byKeyboard.current = false;
  }, [view]);
  // Esc closes whatever is open, from anywhere.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setView(null);
      (view === "menu"
        ? document.querySelector(".menu-btn")
        : addRef.current
      )?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, view, setView]);

  const active = tabs.findIndex((t) => isActive(pathname, t.to, t.end));
  const half = Math.ceil(tabs.length / 2);

  const startHold = (key, e) => {
    held.current = false;
    if (e.button !== 0 || view === key) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      held.current = true;
      setView(key);
      navigator.vibrate?.(10);
    }, HOLD_MS);
  };
  const endHold = () => clearTimeout(timer.current);
  // Letting go after a hold also fires a click: that one only ends the hold. (detail 0 = keyboard)
  const wasHold = (e) => {
    endHold();
    if (held.current && e.detail !== 0) {
      held.current = false;
      return true;
    }
    return false;
  };

  const handleAdd = (e) => {
    if (wasHold(e)) return;
    if (open) setView(null);
    else onAdd("EXPENSE");
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowUp" && e.target === addRef.current) {
      e.preventDefault();
      byKeyboard.current = true;
      setView("add");
    }
  };

  const go = (e, to, end) => {
    setView(null);
    onNavigate(e, to, end);
  };

  const link = ({ to, label, icon: Icon, end }) => (
    <NavLink
      key={to}
      to={to}
      end={end}
      className={`tabbar__link${view === to ? " is-peek" : ""}`}
      onPointerDown={(e) => startHold(to, e)}
      onPointerUp={() => endHold()}
      onPointerCancel={() => endHold()}
      onPointerLeave={() => endHold()}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (wasHold(e)) {
          e.preventDefault();
          return;
        }
        go(e, to, end);
      }}
    >
      <Icon size={20} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  );

  const page = tabs.find((t) => t.to === view);
  let panel = null;
  if (view === "add") {
    panel = (
      <AddPicks
        firstRef={firstRef}
        onPick={(mode) => {
          setView(null);
          addRef.current?.focus(); // Quick add hands focus back here when it closes
          onAdd(mode);
        }}
      />
    );
  } else if (view === "menu") {
    panel = <NavMenu {...menu} pages={tabs} firstRef={firstRef} onGo={go} />;
  } else if (page) {
    panel = (
      <button
        type="button"
        className="tabbar__peek"
        onClick={(e) => go(e, page.to, page.end)}
        aria-label={`Open ${page.label}`}
      >
        <PagePeek page={page} />
      </button>
    );
  }

  return (
    <>
      {open && (
        <div
          className="tabbar-scrim"
          aria-hidden="true"
          onClick={() => setView(null)}
        />
      )}
      <nav
        className={`tabbar${compact && !open ? " is-compact" : ""}${open ? " is-open" : ""}`}
        aria-label="Main navigation"
        onKeyDown={handleKeyDown}
      >
        <div
          className="tabbar__menu"
          id="tabbar-panel"
          role="group"
          aria-label={
            view === "add" ? "Add" : view === "menu" ? "Menu" : page?.label
          }
          inert={!open}
        >
          <div
            className={`tabbar__panel${open ? " is-on" : ""}${view === "menu" ? " tabbar__panel--menu" : ""}`}
          >
            {panel}
          </div>
        </div>
        <div className="tabbar__row" style={{ "--cols": tabs.length + 1 }}>
          {active >= 0 && (
            <span
              className="tabbar__marker"
              style={{
                transform: `translateX(${(active < half ? active : active + 1) * 100}%)`,
              }}
              aria-hidden="true"
            />
          )}
          {tabs.slice(0, half).map(link)}
          <button
            ref={addRef}
            type="button"
            className="tabbar__add"
            aria-label={view === "add" ? "Close add menu" : "Add"}
            aria-expanded={view === "add"}
            aria-controls="tabbar-panel"
            onPointerDown={(e) => startHold("add", e)}
            onPointerUp={() => endHold()}
            onPointerCancel={() => endHold()}
            onPointerLeave={() => endHold()}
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
