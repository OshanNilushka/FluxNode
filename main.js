require('dotenv').config();
const { app, BrowserWindow, ipcMain, BrowserView } = require('electron');
const path = require('path');
const mongoose = require('mongoose');

let mainWindow;
const views = {};

// ── Database Connection & Schemas ──────────────────────────────────────────
const MONGO_URI = process.env.MONGO_URI || '';

// Mongoose Schemas
const historySchema = new mongoose.Schema({
  url: { type: String, required: true },
  title: { type: String, default: 'New Tab' },
  visitedAt: { type: Date, default: Date.now }
});
const History = mongoose.model('History', historySchema);

const bookmarkSchema = new mongoose.Schema({
  url: { type: String, required: true, unique: true },
  title: { type: String, default: 'Bookmark' },
  createdAt: { type: Date, default: Date.now }
});
const Bookmark = mongoose.model('Bookmark', bookmarkSchema);

const passwordSchema = new mongoose.Schema({
  url: { type: String, required: true },
  username: { type: String, required: true },
  password: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
const Password = mongoose.model('Password', passwordSchema);

if (!MONGO_URI) {
  console.warn('⚠️  MONGO_URI not set. Create a .env file with your MongoDB Atlas connection string.');
} else {
  mongoose.connect(MONGO_URI)
    .then(() => {
      console.log('✅ Database connected successfully');
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('db-status', { connected: true });
      }
    })
    .catch((err) => {
      console.error('❌ Database connection failed:', err.message);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('db-status', { connected: false, error: err.message });
      }
    });
}

// Helper to save history entry
async function addToHistory(url, title) {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return;
  if (!url || url === 'about:blank' || url.startsWith('chrome-devtools://')) return;
  try {
    console.log(`💾 Saving to history: ${url} (${title})`);
    // Delete existing same url to keep history clean (move it to top/most recent)
    await History.deleteMany({ url });
    await History.create({ url, title: title || url });
    // Keep history capped at 100 entries
    const count = await History.countDocuments();
    if (count > 100) {
      const oldest = await History.find().sort({ visitedAt: 1 }).limit(count - 100);
      const oldestIds = oldest.map(doc => doc._id);
      await History.deleteMany({ _id: { $in: oldestIds } });
    }
  } catch (err) {
    console.error('Failed to add history:', err.message);
  }
}



// ── Window ───────────────────────────────────────────────────────────────────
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

  const isDev = process.env.NODE_ENV === 'development';
  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, 'ui', 'dist', 'index.html'));
  }

  // Once the renderer is ready, send the current DB status
  mainWindow.webContents.on('did-finish-load', () => {
    if (!MONGO_URI) return; // No URI configured — don't send a misleading status
    const state = mongoose.connection.readyState;
    mainWindow.webContents.send('db-status', { connected: state === 1 });
  });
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

// ── Tab IPC ──────────────────────────────────────────────────────────────────
ipcMain.on('create-tab', (event, tabId) => {
  const view = new BrowserView({
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });
  views[tabId] = view;
  mainWindow.addBrowserView(view);
  view.setBounds({
    x: 0,
    y: 100,
    width: mainWindow.getBounds().width,
    height: mainWindow.getBounds().height - 100,
  });
  view.webContents.loadURL('about:blank');

  view.webContents.on('page-title-updated', (e, title) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab-title-updated', { tabId, title });
      const url = view.webContents.getURL();
      addToHistory(url, title);
    }
  });

  view.webContents.on('did-navigate', (e, url) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab-url-updated', { tabId, url });
      const title = view.webContents.getTitle();
      addToHistory(url, title);
    }
  });

  view.webContents.on('did-navigate-in-page', (e, url) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('tab-url-updated', { tabId, url });
      const title = view.webContents.getTitle();
      addToHistory(url, title);
    }
  });
  view.setAutoResize({ width: true, height: true, horizontal: true, vertical: true });
});

ipcMain.on('switch-tab', (event, tabId) => {
  Object.values(views).forEach((v) => mainWindow.removeBrowserView(v));
  if (views[tabId]) {
    mainWindow.addBrowserView(views[tabId]);
    const url = views[tabId].webContents.getURL();
    const title = views[tabId].webContents.getTitle();
    event.sender.send('tab-url-updated', { tabId, url });
    event.sender.send('tab-title-updated', { tabId, title });
  }
});

ipcMain.on('load-url', (event, { url, tabId }) => {
  const view = views[tabId];
  if (!view) return;

  const fullUrl = url.startsWith('http') ? url : `https://${url}`;

  // Remove old listeners first to prevent MaxListeners warning
  view.webContents.removeAllListeners('did-start-loading');
  view.webContents.removeAllListeners('did-stop-loading');

  view.webContents.on('did-start-loading', () => {
    event.sender.send('loading-status', { tabId, isLoading: true });
  });

  view.webContents.on('did-stop-loading', () => {
    event.sender.send('loading-status', { tabId, isLoading: false });
  });

  view.webContents.loadURL(fullUrl);
});

