import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { Eye, EyeOff, LayoutGrid, Leaf, List, LogOut, Moon, Plus, Settings, Sun, UserRound, Users } from 'lucide-react';
import { useCurrentUser, useLogout } from '../../app/useAuth';
import { useHideAmounts, useTheme } from '../../app/usePrefs';
import Avatar from '../ui/Avatar';
import QuickAddModal from '../../features/quick-add/QuickAddModal';
import MoodPrompt from '../../features/mood/MoodPrompt';
import { useMood } from '../../app/useMood';
import './AppShell.css';

// Only screens that exist are listed; Inbox appears when it's built (docs/PRD.md §7).
// The phone tab bar shows the first three; Settings is reached from Profile there.
const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/transactions', label: 'Transactions', icon: List },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/settings', label: 'Settings', icon: Settings },
];
// Autumn's own page (spec: docs/superpowers/specs/2026-12-06-autumn-analytics-design.md): only on that mood.
const ANALYTICS = { to: '/analytics', label: 'Analytics', icon: Leaf };

export default function AppShell() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { mood } = useMood();
  const autumn = mood === 'AUTUMN';
  const nav = autumn ? [...NAV.slice(0, 3), ANALYTICS, ...NAV.slice(3)] : NAV;
  const [theme, toggleTheme] = useTheme();
  const [hidden, toggleHidden] = useHideAmounts();
  const [quickAdd, setQuickAdd] = useState(null); // null | 'EXPENSE' | 'INCOME' | 'CONSULTATION'

  const handleLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/welcome', { replace: true }) });
  const current = nav.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  return (
    <div className="shell">
      <header className="topbar">
        <span className="topbar__logo" aria-label="Know Your Money">
          KYM<i aria-hidden="true" />
        </span>
        <nav className="topbar__nav" aria-label="Main navigation">
          {nav.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end} className="topbar__link">
              {label}
            </NavLink>
          ))}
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
          <button type="button" className="btn btn--primary btn--sm topbar__add" onClick={() => setQuickAdd('EXPENSE')}>
            <Plus size={16} aria-hidden="true" />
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

      <nav className="tabbar" aria-label="Main navigation">
        {NAV.slice(0, 1).map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="tabbar__link">
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
        {NAV.slice(1, 2).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className="tabbar__link">
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
        <button type="button" className="tabbar__add" onClick={() => setQuickAdd('EXPENSE')} aria-label="Add">
          <Plus size={24} />
        </button>
        {NAV.slice(2, 3).map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className="tabbar__link">
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
        {autumn && (
          <NavLink to={ANALYTICS.to} className="tabbar__link">
            <Leaf size={20} aria-hidden="true" />
            <span>{ANALYTICS.label}</span>
          </NavLink>
        )}
        <NavLink to="/profile" className="tabbar__link">
          <UserRound size={20} aria-hidden="true" />
          <span>Profile</span>
        </NavLink>
      </nav>

      <QuickAddModal mode={quickAdd} onModeChange={setQuickAdd} onClose={() => setQuickAdd(null)} />
      <MoodPrompt />
    </div>
  );
}
