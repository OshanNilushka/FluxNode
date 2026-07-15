const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  loadURL: (url) => ipcRenderer.send('load-url', url)
});