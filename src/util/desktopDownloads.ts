import { getActions } from '../global';

import { createSignal } from './signals';

const STORAGE_KEY = 'telegrumDownloads';
const MAX_STORED = 500;
const NOTIFICATION_DURATION = 8000;

const mediaHashByUrl = new Map<string, string>();

// Where the files saved on this computer are, by the media hash
const [getDownloadedPaths, setDownloadedPaths] = createSignal<Record<string, string>>(readStored());

export { getDownloadedPaths };

/** Remembers which media a download is for, so that its message can show where the file is */
export function trackMediaDownload(mediaHash: string, url: string) {
  if (window.telegrum) mediaHashByUrl.set(url, mediaHash);
}

export function initDesktopDownloads() {
  window.telegrum?.onDownloadDone(({ url, state, path }) => {
    const mediaHash = mediaHashByUrl.get(url);
    mediaHashByUrl.delete(url);
    // The user closed the window that asks for a place
    if (state === 'cancelled') return;

    const { showNotification } = getActions();
    if (state !== 'completed') {
      showNotification({ message: { key: 'DesktopDownloadFailed' } });
      return;
    }

    if (mediaHash) store({ ...withoutKey(mediaHash), [mediaHash]: path });
    showNotification({
      localId: 'desktopDownload',
      cacheBreaker: path,
      icon: 'download',
      title: { key: 'DesktopDownloadDone' },
      message: { key: 'DesktopDownloadPath', variables: { path } },
      actionText: { key: 'DesktopDownloadShow' },
      action: { action: 'showDownloadInFolder', payload: { path } },
      duration: NOTIFICATION_DURATION,
    });
  });
}

export async function showInFolder(path: string) {
  if (await window.telegrum!.showInFolder(path)) return true;

  store(Object.fromEntries(Object.entries(getDownloadedPaths()).filter(([, stored]) => stored !== path)));
  return false;
}

function withoutKey(mediaHash: string) {
  const { [mediaHash]: _, ...rest } = getDownloadedPaths();
  return rest;
}

function store(paths: Record<string, string>) {
  const kept = Object.fromEntries(Object.entries(paths).slice(-MAX_STORED));
  setDownloadedPaths(kept);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
}

function readStored(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}
