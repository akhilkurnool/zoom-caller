---
phase: 02-calendar-integration
plan: 02
subsystem: calendar
tags: [oauth, pkce, google-calendar, sync, ipc, tdd]
dependency_graph:
  requires: [02-01]
  provides: [google-oauth, gcal-client, sync-engine, ipc-calendar-handlers, preload-calendar-api]
  affects: [02-03]
tech_stack:
  added: []
  patterns: [pkce-s256, oauth-callback-server, incremental-sync, tdd-red-green, ipc-bridge]
key_files:
  created:
    - src/main/calendar/google-oauth.ts
    - src/main/calendar/gcal-client.ts
    - src/main/calendar/sync.ts
    - tests/google-oauth.test.ts
    - tests/sync.test.ts
  modified:
    - src/main/ipc-handlers.ts
    - src/preload/index.ts
decisions:
  - "PKCE S256 flow uses 127.0.0.1 (not localhost) per RFC 8252 section 8.3 for localhost redirect URI"
  - "syncTokens stored via safeStorage (saveToken) for consistency with other token storage — research recommended this approach"
  - "syncCalendarsForAccount uses calendarId=primary for initial implementation — multi-calendar support can extend this to iterate over store.get('calendars') per account"
metrics:
  duration: "~5 minutes"
  completed_date: "2026-03-25"
  tasks_completed: 2
  files_changed: 7
---

# Phase 02 Plan 02: Google OAuth, GCal Client, and Calendar Sync Engine Summary

**One-liner:** Google OAuth PKCE S256 flow with localhost callback server, googleapis OAuth2Client factory with auto-refresh, and full/incremental calendar sync engine with 410 recovery and cancelled event handling — 22 TDD tests across 2 new test files, IPC bridge extended with 7 new channels.

## What Was Built

### Task 1: Google OAuth PKCE Flow and GCal Client Factory

Created `src/main/calendar/google-oauth.ts` implementing the full RFC 8252 PKCE flow:

- Generates PKCE code_verifier + code_challenge via pkce-challenge library (S256 method)
- Generates CSRF state parameter via crypto.randomBytes(16)
- Starts HTTP callback server on random port (`server.listen(0)`)
- Redirect URI uses `http://127.0.0.1:{port}/callback` (127.0.0.1 per RFC 8252, not localhost)
- Creates `new google.auth.OAuth2(CLIENT_ID, undefined, redirectUri)` — no client secret for PKCE
- Generates auth URL with `access_type: 'offline'`, S256 challenge, state, `prompt: 'consent'`
- Opens system browser via `shell.openExternal(authUrl)`
- Callback handler verifies state match, exchanges code with codeVerifier, fetches user email
- Stores tokens via `saveToken('google-tokens-{email}', JSON.stringify({...}))`
- Adds/updates account in store; includes 5-minute timeout
- Returns `{ accessToken, refreshToken, email, expiryDate }`

Created `src/main/calendar/gcal-client.ts`:

- `createAuthClient(accountEmail)` loads token via `loadToken('google-tokens-{email}')`
- Returns null if no stored token (user needs to authenticate)
- Creates `new google.auth.OAuth2(CLIENT_ID)`, calls `auth.setCredentials(storedTokens)`
- Sets up `auth.on('tokens', ...)` handler to merge and save refreshed tokens back to safeStorage

Created `tests/google-oauth.test.ts` with 10 tests:
- PKCE params (S256, offline, consent), 127.0.0.1 in redirect URI
- State mismatch rejection, token storage key format
- createAuthClient null return, token rehydration, loadToken key format

### Task 2: Calendar Sync Engine with Incremental Sync and IPC Wiring

Created `src/main/calendar/sync.ts`:

- `syncCalendarsForAccount(accountEmail)`: loads auth client, performs full sync (no syncToken) or incremental sync (syncToken present), paginates through all events, upserts Zoom-containing events into meetingCache, removes cancelled events, skips events from disabled calendars, saves nextSyncToken, handles 410 with syncToken deletion and recursive full resync
- All-day event handling: `event.start?.dateTime ?? event.start?.date ?? ''`
- `runSyncAll()`: iterates all accounts from store, uses `Promise.allSettled` so one failed account doesn't block others
- `startSyncLoop()`: calls runSyncAll immediately, then setInterval every 5 minutes (D-06)
- `stopSyncLoop()`: clears the interval

Updated `src/main/ipc-handlers.ts` with 7 new IPC channels:
- `calendar:sync-now`, `calendar:get-meetings`
- `account:connect-google`, `account:get-all`, `account:remove`
- `calendar:get-all`, `calendar:set-enabled`
- `settings:open` stub (placeholder for Plan 03)

Updated `src/preload/index.ts` with renderer bridge for all 7 channels:
- `syncNow`, `getMeetings`, `connectGoogle`, `getAccounts`, `removeAccount`
- `getCalendars`, `setCalendarEnabled`, `openSettings`

Created `tests/sync.test.ts` with 12 tests:
- Full sync params (timeMin/timeMax/singleEvents/orderBy), incremental params (syncToken only)
- 410 recovery (deleteToken + retry as full sync)
- Cancelled event removal, Zoom event upsert, no-Zoom event skip
- nextSyncToken persistence, disabled calendar skip
- All-day event no-crash, runSyncAll multi-account, error isolation

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | 02c4b77 | feat(02-02): Google OAuth PKCE flow and GCal client factory |
| 2 | d2e61e5 | feat(02-02): Calendar sync engine with incremental sync and IPC wiring |

## Deviations from Plan

None — plan executed exactly as written. The only implementation clarification was choosing to use `calendarId: 'primary'` as the calendar target in `syncCalendarsForAccount` (consistent with the plan's single-account-first approach). Multi-calendar enumeration from `store.get('calendars')` can be added in a future plan when the calendar list population is wired up.

## Verification Results

```
Test Files  5 passed (5)
     Tests  49 passed (49)
             - 7 zoom-extractor
             - 12 ZOOM_URL_REGEX tests
             - 4 safe-tokens
             - 2 deep-link buildZoomUrl + 2 isZoomInstalled
             - 10 google-oauth
             - 12 sync
```

All acceptance criteria met:
- `export async function startGoogleOAuthFlow` in google-oauth.ts
- `export function createAuthClient` in gcal-client.ts
- `code_challenge_method: 'S256'` in google-oauth.ts
- `http://127.0.0.1` in google-oauth.ts (not localhost)
- `access_type: 'offline'` in google-oauth.ts
- `prompt: 'consent'` in google-oauth.ts
- `saveToken` used in google-oauth.ts, `loadToken` used in gcal-client.ts
- `auth.on('tokens', ...)` in gcal-client.ts
- `singleEvents: true` in sync.ts
- 410 recovery in sync.ts
- All IPC channels present in ipc-handlers.ts
- All preload bridge methods present in preload/index.ts

## Known Stubs

- `ipcMain.on('settings:open', ...)` handler in ipc-handlers.ts is empty — implementation deferred to Plan 03 as documented in the plan
- `openSettings` in preload/index.ts sends the IPC event but the handler is a no-op until Plan 03

These stubs do not affect the plan's goal (calendar OAuth + sync pipeline). They are intentional placeholders for Plan 03.

## Self-Check: PASSED
