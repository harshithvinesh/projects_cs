import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import ClerkRoot from './app/ClerkRoot.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ClerkRoot />
  </StrictMode>,
);