ipcMain.on('navigate-back', (event, tabId) => {
  const view = views[tabId];
  if (view && view.webContents.canGoBack()) view.webContents.goBack();
});

ipcMain.on('navigate-forward', (event, tabId) => {
  const view = views[tabId];
  if (view && view.webContents.canGoForward()) view.webContents.goForward();
});

ipcMain.on('navigate-reload', (event, tabId) => {
  const view = views[tabId];
  if (view) view.webContents.reload();
});

ipcMain.on('navigate-stop', (event, tabId) => {
  const view = views[tabId];
  if (view) view.webContents.stop();
});

ipcMain.on('set-muted', (event, { tabId, muted }) => {
  const view = views[tabId];
  if (view) view.webContents.setAudioMuted(muted);
});

ipcMain.handle('is-muted', (event, tabId) => {
  const view = views[tabId];
  return view ? view.webContents.isAudioMuted() : false;
});

ipcMain.on('update-view-bounds', (event, { tabId, x, y, width, height }) => {
  const view = views[tabId];
  if (view && mainWindow && !mainWindow.isDestroyed()) {
    // Convert float to int to prevent electron errors
    view.setBounds({ 
      x: Math.round(x), 
      y: Math.round(y), 
      width: Math.round(width), 
      height: Math.round(height) 
    });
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

ipcMain.on('show-views', (event, tabIds) => {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  // Remove all active browser views first
  Object.values(views).forEach((v) => mainWindow.removeBrowserView(v));
  // Add only the requested browser views
  tabIds.forEach((id) => {
    if (views[id]) {
      mainWindow.addBrowserView(views[id]);
    }
  });
});

// ── Database IPC Invoke Handlers ───────────────────────────────────────────
ipcMain.handle('get-history', async () => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return [];
  try {
    return await History.find().sort({ visitedAt: -1 }).limit(50).lean();
  } catch (err) {
    console.error('Failed to get history:', err.message);
    return [];
  }
});

ipcMain.handle('clear-history', async () => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return { success: false };
  try {
    await History.deleteMany({});
    return { success: true };
  } catch (err) {
    console.error('Failed to clear history:', err.message);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('add-bookmark', async (event, { url, title }) => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return { success: false, error: 'Database not connected' };
  if (!url || url === 'about:blank') return { success: false, error: 'Invalid URL' };
  try {
    await Bookmark.findOneAndUpdate(
      { url },
      { url, title: title || url },
      { upsert: true, new: true }
    );
    return { success: true };
  } catch (err) {
    console.error('Failed to add bookmark:', err.message);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('get-bookmarks', async () => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return [];
  try {
    return await Bookmark.find().sort({ createdAt: -1 }).lean();
  } catch (err) {
    console.error('Failed to get bookmarks:', err.message);
    return [];
  }
});

ipcMain.handle('delete-bookmark', async (event, url) => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return { success: false };
  try {
    await Bookmark.deleteOne({ url });
    return { success: true };
  } catch (err) {
    console.error('Failed to delete bookmark:', err.message);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('is-bookmarked', async (event, url) => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return false;
  try {
    const doc = await Bookmark.findOne({ url });
    return !!doc;
  } catch (err) {
    return false;
  }
});

ipcMain.handle('delete-history-item', async (event, id) => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return { success: false };
  try {
    await History.deleteOne({ _id: id });
    return { success: true };
  } catch (err) {
    console.error('Failed to delete history item:', err.message);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('save-password', async (event, { url, username, password }) => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return { success: false, error: 'Database not connected' };
  try {
    await Password.findOneAndUpdate(
      { url, username },
      { url, username, password },
      { upsert: true, new: true }
    );
    return { success: true };
  } catch (err) {
    console.error('Failed to save password:', err.message);
    return { success: false, error: err.message };
  }
});

ipcMain.handle('get-passwords', async () => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return [];
  try {
    return await Password.find().sort({ url: 1 }).lean();
  } catch (err) {
    console.error('Failed to get passwords:', err.message);
    return [];
  }
});

ipcMain.handle('delete-password', async (event, id) => {
  if (!MONGO_URI || mongoose.connection.readyState !== 1) return { success: false };
  try {
    await Password.deleteOne({ _id: id });
    return { success: true };
  } catch (err) {
    console.error('Failed to delete password:', err.message);
    return { success: false, error: err.message };
  }
});