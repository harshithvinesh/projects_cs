import { isWork } from '../../lib/work';
import { errorMessage } from '../../api/client';
import { useSetSide } from './useTransactions';
import './side.css';

/** Work or personal, for one transaction (F16). `compact` is one button that flips; otherwise both choices show. */
export default function SideSwitch({ transaction: t, compact = false }) {
  const side = useSetSide();
  const work = side.isPending ? side.variables.business : isWork(t);
  const set = (business) => business !== work && !side.isPending && side.mutate({ id: t.id, business });
  const error = side.isError && (
    <span className="field__error" role="alert">
      {errorMessage(side.error, 'Could not change that.')}
    </span>
  );

  if (compact) {
    return (
      <>
        <button type="button" className="chip-btn side-flip" aria-label={`${t.title}: ${work ? 'work' : 'personal'}. Change to ${work ? 'personal' : 'work'}`} title={`Change to ${work ? 'personal' : 'work'}`} data-work={work} onClick={() => set(!work)}>
          {work ? 'Work' : 'Personal'}
        </button>
        {error}
      </>
    );
  }
  return (
    <>
      <SidePicker label={t.title} work={work} onChange={set} />
      {error}
    </>
  );
}

export function SidePicker({ label, work, onChange }) {
  return (
    <div className="side" role="group" aria-label={`${label}: work or personal`}>
      {[true, false].map((business) => (
        <button key={String(business)} type="button" className="chip-btn" aria-pressed={work === business} onClick={() => onChange(business)}>
          {business ? 'Work' : 'Personal'}
        </button>
      ))}
    </div>
  );
}
