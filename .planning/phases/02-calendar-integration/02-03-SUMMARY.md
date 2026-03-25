---
phase: 02-calendar-integration
plan: 03
subsystem: ui
tags: [settings-window, menubar-ui, electron-vite, multi-entry, ipc, react, google-oauth, pkce, calendar-sync]
dependency_graph:
  requires: [02-02]
  provides: [settings-window, accounts-tab, calendars-tab, menubar-popup, electron-vite-multi-entry, per-calendar-sync, post-oauth-sync]
  affects: [03-notifications, 04-distribution]
tech_stack:
  added: []
  patterns:
    - multi-entry-renderer
    - settings-window-singleton
    - menubar-popup-reactive
    - inline-styles
    - pkce-via-node-crypto
    - per-calendar-synctoken-keys
    - batch-save-and-sync-ipc
key_files:
  created:
    - src/main/settings-window.ts
    - src/renderer/settings/index.html
    - src/renderer/settings/main.tsx
    - src/renderer/settings/SettingsApp.tsx
    - src/renderer/settings/pages/AccountsTab.tsx
    - src/renderer/settings/pages/CalendarsTab.tsx
  modified:
    - electron.vite.config.ts
    - src/main/ipc-handlers.ts
    - src/main/index.ts
    - src/main/calendar/google-oauth.ts
    - src/main/calendar/gcal-client.ts
    - src/main/calendar/sync.ts
    - src/preload/index.ts
    - src/renderer/src/App.tsx
    - tests/sync.test.ts
    - .gitignore
decisions:
  - "Settings window uses singleton pattern (focus-or-create) to prevent multiple windows opening"
  - "Menubar popup filters meetings to next 2h + 15min-past window to avoid stale entries cluttering the list"
  - "AccountsTab/CalendarsTab use (window as any).electronAPI — consistent with preload contextBridge pattern from Plan 02"
  - "PKCE replaced pkce-challenge (ESM-only) with Node crypto built-ins — no new dependency needed"
  - "CalendarsTab uses local state + Save button instead of per-toggle immediate IPC to avoid sync storms"
  - "Per-calendar syncTokens keyed by calendarId allow independent incremental sync per calendar"
  - "410 Gone handler retries full sync immediately (same call) instead of deferring to next interval"
requirements-completed: [CAL-06, CAL-07]
metrics:
  duration: "~90 minutes (including verification and 15 bug fixes)"
  completed_date: "2026-03-25"
  tasks_completed: 3
  files_changed: 20
---

# Phase 02 Plan 03: Settings Window, UI Tabs, and Menubar Popup Summary

**One-liner:** Electron-vite multi-entry renderer (main + settings), settings BrowserWindow singleton with AccountsTab and CalendarsTab, functional menubar popup with live meeting list, and end-to-end verified Google OAuth + per-calendar sync with 15 bugs fixed during human verification.

## What Was Built

### Task 1: Settings Window Infrastructure and Electron-Vite Multi-Entry

**`electron.vite.config.ts`** updated to add a second rollup input entry:
- `main`: `src/renderer/index.html` (existing popup)
- `settings`: `src/renderer/settings/index.html` (new settings window)

This produces two renderer bundles: `out/renderer/index.html` and `out/renderer/settings/index.html`.

**`src/renderer/settings/index.html`** — Standard HTML entry point for the settings window with CSP meta tag consistent with the main popup entry.

**`src/renderer/settings/main.tsx`** — React entrypoint that mounts `SettingsApp` to `#root`.

**`src/renderer/settings/SettingsApp.tsx`** — Tabbed container component:
- Two tabs: "Accounts" and "Calendars"
- Active tab styling: blue color + 2px bottom border indicator, bold font weight
- Inactive tab: gray, no border
- Renders `AccountsTab` or `CalendarsTab` based on current tab state

