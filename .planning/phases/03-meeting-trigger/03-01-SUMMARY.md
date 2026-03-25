---
phase: 03-meeting-trigger
plan: 01
subsystem: scheduler
tags: [scheduler, ipc, electron, timer, call-panel, power-monitor]
dependency_graph:
  requires: [src/main/store.ts, src/main/deep-link.ts, src/main/settings-window.ts]
  provides: [src/main/scheduler.ts, src/main/call-panel-window.ts]
  affects: [src/main/index.ts, src/main/ipc-handlers.ts, src/preload/index.ts]
tech_stack:
  added: []
  patterns: [setTimeout diff-based timer management, BrowserWindow type:panel for macOS NSPanel, IPC handle/invoke pattern]
key_files:
  created:
    - src/main/scheduler.ts
    - src/main/call-panel-window.ts
    - tests/scheduler.test.ts
  modified:
    - src/shared/types.ts
    - src/main/index.ts
    - src/main/ipc-handlers.ts
    - src/preload/index.ts
decisions:
  - "setTimeout with 24h window used over node-schedule (not installed, one-shot timers are simpler)"
  - "Module-level Maps for timers and callPanels provide diff-based updates per D-13"
  - "Query params (Approach A) pass meeting data to call panel renderer — small payload, works in dev and prod"
metrics:
  duration: 15m
  completed_date: "2026-03-25"
  tasks_completed: 2
  files_modified: 7
requirements_satisfied: [TRIG-01, TRIG-02, TRIG-03, APP-03]
---

# Phase 3 Plan 1: Scheduler Engine and IPC Wiring Summary

**One-liner:** setTimeout-based scheduler with diff-based timer management, BrowserWindow type:panel call panel creation, sleep/wake recovery via powerMonitor, and IPC accept/decline wiring.

## What Was Built

### Task 1: Scheduler engine, call panel window, and unit tests

Created the core scheduling infrastructure:

- **`src/shared/types.ts`** — Added `CallPanelPayload` interface for URL query param type safety
- **`src/main/call-panel-window.ts`** — `createCallPanelWindow(meeting, panelOffset)` creates a frameless, always-on-top `type: 'panel'` BrowserWindow with `focusable: false`. Passes meeting data as URL query params. Stacks multiple panels vertically using `panelOffset * 190` vertical offset.
- **`src/main/scheduler.ts`** — Timer engine with:
  - `scheduleMeetings(meetings)`: diff-based timer management with 10-min grace window (D-10), 24h overflow guard, D-13 cancel/reschedule support
  - `showCallPanel(meeting)`: deduplicates via `callPanels.has(meeting.id)` check
  - `closePanelForMeeting(meetingId)`: closes panel and removes from map
  - `registerSleepWakeHandler()`: `powerMonitor.on('resume')` recalculates all timers from meetingCache (APP-03)
- **`tests/scheduler.test.ts`** — 11 unit tests covering all scheduler behaviors with fake timers and Electron mocks

### Task 2: Wire scheduler into main process and extend IPC/preload

Integrated the scheduler into the running app:

- **`src/main/index.ts`** — Added `app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')` before `app.whenReady()` (audio autoplay fix), `registerSleepWakeHandler()` call, and startup schedule from meetingCache
- **`src/main/ipc-handlers.ts`** — Added `call-panel:accept` (joinMeeting + close) and `call-panel:decline` (close) handlers; wired `scheduleMeetings` after `calendar:sync-now`, `account:connect-google`, and `account:remove`
- **`src/preload/index.ts`** — Exposed `acceptMeeting` and `declineMeeting` in the `electronAPI` bridge

## Decisions Made

1. **setTimeout over node-schedule**: `node-schedule` is not installed and one-shot future-time timers are exactly what `setTimeout` is designed for. The 24h scheduling window prevents 32-bit overflow (Node.js Pitfall 7). No new dependency needed.

2. **Module-level Maps for diff-based updates**: `timers = new Map<string, NodeJS.Timeout>()` and `callPanels = new Map<string, BrowserWindow>()` at module scope enable efficient diff-based cancel/reschedule (D-13) and panel deduplication (Pitfall 6) across multiple `scheduleMeetings` calls.

3. **Query params for renderer data**: Meeting data (meetingId, title, organizer, startTime, password) passed as URL query params. Small payload, no IPC round-trip needed, works identically in dev (`ELECTRON_RENDERER_URL`) and prod (`loadFile` with `query` option).

## Test Results

```
Tests: 60 passed (60)
  - 11 new scheduler tests
  - 49 existing tests (all passing)
```

## Verification

```
grep -rn "scheduleMeetings" src/main/ shows calls from:
  - src/main/scheduler.ts (definition + resume handler)
  - src/main/ipc-handlers.ts (sync-now, connect-google, account-remove)
  - src/main/index.ts (startup)

grep -rn "call-panel:" src/main/ src/preload/ shows:
  - ipc-handlers.ts: call-panel:accept, call-panel:decline handlers
  - preload/index.ts: call-panel:accept, call-panel:decline invoke calls
```

Build: `npx electron-vite build` exits 0, no type errors.

## Deviations from Plan

None — plan executed exactly as written.

## Known Stubs

None — all wiring is functional. The call panel renderer (Phase 3 Plan 2) is the next step and will render the actual UI. The scheduler correctly creates `BrowserWindow` instances; the renderer content will be built in 03-02.

## Self-Check: PASSED

Files created:
- [x] `/Users/kchakravarthy/zoom-caller-cc/src/main/scheduler.ts` — FOUND
- [x] `/Users/kchakravarthy/zoom-caller-cc/src/main/call-panel-window.ts` — FOUND
- [x] `/Users/kchakravarthy/zoom-caller-cc/tests/scheduler.test.ts` — FOUND

Commits:
- [x] `40ff1e2` — feat(03-01): scheduler engine, call panel window, and unit tests — FOUND
- [x] `2cbd986` — feat(03-01): wire scheduler into main process and extend IPC/preload — FOUND
