const { app, BrowserWindow, BrowserView, ipcMain } = require('electron');
const path = require('path');
const mongoose = require('mongoose');

// --- 🌐 MongoDB Configuration ---
const mongoURI = 'mongodb+srv://admin:oshan2002@cluster0.qaxxtcs.mongodb.net/fluxnodeDB?appName=Cluster0';

mongoose.connect(mongoURI)
  .then(() => console.log('✅ Successfully connected to MongoDB!'))
  .catch(err => console.error('❌ Error connecting to MongoDB:', err));

const HistorySchema = new mongoose.Schema({
  url: String,
  visitedAt: { type: Date, default: Date.now }
});
const History = mongoose.model('History', HistorySchema);

// --- 🖥️ Electron Window Configuration ---
let win;
let view;

function createWindow() {
  win = new BrowserWindow({
    width: 1200, height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.loadFile(path.join(__dirname, 'ui/dist/index.html'));

  view = new BrowserView();
  win.setBrowserView(view);
  view.setBounds({ x: 0, y: 60, width: 1200, height: 740 });
  
  // URL Loading
  ipcMain.on('load-url', async (event, url) => {
    const formattedUrl = url.startsWith('http') ? url : `https://${url}`;
    view.webContents.loadURL(formattedUrl);
    try {
      await History.create({ url: formattedUrl });
      console.log('💾 History saved:', formattedUrl);
    } catch (err) {
      console.error('⚠️ Database save error:', err);
    }
  });

  // Fetch History
  ipcMain.handle('get-history', async () => {
    return await History.find().sort({ visitedAt: -1 }).limit(10);
  });

  // Navigation
  ipcMain.on('browser-action', (event, action) => {
    if (action === 'back') view.webContents.goBack();
    if (action === 'forward') view.webContents.goForward();
    if (action === 'reload') view.webContents.reload();
  });
}

// --- 🚀 App Lifecycle ---
app.whenReady().then(() => {
  console.log('🚀 FluxNode Browser is starting...');
  createWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});