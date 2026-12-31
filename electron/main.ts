import { app, BrowserWindow, ipcMain, Notification, powerMonitor, Tray, Menu, nativeImage, shell } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import {
  getVerifiedEntitlement,
  activateLicenseKey,
  deactivateCurrentLicense,
  startStripeCheckout,
  fetchTeamConfig,
  syncTeamDailyMetrics,
  setupTeamWorkspace,
  CheckoutPlanId,
  TeamSyncPayload,
  SetupWorkspacePayload,
} from './entitlement';
import {
  triggerEyeRestShield,
  showPostureNudge,
  checkActiveCall,
  dismissAllOverlays,
  EyeRestShieldOptions,
  PostureNudgeOptions,
} from './overlayShield';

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
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      showWindow();
      if (isDev) {
        loadDevServer(10);
      }
    }
  });
}

function loadDevServer(retries = 20, attempt = 0) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const targetUrl = attempt % 2 === 0 ? 'http://127.0.0.1:5173' : 'http://localhost:5173';
  mainWindow.loadURL(targetUrl).catch(() => {
    if (retries > 0 && mainWindow && !mainWindow.isDestroyed()) {
      setTimeout(() => loadDevServer(retries - 1, attempt + 1), 1000);
    }
  });
}

function resolveAppIconPath(): string | undefined {
  const preferIco = process.platform === 'win32';
  const names = preferIco ? ['app-icon.ico', 'app-icon.png'] : ['app-icon.png', 'app-icon.ico'];
  const bases = isDev
    ? [path.join(__dirname, '../public'), path.join(__dirname, '../dist')]
    : [
        path.join(__dirname, '../dist').replace('app.asar', 'app.asar.unpacked'),
        path.join(__dirname, '../dist'),
        path.join(__dirname, '../public'),
      ];

  for (const base of bases) {
    for (const name of names) {
      const candidate = path.join(base, name);
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

function loadAppIcon() {
  const iconPath = resolveAppIconPath();
  if (iconPath) {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) return img;
  }
  return nativeImage.createEmpty();
}

function createWindow() {
  const iconPath = resolveAppIconPath();
  const appIcon = loadAppIcon();

  mainWindow = new BrowserWindow({
    width: 1120,
    height: 740,
    minWidth: 860,
    minHeight: 600,
    show: false,
    frame: false,
    backgroundColor: '#090812',
    resizable: true,
    alwaysOnTop: false,
    skipTaskbar: false,
    icon: iconPath || (appIcon.isEmpty() ? undefined : appIcon),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      devTools: isDev,
    },
  });

  // Harden production builds: block DevTools shortcuts and prevent DevTools from opening
  if (!isDev) {
    mainWindow.webContents.on('before-input-event', (event, input) => {
      const key = (input.key || '').toLowerCase();
      const ctrlOrCmd = input.control || input.meta;
      const isDevToolsShortcut =
        key === 'f12' ||
        (ctrlOrCmd && input.shift && (key === 'i' || key === 'j' || key === 'c')) ||
        (ctrlOrCmd && key === 'u');
      if (isDevToolsShortcut) {
        event.preventDefault();
      }
    });
    mainWindow.webContents.on('devtools-opened', () => {
      mainWindow?.webContents.closeDevTools();
    });
  }

  if (iconPath && process.platform === 'win32') {
    mainWindow.setIcon(iconPath);
  }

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
    loadDevServer(20);
    mainWindow.webContents.on('did-fail-load', (_event, errorCode) => {
      // Ignore user/navigation aborts (-3); retry when Vite dev server is restarting
      if (errorCode !== -3) {
        setTimeout(() => loadDevServer(5), 1000);
      }
    });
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
  const iconPath = resolveAppIconPath();
  const baseIcon = loadAppIcon();
  const traySource =
    iconPath && process.platform === 'win32'
      ? iconPath
      : baseIcon.isEmpty()
      ? nativeImage.createEmpty()
      : baseIcon.resize({ width: 16, height: 16 });

  tray = new Tray(traySource);

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Open PausePulse', click: () => showWindow() },
    { type: 'separator' },
    {
      label: '20s Eye-Rest Shield Now',
      click: () => {
        triggerEyeRestShield(
          { durationSec: 20, warningSec: 0, checkCallBeforeShow: false },
          (ev) => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('overlay-shield-event', ev);
            }
          }
        );
      },
    },
    { label: 'Take a Short Break', click: () => triggerBreakNotification('Break Time', 'Step away from your screen for 3 minutes!') },
    { label: 'Drink Water Reminder', click: () => triggerBreakNotification('Water Check', 'Drink a fresh glass of water (250ml)! 💧') },
    { type: 'separator' },
    { label: 'Quit PausePulse', click: () => app.quit() },
  ]);

  tray.setToolTip('PausePulse - Focus & Break Timer');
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

  // Hardened main-process license, billing & multi-PC team sync IPC
  ipcMain.handle('entitlement:get', () => getVerifiedEntitlement(false));
  ipcMain.handle('entitlement:refresh', () => getVerifiedEntitlement(true));
  ipcMain.handle('entitlement:activate', (_event, key: string) => activateLicenseKey(key));
  ipcMain.handle('entitlement:deactivate', () => deactivateCurrentLicense());
  ipcMain.handle(
    'entitlement:checkout',
    (_event, payload: { plan: CheckoutPlanId; seats?: number; currency?: 'USD' | 'EUR' } | CheckoutPlanId) => {
      if (typeof payload === 'string') {
        return startStripeCheckout(payload);
      }
      return startStripeCheckout(payload.plan, payload.seats, payload.currency);
    }
  );
  ipcMain.handle('team:config', () => fetchTeamConfig());
  ipcMain.handle('team:sync', (_event, payload: TeamSyncPayload) => syncTeamDailyMetrics(payload));
  ipcMain.handle('team:setup-workspace', (_event, payload: SetupWorkspacePayload) => setupTeamWorkspace(payload));

  // Smart Full-Screen Eye-Rest Shield, Posture Nudge & Local Call Detection IPC
  ipcMain.handle('overlay:trigger-eye-rest', (_event, options: EyeRestShieldOptions) =>
    triggerEyeRestShield(options || {}, (ev) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('overlay-shield-event', ev);
      }
    })
  );
  ipcMain.handle('overlay:posture-nudge', (_event, options: PostureNudgeOptions) =>
    showPostureNudge(options)
  );
  ipcMain.handle('overlay:check-call', () => checkActiveCall());
  ipcMain.handle('overlay:dismiss', () => {
    dismissAllOverlays();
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
  ipcMain.on('window-close', () => {
    if (isDev) {
      app.quit();
    } else {
      mainWindow?.hide();
    }
  });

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
  dismissAllOverlays();
  if (idleCheckInterval) {
    clearInterval(idleCheckInterval);
    idleCheckInterval = null;
  }
  if (tray) {
    tray.destroy();
    tray = null;
  }
});
