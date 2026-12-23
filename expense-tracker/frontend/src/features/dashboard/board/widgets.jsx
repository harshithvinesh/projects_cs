import { EarnedStat, SavedStat, SpentStat } from '../StatWidgets';
import EarnedSpentCard from '../EarnedSpentCard';
import SpendHeatCard from '../SpendHeatCard';
import DuesCard from '../DuesCard';
import TodoCard from '../TodoCard';
import LatestPurchaseCard from '../LatestPurchaseCard';
import RecentPurchases from '../RecentPurchases';
import TopCategoriesCard from '../TopCategoriesCard';
import TdsCard from '../TdsCard';
import YearAgoCard from '../YearAgoCard';
import BudgetCard from '../BudgetCard';
import TargetCard from '../TargetCard';
import SavingForCard from '../SavingForCard';
import SubscriptionsCard from '../SubscriptionsCard';
import LoansCard from '../LoansCard';
import WorkCard from '../WorkCard';

// Every widget the Overview board can show. ctx = { summary, range, period, openQuickAdd }.
// Sizes live in layout.js (SIZES); ids must match WIDGET_IDS there and in the backend schema.

export const WIDGETS = {
  budget: { title: 'Budget', hint: 'This month against your monthly budget', render: () => <BudgetCard /> },
  target: { title: 'Target', hint: 'What you want to keep this month, after tax', render: () => <TargetCard /> },
  saving: { title: 'Saving for', hint: 'Bigger buys you set money aside for each month', render: () => <SavingForCard /> },
  subs: { title: 'Subscriptions', hint: 'What renews every month or year, and what it adds up to', render: () => <SubscriptionsCard /> },
  loans: { title: 'Loans', hint: 'How much of what you bought on EMI is yours. Shows once you add a loan', render: () => <LoansCard /> },
  work: { title: 'Work and personal', hint: 'What your work makes after its own costs', render: ({ period, range }) => <WorkCard key={period} period={period} range={range} /> },
  earned: {
    title: 'Earned',
    hint: 'Money in this period, vs the one before',
    render: ({ summary, range }) => <EarnedStat summary={summary} range={range} />,
  },
  spent: {
    title: 'Spent',
    hint: 'Money out this period, vs the one before',
    render: ({ summary, range }) => <SpentStat summary={summary} range={range} />,
  },
  saved: {
    title: 'Saved',
    hint: 'Earned minus spent',
    render: ({ summary }) => <SavedStat summary={summary} />,
  },
  bars: { title: 'Earned vs spent', hint: 'Month by month, or by financial year', render: () => <EarnedSpentCard /> },
  heat: { title: 'When you spend', hint: 'Weekday × time of day, last 90 days', render: () => <SpendHeatCard /> },
  dues: {
    title: 'Due & owed',
    hint: 'Bills to pay and clients who owe you',
    render: ({ openQuickAdd }) => <DuesCard onLogSession={() => openQuickAdd('CONSULTATION')} />,
  },
  todo: { title: 'To do', hint: 'A small checklist', render: () => <TodoCard /> },
  latest: { title: 'Latest purchase', hint: 'What you bought last', render: ({ openQuickAdd }) => <LatestPurchaseCard onAdd={() => openQuickAdd('EXPENSE')} /> },
  recent: { title: 'Recent purchases', hint: 'Latest expenses with a 30-day trend', render: ({ openQuickAdd }) => <RecentPurchases onAdd={() => openQuickAdd('EXPENSE')} /> },
  topcats: { title: 'Top categories', hint: 'Your 5 biggest categories this period', render: ({ range }) => <TopCategoriesCard range={range} /> },
  tds: { title: 'TDS this FY', hint: 'Tax clients deducted, to check against Form 26AS', render: () => <TdsCard /> },
  yoy: { title: 'vs a year ago', hint: 'Spent this period vs the same period last year', render: ({ period, summary }) => <YearAgoCard period={period} summary={summary} /> },
};
