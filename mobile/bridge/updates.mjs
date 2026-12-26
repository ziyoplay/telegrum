/* global APP_BUILD */
import { Capacitor, CapacitorHttp, registerPlugin, WebView } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';

import { readChunks } from './files.mjs';
import { getSha256, isNewer, unpack } from './pack.mjs';

const FEED = 'https://github.com/ziyoplay/telegrum-releases/releases/download/mobile/';
// Capacitor on iOS looks for a web build only in this folder of `Library/NoCloud`
const ROOT = 'ionic_built_snapshots';
const MAX_TRIES = 3;
const CONFIRM_DELAY = 5000;

const { version: current, shell, kept } = APP_BUILD;
const isAndroid = Capacitor.getPlatform() === 'android';
const directory = isAndroid ? Directory.Data : Directory.LibraryNoCloud;
const Shell = registerPlugin('TelegrumShell');
const progressListeners = [];

let checking;

const getTries = (version) => {
  const [triedVersion, count] = (localStorage.getItem('updateTries') || '').split(' ');
  return triedVersion === version ? Number(count) : 0;
};

const remove = (path) => Filesystem.rmdir({ path, directory, recursive: true }).catch(() => undefined);

async function download({ version, file, size, sha256 }) {
  const listener = await Filesystem.addListener('progress', ({ bytes }) => {
    const percent = Math.min(Math.floor((bytes / size) * 100), 100);
    progressListeners.forEach((callback) => callback(percent));
  });
  const pack = { path: 'update.pack', directory: Directory.Cache };
  try {
    await Filesystem.downloadFile({ ...pack, url: FEED + file, progress: true });
    const { uri } = await Filesystem.getUri(pack);
    const blob = await (await fetch(Capacitor.convertFileSrc(uri))).blob();
    if (await getSha256(blob) !== sha256) throw new Error('The update is damaged');

    const folder = `${ROOT}/${version}`;
    await remove(folder);
    await Filesystem.mkdir({ path: folder, directory, recursive: true });
    // The pack leaves out the API keys and the images that never change. They come from the running version
    if (isAndroid) {
      await Shell.copyApp({ folder, entries: kept });
    } else {
      const { path } = await WebView.getServerBasePath();
      for (const entry of kept) {
        await Filesystem.copy({ from: `${path}/${entry}`, to: `${folder}/${entry}`, toDirectory: directory });
      }
    }
    for (const { path, blob: content } of await unpack(blob)) {
      let isFirst = true;
      await readChunks(content, async (data) => {
        const options = { path: `${folder}/${path}`, data, directory };
        await (isFirst ? Filesystem.writeFile({ ...options, recursive: true }) : Filesystem.appendFile(options));
        isFirst = false;
      });
    }
    localStorage.setItem('updateReady', version);
  } finally {
    await listener.remove();
    await Filesystem.deleteFile(pack).catch(() => undefined);
  }
}

async function checkFeed() {
  const { status, data } = await CapacitorHttp.get({ url: `${FEED}mobile.json?${Date.now()}` });
  if (status !== 200) throw new Error(`GitHub answered ${status}`);
  const update = typeof data === 'string' ? JSON.parse(data) : data;
  if (!isNewer(update.version, current) || getTries(update.version) >= MAX_TRIES) return undefined;
  if (update.shell !== shell) throw new Error('reinstall');
  if (localStorage.getItem('updateReady') !== update.version) await download(update);
  return update.version;
}

async function install() {
  const version = localStorage.getItem('updateReady');
  const { uri } = await Filesystem.getUri({ path: `${ROOT}/${version}`, directory });
  await Filesystem.stat({ path: `${ROOT}/${version}/index.html`, directory });
  localStorage.setItem('updateTries', `${version} ${getTries(version) + 1}`);
  // Loads the new version. Until it calls `persistServerBasePath`, the next start of the app opens the old one
  await WebView.setServerBasePath({ path: decodeURIComponent(uri.replace(/^file:\/\//, '')).replace(/\/$/, '') });
}

function isAppShown() {
  return Boolean(document.querySelector('#Main, [id^="auth-"], #sign-in-password'));
}

async function confirm() {
  const { path } = await WebView.getServerBasePath();
  if (path.endsWith(`${ROOT}/${current}`)) await WebView.persistServerBasePath();
  const { files } = await Filesystem.readdir({ path: ROOT, directory }).catch(() => ({ files: [] }));
  for (const { name } of files) {
    if (name !== current && !isNewer(name, current)) await remove(`${ROOT}/${name}`);
  }
}

export const updates = {
  checkUpdate() {
    checking ||= checkFeed().finally(() => {
      checking = undefined;
    });
    return checking;
  },
  installUpdate: install,
  onUpdateProgress: (callback) => progressListeners.push(callback),
};

/** Opens an update that was downloaded earlier, and keeps the running one once it has shown the app */
export function startUpdates() {
  const ready = localStorage.getItem('updateReady');
  if (ready && isNewer(ready, current) && getTries(ready) < MAX_TRIES) {
    install().catch(() => localStorage.removeItem('updateReady'));
    return;
  }

  const interval = setInterval(() => {
    if (!isAppShown()) return;
    clearInterval(interval);
    setTimeout(() => {
      if (isAppShown()) void confirm();
    }, CONFIRM_DELAY);
  }, 1000);
}
