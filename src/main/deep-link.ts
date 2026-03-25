import { shell, Notification } from 'electron';
import { existsSync } from 'fs';

/**
 * Build zoommtg:// URL from meeting ID and optional password.
 * Pure function — no side effects. Testable without Electron.
 */
export function buildZoomUrl(meetingId: string, password?: string): string {
  let url = `zoommtg://zoom.us/join?confno=${meetingId}&zc=0`;
  if (password) {
    url += `&pwd=${encodeURIComponent(password)}`;
  }
  return url;
}

/**
 * Check if Zoom desktop client is installed at standard macOS paths.
 */
export function isZoomInstalled(): boolean {
  return (
    existsSync('/Applications/zoom.us.app') ||
    existsSync(`${process.env.HOME}/Applications/zoom.us.app`)
  );
}

/**
 * Join a Zoom meeting via zoommtg:// deep link.
 * Shows error notification if Zoom is not installed (per D-02).
 * macOS shows "Open Zoom?" confirmation dialog (acceptable per D-01).
 */
export async function joinMeeting(meetingId: string, password?: string): Promise<void> {
  if (!isZoomInstalled()) {
    new Notification({
      title: 'Zoom not installed',
      body: 'Please install Zoom to join meetings.',
    }).show();
    return;
  }

  const url = buildZoomUrl(meetingId, password);
  await shell.openExternal(url);
}
