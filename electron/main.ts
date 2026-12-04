import { app, BrowserWindow, ipcMain, Notification, powerMonitor, Tray, Menu, nativeImage, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let idleCheckInterval: NodeJS.Timeout | null = null;

const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

// Ensure proper Windows notification branding & taskbar grouping
if (process.platform === 'win32') {
  app.setAppUserModelId('com.pausepulse.desktop');
}

// Enforce single running desktop instance
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      showWindow();
    }
  });
}

function loadAppIcon() {
  const candidates = isDev
    ? [path.join(__dirname, '../public/logo.png'), path.join(__dirname, '../dist/logo.png')]
    : [path.join(__dirname, '../dist/logo.png'), path.join(__dirname, '../public/logo.png')];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      const img = nativeImage.createFromPath(candidate);
      if (!img.isEmpty()) return img;
    }
  }
  return nativeImage.createEmpty();
}

function createWindow() {
  const appIcon = loadAppIcon();

  mainWindow = new BrowserWindow({
    width: 1120,
    height: 740,
    minWidth: 860,
    minHeight: 600,
    show: false,
    frame: false,
    resizable: true,
    alwaysOnTop: false,
    skipTaskbar: false,
    icon: appIcon.isEmpty() ? undefined : appIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  // Open external links safely in the user's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isLocalDev = isDev && /^http:\/\/(127\.0\.0\.1|localhost):5173/i.test(url);
    const isLocalFile = url.startsWith('file://');
    if (!isLocalDev && !isLocalFile) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) {
        shell.openExternal(url);
      }
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });

  if (isDev) {
    const tryLoad = (retries = 20) => {
      mainWindow?.loadURL('http://127.0.0.1:5173').catch(() => {
        if (retries > 0) {
          setTimeout(() => tryLoad(retries - 1), 1000);
        }
      });
    };
    tryLoad();
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  // Fallback to guarantee window appears even if ready-to-show is delayed
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.show();
      mainWindow.focus();
    }
  }, 3000);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function createTray() {
  const baseIcon = loadAppIcon();
  const trayIcon = baseIcon.isEmpty()
    ? nativeImage.createEmpty()
    : baseIcon.resize({ width: 16, height: 16 });

  tray = new Tray(trayIcon);

  const contextMenu = Menu.buildFromTemplate([
    { label: 'PausePulse Wellness Dashboard', click: () => showWindow() },
    { type: 'separator' },
    { label: 'Take Micro Break', click: () => triggerBreakNotification('Micro Break Time', 'Time to step away from your screen for 3 minutes!') },
    { label: 'Hydration Reminder', click: () => triggerBreakNotification('Hydration Check', 'Drink a fresh glass of water (250ml)! 💧') },
    { type: 'separator' },
    { label: 'Quit PausePulse', click: () => app.quit() },
  ]);

  tray.setToolTip('PausePulse - Ergonomic Health & Pacing');
  tray.setContextMenu(contextMenu);
  tray.on('click', () => toggleWindow());
}

function toggleWindow() {
  if (!mainWindow) return;
  if (mainWindow.isVisible()) {
    mainWindow.hide();
  } else {
    showWindow();
  }
}

function showWindow() {
  if (!mainWindow) return;
  mainWindow.show();
  mainWindow.focus();
}

function triggerBreakNotification(title: string, body: string, silent = false) {
  if (Notification.isSupported()) {
    const appIcon = loadAppIcon();
    new Notification({
      title: `⚡ PausePulse: ${title}`,
      body,
      silent: Boolean(silent),
      icon: appIcon.isEmpty() ? undefined : appIcon,
    }).show();
  }
}

function startIdleMonitor() {
  idleCheckInterval = setInterval(() => {
    const idleTimeSeconds = powerMonitor.getSystemIdleTime();
    const isIdle = idleTimeSeconds > 300; // 5 mins idle

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('idle-state-changed', {
        idleTime: idleTimeSeconds,
        isIdle,
      });
    }
  }, 5000);
}

app.whenReady().then(() => {
  if (!gotTheLock) return;

  createWindow();
  createTray();
  startIdleMonitor();

  ipcMain.handle('get-idle-time', () => {
    return powerMonitor.getSystemIdleTime();
  });

  ipcMain.handle('send-notification', (_event, payload: { title: string; body: string; silent?: boolean }) => {
    triggerBreakNotification(payload.title, payload.body, Boolean(payload.silent));
    return true;
  });

  ipcMain.on('window-minimize', () => mainWindow?.minimize());
  ipcMain.on('window-maximize', () => {
    if (!mainWindow) return;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });
  ipcMain.on('window-hide', () => mainWindow?.hide());
  ipcMain.on('window-close', () => mainWindow?.hide());

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  if (idleCheckInterval) {
    clearInterval(idleCheckInterval);
    idleCheckInterval = null;
  }
  if (tray) {
    tray.destroy();
    tray = null;
  }
});
