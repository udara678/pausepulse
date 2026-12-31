import { app, BrowserWindow, ipcMain, screen } from 'electron';
import { execFile } from 'child_process';
import * as path from 'path';
import * as fs from 'fs';

export interface ActiveCallStatus {
  inCall: boolean;
  reason: 'camera' | 'microphone' | null;
}

export interface EyeRestShieldOptions {
  durationSec?: number;
  warningSec?: number;
  theme?: 'dark' | 'light';
  accentHex?: string;
  strictMode?: boolean;
  checkCallBeforeShow?: boolean;
  headline?: string;
  subtitle?: string;
  badge?: string;
}

export interface PostureNudgeOptions {
  message: string;
  badge?: string;
  durationSec?: number;
  theme?: 'dark' | 'light';
  accentHex?: string;
  checkCallBeforeShow?: boolean;
}

export type ShieldLifecycleEvent =
  | { type: 'started' }
  | { type: 'completed' }
  | { type: 'skipped' }
  | { type: 'snoozed'; snoozeMins: number }
  | { type: 'deferred-call'; reason: 'camera' | 'microphone' | null };

const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

let warningWindow: BrowserWindow | null = null;
let shieldWindows: BrowserWindow[] = [];
let nudgeWindow: BrowserWindow | null = null;
let secondarySyncInterval: NodeJS.Timeout | null = null;
let nudgeSafetyTimeout: NodeJS.Timeout | null = null;
let pendingShieldOptions: EyeRestShieldOptions | null = null;
let activeEventCallback: ((ev: ShieldLifecycleEvent) => void) | null = null;
let ipcRegistered = false;

function resolveOverlayHtmlPath(): string {
  const candidates = isDev
    ? [
        path.join(__dirname, '../public/overlay-shield.html'),
        path.join(__dirname, '../dist/overlay-shield.html'),
      ]
    : [
        path.join(__dirname, '../dist/overlay-shield.html'),
        path.join(__dirname, '../public/overlay-shield.html'),
      ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return candidates[0];
}

function queryRegDeviceActive(capability: 'webcam' | 'microphone'): Promise<boolean> {
  if (process.platform !== 'win32') return Promise.resolve(false);
  const regKey = `HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\CapabilityAccessManager\\ConsentStore\\${capability}`;
  return new Promise((resolve) => {
    execFile(
      'reg.exe',
      ['query', regKey, '/s'],
      { windowsHide: true, timeout: 2000, maxBuffer: 512 * 1024 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve(false);
          return;
        }
        // Split output into per-subkey blocks (separated by blank lines)
        const blocks = stdout.split(/\r?\n\s*\r?\n/);
        for (const block of blocks) {
          const hasNonZeroStart = /LastUsedTimeStart\s+REG_QWORD\s+0x[1-9a-fA-F][0-9a-fA-F]*/i.test(block);
          const hasZeroStop = /LastUsedTimeStop\s+REG_QWORD\s+0x0(?:\s|$)/i.test(block);
          if (hasNonZeroStart && hasZeroStop) {
            resolve(true);
            return;
          }
        }
        resolve(false);
      }
    );
  });
}

/**
 * Locally checks Windows 10/11 ConsentStore registry timestamps to see if
 * any app (Zoom, Teams, Meet, Discord, OBS, etc.) currently holds the camera
 * or microphone open. Never opens, records, or accesses audio/video devices.
 */
export async function checkActiveCall(): Promise<ActiveCallStatus> {
  if (process.platform !== 'win32') {
    return { inCall: false, reason: null };
  }
  const [camActive, micActive] = await Promise.all([
    queryRegDeviceActive('webcam'),
    queryRegDeviceActive('microphone'),
  ]);
  if (camActive) return { inCall: true, reason: 'camera' };
  if (micActive) return { inCall: true, reason: 'microphone' };
  return { inCall: false, reason: null };
}

function closeWindowSafe(win: BrowserWindow | null) {
  if (win && !win.isDestroyed()) {
    try {
      win.destroy();
    } catch {
      /* ignore */
    }
  }
}

function clearSecondarySync() {
  if (secondarySyncInterval) {
    clearInterval(secondarySyncInterval);
    secondarySyncInterval = null;
  }
}

function clearWarningWindow() {
  closeWindowSafe(warningWindow);
  warningWindow = null;
}

