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
  // Verified license & billing IPC (executed in Electron main process)
  getEntitlement: () => ipcRenderer.invoke('entitlement:get'),
  refreshEntitlement: () => ipcRenderer.invoke('entitlement:refresh'),
  activateLicense: (key: string) => ipcRenderer.invoke('entitlement:activate', key),
  deactivateLicense: () => ipcRenderer.invoke('entitlement:deactivate'),
  startCheckout: (plan: 'monthly' | 'yearly' | 'team') =>
    ipcRenderer.invoke('entitlement:checkout', plan),
});
