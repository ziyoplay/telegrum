const { contextBridge, ipcRenderer } = require('electron');

const config = ipcRenderer.sendSync('config');
if (config) {
  contextBridge.exposeInMainWorld('telegrum', {
    ...config,
    setAppIcon: (icon) => ipcRenderer.send('set-app-icon', icon),
  });
}
