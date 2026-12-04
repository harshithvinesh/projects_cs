import { useRef, useState } from 'react';
import { errorMessage } from '../../api/client';
import { useMood } from '../../app/useMood';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import MoodPicker from './MoodPicker';

/**
 * The question, the seven cards, Save and Skip. Used as the step after register and inside the
 * one-time prompt. Skip saves Classic, which marks the question answered so it never comes back.
 */
export function MoodChooser({ onStart, onFail, onDone }) {
  const { save, saving } = useMood();
  const [picked, setPicked] = useState(null);
  const [error, setError] = useState(null);

  async function finish(mood) {
    setError(null);
    onStart?.(); // before the request, so closing the dialog meanwhile can't also save Classic
    try {
      await save({ mood });
      onDone?.();
    } catch (err) {
      onFail?.();
      setError(errorMessage(err, 'Could not save your mood. Please try again.'));
    }
  }

  return (
    <div className="mood-chooser">
      <p className="field__hint">
        Pick the one that sounds most like you. It colours a few highlights and brings a short weather effect. You can change
        it any time in Settings.
      </p>
      <MoodPicker value={picked} onChange={setPicked} disabled={saving} label="What kind of person are you?" />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="settings-actions">
        <Button variant="ghost" size="sm" onClick={() => finish('CLASSIC')} disabled={saving}>
          Skip
        </Button>
        <Button size="sm" onClick={() => finish(picked)} disabled={!picked} loading={saving}>
          Save
        </Button>
      </div>
    </div>
  );
}

/** Shown once to a logged-in account that has never answered. Escape or closing = Skip. */
export default function MoodPrompt() {
  const { chosen, save } = useMood();
  const answered = useRef(false);
  const [dismissed, setDismissed] = useState(false);

  // The dialog's close event also fires when Save hides it, so only an unanswered close skips.
  function onClose() {
    if (answered.current || chosen) return;
    answered.current = true;
    setDismissed(true);
    save({ mood: 'CLASSIC' }).catch(() => {}); // if it fails, the prompt simply returns next visit
  }

  return (
    <Modal
      open={!chosen && !dismissed}
      onClose={onClose}
      title={
        <>
          What kind of person <em>are you?</em>
        </>
      }
    >
      <MoodChooser onStart={() => (answered.current = true)} onFail={() => (answered.current = false)} />
    </Modal>
  );
}
