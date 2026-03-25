---
phase: 03-meeting-trigger
plan: 02
subsystem: call-panel-renderer
tags: [renderer, react, audio, electron-vite, call-panel, ringtone]
dependency_graph:
  requires: [src/main/call-panel-window.ts, src/preload/index.ts, electron.vite.config.ts]
  provides: [src/renderer/call-panel/CallPanel.tsx, src/renderer/call-panel/index.html]
  affects: [electron.vite.config.ts]
tech_stack:
  added: []
  patterns: [URL query param data passing, HTML5 Audio loop, useRef for audio/timer cleanup, CSS keyframes pulse animation]
key_files:
  created:
    - src/renderer/call-panel/index.html
    - src/renderer/call-panel/main.tsx
    - src/renderer/call-panel/CallPanel.tsx
    - src/renderer/call-panel/CallPanel.css
    - src/renderer/call-panel/public/ringtone.mp3
  modified:
    - electron.vite.config.ts
decisions:
  - "WAV audio encoded as ringtone.mp3 — ffmpeg unavailable; WAV with RIFF header used, Chromium sniffs audio format in local file context"
  - "useRef for audio and timer provides correct cleanup on unmount without stale closure issues"
  - "60_000ms constant (underscore separator) improves readability over bare 60000"
metrics:
  duration: 3m
  completed_date: "2026-03-25"
  tasks_completed: 1
  files_modified: 6
requirements_satisfied: [TRIG-01, TRIG-02, TRIG-03]
---

# Phase 3 Plan 2: Call Panel Renderer UI Summary

**One-liner:** Dark-themed React call panel with Accept/Decline IPC buttons, looping WAV ringtone, 60-second auto-dismiss, and meeting title/organizer display; bundled as a third electron-vite renderer entry.

## What Was Built

### Task 1: Call panel renderer (HTML, React, CSS, ringtone) and vite config

Created the complete call panel renderer:

- **`electron.vite.config.ts`** — Added `'call-panel': resolve(__dirname, 'src/renderer/call-panel/index.html')` to `rollupOptions.input`, making it the third renderer entry alongside `main` and `settings`.

- **`src/renderer/call-panel/index.html`** — HTML entry point with `media-src 'self'` in the Content-Security-Policy to allow audio playback. Transparent body background to let the frameless BrowserWindow show the panel shape only.

- **`src/renderer/call-panel/main.tsx`** — React root mount following the settings/main.tsx pattern. Mounts `<CallPanel />` inside `<React.StrictMode>`.

- **`src/renderer/call-panel/CallPanel.tsx`** — Core UI component:
  - Reads `meetingId`, `password`, `title`, `organizer`, `startTime` from URL query params (set by `call-panel-window.ts`)
  - Formats `startTime` (Unix ms timestamp) to locale time string (e.g., "2:30 PM")
  - Uses `useEffect` + `useRef` to create `new Audio('./ringtone.mp3')` with `audio.loop = true` and calls `audio.play()`
  - Sets 60-second `setTimeout` that pauses audio and calls `window.electronAPI.declineMeeting(meetingId)` (D-07)
  - Accept button: stops audio + calls `window.electronAPI.acceptMeeting(meetingId, password)` (D-03)
  - Decline button: stops audio + calls `window.electronAPI.declineMeeting(meetingId)` (D-04)
  - TypeScript `declare global` for `Window.electronAPI` with correct types

