import { useOutletContext } from 'react-router';
import HeroCard from './HeroCard';
import TrendCard from './TrendCard';
import LatestPurchaseCard from './LatestPurchaseCard';
import RecentPurchases from './RecentPurchases';
import './dashboard.css';

export default function DashboardPage() {
  const { openQuickAdd } = useOutletContext();
  return (
    <div className="dash">
      <HeroCard onAdd={openQuickAdd} />
      <TrendCard />
      <LatestPurchaseCard onAdd={() => openQuickAdd('EXPENSE')} />
      <RecentPurchases onAdd={() => openQuickAdd('EXPENSE')} />
    </div>
  );
}
