import { Palette } from 'lucide-react';
import { errorMessage } from '../../api/client';
import { useMood } from '../../app/useMood';
import Card from '../../components/ui/Card';
import MoodPicker from './MoodPicker';

/** Settings → "Look and feel": the same seven cards, saved on pick, plus the effects switch. */
export default function MoodSettings() {
  const { mood, effects, save, saving, error, isDemo } = useMood();
  const onSave = (changes) => save(changes).catch(() => {}); // the error shows below

  return (
    <Card className="settings-card" title="Look and feel" icon={Palette}>
      <p className="field__hint">
        Your mood colours a few highlights and picks a short weather effect.
        {isDemo ? ' On the demo account it stays in this tab only.' : ' It follows your account to every device.'}
      </p>
      <MoodPicker value={mood} onChange={(id) => onSave({ mood: id })} disabled={saving} label="Your mood" />
      <div className="export-list__row">
        <div>
          <p className="export-list__label" id="effects-label">
            Weather effects
          </p>
          <p className="field__hint">
            A two-second effect when you open the app or add something. Never shown when your device asks for less motion.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={effects}
          aria-labelledby="effects-label"
          className="switch"
          disabled={saving}
          onClick={() => onSave({ effects: !effects })}
        />
      </div>
      {error && (
        <p className="form-error" role="alert">
          {errorMessage(error, 'Could not save. Please try again.')}
        </p>
      )}
    </Card>
  );
}
