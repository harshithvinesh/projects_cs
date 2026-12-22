import { useState } from 'react';
import { errorMessage, fieldErrors } from '../../api/client';
import { useUpdateProfile } from '../../app/useAuth';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';

/** Where clients pay. In Settings, and in the invoice dialog until it's filled in. */
export default function UpiForm({ user }) {
  const [text, setText] = useState(user.upiId ?? '');
  const update = useUpdateProfile();
  const error = update.isError ? fieldErrors(update.error).upiId || errorMessage(update.error) : '';

  function save(e) {
    e.preventDefault();
    update.mutate({ upiId: text.trim() || null });
  }

  return (
    <form className="upi-form" onSubmit={save} noValidate>
      <Field label="Your UPI ID" error={error} hint={update.isSuccess ? 'Saved.' : 'Clients pay here when they scan your invoice. Check it twice.'}>
        {(props) => (
          <input
            {...props}
            className="input"
            placeholder="name@bank"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            inputMode="email"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (!update.isIdle) update.reset();
            }}
          />
        )}
      </Field>
      <Button type="submit" variant="secondary" size="sm" loading={update.isPending} disabled={text.trim() === (user.upiId ?? '')}>
        Save UPI ID
      </Button>
    </form>
  );
}
