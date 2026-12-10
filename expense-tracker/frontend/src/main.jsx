import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import ClerkRoot from './app/ClerkRoot.jsx';
import { listenForInstall } from './lib/install';

listenForInstall();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkRoot />
  </StrictMode>,
);
