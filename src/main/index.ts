import { app, ipcMain } from 'electron';
import { createMenubar } from './tray';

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
  });

  // IPC handlers
  ipcMain.handle('settings:get', () => {
    return {
      launchAtLogin: app.getLoginItemSettings().openAtLogin,
    };
  });

  ipcMain.on('app:quit', () => {
    app.quit();
  });
});

app.on('window-all-closed', () => {
  // Do not quit on window close — menubar apps persist
});
