---
phase: 03-meeting-trigger
plan: "02"
subsystem: ui
tags: [react, electron, vite, ringtone, call-panel, ipc]

requires:
  - phase: 03-01
    provides: "scheduler, call-panel-window, IPC handlers for call-panel:accept and call-panel:decline"
  - phase: 02-google-calendar
    provides: "meeting data (CalendarMeeting with zoomMeetingId, title, organizer) from Google Calendar sync"

provides:
  - "Floating dark-themed call panel renderer (React) with Accept/Decline buttons"
  - "Looping WAV ringtone imported as Vite asset"
  - "60-second auto-dismiss timer"
  - "Meeting title and organizer display from URL query params"
  - "electron-vite third renderer entry for call-panel"

affects: [04-distribution, any future phase touching IPC or call-panel renderer]

tech-stack:
  added: []
  patterns:
    - "Vite asset import for audio: import ringtoneUrl from './ringtone.wav' with assets.d.ts type declaration"
    - "eventId/meetingId split: eventId (calendar event ID) for panel lifecycle tracking, meetingId (Zoom ID) for zoommtg:// join"
    - "-webkit-app-region: drag on .call-panel + movable: true on BrowserWindow for draggable frameless window"
    - "body background matches panel background to eliminate white bar in frameless transparent-false window"

key-files:
  created:
    - src/renderer/call-panel/CallPanel.tsx
    - src/renderer/call-panel/CallPanel.css
    - src/renderer/call-panel/main.tsx
    - src/renderer/call-panel/index.html
    - src/renderer/call-panel/ringtone.wav
    - src/renderer/call-panel/assets.d.ts
  modified:
    - electron.vite.config.ts
    - src/main/call-panel-window.ts
    - src/main/ipc-handlers.ts
    - src/preload/index.ts

key-decisions:
  - "eventId/meetingId split: acceptMeeting and declineMeeting IPC calls take eventId (for closePanelForMeeting map lookup) and meetingId (for Zoom join) as separate args"
  - "ringtone.wav imported via Vite asset import (not public/ directory) — ensures correct hashed URL in both dev and prod builds"
  - "Window height increased to 240 and stacking offset to 250 to avoid truncation"
  - "body background #1a1a2e (matches panel) eliminates white bar artifact in frameless BrowserWindow"

patterns-established:
  - "Vite asset import for static audio in renderer: declare module '*.wav' in assets.d.ts, import as default"
  - "IPC signature symmetry: preload, ipc-handlers, and CallPanel.tsx all updated together when arg shapes change"

requirements-completed: [TRIG-01, TRIG-02, TRIG-03]

duration: ~40min (including checkpoint verification and bug fixes)
completed: 2026-03-25
---

# Phase 03 Plan 02: Call Panel Renderer Summary

**Dark-themed incoming-call React panel with looping WAV ringtone, Accept/Decline IPC, 60s auto-dismiss, and draggable frameless window — human-verified end-to-end**

## Performance

- **Duration:** ~40 min (including checkpoint verification and 6 post-checkpoint bug fixes)
- **Started:** 2026-03-25T14:17:15Z
- **Completed:** 2026-03-25T20:12:00Z
- **Tasks:** 2 (1 auto + 1 human-verify)
- **Files modified:** 10

## Accomplishments

