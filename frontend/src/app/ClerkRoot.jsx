import { ClerkProvider } from '@clerk/react';
import App from './App.jsx';
import { CLERK_PUBLISHABLE_KEY } from '../lib/config';
import { useClerkAppearance } from '../lib/clerkAppearance';

export default function ClerkRoot() {
  const appearance = useClerkAppearance();

  if (!CLERK_PUBLISHABLE_KEY) {
    return (
      <main className="auth">
        <div className="auth__card card">
          <p className="mono auth__crumb">Know your money / Setup</p>
          <h1 className="auth__title">
            Missing Clerk <em>key.</em>
          </h1>
          <p className="auth__subtitle">
            Set <code>VITE_CLERK_PUBLISHABLE_KEY</code> in your frontend environment and restart Vite.
          </p>
        </div>
      </main>
    );
  }

  return (
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY} afterSignOutUrl="/welcome" appearance={appearance}>
      <App />
    </ClerkProvider>
  );
}
