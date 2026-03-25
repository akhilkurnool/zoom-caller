import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // Meeting
  joinMeeting: (meetingId: string, password?: string) =>
    ipcRenderer.invoke('meeting:join', meetingId, password),

  // Tokens
  saveToken: (key: string, value: string) =>
    ipcRenderer.invoke('token:save', key, value),
  loadToken: (key: string) =>
    ipcRenderer.invoke('token:load', key),
  deleteToken: (key: string) =>
    ipcRenderer.invoke('token:delete', key),

  // Settings
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (settings: Record<string, any>) =>
    ipcRenderer.invoke('settings:set', settings),

  // App
  quit: () => ipcRenderer.send('app:quit'),
});
