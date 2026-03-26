import { BrowserWindow, screen } from 'electron';
import { join } from 'path';
import { is } from '@electron-toolkit/utils';
import type { MeetingCacheEntry } from '../shared/types';

/**
 * Create a floating call panel BrowserWindow for a meeting notification.
 *
 * Uses type: 'panel' for macOS NSPanel behavior — floats above all windows
 * including full-screen apps, appears on all Spaces, does not steal focus.
 *
 * @param meeting - The meeting to display in the panel
 * @param panelOffset - Number of existing panels (for stacking offset per D-05)
 */
export function createCallPanelWindow(
  meeting: MeetingCacheEntry,
  panelOffset: number
): BrowserWindow {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  const win = new BrowserWindow({
    width: 360,
    height: 320,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    type: 'panel',         // macOS NSPanel: all spaces, float over full-screen apps
    skipTaskbar: true,     // No Cmd+Tab entry
    focusable: false,      // Do NOT steal focus (research Pitfall 3)
    hasShadow: true,
    resizable: false,
    movable: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Belt-and-suspenders: explicit level after creation
  win.setAlwaysOnTop(true, 'floating');
  // Appear on all Spaces including full-screen Spaces
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // Center horizontally, upper quarter vertically; stack additional panels below (D-05)
  const offset = panelOffset * 330;
  win.setPosition(
    Math.round(width / 2 - 180),    // center x (window width 360)
    Math.round(height * 0.25) + offset
  );

  // Pass meeting data as URL query params (Approach A from research — TRIG-03)
  // Keep only short/essential fields in the URL
  const params = new URLSearchParams({
    eventId: meeting.id,
    meetingId: meeting.zoomMeetingId,
    title: meeting.title,
    organizer: meeting.organizer,
    startTime: String(meeting.startTime),
    password: meeting.zoomPassword ?? '',
  });

  // Send full meeting data (including long description) via IPC after load
  win.webContents.on('did-finish-load', () => {
    win.webContents.send('meeting:data', {
      description: meeting.description ?? '',
      attendeeCount: meeting.attendeeCount ?? 0,
    });
  });

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(
      `${process.env['ELECTRON_RENDERER_URL']}/call-panel/index.html?${params}`
    );
  } else {
    win.loadFile(join(__dirname, '../renderer/call-panel/index.html'), {
      query: Object.fromEntries(params),
    });
  }

  return win;
}