function clearShieldWindows(withFade = false) {
  clearSecondarySync();
  const toClose = [...shieldWindows];
  shieldWindows = [];

  if (withFade) {
    for (const w of toClose) {
      if (!w.isDestroyed()) {
        try {
          w.webContents.send('overlay:fade-out');
        } catch {
          /* ignore */
        }
      }
    }
    setTimeout(() => {
      toClose.forEach(closeWindowSafe);
    }, 280);
  } else {
    toClose.forEach(closeWindowSafe);
  }
}

function clearNudgeWindow() {
  if (nudgeSafetyTimeout) {
    clearTimeout(nudgeSafetyTimeout);
    nudgeSafetyTimeout = null;
  }
  closeWindowSafe(nudgeWindow);
  nudgeWindow = null;
}

export function dismissAllOverlays() {
  pendingShieldOptions = null;
  activeEventCallback = null;
  clearWarningWindow();
  clearShieldWindows(false);
  clearNudgeWindow();
}

function openFullScreenShields(options: EyeRestShieldOptions) {
  clearWarningWindow();
  clearNudgeWindow();
  clearShieldWindows(false);

  const displays = screen.getAllDisplays();
  const primaryDisplay = screen.getPrimaryDisplay();
  const htmlPath = resolveOverlayHtmlPath();
  const preloadPath = path.join(__dirname, 'overlayPreload.js');

  const durationSec = Math.max(5, Math.min(120, options.durationSec ?? 20));
  const theme = options.theme === 'light' ? 'light' : 'dark';
  const accent = options.accentHex || '#7c3aed';
  const strict = options.strictMode ? '1' : '0';
  const headline = options.headline || 'Look 20 feet away';
  const subtitle = options.subtitle || 'Relax your eyes on a distant object and blink slowly.';
  const badge = options.badge || '20-20-20 Eye Rest Shield';

  for (const display of displays) {
    const isPrimary = display.id === primaryDisplay.id;
    const { x, y, width, height } = display.bounds;

    const win = new BrowserWindow({
      x,
      y,
      width,
      height,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      focusable: isPrimary,
      hasShadow: false,
      show: false,
      webPreferences: {
        preload: preloadPath,
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        backgroundThrottling: false,
      },
    });

    win.setAlwaysOnTop(true, 'screen-saver');
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

    win.loadFile(htmlPath, {
      query: {
        mode: 'shield',
        duration: String(durationSec),
        theme,
        accent,
        strict,
        primary: isPrimary ? '1' : '0',
        headline,
        subtitle,
        badge,
      },
    });

    win.once('ready-to-show', () => {
      if (win.isDestroyed()) return;
      if (isPrimary) {
        win.show();
        win.focus();
      } else {
        win.showInactive();
      }
    });

    shieldWindows.push(win);
  }

  // Keep secondary display countdowns in sync with primary
  if (shieldWindows.length > 1) {
    let remaining = durationSec;
    secondarySyncInterval = setInterval(() => {
      remaining -= 1;
      for (const w of shieldWindows) {
        if (!w.isDestroyed()) {
          try {
            w.webContents.send('overlay:tick', Math.max(0, remaining));
          } catch {
            /* ignore */
          }
        }
      }
      if (remaining <= 0) {
        clearSecondarySync();
      }
    }, 1000);
  }

  activeEventCallback?.({ type: 'started' });
}

function registerOverlayIpcOnce() {
  if (ipcRegistered) return;
  ipcRegistered = true;

  ipcMain.on(
    'overlay:action',
    async (_event, payload: { action: string; snoozeMins?: number }) => {
      const action = payload?.action;

      if (action === 'nudge-done') {
        clearNudgeWindow();
        return;
      }

      if (action === 'warning-done') {
        const opts = pendingShieldOptions;
        pendingShieldOptions = null;
        clearWarningWindow();
        if (!opts) return;

        // Re-check camera/mic right before blurring screens in case a call started during the 10s heads-up
        if (opts.checkCallBeforeShow) {
          const call = await checkActiveCall();
          if (call.inCall) {
            const cb = activeEventCallback;
            activeEventCallback = null;
            cb?.({ type: 'deferred-call', reason: call.reason });
            return;
          }
        }
        openFullScreenShields(opts);
        return;
      }

      if (action === 'snooze') {
        const snoozeMins = payload?.snoozeMins || 5;
        const cb = activeEventCallback;
        pendingShieldOptions = null;
        activeEventCallback = null;
        clearWarningWindow();
        clearShieldWindows(true);
        cb?.({ type: 'snoozed', snoozeMins });
        return;
      }

      if (action === 'skip') {
        const cb = activeEventCallback;
        pendingShieldOptions = null;
        activeEventCallback = null;
        clearWarningWindow();
        clearShieldWindows(true);
        cb?.({ type: 'skipped' });
        return;
      }

      if (action === 'complete') {
        const cb = activeEventCallback;
        pendingShieldOptions = null;
        activeEventCallback = null;
        clearWarningWindow();
        clearShieldWindows(true);
        cb?.({ type: 'completed' });
      }
    }
  );
}

