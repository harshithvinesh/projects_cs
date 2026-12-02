import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { LayoutDashboard, LogOut, Plus, Wallet } from 'lucide-react';
import { useCurrentUser, useLogout } from '../../app/useAuth';
import Button from '../ui/Button';
import Avatar from '../ui/Avatar';
import QuickAddModal from '../../features/quick-add/QuickAddModal';
import './AppShell.css';

// Only screens that exist are listed — more appear as they're built (docs/PRD.md §7).
const NAV = [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }];

export default function AppShell() {
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();
  const [quickAdd, setQuickAdd] = useState(null); // null | 'EXPENSE' | 'INCOME' | 'CONSULTATION'

  const handleLogout = () => logout.mutate(undefined, { onSettled: () => navigate('/welcome', { replace: true }) });

  return (
    <div className="shell">
      <aside className="rail" aria-label="Main navigation">
        <div className="rail__logo" aria-hidden="true">
          <Wallet size={22} />
        </div>
        <nav className="rail__nav">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className="rail__link" aria-label={label} title={label}>
              <Icon size={20} />
            </NavLink>
          ))}
        </nav>
        <button type="button" className="rail__link" onClick={handleLogout} aria-label="Log out" title="Log out">
          <LogOut size={20} />
        </button>
      </aside>

      <div className="shell__main">
        <header className="topbar">
          <h1 className="topbar__title">Dashboard</h1>
          <div className="topbar__actions">
            <Button icon={Plus} onClick={() => setQuickAdd('EXPENSE')} className="topbar__add">
              Add
            </Button>
            {user && <Avatar user={user} size={44} />}
          </div>
        </header>

        <main id="main">
          <Outlet context={{ openQuickAdd: setQuickAdd }} />
        </main>
      </div>

      <nav className="tabbar" aria-label="Main navigation">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className="tabbar__link">
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
        <button type="button" className="tabbar__add" onClick={() => setQuickAdd('EXPENSE')} aria-label="Add">
          <Plus size={26} />
        </button>
        <button type="button" className="tabbar__link" onClick={handleLogout}>
          <LogOut size={20} aria-hidden="true" />
          <span>Log out</span>
        </button>
      </nav>

      <QuickAddModal mode={quickAdd} onModeChange={setQuickAdd} onClose={() => setQuickAdd(null)} />
    </div>
  );
}