**`src/renderer/settings/pages/AccountsTab.tsx`** — Account management UI:
- On mount: fetches `getAccounts()` and shows list
- "Add Google Account" button: calls `connectGoogle()`, re-fetches accounts on success
- Each account shows `displayName` (fallback to email) and email
- "Remove" button: shows `window.confirm()` dialog per D-13, then calls `removeAccount(email)`
- Loading state on connect button (disabled + opacity 0.7)
- Empty state: "No accounts connected"

**`src/renderer/settings/pages/CalendarsTab.tsx`** — Calendar filter UI:
- On mount: fetches `getCalendars()` and shows grouped list
- Groups calendars by `accountEmail` with account email as section header
- Each calendar: checkbox input with local state tracking; Save button triggers `saveAndSyncCalendars()`
- Empty state: "No calendars found. Connect a Google account first."

**`src/main/settings-window.ts`** — Settings BrowserWindow singleton:
- If window already open: focuses it (prevent duplicates)
- In dev: loads `ELECTRON_RENDERER_URL + '/settings/index.html'`
- In production: loads `join(__dirname, '../renderer/settings.html')`
- Uses `@electron-toolkit/utils` `is.dev` for environment detection
- On close: nulls the reference to allow re-open

**`src/main/ipc-handlers.ts`** — Wire `settings:open` handler:
- Import `openSettingsWindow` from `./settings-window`
- Replace placeholder empty handler: `ipcMain.on('settings:open', () => { openSettingsWindow(); })`

**`src/main/index.ts`** — Start sync loop on app ready if accounts exist:
- Import `startSyncLoop` from `./calendar/sync` and `store` from `./store`
- After `registerIpcHandlers()`: check `store.get('accounts').length > 0` → call `startSyncLoop()`
- Ensures users who already connected accounts see their meetings synced on app restart

### Task 2: Settings UI (AccountsTab + CalendarsTab) and Menubar Popup Update

**`src/renderer/src/App.tsx`** — Replaced Phase 1 placeholder with functional menubar popup:

- **Data loading:** `useEffect` on mount calls `getMeetings()` + `getAccounts()` in parallel via `Promise.all`
- **Meeting filtering:** Shows only meetings in the next 2 hours or started within 15 minutes (upcoming window)
- **Meeting list:** Sorted by `startTime`, each row shows truncated title, relative time (e.g., "in 15 min", "2:30 PM"), and organizer; clicking a row calls `joinMeeting(zoomMeetingId, zoomPassword)`
- **No accounts state:** Shows "No accounts connected" + "Connect Google" button (calls `connectGoogle()`)
- **No meetings state (with accounts):** Shows "No upcoming Zoom meetings"
- **Sync status:** Shows "Last synced: Never" or last sync timestamp
- **Sync Now button:** Visible when accounts are connected; calls `syncNow()`, updates `lastSynced`, re-fetches meetings
- **Settings button:** Calls `openSettings()` (sends `settings:open` IPC)
- **Quit button:** Calls `quit()` (sends `app:quit` IPC)
- **INFRA-01 spike panel:** Removed — Phase 1 validation was complete
- **meetings:updated listener:** Added to auto-refresh meeting list when sync completes

### Task 3: Verification Bug Fixes (15 fixes)

All fixes applied during human verification pass and committed as `28101a7`.

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | 8a0919e | feat(02-03): settings window infrastructure and electron-vite multi-entry |
| 2 | f927cdc | feat(02-03): functional menubar popup with meetings, sync, and connect Google |
| 3 (fix) | 28101a7 | fix(02-03): end-to-end OAuth and calendar sync bug fixes from verification |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] PKCE challenge used ESM-only pkce-challenge package**
- **Found during:** Task 3 verification (app launch)
- **Issue:** `pkce-challenge` is ESM-only; electron-vite bundles to CJS causing import failure at runtime
- **Fix:** Replaced with inline `crypto.randomBytes(32).toString('base64url')` for verifier and SHA-256 via `crypto.createHash` for challenge
- **Files modified:** `src/main/calendar/google-oauth.ts`
- **Committed in:** 28101a7

