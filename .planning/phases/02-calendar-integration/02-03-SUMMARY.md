---
phase: 02-calendar-integration
plan: 03
subsystem: ui
tags: [settings-window, menubar-ui, electron-vite, multi-entry, ipc, react]
dependency_graph:
  requires: [02-02]
  provides: [settings-window, accounts-tab, calendars-tab, menubar-popup, electron-vite-multi-entry]
  affects: []
tech_stack:
  added: []
  patterns: [multi-entry-renderer, settings-window-singleton, menubar-popup-reactive, inline-styles]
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
    - src/renderer/src/App.tsx
decisions:
  - "Settings window uses singleton pattern (focus-or-create) to prevent multiple windows opening"
  - "Menubar popup filters meetings to next 2h + 15min-past window to avoid stale entries cluttering the list"
  - "AccountsTab/CalendarsTab use (window as any).electronAPI — consistent with preload contextBridge pattern from Plan 02"
metrics:
  duration: "~10 minutes"
  completed_date: "2026-03-25"
  tasks_completed: 2
  files_changed: 10
---

# Phase 02 Plan 03: Settings Window, UI Tabs, and Menubar Popup Summary

**One-liner:** Electron-vite multi-entry renderer (main + settings), settings BrowserWindow singleton with AccountsTab (add/remove Google accounts with confirmation) and CalendarsTab (per-calendar enable/disable checkboxes grouped by account), and functional menubar popup replacing INFRA-01 spike with live meeting list, Connect Google, Sync Now, Settings, and Quit buttons.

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
- Each calendar: checkbox input bound to `enabled`, on change calls `setCalendarEnabled(id, checked)` and re-fetches
- Empty state: "No calendars found. Connect a Google account first."

**`src/main/settings-window.ts`** — Settings BrowserWindow singleton:
- If window already open: focuses it (prevent duplicates)
- In dev: loads `ELECTRON_RENDERER_URL + '/settings.html'`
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

## Commits

| Task | Commit | Description |
|------|--------|-------------|
| 1 | 8a0919e | feat(02-03): settings window infrastructure and electron-vite multi-entry |
| 2 | f927cdc | feat(02-03): functional menubar popup with meetings, sync, and connect Google |

## Deviations from Plan

None — plan executed exactly as written. AccountsTab and CalendarsTab were created during Task 1 (needed for SettingsApp imports to resolve before build verification), which is fine — both were planned for Task 2 but the build check required them to exist. The final Task 2 commit covers the App.tsx update only.

## Verification Results

```
npx electron-vite build: SUCCESS
out/renderer/index.html            0.62 kB
out/renderer/settings/index.html   0.59 kB
out/renderer/assets/main-*.js      8.46 kB  (popup)
out/renderer/assets/settings-*.js  6.78 kB  (settings)
```

All acceptance criteria met:
- Multi-entry config: `grep "settings" electron.vite.config.ts` matches
- `src/renderer/settings/index.html` exists
- `src/renderer/settings/main.tsx` exists
- `src/renderer/settings/SettingsApp.tsx` exists
- `export function openSettingsWindow` in settings-window.ts
- `openSettingsWindow` referenced in ipc-handlers.ts
- `startSyncLoop` in index.ts
- `connectGoogle` + `removeAccount` + `confirm` in AccountsTab.tsx
- `setCalendarEnabled` + `checkbox` in CalendarsTab.tsx
- `connectGoogle` + `syncNow` + `openSettings` + `getMeetings` + `joinMeeting` in App.tsx
- INFRA-01 spike panel removed: `grep -c "INFRA-01\|spike" App.tsx` returns 0

## Known Stubs

None — all functionality wired to real IPC calls. The Connect Google, Sync Now, and meeting join flows are fully connected to the IPC handlers from Plan 02.

## Self-Check: PASSED
