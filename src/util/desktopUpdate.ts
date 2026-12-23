import { getActions } from '../global';

import { createSignal } from './signals';

const CHECK_INTERVAL = 4 * 60 * 60 * 1000;

const [getUpdateVersion, setUpdateVersion] = createSignal<string | undefined>();
// In percent, while the update is being downloaded
const [getUpdateProgress, setUpdateProgress] = createSignal<number | undefined>();

export { getUpdateVersion, getUpdateProgress };

export function initDesktopUpdate() {
  if (!window.telegrum) return;

  window.telegrum.onUpdateProgress(setUpdateProgress);
  const check = () => {
    // Being offline is normal here, only a check that the user asked for reports it
    checkDesktopUpdate().catch(() => undefined);
  };
  check();
  window.setInterval(check, CHECK_INTERVAL);
}

export async function checkDesktopUpdate() {
  const version = await window.telegrum!.checkUpdate();
  setUpdateVersion(version);
  return version;
}

export async function installDesktopUpdate() {
  if (getUpdateProgress() !== undefined) return;

  setUpdateProgress(0);
  try {
    // The app closes at the end of it
    await window.telegrum!.installUpdate();
  } catch {
    getActions().showNotification({ message: { key: 'DesktopUpdateFailed' } });
  } finally {
    setUpdateProgress(undefined);
  }
}
