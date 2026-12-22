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
});
