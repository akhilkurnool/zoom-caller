import { app } from 'electron';
import { createMenubar } from './tray';
import { registerIpcHandlers } from './ipc-handlers';
import { startSyncLoop } from './calendar/sync';
import { store } from './store';
import { registerSleepWakeHandler, scheduleMeetings } from './scheduler';
import type { MeetingCacheEntry } from '../shared/types';

// Enable audio autoplay in programmatically-opened BrowserWindows (Pitfall 2)
// Must be called before app.whenReady()
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
}

app.whenReady().then(() => {
  // Hide dock icon (dev fallback; packaged builds use LSUIElement) per D-06
  if (app.dock) {
    app.dock.hide();
  }

  // Create menubar tray app per D-04
  const mb = createMenubar();

  mb.on('ready', () => {
    console.log('Zoom Caller menubar ready');

    // Register launch-at-login per APP-02
    app.setLoginItemSettings({
      openAtLogin: true,
      openAsHidden: true,
    });

    // Register all IPC handlers (meeting, token, settings, app control)
    registerIpcHandlers();

    // Register sleep/wake handler (D-09, D-11, APP-03)
    registerSleepWakeHandler();

    // Schedule meetings from existing cache on startup
    const meetings = store.get('meetingCache') as MeetingCacheEntry[];
    if (meetings.length > 0) {
      scheduleMeetings(meetings);
    }

    // Start sync loop if accounts already exist (e.g., app restart after OAuth)
    const accounts = store.get('accounts');
    if (accounts.length > 0) {
      startSyncLoop();
    }
  });
});

app.on('window-all-closed', () => {
  // Do not quit on window close — menubar apps persist
});