**2. [Rule 1 - Bug] OAuth callback server processed favicon requests causing CSRF errors**
- **Found during:** Task 3 verification (OAuth browser redirect)
- **Issue:** Browser sent favicon.ico request after callback redirect; server processed it causing CSRF state mismatch
- **Fix:** Added `/callback` path filter — requests not starting with `/callback` return 404 immediately
- **Files modified:** `src/main/calendar/google-oauth.ts`
- **Committed in:** 28101a7

**3. [Rule 2 - Missing Critical] OAuth scopes missing userinfo for email retrieval**
- **Found during:** Task 3 verification (post-OAuth account display)
- **Issue:** Without `userinfo.email` and `userinfo.profile` scopes, `tokenInfo.email` returned undefined
- **Fix:** Added `https://www.googleapis.com/auth/userinfo.email` and `https://www.googleapis.com/auth/userinfo.profile` to scopes array
- **Files modified:** `src/main/calendar/google-oauth.ts`
- **Committed in:** 28101a7

**4. [Rule 1 - Bug] CLIENT_SECRET missing from OAuth2 client**
- **Found during:** Task 3 verification (token exchange step)
- **Issue:** `new google.auth.OAuth2(CLIENT_ID)` — missing client secret caused token exchange to fail
- **Fix:** Updated to `new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET, redirectUri)` in both files
- **Files modified:** `src/main/calendar/google-oauth.ts`, `src/main/calendar/gcal-client.ts`
- **Committed in:** 28101a7

**5. [Rule 2 - Missing Critical] Environment variables not available at build time**
- **Found during:** Task 3 verification (env var access)
- **Issue:** `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` not loaded from .env in electron-vite config
- **Fix:** Added `import dotenv from 'dotenv'; dotenv.config()` in `electron.vite.config.ts` with `define` block to inject vars
- **Files modified:** `electron.vite.config.ts`
- **Committed in:** 28101a7

**6. [Rule 1 - Bug] Settings window dev URL path mismatch**
- **Found during:** Task 3 verification (settings window open)
- **Issue:** `loadURL(ELECTRON_RENDERER_URL + '/settings.html')` — electron-vite serves at `/settings/index.html`
- **Fix:** Changed to `/settings/index.html`
- **Files modified:** `src/main/settings-window.ts`
- **Committed in:** 28101a7

**7. [Rule 2 - Missing Critical] Calendar list not fetched after OAuth**
- **Found during:** Task 3 verification (Calendars tab empty after connect)
- **Issue:** CalendarsTab showed "No calendars found" because `calendars` store was never populated
- **Fix:** Added `fetchCalendarList(email)` call in ipc-handlers.ts after OAuth completes
- **Files modified:** `src/main/calendar/sync.ts`, `src/main/ipc-handlers.ts`
- **Committed in:** 28101a7

**8. [Rule 1 - Bug] Calendar name field mismatch (name vs summary)**
- **Found during:** Task 3 verification (CalendarsTab display)
- **Issue:** Google Calendar API returns `summary` not `name`; CalendarsTab displayed undefined
- **Fix:** Fixed `fetchCalendarList` to use `cal.summary` and CalendarsTab to read `cal.summary`
- **Files modified:** `src/main/calendar/sync.ts`, `src/renderer/settings/pages/CalendarsTab.tsx`
- **Committed in:** 28101a7

**9. [Rule 1 - Bug] syncCalendarsForAccount only synced primary calendar**
- **Found during:** Task 3 verification (calendar sync coverage)
- **Issue:** Original implementation fetched events from a single default calendar, ignoring per-calendar config
- **Fix:** Rewrote to iterate over all enabled calendars for the account with per-calendar syncToken keys
- **Files modified:** `src/main/calendar/sync.ts`
- **Committed in:** 28101a7

**10. [Rule 1 - Bug] get-meetings IPC returned meetings from disabled calendars**
- **Found during:** Task 3 verification (meeting list filtering)
- **Issue:** Meeting list included meetings from calendars the user had disabled
- **Fix:** Updated `get-meetings` IPC handler to filter meetings against enabled calendar list
- **Files modified:** `src/main/ipc-handlers.ts`
- **Committed in:** 28101a7