- Built complete call panel React renderer: dark navy theme (#1a1a2e), green Accept / red Decline circular buttons with pulse animation, meeting title + organizer + time display
- Integrated looping WAV ringtone as a Vite-bundled asset (imported via `import ringtoneUrl from './ringtone.wav'`) with 60-second auto-dismiss
- Fixed eventId/meetingId split so IPC handlers correctly look up panels by calendar event ID while joining Zoom by meeting ID
- Human-verified: panel appears floating over all windows, draggable, correct info displayed, Accept joins Zoom, Decline dismisses, ringtone plays and stops correctly

## Task Commits

1. **Task 1: Call panel renderer (HTML, React, CSS, ringtone) and vite config** — `0ce4734` (feat)
2. **Post-checkpoint fixes: eventId/meetingId split, ringtone Vite asset, label visibility, draggable window, window size, white bar** — `7224ecb` (fix)

## Files Created/Modified

- `src/renderer/call-panel/CallPanel.tsx` — React call panel component with Accept/Decline handlers, ringtone audio, 60s auto-dismiss, eventId/meetingId split
- `src/renderer/call-panel/CallPanel.css` — Dark theme, pulse animation on Accept button, -webkit-app-region: drag, label styles
- `src/renderer/call-panel/main.tsx` — React root mount entry point
- `src/renderer/call-panel/index.html` — HTML entry with CSP including media-src 'self', body background #1a1a2e
- `src/renderer/call-panel/ringtone.wav` — WAV audio file (moved from public/ringtone.mp3, imported as Vite asset)
- `src/renderer/call-panel/assets.d.ts` — TypeScript declaration for `*.wav` Vite asset imports
- `electron.vite.config.ts` — Added 'call-panel' third renderer entry
- `src/main/call-panel-window.ts` — Added eventId param, height 180->240, stacking offset 190->250, movable: true
- `src/main/ipc-handlers.ts` — IPC handlers updated to accept (eventId, meetingId) separately
- `src/preload/index.ts` — acceptMeeting/declineMeeting signatures updated to pass eventId + meetingId

## Decisions Made

- **eventId/meetingId split:** The original implementation passed `meetingId` (Zoom ID) to `closePanelForMeeting`, but that function uses calendar event ID as the map key. Fixed by passing `eventId` for panel tracking and `meetingId` for Zoom join throughout the IPC chain.
- **Vite asset import for ringtone:** Using `new Audio('./ringtone.mp3')` failed in the built renderer because the public/ directory path doesn't resolve after bundling. Importing as a Vite asset gives the correct hashed URL in both dev and prod.
- **Body background = panel background:** A frameless window with `transparent: false` shows the OS default background between the BrowserWindow edge and the React root div. Setting `body { background: #1a1a2e }` eliminates the white bar artifact.

## Deviations from Plan

### Auto-fixed Issues (applied post-checkpoint with user approval)

**1. [Rule 1 - Bug] Fixed eventId/meetingId IPC argument split**
- **Found during:** Task 2 checkpoint verification
- **Issue:** `closePanelForMeeting(meetingId)` was passing the Zoom meeting ID, but the panel map is keyed by calendar event ID — panels never closed correctly
- **Fix:** Added `eventId` param to call-panel-window.ts URL params; updated IPC handlers, preload, and CallPanel.tsx to pass eventId for close and meetingId for join
- **Files modified:** src/main/call-panel-window.ts, src/main/ipc-handlers.ts, src/preload/index.ts, src/renderer/call-panel/CallPanel.tsx
- **Committed in:** 7224ecb

**2. [Rule 1 - Bug] Fixed ringtone URL resolution via Vite asset import**
- **Found during:** Task 2 checkpoint verification
- **Issue:** `new Audio('./ringtone.mp3')` failed to resolve in the bundled renderer; public/ directory doesn't map to an asset URL in electron-vite
- **Fix:** Moved ringtone.wav to src/renderer/call-panel/, imported via `import ringtoneUrl from './ringtone.wav'`, added assets.d.ts for TypeScript
- **Files modified:** src/renderer/call-panel/CallPanel.tsx, src/renderer/call-panel/assets.d.ts, src/renderer/call-panel/ringtone.wav (moved)
- **Committed in:** 7224ecb

**3. [Rule 1 - Bug] Fixed white bar below panel in frameless window**
- **Found during:** Task 2 checkpoint verification
- **Issue:** BrowserWindow with transparent: false showed OS background color below the React content area
- **Fix:** Set body background #1a1a2e in index.html; changed .call-panel to width: 100% + height: 100vh to fill window
- **Files modified:** src/renderer/call-panel/index.html, src/renderer/call-panel/CallPanel.css
- **Committed in:** 7224ecb

**4. [Rule 2 - Missing UX] Made window draggable**
- **Found during:** Task 2 checkpoint verification
- **Issue:** Frameless floating window couldn't be repositioned by user
- **Fix:** Set `-webkit-app-region: drag` on .call-panel, `movable: true` on BrowserWindow
- **Files modified:** src/renderer/call-panel/CallPanel.css, src/main/call-panel-window.ts
- **Committed in:** 7224ecb

**5. [Rule 1 - Bug] Fixed label visibility (organizer/time text too dark)**
- **Found during:** Task 2 checkpoint verification
- **Issue:** Label color #8e8ea0 was nearly invisible against dark background in practice
- **Fix:** Changed label color to #e0e0e0, increased font-size to 12px, added font-weight: 500
- **Files modified:** src/renderer/call-panel/CallPanel.css
- **Committed in:** 7224ecb

**6. [Rule 1 - Bug] Increased window height and stacking offset**
- **Found during:** Task 2 checkpoint verification
- **Issue:** 180px height truncated button labels; 190px stacking offset caused overlapping panels
- **Fix:** Height 180 -> 240, stacking offset 190 -> 250
- **Files modified:** src/main/call-panel-window.ts
- **Committed in:** 7224ecb

---

**Total deviations:** 6 auto-fixed (5 bugs, 1 missing UX)
**Impact on plan:** All fixes discovered during human verification checkpoint and approved by user. Core plan execution was correct; fixes address real-world display and IPC correctness issues.

## Issues Encountered

- ffmpeg not available for synthetic ringtone generation — used a WAV file, moved to correct location and imported as Vite asset
- electron-vite build correctly bundled the WAV as a hashed asset (ringtone-BAdfzpFD.wav) confirming Vite asset import approach works

## Known Stubs

None. All wiring is functional. The ringtone file contains actual tonal audio content. The renderer correctly reads URL params, plays audio, and invokes IPC handlers.

## User Setup Required

None — no external service configuration required.

## Next Phase Readiness

- Phase 03 complete: scheduler (Plan 01) + call panel renderer (Plan 02) form the full meeting trigger loop
- Phase 04 (distribution) can proceed: electron-vite builds cleanly with 3 renderer entries; all 60 tests pass
- No blockers from this plan

---
*Phase: 03-meeting-trigger*
*Completed: 2026-03-25*
