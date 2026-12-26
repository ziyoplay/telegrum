import { getActions } from '../global';

import { showNewReleaseNotes } from './releaseNotes';
import { createSignal } from './signals';

const CHECK_INTERVAL = 60 * 60 * 1000;

const updater = window.telegrum || window.telegrumMobile;

let isInitialized = false;

// Set when the update is downloaded and only waits for a restart
const [getUpdateVersion, setUpdateVersion] = createSignal<string | undefined>();
// In percent, while the update is being downloaded
const [getUpdateProgress, setUpdateProgress] = createSignal<number | undefined>();

const [getUpdateStatus, setUpdateStatus] = createSignal<'checking' | 'current' | 'failed' | 'reinstall' | undefined>();

export { getUpdateVersion, getUpdateProgress, getUpdateStatus };

export function initDesktopUpdate() {
  if (!updater?.checkUpdate || isInitialized) return;
  isInitialized = true;

  showNewReleaseNotes();
  updater.onUpdateProgress(setUpdateProgress);
  void checkDesktopUpdate();
  window.setInterval(checkDesktopUpdate, CHECK_INTERVAL);
  window.addEventListener('online', checkDesktopUpdate);
}

/** Also downloads the update, so it can take long */
export async function checkDesktopUpdate() {
  if (getUpdateStatus() === 'checking') return;

  setUpdateStatus('checking');
  try {
    const version = await updater!.checkUpdate();
    setUpdateVersion(version);
    setUpdateStatus(version ? undefined : 'current');
  } catch (err) {
    // A phone app whose native part has changed
    setUpdateStatus(err instanceof Error && err.message === 'reinstall' ? 'reinstall' : 'failed');
  } finally {
    setUpdateProgress(undefined);
  }
}

export async function installDesktopUpdate() {
  try {
    // The app closes at the end of it
    await updater!.installUpdate();
  } catch {
    getActions().showNotification({ message: { key: 'DesktopUpdateFailed' } });
  }
}
