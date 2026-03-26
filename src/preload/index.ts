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

  // Calendar sync (D-08)
  syncNow: () => ipcRenderer.invoke('calendar:sync-now'),
  getMeetings: () => ipcRenderer.invoke('calendar:get-meetings'),

  // Account management (D-12, CAL-07)
  connectGoogle: () => ipcRenderer.invoke('account:connect-google'),
  getAccounts: () => ipcRenderer.invoke('account:get-all'),
  removeAccount: (email: string) => ipcRenderer.invoke('account:remove', email),

  // Calendar filtering (CAL-06)
  getCalendars: () => ipcRenderer.invoke('calendar:get-all'),
  setCalendarEnabled: (calendarId: string, enabled: boolean) =>
    ipcRenderer.invoke('calendar:set-enabled', calendarId, enabled),
  saveAndSyncCalendars: () => ipcRenderer.invoke('calendar:save-and-sync'),

  // Sync state
  getSyncState: () => ipcRenderer.invoke('sync:get-state'),

  // Settings window
  openSettings: () => ipcRenderer.send('settings:open'),

  // Call panel actions (Phase 3 — TRIG-02)
  acceptMeeting: (eventId: string, meetingId: string, password?: string) =>
    ipcRenderer.invoke('call-panel:accept', eventId, meetingId, password),
  declineMeeting: (eventId: string) =>
    ipcRenderer.invoke('call-panel:decline', eventId),

  // Event listeners
  onMeetingsUpdated: (callback: () => void) => {
    ipcRenderer.on('meetings:updated', callback);
    return () => ipcRenderer.removeListener('meetings:updated', callback);
  },
  onMeetingData: (callback: (data: any) => void) => {
    ipcRenderer.on('meeting:data', (_event, data) => callback(data));
    return () => ipcRenderer.removeAllListeners('meeting:data');
  },
});
