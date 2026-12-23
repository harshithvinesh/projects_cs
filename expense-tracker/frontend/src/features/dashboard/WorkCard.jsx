import { useState } from 'react';
import { BriefcaseBusiness } from 'lucide-react';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { formatINR } from '../../lib/money';
import { formatDay, periodBounds } from '../../lib/dates';
import { namesOf } from '../../lib/work';
import SideSwitch from '../transactions/SideSwitch';
import { useTransactionList } from '../transactions/useTransactions';
import { useWork } from './useDashboard';
import WorkArt from './WorkArt';
import './work.css';

// F16 Work and personal (demo: docs/design/mood-demos/business.html): what your work made, and two bags of what you bought.
const rupees = (paise) => formatINR(Math.round(paise / 100) * 100);

function Sort({ period, categoryId }) {
  const list = useTransactionList({ type: 'EXPENSE', ...periodBounds(period), ...(categoryId && { categoryId }) });
  if (list.isPending) return <Skeleton height={160} radius={12} />;
  if (list.isError) return <ErrorState compact error={list.error} onRetry={list.refetch} />;
  const rows = list.data.pages.flatMap((page) => page.data);
  if (!rows.length) return <EmptyState title="No spending in this period yet" />;
  return (
    <>
      <p className="field__hint">The category picks a side. You can always change it.</p>
      <ul className="work-sort">
        {rows.map((t) => (
          <li key={t.id}>
            <p>
              {t.title}
              <span className="num">
                {formatINR(t.amountPaise)} · {t.category?.name ?? 'Uncategorised'} · {formatDay(t.date)}
              </span>
            </p>
            <SideSwitch transaction={t} />
          </li>
        ))}
      </ul>
      {list.hasNextPage && (
        <Button variant="secondary" size="sm" onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage}>
          Load more
        </Button>
      )}
    </>
  );
}

function Work({ data, onSort }) {
  const { profitPaise, earnedPaise, workPaise, personalPaise, savedPaise, items } = data;
  const work = items.filter((i) => i.business);
  const personal = items.filter((i) => !i.business);
  return (
    <div className="work">
      <div className="work__picture">
        <WorkArt
          items={items}
          onPick={onSort}
          label={`A work bag with ${namesOf(work, 6) || 'nothing in it'}, and a shopping bag with ${namesOf(personal, 6) || 'nothing in it'}`}
        />
        <div className="work__sides">
          <p>
            Work costs <b className="num">{rupees(workPaise)}</b>
            <span>{namesOf(work) || 'Nothing yet'}</span>
          </p>
          <p>
            Personal <b className="num">{rupees(personalPaise)}</b>
            <span>{namesOf(personal) || 'Nothing yet'}</span>
          </p>
        </div>
      </div>
      <div className="work__info">
        <p className="loan__left">
          <span className="num">{rupees(Math.abs(profitPaise))}</span> <em>{profitPaise < 0 ? 'short' : 'profit'}</em>
        </p>
        <p className="work__says">
          {profitPaise < 0 ? 'Work cost more than it earned.' : 'What your work earned, minus what it cost.'}
        </p>
        <dl className="loan__facts">
          <div>
            <dt>Earned from work</dt>
            <dd className="num">{rupees(earnedPaise)}</dd>
          </div>
          <div>
            <dt>Work costs you</dt>
            <dd className="num">{earnedPaise ? `${Math.round((workPaise / earnedPaise) * 100)}% of it` : '–'}</dd>
          </div>
          <div>
            <dt>Saved after everything</dt>
            <dd className="num">{savedPaise < 0 ? '−' : ''}{rupees(Math.abs(savedPaise))}</dd>
          </div>
        </dl>
        <Button size="sm" variant="secondary" onClick={() => onSort({})}>
          Sort expenses
        </Button>
      </div>
    </div>
  );
}

export default function WorkCard({ period, range }) {
  const work = useWork(range.params);
  // The dialog's filter ({} = every expense), and the numbers from when it opened: things hop once you can see them.
  const [sorting, setSorting] = useState(null);
  const [held, setHeld] = useState(null);
  const open = (filter) => {
    setHeld(work.data);
    setSorting(filter);
  };
  const close = () => {
    setHeld(null);
    setSorting(null);
  };
  return (
    <Card
      className="work-card"
      label="Work and personal"
      icon={BriefcaseBusiness}
      title={
        <>
          What your work <em>made</em>
        </>
      }
      action={<span className="work-card__period">{range.label}</span>}
    >
      {work.isPending ? (
        <Skeleton height={160} radius={12} />
      ) : work.isError ? (
        <ErrorState compact error={work.error} onRetry={work.refetch} />
      ) : (
        <Work data={held ?? work.data} onSort={open} />
      )}
      <Modal open={Boolean(sorting)} onClose={close} title={sorting?.categoryId ? sorting.name : 'Work or personal?'}>
        {sorting && <Sort period={period} categoryId={sorting.categoryId} />}
      </Modal>
    </Card>
  );
}
