import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  getIdleTime: () => ipcRenderer.invoke('get-idle-time'),
  sendNotification: (title: string, body: string, icon?: string, silent?: boolean) =>
    ipcRenderer.invoke('send-notification', { title, body, icon, silent }),
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  toggleMaximizeWindow: () => ipcRenderer.send('window-maximize'),
  hideWindow: () => ipcRenderer.send('window-hide'),
  closeWindow: () => ipcRenderer.send('window-close'),
  onIdleStateChange: (callback: (data: { idleTime: number; isIdle: boolean }) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, value: { idleTime: number; isIdle: boolean }) =>
      callback(value);
    ipcRenderer.on('idle-state-changed', listener);
    return () => ipcRenderer.removeListener('idle-state-changed', listener);
  },
  // Verified license, per-seat billing & multi-PC team sync IPC (Electron main process)
  getEntitlement: () => ipcRenderer.invoke('entitlement:get'),
  refreshEntitlement: () => ipcRenderer.invoke('entitlement:refresh'),
  activateLicense: (key: string) => ipcRenderer.invoke('entitlement:activate', key),
  deactivateLicense: () => ipcRenderer.invoke('entitlement:deactivate'),
  startCheckout: (plan: string, seats?: number, currency?: 'USD' | 'EUR') =>
    ipcRenderer.invoke('entitlement:checkout', { plan, seats, currency }),
  getTeamConfig: () => ipcRenderer.invoke('team:config'),
  syncTeamMetrics: (payload: {
    date: string;
    activeMinutes: number;
    breaksCompleted: number;
    waterIntakeMl: number;
    pointsEarned: number;
  }) => ipcRenderer.invoke('team:sync', payload),
  setupTeamWorkspace: (payload: {
    companyName: string;
    adminName: string;
    email: string;
    password: string;
  }) => ipcRenderer.invoke('team:setup-workspace', payload),
  // Smart Eye-Rest Shield, Micro Posture Nudge & Local Call Detection
  triggerEyeRestShield: (options: {
    durationSec?: number;
    warningSec?: number;
    theme?: 'dark' | 'light';
    accentHex?: string;
    strictMode?: boolean;
    checkCallBeforeShow?: boolean;
    headline?: string;
    subtitle?: string;
    badge?: string;
  }) => ipcRenderer.invoke('overlay:trigger-eye-rest', options),
  showPostureNudge: (options: {
    message: string;
    badge?: string;
    durationSec?: number;
    theme?: 'dark' | 'light';
    accentHex?: string;
    checkCallBeforeShow?: boolean;
  }) => ipcRenderer.invoke('overlay:posture-nudge', options),
  checkActiveCall: () => ipcRenderer.invoke('overlay:check-call'),
  dismissOverlays: () => ipcRenderer.invoke('overlay:dismiss'),
  onOverlayShieldEvent: (
    callback: (ev: { type: string; snoozeMins?: number; reason?: string | null }) => void
  ) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      value: { type: string; snoozeMins?: number; reason?: string | null }
    ) => callback(value);
    ipcRenderer.on('overlay-shield-event', listener);
    return () => ipcRenderer.removeListener('overlay-shield-event', listener);
  },
});
