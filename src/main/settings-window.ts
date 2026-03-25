import { BrowserWindow } from 'electron';
import { join } from 'path';
import { is } from '@electron-toolkit/utils';

let settingsWin: BrowserWindow | null = null;

export function openSettingsWindow(): void {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.focus();
    return;
  }

  settingsWin = new BrowserWindow({
    width: 600,
    height: 480,
    title: 'Zoom Caller — Settings',
    resizable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    settingsWin.loadURL(process.env['ELECTRON_RENDERER_URL'] + '/settings/index.html');
  } else {
    settingsWin.loadFile(join(__dirname, '../renderer/settings/index.html'));
  }

  settingsWin.on('closed', () => {
    settingsWin = null;
  });
}