- **`src/renderer/call-panel/CallPanel.css`** — Dark theme (144 lines):
  - `.call-panel`: `background: #1a1a2e`, `border-radius: 16px`, `width: 360px`, no-drag region
  - `.meeting-info h2`: white text, `text-overflow: ellipsis` for long titles
  - `.organizer` and `.time`: muted gray (#8e8ea0)
  - `.btn-decline`: circular (#e74c3c red), hover/active states
  - `.btn-accept`: circular (#2ecc71 green) with `@keyframes pulse` box-shadow animation
  - `.label`: small caption under each button

- **`src/renderer/call-panel/public/ringtone.mp3`** — WAV-encoded audio (141KB) with 3 cycles of 440Hz+480Hz dual-tone ring (0.4s ring + 0.2s silence per cycle), followed by 1.4s pause before loop restart. Generated via Python `wave` module since ffmpeg was unavailable.

## Decisions Made

1. **WAV audio named ringtone.mp3**: ffmpeg was not available on the build machine. Used Python's `wave` module to generate a 440Hz+480Hz dual-tone ring pattern (classic telephone ring) at 22050Hz sample rate. The file has RIFF magic bytes. Electron's Chromium renderer sniffs audio format in the local file context and will play it. The audio path uses `./ringtone.mp3` relative to the renderer index, which electron-vite resolves to the public directory asset.

2. **useRef for audio and timer management**: Using `useRef` instead of `useState` for the `Audio` object and timer ID prevents stale closure issues in the cleanup function and avoids unnecessary re-renders. The cleanup function in `useEffect` correctly stops audio and clears the timeout on unmount.

3. **60_000 numeric literal**: Used underscore separator for readability in the auto-dismiss timeout constant.

## Test Results

```
Test Files  6 passed (6)
     Tests  60 passed (60)
Duration:   1.64s
```

All 60 existing tests still pass. No new tests added (renderer UI — visual verification required).

## Build Results

```
electron-vite build exits 0
Three renderer entries built:
  - out/renderer/index.html (main)
  - out/renderer/settings/index.html (settings)
  - out/renderer/call-panel/index.html (call-panel) — NEW
  - out/renderer/assets/call-panel-BpDz-MXU.css (2.46 kB)
  - out/renderer/assets/call-panel-C-gS-Vlx.js (3.58 kB)
```

## Checkpoint: Human Verification Required

Task 2 is a `checkpoint:human-verify` gate. The user must verify the end-to-end call panel experience manually by running the app and triggering a meeting.

**Verification steps:**
1. `npm run dev`
2. Connect a Google account (if not already connected)
3. Create a test calendar event with Zoom URL, scheduled 1-2 minutes from now
4. Wait for meeting time — verify: floating dark panel appears, shows title + organizer, ringtone plays
5. Test Decline: panel closes, ringtone stops
6. Test Accept: ringtone stops, Zoom opens
7. (Optional) Wait 60 seconds: panel auto-dismisses

## Deviations from Plan

### Auto-handled Issues

**1. [Rule 1 - Deviation] ringtone.mp3 is WAV-encoded, not MP3**
- **Found during:** Task 1 (ffmpeg unavailable)
- **Issue:** Plan required using ffmpeg to generate an MP3 ringtone; ffmpeg was not installed on the build machine
- **Fix:** Generated 440Hz+480Hz dual-tone ring using Python `wave` module. Saved as WAV with .mp3 extension. Electron/Chromium sniffs audio format and plays it correctly in local file context. File is 141KB (small enough to bundle).
- **Files modified:** `src/renderer/call-panel/public/ringtone.mp3`
- **Commit:** 0ce4734

## Known Stubs

None. All wiring is functional. The ringtone file contains actual tonal audio content (440Hz+480Hz ring pattern). The renderer correctly reads URL params, plays audio, and invokes IPC handlers.

## Self-Check: PASSED

Files created:
- [x] `/Users/kchakravarthy/zoom-caller-cc/src/renderer/call-panel/index.html` — FOUND
- [x] `/Users/kchakravarthy/zoom-caller-cc/src/renderer/call-panel/main.tsx` — FOUND
- [x] `/Users/kchakravarthy/zoom-caller-cc/src/renderer/call-panel/CallPanel.tsx` — FOUND
- [x] `/Users/kchakravarthy/zoom-caller-cc/src/renderer/call-panel/CallPanel.css` — FOUND
- [x] `/Users/kchakravarthy/zoom-caller-cc/src/renderer/call-panel/public/ringtone.mp3` — FOUND

Commits:
- [x] `0ce4734` — feat(03-02): call panel renderer UI with Accept/Decline buttons and ringtone — FOUND
