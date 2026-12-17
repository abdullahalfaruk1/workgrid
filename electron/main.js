'use strict';

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain, dialog, Notification, shell } = require('electron');
const { startServer } = require('../server');

let mainWindow = null;
let backendServer = null;

async function createDesktopWindow() {
  // Start internal Express server on an available port (or 4000)
  let serverInfo;
  try {
    serverInfo = await startServer(Number(process.env.PORT || 4000));
  } catch (_) {
    // Fallback to any free OS port if 4000 is busy
    serverInfo = await startServer(0);
  }
  backendServer = serverInfo.server;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 960,
    minHeight: 680,
    title: 'Workgrid — Freelance Workspace & Escrow',
    backgroundColor: '#0B1F1A',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  await mainWindow.loadURL(`http://127.0.0.1:${serverInfo.port}`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('desktop:export-report', async (_event, reportData) => {
  if (!mainWindow) return { canceled: true };

  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Workgrid Escrow Summary',
    defaultPath: `workgrid-escrow-summary-${Date.now()}.json`,
    filters: [{ name: 'JSON Report', extensions: ['json'] }]
  });

  if (canceled || !filePath) {
    return { canceled: true };
  }

  fs.writeFileSync(filePath, JSON.stringify(reportData, null, 2), 'utf8');
  return { canceled: false, filePath };
});

ipcMain.handle('desktop:notify', (_event, { title, body }) => {
  if (Notification.isSupported()) {
    new Notification({ title: String(title || 'Workgrid'), body: String(body || '') }).show();
    return true;
  }
  return false;
});

app.whenReady().then(createDesktopWindow);

app.on('window-all-closed', () => {
  if (backendServer) {
    backendServer.close();
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createDesktopWindow();
  }
});