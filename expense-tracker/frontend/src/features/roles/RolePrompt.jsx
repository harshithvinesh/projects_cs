import { useRef, useState } from 'react';
import { errorMessage } from '../../api/client';
import { useRoles } from '../../app/useRoles';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import RolePicker from './RolePicker';

/**
 * The question, the desk, Continue and Skip. Used as the first step after register and inside the one-time
 * prompt. Skip saves no roles, which shows everything and marks the question answered.
 */
export function RoleChooser({ onStart, onFail }) {
  const { save, saving } = useRoles();
  const [picked, setPicked] = useState([]);
  const [error, setError] = useState(null);

  async function finish(roles) {
    setError(null);
    onStart?.(); // before the request, so closing the dialog meanwhile can't also skip
    try {
      await save({ roles });
    } catch (err) {
      onFail?.();
      setError(errorMessage(err, 'Could not save that. Please try again.'));
    }
  }

  return (
    <div className="role-chooser">
      <p className="field__hint">Pick all that fit. It sets up what you see first, and you can change it any time in Settings.</p>
      <RolePicker value={picked} onChange={setPicked} disabled={saving} />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="settings-actions">
        <Button variant="ghost" size="sm" onClick={() => finish([])} disabled={saving}>
          Skip, show me everything
        </Button>
        <Button size="sm" onClick={() => finish(picked)} disabled={!picked.length} loading={saving}>
          Continue
        </Button>
      </div>
    </div>
  );
}

/** Shown once to a logged-in account that has never answered. Escape or closing = Skip. */
export default function RolePrompt() {
  const { chosen, save } = useRoles();
  const answered = useRef(false);
  const [dismissed, setDismissed] = useState(false);

  // The dialog's close event also fires when Continue hides it, so only an unanswered close skips.
  function onClose() {
    if (answered.current || chosen) return;
    answered.current = true;
    setDismissed(true);
    save({ roles: [] }).catch(() => {}); // if it fails, the prompt simply returns next visit
  }

  return (
    <Modal
      open={!chosen && !dismissed}
      onClose={onClose}
      title={
        <>
          Who <em>are</em> you?
        </>
      }
    >
      <RoleChooser onStart={() => (answered.current = true)} onFail={() => (answered.current = false)} />
    </Modal>
  );
}
