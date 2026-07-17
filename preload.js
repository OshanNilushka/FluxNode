const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  createTab: (tabId) => ipcRenderer.send('create-tab', tabId),
  switchTab: (tabId) => ipcRenderer.send('switch-tab', tabId),
  loadURL: (data) => ipcRenderer.send('load-url', data),
  getHistory: () => ipcRenderer.invoke('get-history'),
  onLoading: (callback) => ipcRenderer.on('loading-status', (event, data) => callback(data))
});