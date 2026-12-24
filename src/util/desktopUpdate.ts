import { getActions } from '../global';

import { showNewReleaseNotes } from './releaseNotes';
import { createSignal } from './signals';

const CHECK_INTERVAL = 60 * 60 * 1000;

let isInitialized = false;

// Set when the update is downloaded and only waits for a restart
const [getUpdateVersion, setUpdateVersion] = createSignal<string | undefined>();
// In percent, while the update is being downloaded
const [getUpdateProgress, setUpdateProgress] = createSignal<number | undefined>();

const [getUpdateStatus, setUpdateStatus] = createSignal<'checking' | 'current' | 'failed' | undefined>();

export { getUpdateVersion, getUpdateProgress, getUpdateStatus };

export function initDesktopUpdate() {
  if (!window.telegrum || isInitialized) return;
  isInitialized = true;

  showNewReleaseNotes();
  window.telegrum.onUpdateProgress(setUpdateProgress);
  void checkDesktopUpdate();
  window.setInterval(checkDesktopUpdate, CHECK_INTERVAL);
  window.addEventListener('online', checkDesktopUpdate);
}

/** Also downloads the update, so it can take long */
export async function checkDesktopUpdate() {
  if (getUpdateStatus() === 'checking') return;

  setUpdateStatus('checking');
  try {
    const version = await window.telegrum!.checkUpdate();
    setUpdateVersion(version);
    setUpdateStatus(version ? undefined : 'current');
  } catch {
    setUpdateStatus('failed');
  } finally {
    setUpdateProgress(undefined);
  }
}

export async function installDesktopUpdate() {
  try {
    // The app closes at the end of it
    await window.telegrum!.installUpdate();
  } catch {
    getActions().showNotification({ message: { key: 'DesktopUpdateFailed' } });
  }
}
