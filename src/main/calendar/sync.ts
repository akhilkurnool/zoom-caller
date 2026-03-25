import { google } from 'googleapis';
import { store } from '../store';
import { createAuthClient } from './gcal-client';
import { extractZoomFromEvent } from './zoom-extractor';
import { saveToken, loadToken, deleteToken } from '../safe-tokens';
import type { MeetingCacheEntry, CalendarInfo, AccountInfo } from '../../shared/types';

let syncIntervalId: ReturnType<typeof setInterval> | null = null;

/**
 * Fetch and store the calendar list for an account.
 * Populates the `calendars` array in the store so the Calendars tab can display them.
 * New calendars default to enabled.
 */
export async function fetchCalendarList(accountEmail: string): Promise<void> {
  const auth = createAuthClient(accountEmail);
  if (!auth) return;

  const calendarApi = google.calendar({ version: 'v3', auth: auth as any });
  const response = await calendarApi.calendarList.list();
  const items = response.data.items ?? [];

  const existingCalendars: CalendarInfo[] = store.get('calendars') as CalendarInfo[];

  for (const cal of items) {
    const calId = cal.id ?? '';
    const existing = existingCalendars.find(
      (c) => c.id === calId && c.accountEmail === accountEmail
    );
    if (!existing) {
      existingCalendars.push({
        id: calId,
        summary: cal.summary ?? calId,
        accountEmail,
        enabled: true,
      });
    }
  }

  store.set('calendars', existingCalendars);
}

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
    return;
  }

  const calendarApi = google.calendar({ version: 'v3', auth: auth as any });

  // Fetch calendar list so Calendars tab has data
  await fetchCalendarList(accountEmail);

  // Get all enabled calendars for this account
  const allCalendars: CalendarInfo[] = store.get('calendars') as CalendarInfo[];
  const enabledCalendars = allCalendars.filter(
    (c) => c.accountEmail === accountEmail && c.enabled
  );

  if (enabledCalendars.length === 0) {
    // No enabled calendars — remove all meetings for this account
    const meetingCache = (store.get('meetingCache') as MeetingCacheEntry[]).filter(
      (m) => m.accountEmail !== accountEmail
    );
    store.set('meetingCache', meetingCache);
    store.set('syncState', { googleSyncToken: null, lastSyncedAt: Date.now() });
    return;
  }

  let meetingCache: MeetingCacheEntry[] = store.get('meetingCache') as MeetingCacheEntry[];

  // Sync each enabled calendar individually with its own syncToken
  for (const cal of enabledCalendars) {
    try {
      const syncTokenKey = `syncToken-${accountEmail}-${cal.id}`;
      const existingSyncToken = loadToken(syncTokenKey);

      let params: Record<string, any>;
      if (existingSyncToken) {
        params = {
          calendarId: cal.id,
          syncToken: existingSyncToken,
          singleEvents: true,
        };
      } else {
        const now = new Date();
        params = {
          calendarId: cal.id,
          timeMin: now.toISOString(),
          timeMax: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
          singleEvents: true,
          orderBy: 'startTime',
        };
      }

      let nextPageToken: string | undefined;
      let nextSyncToken: string | undefined;

      do {
        const requestParams = { ...params };
        if (nextPageToken) {
          requestParams.pageToken = nextPageToken;
        }

        const response = await calendarApi.events.list(requestParams);
        const data = response.data;
        const events = data.items ?? [];

        for (const event of events) {
          if (event.status === 'cancelled') {
            meetingCache = meetingCache.filter((entry) => entry.id !== event.id);
            continue;
          }

          const zoomInfo = extractZoomFromEvent(event as any);
          if (!zoomInfo) continue;

          const startIso = event.start?.dateTime ?? event.start?.date ?? '';
          const startTime = new Date(startIso).getTime() || 0;

          const entry: MeetingCacheEntry = {
            id: event.id!,
            title: event.summary ?? '(No title)',
            startTime,
            zoomMeetingId: zoomInfo.meetingId,
            zoomPassword: zoomInfo.password,
            organizer: event.organizer?.email ?? accountEmail,
            calendarId: cal.id,
            accountEmail,
          };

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

      if (nextSyncToken) {
        saveToken(syncTokenKey, nextSyncToken);
      }
    } catch (err: any) {
      if (err?.code === 410) {
        // Stale syncToken — delete it and immediately retry as full sync
        deleteToken(`syncToken-${accountEmail}-${cal.id}`);
        try {
          const now = new Date();
          const retryParams = {
            calendarId: cal.id,
            timeMin: now.toISOString(),
            timeMax: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
            singleEvents: true,
            orderBy: 'startTime',
          };
          const retryResp = await calendarApi.events.list(retryParams);
          const retryEvents = retryResp.data.items ?? [];
          for (const event of retryEvents) {
            if (event.status === 'cancelled') {
              meetingCache = meetingCache.filter((entry) => entry.id !== event.id);
              continue;
            }
            const zoomInfo = extractZoomFromEvent(event as any);
            if (!zoomInfo) continue;
            const startIso = event.start?.dateTime ?? event.start?.date ?? '';
            const startTime = new Date(startIso).getTime() || 0;
            const entry: MeetingCacheEntry = {
              id: event.id!,
              title: event.summary ?? '(No title)',
              startTime,
              zoomMeetingId: zoomInfo.meetingId,
              zoomPassword: zoomInfo.password,
              organizer: event.organizer?.email ?? accountEmail,
              calendarId: cal.id,
              accountEmail,
            };
            const existingIdx = meetingCache.findIndex((m) => m.id === entry.id);
            if (existingIdx >= 0) {
              meetingCache[existingIdx] = entry;
            } else {
              meetingCache.push(entry);
            }
          }
          if (retryResp.data.nextSyncToken) {
            saveToken(`syncToken-${accountEmail}-${cal.id}`, retryResp.data.nextSyncToken);
          }
        } catch (retryErr) {
          console.error(`[sync] Retry failed for calendar ${cal.id}:`, retryErr);
        }
        continue;
      }
      console.error(`[sync] Failed to sync calendar ${cal.id}:`, err);
    }
  }

  // Remove meetings from disabled calendars
  const enabledCalIds = new Set(enabledCalendars.map((c) => c.id));
  meetingCache = meetingCache.filter(
    (m) => m.accountEmail !== accountEmail || enabledCalIds.has(m.calendarId)
  );

  store.set('meetingCache', meetingCache);
  store.set('syncState', { googleSyncToken: null, lastSyncedAt: Date.now() });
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
