const {
  app, BrowserWindow, dialog, ipcMain, Menu, net, safeStorage, session, shell,
} = require('electron');
const fs = require('fs');
const path = require('path');
const { createAi } = require('./ai.cjs');
const { APP_ICONS, parseCredentials, readConfig } = require('./config.cjs');
const { isProgram, trackDownloads } = require('./downloads.cjs');
const { createFreezeLog } = require('./freezes.cjs');
const { trackPriority } = require('./priority.cjs');
const { createServer } = require('./server.cjs');
const { createUpdates } = require('./updates.cjs');

// Fixed: the login is stored per origin, so another port would sign the user out
const PORT = 17843;
const ORIGIN = `http://localhost:${PORT}`;
const DIST = app.isPackaged ? path.join(process.resourcesPath, 'dist') : path.join(__dirname, '../dist');
const CONFIG_FILE = path.join(app.getPath('userData'), 'config.json');
const ALLOWED_PERMISSIONS = new Set([
  'media', 'notifications', 'fullscreen', 'clipboard-read', 'clipboard-sanitized-write', 'speaker-selection',
]);

// Optional keys of whoever built the installer. The ones the user saved win over them.
const builtInCredentials = readConfig(path.join(__dirname, 'credentials.json'));

let config = readConfig(CONFIG_FILE);
let mainWindow;
let setupWindow;

const getCredentials = () => (config.apiId ? config : builtInCredentials);

const getIconPath = () => path.join(DIST, 'app-icons', `${config.appIcon}.png`);

const getDownloadFolder = () => config.downloadFolder || path.join(app.getPath('downloads'), 'Telegrum');
const getDownloadSettings = () => ({
  folder: getDownloadFolder(), shouldAsk: Boolean(config.shouldAskDownloadFolder),
});

const getOrigin = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return undefined;
  }
};

function saveConfig(update) {
  const next = { ...config, ...update };
  fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
  fs.writeFileSync(`${CONFIG_FILE}.tmp`, JSON.stringify(next), { mode: 0o600 });
  fs.renameSync(`${CONFIG_FILE}.tmp`, CONFIG_FILE);
  config = next;
}

function openExternal(url) {
  if (/^(https?|mailto|tel):/i.test(url)) void shell.openExternal(url);
}

function openMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 380,
    minHeight: 500,
    title: 'Telegrum',
    icon: getIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      // Messages must keep arriving while the window is minimized
      backgroundThrottling: false,
    },
  });
  mainWindow.on('closed', () => {
    mainWindow = undefined;
  });
  void mainWindow.loadURL(`${ORIGIN}/`);
}

function openSetupWindow() {
  setupWindow = new BrowserWindow({
    width: 560,
    height: 680,
    title: 'Telegrum',
    icon: getIconPath(),
    webPreferences: { preload: path.join(__dirname, 'setupPreload.cjs') },
  });
  setupWindow.on('closed', () => {
    setupWindow = undefined;
  });
  void setupWindow.loadFile(path.join(__dirname, 'setup.html'));
}

app.on('web-contents-created', (_event, contents) => {
  contents.setWindowOpenHandler(({ url }) => {
    // Additional accounts open as windows of the app itself
    if (getOrigin(url) === ORIGIN) {
      return { action: 'allow', overrideBrowserWindowOptions: { icon: getIconPath() } };
    }
    openExternal(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event) => {
    if (getOrigin(event.url) === ORIGIN) return;
    event.preventDefault();
    openExternal(event.url);
  });
});

ipcMain.on('config', (event) => {
  const { apiId, apiHash } = getCredentials();
  event.returnValue = event.senderFrame?.origin === ORIGIN
    ? {
      apiId, apiHash, appIcon: config.appIcon, appIcons: APP_ICONS,
    } : undefined;
});

ipcMain.on('set-app-icon', (event, appIcon) => {
  if (event.senderFrame?.origin !== ORIGIN || !APP_ICONS.includes(appIcon)) return;
  saveConfig({ appIcon });
  BrowserWindow.getAllWindows().forEach((window) => window.setIcon(getIconPath()));
});

function handleFromApp(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => (
    event.senderFrame?.origin === ORIGIN ? handler(event, ...args) : undefined
  ));
}

