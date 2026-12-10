import { useSyncExternalStore } from 'react';

// Installable app (PRD F24). Chrome fires `beforeinstallprompt` once, often before Settings is open,
// so listenForInstall() runs at startup and keeps the event for the Install button.
let deferred = null;
let justInstalled = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

export function listenForInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own button instead of Chrome's mini bar
    deferred = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    justInstalled = true;
    notify();
  });
}

const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches ?? false;

function subscribe(fn) {
  listeners.add(fn);
  const mq = window.matchMedia?.('(display-mode: standalone)');
  mq?.addEventListener('change', fn);
  return () => {
    listeners.delete(fn);
    mq?.removeEventListener('change', fn);
  };
}

const canInstallNow = () => deferred !== null;
const installedNow = () => justInstalled || standalone();

export function useInstall() {
  const canInstall = useSyncExternalStore(subscribe, canInstallNow, () => false);
  const installed = useSyncExternalStore(subscribe, installedNow, () => false);

  async function install() {
    const e = deferred;
    if (!e) return null;
    deferred = null; // a prompt can be shown only once
    notify();
    await e.prompt();
    const { outcome } = await e.userChoice;
    return outcome;
  }

  return { canInstall, installed, install };
}
