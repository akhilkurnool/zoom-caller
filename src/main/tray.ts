import { menubar, Menubar } from 'menubar';
import * as path from 'path';
import { app } from 'electron';

let mb: Menubar | null = null;

export function createMenubar(): Menubar {
  const isDev = !app.isPackaged;

  mb = menubar({
    index: isDev
      ? (process.env['ELECTRON_RENDERER_URL'] || 'http://localhost:5173')
      : `file://${path.join(__dirname, '../renderer/index.html')}`,
    icon: path.join(__dirname, '../../resources/tray-iconTemplate.png'),
    browserWindow: {
      width: 340,
      height: 480,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    },
    showDockIcon: false,
    showOnAllWorkspaces: false,
    tooltip: 'Zoom Caller',
  });

  return mb;
}

export function getMenubar(): Menubar | null {
  return mb;
}
