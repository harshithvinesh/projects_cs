import { useState } from 'react';
import { UsersRound } from 'lucide-react';
import { errorMessage } from '../../api/client';
import { useRoles } from '../../app/useRoles';
import Card from '../../components/ui/Card';
import { removeWidget, restoreWidget } from '../dashboard/board/layout';
import { useLayout } from '../dashboard/board/useLayout';
import RolePicker from './RolePicker';

// Overview cards that roles turn on or off; the switches add and remove them like Edit layout does.
const CARDS = [
  { id: 'target', label: 'Income target', hint: 'On the Overview: what to bill to keep what you want' },
  { id: 'tds', label: 'TDS this FY', hint: 'On the Overview: tax your clients already paid for you' },
  { id: 'work', label: 'Work and personal', hint: 'On the Overview: what your work makes after its own costs' },
];

function SwitchRow({ id, label, hint, on, disabled, onFlip }) {
  return (
    <li className="export-list__row">
      <div>
        <p className="export-list__label" id={id}>
          {label}
        </p>
        <p className="field__hint">{hint}</p>
      </div>
      <button type="button" role="switch" aria-checked={on} aria-labelledby={id} className="switch" disabled={disabled} onClick={onFlip} />
    </li>
  );
}

/** Settings → "Who you are": the same desk, saved on pick, and switches because nothing is locked. */
export default function RoleSettings() {
  const { roles, clients, save, saving, isDemo } = useRoles();
  const board = useLayout();
  const [error, setError] = useState(null);

  const run = async (action) => {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err, 'Could not save. Please try again.'));
    }
  };
  const boardBusy = board.isPending || board.saving || Boolean(board.loadError);

  return (
    <Card className="settings-card" title="Who you are" icon={UsersRound}>
      <p className="field__hint">
        Pick all that fit; with none picked you see everything. Nothing is deleted when you change this
        {isDemo ? ', and on the demo account it stays in this tab only.' : ', and an Overview you arranged yourself stays as it is.'}
      </p>
      <RolePicker value={roles} onChange={(next) => run(() => save({ roles: next }))} disabled={saving} />
      <ul className="export-list">
        <SwitchRow
          id="role-clients"
          label="Clients, sessions and invoices"
          hint="The Clients page, Session in Add, and who owes you"
          on={clients}
          disabled={saving}
          onFlip={() => run(() => save({ clientsOn: !clients }))}
        />
        {CARDS.map(({ id, label, hint }) => {
          const on = board.layout.desktop.some((i) => i.id === id);
          return (
            <SwitchRow
              key={id}
              id={`role-${id}`}
              label={label}
              hint={hint}
              on={on}
              disabled={boardBusy || saving}
              onFlip={() => run(() => board.save((on ? removeWidget : restoreWidget)(board.layout, id)))}
            />
          );
        })}
      </ul>
      {board.loadError && (
        <p className="form-error" role="alert">
          Couldn’t load your Overview, so its switches are off for now.{' '}
          <button type="button" className="link-btn" onClick={() => board.retryLoad()}>
            Try again
          </button>
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </Card>
  );
}
