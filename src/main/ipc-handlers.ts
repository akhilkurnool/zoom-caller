import { ipcMain, app } from 'electron';
import { joinMeeting } from './deep-link';
import { saveToken, loadToken, deleteToken } from './safe-tokens';
import { store } from './store';
import type { AppSettings } from '../shared/types';
import { startGoogleOAuthFlow } from './calendar/google-oauth';
import { runSyncAll, startSyncLoop } from './calendar/sync';
import { openSettingsWindow } from './settings-window';

export function registerIpcHandlers(): void {
  // Meeting deep link
  ipcMain.handle('meeting:join', async (_event, meetingId: string, password?: string) => {
    await joinMeeting(meetingId, password);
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
    await runSyncAll();
  });

  ipcMain.handle('calendar:get-meetings', () => {
    return store.get('meetingCache');
  });

  // Account management
  ipcMain.handle('account:connect-google', async () => {
    const result = await startGoogleOAuthFlow();
    // Start or restart sync loop after connecting
    startSyncLoop();
    return result;
  });

  ipcMain.handle('account:get-all', () => {
    return store.get('accounts');
  });

  ipcMain.handle('account:remove', async (_event, email: string) => {
    // Delete tokens
    deleteToken(`google-tokens-${email}`);
    deleteToken(`syncToken-${email}`);
    // Remove from accounts list
    const accounts = store.get('accounts').filter((a) => a.email !== email);
    store.set('accounts', accounts);
    // Remove meetings for this account
    const meetings = store.get('meetingCache').filter((m) => m.accountEmail !== email);
    store.set('meetingCache', meetings);
    // Remove calendars for this account
    const calendars = store.get('calendars').filter((c) => c.accountEmail !== email);
    store.set('calendars', calendars);
  });

  // Calendar filtering
  ipcMain.handle('calendar:get-all', () => {
    return store.get('calendars');
  });

  ipcMain.handle('calendar:set-enabled', (_event, calendarId: string, enabled: boolean) => {
    const calendars = store.get('calendars');
    const idx = calendars.findIndex((c) => c.id === calendarId);
    if (idx >= 0) {
      calendars[idx].enabled = enabled;
      store.set('calendars', calendars);
    }
  });

  // Settings window
  ipcMain.on('settings:open', () => {
    openSettingsWindow();
  });
}