**11. [Rule 2 - Missing Critical] CalendarsTab had no Save mechanism**
- **Found during:** Task 3 verification (calendar toggle UX)
- **Issue:** Toggling a calendar checkbox had no way to persist or trigger re-sync
- **Fix:** Added local state tracking, Save button with loading spinner, and `calendar:save-and-sync` IPC
- **Files modified:** `src/renderer/settings/pages/CalendarsTab.tsx`, `src/main/ipc-handlers.ts`, `src/preload/index.ts`
- **Committed in:** 28101a7

**12. [Rule 2 - Missing Critical] No immediate sync or window notification after OAuth**
- **Found during:** Task 3 verification (post-connect meeting list)
- **Issue:** After connecting Google account, user had to manually click Sync Now to see meetings
- **Fix:** After OAuth: call `runSyncAll()` immediately, then send `meetings:updated` to all windows
- **Files modified:** `src/main/ipc-handlers.ts`
- **Committed in:** 28101a7

**13. [Rule 2 - Missing Critical] Account removal left orphaned syncTokens and no UI refresh**
- **Found during:** Task 3 verification (remove account)
- **Issue:** Removing account left per-calendar syncTokens in safeStorage; popup didn't refresh meeting list
- **Fix:** Added syncToken cleanup loop over removed account's calendars; added `meetings:updated` notification
- **Files modified:** `src/main/ipc-handlers.ts`
- **Committed in:** 28101a7

**14. [Rule 1 - Bug] Sync tests broke with per-calendar syncToken key changes**
- **Found during:** Task 3 post-fix test run
- **Issue:** Tests used old syncToken key format; calendarList.list mock missing
- **Fix:** Updated test syncToken keys to `token:syncToken:{email}:{calendarId}` format; added calendarList.list mock
- **Files modified:** `tests/sync.test.ts`
- **Committed in:** 28101a7

**15. [Rule 1 - Bug] 410 Gone handler deferred full resync to next interval**
- **Found during:** Task 3 verification (sync robustness)
- **Issue:** On 410, code deleted syncToken and returned without re-running sync — wasted a sync cycle
- **Fix:** After deleting stale syncToken, immediately re-call the sync function with no token (full sync)
- **Files modified:** `src/main/calendar/sync.ts`
- **Committed in:** 28101a7

---

**Total deviations:** 15 auto-fixed (6 Rule 1 bugs, 7 Rule 2 missing critical, 2 Rule 1 fixes for test/resilience)
**Impact on plan:** All fixes required for correct end-to-end operation. No scope creep — all changes directly addressed verified failures.

## Verification Results

```
npx electron-vite build: SUCCESS
out/renderer/index.html            0.62 kB
out/renderer/settings/index.html   0.59 kB
out/renderer/assets/main-*.js      8.59 kB  (popup)
out/renderer/assets/settings-*.js  8.75 kB  (settings)

npm test: 49/49 passing
  - tests/zoom-extractor.test.ts: 18 tests
  - tests/deep-link.test.ts: 5 tests
  - tests/safe-tokens.test.ts: 4 tests
  - tests/sync.test.ts: 12 tests
  - tests/google-oauth.test.ts: 10 tests
```

## Known Stubs

None — all functionality wired to real IPC calls. The Connect Google, Sync Now, calendar toggles, account removal, and meeting join flows are fully connected to the IPC handlers.

## User Setup Required

External Google Cloud configuration required before OAuth works:
- Create Google Cloud project with Calendar API enabled
- Configure OAuth consent screen with `calendar.readonly`, `userinfo.email`, `userinfo.profile` scopes
- Create OAuth 2.0 Desktop client credentials
- Add `GOOGLE_CLIENT_ID=...` and `GOOGLE_CLIENT_SECRET=...` to `.env` in project root
- Move OAuth app to Production status before external testers (Testing mode refresh tokens expire in 7 days)

## Self-Check: PASSED
