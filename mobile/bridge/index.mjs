import { App } from '@capacitor/app';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

import { getSafeName, parseBarColor, readChunks } from './files.mjs';
import { installNotifications } from './notifications.mjs';
import { startUpdates, updates } from './updates.mjs';

const platform = Capacitor.getPlatform();
const Shell = registerPlugin('TelegrumShell');
const downloadListeners = [];

async function saveOnAndroid(blob, name) {
  const { id } = await Shell.startFile({ name, mimeType: blob.type || 'application/octet-stream' });
  try {
    await readChunks(blob, (data) => Shell.appendToFile({ id, data }));
    return (await Shell.finishFile({ id })).path;
  } catch (err) {
    await Shell.cancelFile({ id }).catch(() => undefined);
    throw err;
  }
}

// iOS has no common download folder: its own sheet asks where to save the file
async function shareOnIos(blob, name) {
  const path = `downloads/${name}`;
  await Filesystem.rmdir({ path: 'downloads', directory: Directory.Cache, recursive: true }).catch(() => undefined);
  let isFirst = true;
  await readChunks(blob, async (data) => {
    const options = { path, data, directory: Directory.Cache };
    await (isFirst ? Filesystem.writeFile({ ...options, recursive: true }) : Filesystem.appendFile(options));
    isFirst = false;
  });
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  // Rejects when the user closes the sheet
  await Share.share({ files: [uri] }).catch(() => undefined);
}

let queue = Promise.resolve();

window.telegrumMobile = {
  ...window.telegrumCredentials,
  platform,
  saveFile(url, filename) {
    const name = getSafeName(filename);
    // The caller may release the blob right after the call, so it is taken before the queue
    const blobPromise = fetch(url).then((response) => response.blob());
    blobPromise.catch(() => undefined);
    queue = queue.then(async () => {
      try {
        const blob = await blobPromise;
        if (platform === 'ios') {
          await shareOnIos(blob, name);
          return;
        }
        const path = await saveOnAndroid(blob, name);
        downloadListeners.forEach((callback) => callback({ url, state: 'completed', path }));
      } catch {
        downloadListeners.forEach((callback) => callback({ url, state: 'interrupted', path: '' }));
      }
    });
  },
  onDownloadDone: (callback) => downloadListeners.push(callback),
  openFile: async (path) => (await Shell.openFile({ path })).isFound,
  showInFolder: async () => {
    await Shell.openDownloads();
    return true;
  },
  ...(platform !== 'web' && updates),
};
delete window.telegrumCredentials;

if (platform !== 'web') startUpdates();

// A browser, where this code runs only in tests, has its own notifications
const notificationsPromise = platform === 'web' ? Promise.resolve(() => undefined) : installNotifications(platform);

void App.addListener('appStateChange', async ({ isActive }) => {
  if (isActive) (await notificationsPromise)();
});

if (platform === 'android') {
  void App.addListener('backButton', ({ canGoBack }) => {
    if (canGoBack) window.history.back();
    else void App.minimizeApp();
  });

  document.addEventListener('DOMContentLoaded', () => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const update = () => {
      const bars = parseBarColor(meta.content);
      if (bars) void Shell.setBars(bars);
    };
    new MutationObserver(update).observe(meta, { attributes: true, attributeFilter: ['content'] });
    update();
  });
}
