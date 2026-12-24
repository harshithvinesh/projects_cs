import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import { ChartNoAxesColumn, LayoutGrid, List, Sprout, Users } from 'lucide-react';
import { useCurrentUser, useLogout } from '../../app/useAuth';
import { useRoles } from '../../app/useRoles';
import { useHideAmounts, useTheme } from '../../app/usePrefs';
import NavIsland from './NavIsland';
import TabBar from './TabBar';
import QuickAddModal from '../../features/quick-add/QuickAddModal';
import RolePrompt from '../../features/roles/RolePrompt';
import MoodPrompt from '../../features/mood/MoodPrompt';
import { useSeasonNav } from '../../features/mood/useSeasonNav';
import { addModeFromSearch } from '../../lib/shortcuts';
import './AppShell.css';

// Only screens that exist are listed; Inbox appears when it's built (docs/PRD.md §7). Profile and Settings
// are in the menu (the bar's last button; on phones the button at the top).
const PAGES = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/transactions', label: 'Transactions', icon: List },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/trades', label: 'Trades', icon: Sprout },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesColumn },
];
const LABELS = [...PAGES, { to: '/settings', label: 'Settings' }, { to: '/profile', label: 'Profile' }];

export default function AppShell() {
  const { data: user } = useCurrentUser();
  const { clients, trades, chosen } = useRoles();
  const pages = PAGES.filter((p) => (p.to !== '/clients' || clients) && (p.to !== '/trades' || trades));
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [theme, toggleTheme] = useTheme();
  const [hidden, toggleHidden] = useHideAmounts();
  // null | 'EXPENSE' | 'INCOME' | 'CONSULTATION'. A home-screen shortcut launches the app at "/?add=expense|session".
  const [quickAdd, setQuickAdd] = useState(() => addModeFromSearch(search));
  // Phone bar: null | 'add' | 'menu' | a page's path (held for a quick look)
  const [phoneView, setPhoneView] = useState(null);
  const seasonNav = useSeasonNav();

  // Drop the shortcut's ?add= once read, known or not, so a reload doesn't reopen Quick add.
  useEffect(() => {
    if (new URLSearchParams(search).has('add')) navigate({ pathname, search: '' }, { replace: true });
  }, [search, pathname, navigate]);

  const handleLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/welcome', { replace: true }) });
  const menu = { user, theme, onTheme: toggleTheme, hidden, onHidden: toggleHidden, onLogout: handleLogout };
  const current = LABELS.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to)));

  return (
    <div className="shell">
      <header className="topbar">
        <span className="topbar__logo" aria-label="Know Your Money">
          KYM<i aria-hidden="true" />
        </span>
        <button
          type="button"
          className="icon-btn menu-btn"
          aria-label="Menu"
          aria-expanded={phoneView === 'menu'}
          aria-controls="tabbar-panel"
          onClick={() => setPhoneView((v) => (v === 'menu' ? null : 'menu'))}
        >
          <i aria-hidden="true" />
        </button>
      </header>
      <NavIsland pages={pages} onNavigate={seasonNav} onAdd={setQuickAdd} menu={menu} />

      <main id="main" className="shell__main" aria-label={current?.label}>
        <Outlet context={{ openQuickAdd: setQuickAdd }} />
      </main>

      <TabBar tabs={pages} onNavigate={seasonNav} onAdd={setQuickAdd} view={phoneView} setView={setPhoneView} menu={menu} />

      <QuickAddModal mode={quickAdd} onModeChange={setQuickAdd} onClose={() => setQuickAdd(null)} />
      {chosen ? <MoodPrompt /> : <RolePrompt />}
    </div>
  );
}
