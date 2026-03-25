import { google } from 'googleapis';
import { store } from '../store';
import { createAuthClient } from './gcal-client';
import { extractZoomFromEvent } from './zoom-extractor';
import { saveToken, loadToken, deleteToken } from '../safe-tokens';
import type { MeetingCacheEntry, CalendarInfo, AccountInfo } from '../../shared/types';

let syncIntervalId: ReturnType<typeof setInterval> | null = null;

/**
 * Sync calendar events for a single Google account.
 *
 * Performs a full sync on first run (no syncToken), incremental sync
 * on subsequent runs. Handles 410 Gone by deleting the stale syncToken
 * and running a full resync. Cancelled events are removed from the
 * meeting cache. Events from disabled calendars are skipped.
 */
export async function syncCalendarsForAccount(accountEmail: string): Promise<void> {
  const auth = createAuthClient(accountEmail);
  if (!auth) {
    // No stored tokens — user needs to re-authenticate
    return;
  }

  const calendar = google.calendar({ version: 'v3', auth: auth as any });

  try {
    // Load stored syncToken (per-account, stored via safeStorage)
    const existingSyncToken = loadToken(`syncToken-${accountEmail}`);

    // Build request params based on whether we have a syncToken
    let params: Record<string, any>;
    if (existingSyncToken) {
      // Incremental sync
      params = {
        calendarId: 'primary',
        syncToken: existingSyncToken,
        singleEvents: true,
      };
    } else {
      // Full sync — fetch next 24 hours
      const now = new Date();
      const timeMin = now.toISOString();
      const timeMax = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
      params = {
        calendarId: 'primary',
        timeMin,
        timeMax,
        singleEvents: true,
        orderBy: 'startTime',
      };
    }

    // Load current state
    let meetingCache: MeetingCacheEntry[] = store.get('meetingCache') as MeetingCacheEntry[];
    const calendars: CalendarInfo[] = store.get('calendars') as CalendarInfo[];

    // Paginate through all events
    let nextPageToken: string | undefined;
    let nextSyncToken: string | undefined;

    do {
      const requestParams = { ...params };
      if (nextPageToken) {
        requestParams.pageToken = nextPageToken;
      }

      const response = await calendar.events.list(requestParams);
      const data = response.data;
      const events = data.items ?? [];

      for (const event of events) {
        if (event.status === 'cancelled') {
          // Remove cancelled event from meeting cache (CAL-05)
          meetingCache = meetingCache.filter((entry) => entry.id !== event.id);
          continue;
        }

        // Check if event belongs to an enabled calendar
        // Events from primary calendar are associated with the accountEmail
        const calendarId = params.calendarId as string;
        const calendarInfo = calendars.find(
          (c) => c.id === calendarId && c.accountEmail === accountEmail
        );

        // If the calendar is explicitly disabled, skip this event
        if (calendarInfo && !calendarInfo.enabled) {
          continue;
        }

        // Extract Zoom meeting info
        const zoomInfo = extractZoomFromEvent(event as any);
        if (!zoomInfo) continue;

        // Build cache entry
        // Handle all-day events: start.dateTime may be null, fall back to start.date
        const startIso = event.start?.dateTime ?? event.start?.date ?? '';
        const startTime = new Date(startIso).getTime() || 0;

        const entry: MeetingCacheEntry = {
          id: event.id!,
          title: event.summary ?? '(No title)',
          startTime,
          zoomMeetingId: zoomInfo.meetingId,
          zoomPassword: zoomInfo.password,
          organizer: event.organizer?.email ?? accountEmail,
          calendarId,
          accountEmail,
        };

        // Upsert into meetingCache
        const existingIdx = meetingCache.findIndex((m) => m.id === entry.id);
        if (existingIdx >= 0) {
          meetingCache[existingIdx] = entry;
        } else {
          meetingCache.push(entry);
        }
      }

      nextPageToken = data.nextPageToken ?? undefined;
      nextSyncToken = data.nextSyncToken ?? undefined;
    } while (nextPageToken);

    // Persist updated cache
    store.set('meetingCache', meetingCache);

    // Save syncToken for next incremental sync
    if (nextSyncToken) {
      saveToken(`syncToken-${accountEmail}`, nextSyncToken);
    }

    // Update syncState (compatibility with single-account SyncState shape)
    store.set('syncState', {
      googleSyncToken: nextSyncToken ?? null,
      lastSyncedAt: Date.now(),
    });
  } catch (err: any) {
    // 410 Gone: stale syncToken — delete it and run full resync
    if (err?.code === 410) {
      deleteToken(`syncToken-${accountEmail}`);
      await syncCalendarsForAccount(accountEmail);
      return;
    }
    throw err;
  }
}

/**
 * Sync all connected Google accounts.
 * Errors for individual accounts are caught and logged so one failed
 * account doesn't block others.
 */
export async function runSyncAll(): Promise<void> {
  const accounts = store.get('accounts') as AccountInfo[];
  await Promise.allSettled(
    accounts.map((account) =>
      syncCalendarsForAccount(account.email).catch((err) => {
        console.error(`[sync] Failed to sync account ${account.email}:`, err);
      })
    )
  );
}

/**
 * Start the background sync loop — runs every 5 minutes (D-06).
 * Immediately triggers a sync, then sets up the interval.
 */
export function startSyncLoop(): void {
  // Clear any existing loop
  stopSyncLoop();

  // Run immediately
  runSyncAll().catch((err) => {
    console.error('[sync] startSyncLoop initial sync failed:', err);
  });

  // Then every 5 minutes
  syncIntervalId = setInterval(() => {
    runSyncAll().catch((err) => {
      console.error('[sync] Periodic sync failed:', err);
    });
  }, 5 * 60 * 1000);
}

/**
 * Stop the background sync loop.
 */
export function stopSyncLoop(): void {
  if (syncIntervalId !== null) {
    clearInterval(syncIntervalId);
    syncIntervalId = null;
  }
}
