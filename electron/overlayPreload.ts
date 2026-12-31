import { contextBridge, ipcRenderer } from 'electron';

export type OverlayAction =
  | 'warning-done'
  | 'snooze'
  | 'skip'
  | 'complete'
  | 'nudge-done';

contextBridge.exposeInMainWorld('overlayAPI', {
  sendAction: (action: OverlayAction, payload?: { snoozeMins?: number }) => {
    ipcRenderer.send('overlay:action', { action, ...payload });
  },
  onTickSync: (callback: (remaining: number) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, remaining: number) => callback(remaining);
    ipcRenderer.on('overlay:tick', listener);
    return () => ipcRenderer.removeListener('overlay:tick', listener);
  },
  onFadeOut: (callback: () => void) => {
    const listener = () => callback();
    ipcRenderer.on('overlay:fade-out', listener);
    return () => ipcRenderer.removeListener('overlay:fade-out', listener);
  },
});
