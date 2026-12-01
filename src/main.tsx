import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { restoreSessionFromStorage } from '@/features/auth/model/session-store';
import { restoreAdminSessionFromStorage } from '@/features/admin/model/admin-session-store';
import './index.css';

// Rehydrate tab-scoped sessions before the router's guards run, so a refresh of
// a signed-in page waits for verification instead of redirecting to sign-in.
restoreSessionFromStorage();
restoreAdminSessionFromStorage();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
