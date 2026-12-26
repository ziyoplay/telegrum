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
    openFile: (file) => ipcRenderer.invoke('open-file', file),
    checkUpdate: () => ipcRenderer.invoke('check-update'),
    installUpdate: () => ipcRenderer.invoke('install-update'),
    getAiSettings: () => ipcRenderer.invoke('ai-get-settings'),
    saveAiSettings: (settings) => ipcRenderer.invoke('ai-save-settings', settings),
    resetAi: () => ipcRenderer.invoke('ai-reset'),
    fetchAiModels: () => ipcRenderer.invoke('ai-fetch-models'),
    completeWithAi: (request) => ipcRenderer.invoke('ai-complete', request),
    onUpdateProgress: (callback) => ipcRenderer.on('update-progress', (_event, percent) => callback(percent)),
    onDownloadDone: (callback) => ipcRenderer.on('download-done', (_event, download) => callback(download)),
  });
}

// Long frames, for the list of freezes
new PerformanceObserver((list) => {
  list.getEntries().filter(({ duration }) => duration > 1000).forEach(({ duration, blockingDuration, scripts }) => {
    ipcRenderer.send('freeze', {
      duration,
      blocking: blockingDuration,
      scripts: scripts.map((script) => [
        script.sourceURL.split('/').pop(), script.sourceFunctionName || script.invokerType, Math.round(script.duration),
      ].join(' ')),
    });
  });
}).observe({ type: 'long-animation-frame' });
