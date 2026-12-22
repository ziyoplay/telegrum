const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('setup', {
  save: (apiId, apiHash) => ipcRenderer.invoke('save-credentials', apiId, apiHash),
});
