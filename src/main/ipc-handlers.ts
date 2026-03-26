import { ipcMain, app, BrowserWindow } from 'electron';
import { joinMeeting } from './deep-link';
import { saveToken, loadToken, deleteToken } from './safe-tokens';
import { store } from './store';
import type { AppSettings, MeetingCacheEntry } from '../shared/types';
import { startGoogleOAuthFlow } from './calendar/google-oauth';
import { runSyncAll, startSyncLoop } from './calendar/sync';
import { openSettingsWindow } from './settings-window';
import { closePanelForMeeting, scheduleMeetings } from './scheduler';

export function registerIpcHandlers(): void {
  // Meeting deep link
  ipcMain.handle('meeting:join', async (_event, meetingId: string, password?: string) => {
    await joinMeeting(meetingId, password);
  });

  // Call panel actions (TRIG-02, D-03, D-04, D-08)
  ipcMain.handle('call-panel:accept', async (_event, eventId: string, meetingId: string, password?: string) => {
    await joinMeeting(meetingId, password);
    closePanelForMeeting(eventId);
  });

  ipcMain.handle('call-panel:decline', (_event, eventId: string) => {
    closePanelForMeeting(eventId);
  });

  // Token management (APP-05)
  ipcMain.handle('token:save', (_event, key: string, value: string) => {
    saveToken(key, value);
  });

  ipcMain.handle('token:load', (_event, key: string) => {
    return loadToken(key);
  });

  ipcMain.handle('token:delete', (_event, key: string) => {
    deleteToken(key);
  });

  // Settings
  ipcMain.handle('settings:get', () => {
    return store.get('settings');
  });

  ipcMain.handle('settings:set', (_event, settings: Partial<AppSettings>) => {
    const current = store.get('settings');
    store.set('settings', { ...current, ...settings });
  });

  // App control
  ipcMain.on('app:quit', () => {
    app.quit();
  });

  // Calendar sync
  ipcMain.handle('calendar:sync-now', async () => {
    await runSyncAll(true);
    // Reschedule timers after sync (D-13)
    scheduleMeetings(store.get('meetingCache') as MeetingCacheEntry[]);
  });

  ipcMain.handle('calendar:get-meetings', () => {
    const meetings = store.get('meetingCache') as any[];
    const calendars = store.get('calendars') as any[];
    const enabledCalendarIds = new Set(
      calendars.filter((c) => c.enabled).map((c) => c.id)
    );
    // Only return meetings from enabled calendars
    return meetings.filter((m) => enabledCalendarIds.has(m.calendarId));
  });

  // Account management
  ipcMain.handle('account:connect-google', async () => {
    const result = await startGoogleOAuthFlow();
    // Immediately sync the new account so calendars and meetings are available
    await runSyncAll();
    // Start the background sync loop for future updates
    startSyncLoop();
    // Reschedule timers after new account sync (D-13)
    scheduleMeetings(store.get('meetingCache') as MeetingCacheEntry[]);
    // Notify all windows to refresh
    BrowserWindow.getAllWindows().forEach((win) => {
      win.webContents.send('meetings:updated');
    });
    return result;
  });

  ipcMain.handle('account:get-all', () => {
    return store.get('accounts');
  });

  ipcMain.handle('account:remove', async (_event, email: string) => {
    // Delete OAuth tokens
    deleteToken(`google-tokens-${email}`);
    // Delete per-calendar syncTokens
    const calendars = store.get('calendars').filter((c) => c.accountEmail === email);
    for (const cal of calendars) {
      deleteToken(`syncToken-${email}-${cal.id}`);
    }
    // Remove from accounts list
    const remainingAccounts = store.get('accounts').filter((a) => a.email !== email);
    store.set('accounts', remainingAccounts);
    // Remove meetings for this account
    const remainingMeetings = store.get('meetingCache').filter((m) => m.accountEmail !== email);
    store.set('meetingCache', remainingMeetings);
    // Reschedule timers — removes cancelled meetings from the timer queue (D-13)
    scheduleMeetings(remainingMeetings as MeetingCacheEntry[]);
    // Remove calendars for this account
    const remainingCalendars = store.get('calendars').filter((c) => c.accountEmail !== email);
    store.set('calendars', remainingCalendars);
    // Notify all windows to refresh
    BrowserWindow.getAllWindows().forEach((win) => {
      win.webContents.send('meetings:updated');
    });
  });

  // Calendar filtering
  ipcMain.handle('calendar:get-all', () => {
    return store.get('calendars');
  });

  ipcMain.handle('calendar:set-enabled', async (_event, calendarId: string, enabled: boolean) => {
    const calendars = store.get('calendars');
    const idx = calendars.findIndex((c) => c.id === calendarId);
    if (idx >= 0) {
      calendars[idx].enabled = enabled;
      store.set('calendars', calendars);
    }
  });

  // Batch save: update multiple calendars then sync once
  ipcMain.handle('calendar:save-and-sync', async () => {
    await runSyncAll();
    BrowserWindow.getAllWindows().forEach((win) => {
      win.webContents.send('meetings:updated');
    });
  });

  // Sync state
  ipcMain.handle('sync:get-state', () => {
    return store.get('syncState');
  });

  // Settings window
  ipcMain.on('settings:open', () => {
    openSettingsWindow();
  });
}
