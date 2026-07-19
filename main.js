const { app, BrowserWindow, ipcMain, BrowserView } = require('electron');
const path = require('path');

let mainWindow;
const views = {};

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Load the built UI or dev server
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, 'ui', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers
ipcMain.on('create-tab', (event, tabId) => {
  const view = new BrowserView({
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });
  views[tabId] = view;
  mainWindow.addBrowserView(view);
  view.setBounds({ x: 0, y: 100, width: mainWindow.getBounds().width, height: mainWindow.getBounds().height - 100 });
  view.webContents.loadURL('about:blank');

  // Notify renderer when page title changes
  view.webContents.on('page-title-updated', (e, title) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab-title-updated', { tabId, title });
    }
  });

  // Notify renderer when URL changes (navigation)
  view.webContents.on('did-navigate', (e, url) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab-url-updated', { tabId, url });
    }
  });

  view.webContents.on('did-navigate-in-page', (e, url) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab-url-updated', { tabId, url });
    }
  });
});

ipcMain.on('switch-tab', (event, tabId) => {
  Object.values(views).forEach(v => mainWindow.removeBrowserView(v));
  if (views[tabId]) {
    mainWindow.addBrowserView(views[tabId]);
    // Send current URL of the switched tab
    const url = views[tabId].webContents.getURL();
    const title = views[tabId].webContents.getTitle();
    event.sender.send('tab-url-updated', { tabId, url });
    event.sender.send('tab-title-updated', { tabId, title });
  }
});

ipcMain.on('load-url', (event, { url, tabId }) => {
  const view = views[tabId];
  if (view) {
    const fullUrl = url.startsWith('http') ? url : `https://${url}`;

    view.webContents.on('did-start-loading', () => {
      event.sender.send('loading-status', { tabId, isLoading: true });
    });

    view.webContents.on('did-stop-loading', () => {
      event.sender.send('loading-status', { tabId, isLoading: false });
    });

    view.webContents.loadURL(fullUrl);
  }
});

// Handle browser navigation (back/forward/reload)
ipcMain.on('navigate-back', (event, tabId) => {
  const view = views[tabId];
  if (view && view.webContents.canGoBack()) {
    view.webContents.goBack();
  }
});

ipcMain.on('navigate-forward', (event, tabId) => {
  const view = views[tabId];
  if (view && view.webContents.canGoForward()) {
    view.webContents.goForward();
  }
});

ipcMain.on('navigate-reload', (event, tabId) => {
  const view = views[tabId];
  if (view) {
    view.webContents.reload();
  }
});

ipcMain.on('close-tab', (event, tabId) => {
  const view = views[tabId];
  if (view) {
    mainWindow.removeBrowserView(view);
    view.webContents.destroy();
    delete views[tabId];
  }
});