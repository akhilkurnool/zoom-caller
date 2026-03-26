import { powerMonitor } from 'electron';
import type { MeetingCacheEntry } from '../shared/types';
import { store } from './store';
import { createCallPanelWindow } from './call-panel-window';
import type { BrowserWindow } from 'electron';

// Internal state: one timer per meeting, one panel per meeting
const timers = new Map<string, NodeJS.Timeout>();
const callPanels = new Map<string, BrowserWindow>();

/**
 * Schedule meeting timers from the provided cache.
 *
 * Rules:
 * - Meetings more than 10 min in the past are skipped (D-10)
 * - Meetings within 10 min grace window (startTime <= now) show immediately (D-10)
 * - Meetings more than 24h in the future are skipped (prevent 32-bit overflow — Pitfall 7)
 * - Cancelled meetings (not in incomingIds) have their timers cleared (D-13)
 * - Rescheduled meetings get old timer cleared and new one set (D-13)
 */
export function scheduleMeetings(meetings: MeetingCacheEntry[]): void {
  const now = Date.now();
  const incomingIds = new Set(meetings.map((m) => m.id));

  // Prune dismissed IDs for meetings no longer in the cache (older than 24h)
  const dismissed = store.get('dismissedMeetings') as string[];
  const stillRelevant = dismissed.filter((id) => incomingIds.has(id));
  if (stillRelevant.length !== dismissed.length) {
    store.set('dismissedMeetings', stillRelevant);
  }

  // Cancel timers for meetings NOT in incomingIds (cancelled meetings per D-13)
  for (const [id, timer] of timers) {
    if (!incomingIds.has(id)) {
      clearTimeout(timer);
      timers.delete(id);
    }
  }

  for (const meeting of meetings) {
    const delay = meeting.startTime - now;

    // Skip meetings more than 10 min in the past (D-10)
    if (delay < -10 * 60 * 1000) continue;

    // Within 10-min grace window — show immediately (D-10)
    if (delay <= 0) {
      showCallPanel(meeting);
      continue;
    }

    // Skip meetings beyond 24h — prevents 32-bit setTimeout overflow (Pitfall 7)
    if (delay > 24 * 60 * 60 * 1000) continue;

    // Clear existing timer if meeting was rescheduled (D-13)
    if (timers.has(meeting.id)) {
      clearTimeout(timers.get(meeting.id)!);
    }

    const timer = setTimeout(() => {
      timers.delete(meeting.id);
      showCallPanel(meeting);
    }, delay);

    timers.set(meeting.id, timer);
  }
}

/**
 * Show a call panel BrowserWindow for a meeting.
 * Skips if already dismissed (accepted/declined) or currently showing.
 */
export function showCallPanel(meeting: MeetingCacheEntry): void {
  if (callPanels.has(meeting.id)) return;

  const dismissed = store.get('dismissedMeetings') as string[];
  if (dismissed.includes(meeting.id)) return;

  const win = createCallPanelWindow(meeting, callPanels.size);
  callPanels.set(meeting.id, win);

  win.on('closed', () => {
    callPanels.delete(meeting.id);
  });
}

/**
 * Persist a meeting as dismissed so it never rings again.
 */
function dismissMeeting(meetingId: string): void {
  const dismissed = store.get('dismissedMeetings') as string[];
  if (!dismissed.includes(meetingId)) {
    dismissed.push(meetingId);
    store.set('dismissedMeetings', dismissed);
  }
}

/**
 * Close the call panel for a specific meeting ID.
 * Persists dismissal so it won't ring again on next sync cycle.
 */
export function closePanelForMeeting(meetingId: string): void {
  dismissMeeting(meetingId);
  const win = callPanels.get(meetingId);
  if (win && !win.isDestroyed()) {
    win.close();
  }
  callPanels.delete(meetingId);
}

/**
 * Register the sleep/wake recovery handler.
 * On macOS wake from sleep, recalculates all timers from the meeting cache (APP-03).
 *
 * Must be called after app.whenReady() — powerMonitor is main-process-only API.
 */
export function registerSleepWakeHandler(): void {
  powerMonitor.on('resume', () => {
    scheduleMeetings(store.get('meetingCache') as MeetingCacheEntry[]);
  });
}

/**
 * Returns the count of active (pending) timers.
 * Exported for testing only.
 */
export function getActiveTimerCount(): number {
  return timers.size;
}

/**
 * Returns the count of active (visible) call panels.
 * Exported for testing only.
 */
export function getActivePanelCount(): number {
  return callPanels.size;
}
