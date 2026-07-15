const { app, BrowserWindow, BrowserView, ipcMain } = require('electron');
const path = require('path');

let win;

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

  // BrowserView එක සෑදීම
  const view = new BrowserView();
  win.setBrowserView(view);
  view.setBounds({ x: 0, y: 60, width: 1200, height: 740 });
  
  // URL එක ලැබුණු විට
  ipcMain.on('load-url', (event, url) => {
    // ආරක්ෂාව සඳහා http එකක් නැත්නම් එකතු කරන්න
    const formattedUrl = url.startsWith('http') ? url : `https://${url}`;
    view.webContents.loadURL(formattedUrl);
  });
}

app.whenReady().then(createWindow);