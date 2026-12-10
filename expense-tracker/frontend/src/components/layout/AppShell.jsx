import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Eye, EyeOff, ChartNoAxesColumn, LayoutGrid, List, LogOut, Moon, Settings, Sun, Users } from 'lucide-react';
import { useCurrentUser, useLogout } from '../../app/useAuth';
import { useHideAmounts, useTheme } from '../../app/usePrefs';
import Avatar from '../ui/Avatar';
import TabBar from './TabBar';
import QuickAddModal from '../../features/quick-add/QuickAddModal';
import MoodPrompt from '../../features/mood/MoodPrompt';
import { useSeasonKey, useSeasonNav, useTabMarker } from '../../features/mood/useSeasonNav';
import { FLOWER, MOON } from '../../lib/pageWipe';
import { addModeFromSearch } from '../../lib/shortcuts';
import { SeasonPlus, TintTide } from '../../features/mood/TintMoments';
import './AppShell.css';

// Only screens that exist are listed; Inbox appears when it's built (docs/PRD.md §7).
// The phone tab bar shows the first four; Profile is the avatar at the top, and Settings is reached from it.
const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/transactions', label: 'Transactions', icon: List },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesColumn },
  { to: '/settings', label: 'Settings', icon: Settings },
];
const PHONE_TABS = NAV.slice(0, 4);

export default function AppShell() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [theme, toggleTheme] = useTheme();
  const [hidden, toggleHidden] = useHideAmounts();
  // null | 'EXPENSE' | 'INCOME' | 'CONSULTATION'. A home-screen shortcut launches the app at "/?add=expense|session".
  const [quickAdd, setQuickAdd] = useState(() => addModeFromSearch(search));
  const navRef = useRef(null);
  const pillRef = useRef(null);
  const decoRef = useRef(null);
  const seasonNav = useSeasonNav();
  const season = useSeasonKey();
  useTabMarker(navRef, pillRef, decoRef);
  const keep = season === 'spring' ? FLOWER : season === 'night' ? MOON : '';

  // Drop the shortcut's ?add= once read, known or not, so a reload doesn't reopen Quick add.
  useEffect(() => {
    if (new URLSearchParams(search).has('add')) navigate({ pathname, search: '' }, { replace: true });
  }, [search, pathname, navigate]);

  const handleLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/welcome', { replace: true }) });
  const current = NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  return (
    <div className="shell">
      <header className="topbar">
        <span className="topbar__logo" aria-label="Know Your Money">
          KYM<i aria-hidden="true" />
        </span>
        <nav ref={navRef} className="topbar__nav" aria-label="Main navigation">
          <span ref={pillRef} className="topbar__pill" aria-hidden="true" />
          {NAV.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} className="topbar__link" onClick={(e) => seasonNav(e, to, end)}>
              {keep && <span className="topbar__keep" aria-hidden="true" dangerouslySetInnerHTML={{ __html: keep }} />}
              {label}
            </NavLink>
          ))}
          <div ref={decoRef} className="topbar__deco" aria-hidden="true" />
        </nav>
        <div className="topbar__actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleHidden}
            aria-pressed={hidden}
            aria-label={hidden ? 'Show amounts' : 'Hide amounts'}
            title={hidden ? 'Show amounts' : 'Hide amounts'}
          >
            {hidden ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button type="button" className="btn btn--primary btn--sm topbar__add tint-tide" onClick={() => setQuickAdd('EXPENSE')}>
            <TintTide />
            <SeasonPlus size={16} />
            <span>Add</span>
          </button>
          <button type="button" className="icon-btn topbar__logout" onClick={handleLogout} aria-label="Log out" title="Log out">
            <LogOut size={17} />
          </button>
          {user && (
            <NavLink to="/profile" className="topbar__avatar" aria-label="Your profile" title="Your profile">
              <Avatar user={user} size={40} />
            </NavLink>
          )}
        </div>
      </header>

      <main id="main" className="shell__main" aria-label={current?.label}>
        <Outlet context={{ openQuickAdd: setQuickAdd }} />
      </main>

      <TabBar tabs={PHONE_TABS} onNavigate={seasonNav} onAdd={setQuickAdd} />

      <QuickAddModal mode={quickAdd} onModeChange={setQuickAdd} onClose={() => setQuickAdd(null)} />
      <MoodPrompt />
    </div>
  );
}
