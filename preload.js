const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Tab management
  createTab: (tabId) => ipcRenderer.send('create-tab', tabId),
  switchTab: (tabId) => ipcRenderer.send('switch-tab', tabId),
  closeTab: (tabId) => ipcRenderer.send('close-tab', tabId),
  loadURL: (data) => ipcRenderer.send('load-url', data),

  // Navigation controls
  navigateBack: (tabId) => ipcRenderer.send('navigate-back', tabId),
  navigateForward: (tabId) => ipcRenderer.send('navigate-forward', tabId),
  navigateReload: (tabId) => ipcRenderer.send('navigate-reload', tabId),

  // Event listeners & Database functions
  getHistory: () => ipcRenderer.invoke('get-history'),
  clearHistory: () => ipcRenderer.invoke('clear-history'),
  addBookmark: (data) => ipcRenderer.invoke('add-bookmark', data),
  getBookmarks: () => ipcRenderer.invoke('get-bookmarks'),
  deleteBookmark: (url) => ipcRenderer.invoke('delete-bookmark', url),
  isBookmarked: (url) => ipcRenderer.invoke('is-bookmarked', url),
  onLoading: (callback) => ipcRenderer.on('loading-status', (event, data) => callback(data)),
  onTitleUpdate: (callback) => ipcRenderer.on('tab-title-updated', (event, data) => callback(data)),
  onUrlUpdate: (callback) => ipcRenderer.on('tab-url-updated', (event, data) => callback(data)),
  onDbStatus: (callback) => ipcRenderer.on('db-status', (event, data) => callback(data)),
});