import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { initAnalytics, showUpdateToast } from '@killerkc12/shared';
import App from './App.jsx';
import './styles.css';

initAnalytics('fittrack');

// "Update now": the waiting version takes over, then the page reloads.
async function applyUpdate() {
  let reloading = false;
  const reload = () => { if (!reloading) { reloading = true; window.location.reload(); } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg?.waiting) {
      navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true });
      reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      setTimeout(reload, 3000);
      return;
    }
  } catch { /* plain reload */ }
  reload();
}

// Sits just above the tab bar, in FitTrack's orange.
const UPDATE_TOAST = { bottom: '84px', accent: '#ff8a3d', accentText: '#1a0f05' };
registerSW({ onNeedRefresh() { showUpdateToast(applyUpdate, UPDATE_TOAST); } });

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
