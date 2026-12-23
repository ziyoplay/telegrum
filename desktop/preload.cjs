const { contextBridge, ipcRenderer } = require('electron');

const config = ipcRenderer.sendSync('config');
if (config) {
  contextBridge.exposeInMainWorld('telegrum', {
    ...config,
    setAppIcon: (icon) => ipcRenderer.send('set-app-icon', icon),
    getDownloadSettings: () => ipcRenderer.invoke('get-download-settings'),
    setShouldAskDownloadFolder: (shouldAsk) => ipcRenderer.invoke('set-should-ask-download-folder', shouldAsk),
    chooseDownloadFolder: () => ipcRenderer.invoke('choose-download-folder'),
    showInFolder: (file) => ipcRenderer.invoke('show-in-folder', file),
    checkUpdate: () => ipcRenderer.invoke('check-update'),
    installUpdate: () => ipcRenderer.invoke('install-update'),
    onUpdateProgress: (callback) => ipcRenderer.on('update-progress', (_event, percent) => callback(percent)),
    onDownloadDone: (callback) => ipcRenderer.on('download-done', (_event, download) => callback(download)),
  });
}
