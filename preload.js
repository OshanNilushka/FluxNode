const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  loadURL: (url) => ipcRenderer.send('load-url', url),
  browserAction: (action) => ipcRenderer.send('browser-action', action),
  getHistory: () => ipcRenderer.invoke('get-history')
});