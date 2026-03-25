import { ipcMain, app } from 'electron';
import { joinMeeting } from './deep-link';
import { saveToken, loadToken, deleteToken } from './safe-tokens';
import { store } from './store';
import type { AppSettings } from '../shared/types';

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
}