handleFromApp('get-download-settings', getDownloadSettings);

handleFromApp('set-should-ask-download-folder', (_event, shouldAsk) => {
  saveConfig({ shouldAskDownloadFolder: Boolean(shouldAsk) });
  return getDownloadSettings();
});

handleFromApp('choose-download-folder', async (event) => {
  const { filePaths: [downloadFolder] } = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    defaultPath: getDownloadFolder(), properties: ['openDirectory', 'createDirectory'],
  });
  if (downloadFolder) saveConfig({ downloadFolder });
  return getDownloadSettings();
});

// A network path would send the Windows account to another computer
const isLocalFile = (file) => (
  typeof file === 'string' && path.isAbsolute(file) && !/^[\\/]{2}/.test(file) && fs.existsSync(file)
);

handleFromApp('show-in-folder', (_event, file) => {
  if (!isLocalFile(file)) return false;
  shell.showItemInFolder(file);
  return true;
});

handleFromApp('open-file', async (_event, file) => {
  if (!isLocalFile(file)) return false;
  // `openPath` resolves to an error text, for example when no app opens such files
  if (isProgram(file) || await shell.openPath(file)) shell.showItemInFolder(file);
  return true;
});

const updates = createUpdates({
  onProgress: (percent) => BrowserWindow.getAllWindows().forEach((window) => {
    window.webContents.send('update-progress', percent);
  }),
});
handleFromApp('check-update', updates.check);
handleFromApp('install-update', updates.install);

// The requests go from here, so the page never has the key and its content policy stays as it is
const ai = createAi({
  file: path.join(app.getPath('userData'), 'ai.json'),
  safeStorage,
  fetch: (url, options) => net.fetch(url, { ...options, credentials: 'omit' }),
});
handleFromApp('ai-get-settings', ai.getSettings);
handleFromApp('ai-save-settings', (_event, settings) => ai.save(settings));
handleFromApp('ai-reset', ai.reset);
handleFromApp('ai-fetch-models', ai.fetchModels);
handleFromApp('ai-complete', (_event, request) => ai.complete(request));

ipcMain.handle('save-credentials', (event, apiId, apiHash) => {
  if (!setupWindow || event.sender !== setupWindow.webContents) return false;
  const credentials = parseCredentials(apiId, apiHash);
  if (!credentials) return false;
  saveConfig(credentials);
  openMainWindow();
  setupWindow.close();
  return true;
});

if (app.requestSingleInstanceLock()) {
  app.setAppUserModelId('uz.telegrum.desktop');
  // eslint-disable-next-line no-null/no-null -- Electron requires `null` to remove the menu
  Menu.setApplicationMenu(null);

  app.on('second-instance', () => {
    const window = mainWindow || setupWindow;
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });
  app.on('window-all-closed', () => app.quit());
  trackPriority(app);

  void app.whenReady().then(() => {
    const freezeLog = createFreezeLog(path.join(app.getPath('userData'), 'freezes.log'));
    ipcMain.on('freeze', (event, freeze) => {
      if (event.senderFrame?.origin === ORIGIN) freezeLog.addFromPage(freeze);
    });

    session.defaultSession.setPermissionRequestHandler((_contents, permission, callback, details) => {
      callback(getOrigin(details.requestingUrl) === ORIGIN && ALLOWED_PERMISSIONS.has(permission));
    });
    session.defaultSession.setPermissionCheckHandler((_contents, permission, requestingOrigin) => (
      getOrigin(requestingOrigin) === ORIGIN && ALLOWED_PERMISSIONS.has(permission)
    ));

    trackDownloads(session.defaultSession, {
      getFolder: getDownloadFolder, getShouldAsk: () => config.shouldAskDownloadFolder,
    });

    createServer(DIST, PORT)
      .on('error', (err) => {
        dialog.showErrorBox(
          'Telegrum', `${PORT}-port band yoki ochilmadi (${err.code}). Kompyuterni qayta yoqib ko'ring.`,
        );
        app.quit();
      })
      .listen(PORT, 'localhost', () => {
        if (getCredentials().apiId) openMainWindow();
        else openSetupWindow();
      });
  });
} else {
  app.quit();
}