/**
 * Triggers the Smart Full-Screen Eye-Rest Shield (with optional 10s gentle
 * top-of-screen pre-warning pill and Windows camera/mic call protection).
 */
export async function triggerEyeRestShield(
  options: EyeRestShieldOptions,
  onEvent?: (ev: ShieldLifecycleEvent) => void
): Promise<{ ok: boolean; status: string; reason?: string | null }> {
  registerOverlayIpcOnce();

  if (warningWindow || shieldWindows.length > 0) {
    return { ok: false, status: 'already-active' };
  }

  if (options.checkCallBeforeShow) {
    const call = await checkActiveCall();
    if (call.inCall) {
      onEvent?.({ type: 'deferred-call', reason: call.reason });
      return { ok: false, status: 'deferred-call', reason: call.reason };
    }
  }

  activeEventCallback = onEvent || null;
  const warningSec = Math.max(0, options.warningSec ?? 10);

  if (warningSec === 0) {
    openFullScreenShields(options);
    return { ok: true, status: 'shield-opened' };
  }

  // Phase 1: Gentle top-center floating heads-up pill (never steals typing focus!)
  pendingShieldOptions = options;
  clearNudgeWindow();

  const primary = screen.getPrimaryDisplay();
  const pillW = 420;
  const pillH = 72;
  const x = Math.round(primary.workArea.x + (primary.workArea.width - pillW) / 2);
  const y = primary.workArea.y + 16;

  warningWindow = new BrowserWindow({
    x,
    y,
    width: pillW,
    height: pillH,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'overlayPreload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  warningWindow.setAlwaysOnTop(true, 'screen-saver');
  warningWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  warningWindow.loadFile(resolveOverlayHtmlPath(), {
    query: {
      mode: 'warning',
      duration: String(warningSec),
      theme: options.theme === 'light' ? 'light' : 'dark',
      accent: options.accentHex || '#7c3aed',
    },
  });

  warningWindow.once('ready-to-show', () => {
    if (warningWindow && !warningWindow.isDestroyed()) {
      warningWindow.showInactive();
    }
  });

  return { ok: true, status: 'warning-opened' };
}

/**
 * Displays a zero-focus-steal, click-through floating posture or blink pill
 * at the top-center of the primary screen for 4.5 seconds.
 */
export async function showPostureNudge(
  options: PostureNudgeOptions
): Promise<{ ok: boolean; status: string; reason?: string | null }> {
  registerOverlayIpcOnce();

  if (warningWindow || shieldWindows.length > 0) {
    return { ok: false, status: 'shield-active' };
  }

  if (options.checkCallBeforeShow) {
    const call = await checkActiveCall();
    if (call.inCall) {
      return { ok: false, status: 'deferred-call', reason: call.reason };
    }
  }

  clearNudgeWindow();

  const primary = screen.getPrimaryDisplay();
  const pillW = 440;
  const pillH = 70;
  const x = Math.round(primary.workArea.x + (primary.workArea.width - pillW) / 2);
  const y = primary.workArea.y + 16;
  const durationSec = Math.max(3, Math.min(10, options.durationSec ?? 4.5));

  nudgeWindow = new BrowserWindow({
    x,
    y,
    width: pillW,
    height: pillH,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    focusable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'overlayPreload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  nudgeWindow.setIgnoreMouseEvents(true);
  nudgeWindow.setAlwaysOnTop(true, 'screen-saver');
  nudgeWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  nudgeWindow.loadFile(resolveOverlayHtmlPath(), {
    query: {
      mode: 'nudge',
      duration: String(Math.round(durationSec)),
      theme: options.theme === 'light' ? 'light' : 'dark',
      accent: options.accentHex || '#7c3aed',
      badge: options.badge || 'Posture & Eye Check',
      headline: options.message,
    },
  });

  nudgeWindow.once('ready-to-show', () => {
    if (nudgeWindow && !nudgeWindow.isDestroyed()) {
      nudgeWindow.showInactive();
    }
  });

  nudgeSafetyTimeout = setTimeout(() => {
    clearNudgeWindow();
  }, (durationSec + 2) * 1000);

  return { ok: true, status: 'nudge-opened' };
}
