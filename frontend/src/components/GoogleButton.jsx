import { useEffect, useRef, useState } from 'react';
import { GOOGLE_CLIENT_ID as CLIENT_ID } from '../lib/config';

// Google's own "Sign in with Google" button (Google Identity Services). It hands us a signed
// ID token (the `credential`), which the API verifies. Rendered only when VITE_GOOGLE_CLIENT_ID
// is set, so the app works without Google configured.
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let scriptPromise;
function loadGoogleScript() {
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_SRC;
    script.async = true;
    script.onload = resolve;
    script.onerror = () => {
      scriptPromise = undefined; // allow a retry on the next visit
      reject(new Error('Google sign-in could not load'));
    };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export default function GoogleButton({ onCredential, text = 'continue_with' }) {
  const ref = useRef(null);
  const callback = useRef(onCredential);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    callback.current = onCredential;
  });

  useEffect(() => {
    if (!CLIENT_ID) return undefined;
    let cancelled = false;
    loadGoogleScript()
      .then(() => {
        if (cancelled || !ref.current) return;
        const dark = document.documentElement.dataset.theme !== 'light';
        window.google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: ({ credential }) => callback.current?.(credential),
          ux_mode: 'popup',
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        window.google.accounts.id.renderButton(ref.current, {
          type: 'standard',
          theme: dark ? 'filled_black' : 'outline',
          size: 'large',
          shape: 'pill',
          text,
          logo_alignment: 'left',
          width: Math.min(ref.current.offsetWidth || 356, 400),
        });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [text]);

  if (!CLIENT_ID) return null;
  if (failed) return <p className="field__hint">Google sign-in didn’t load. Check your connection, or use email below.</p>;
  return <div ref={ref} className="google-btn" />;
}
