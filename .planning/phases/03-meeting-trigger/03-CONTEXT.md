# Phase 3: Meeting Trigger - Context

**Gathered:** 2026-03-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Build the scheduler that fires at meeting start times and shows a custom floating "incoming call" panel (NOT a macOS notification) with Accept/Decline buttons, a looping ringtone, and one-click Zoom join. Also handle sleep/wake recovery and rescheduled meeting timer updates.

**IMPORTANT SCOPE CHANGE:** The original requirements assumed macOS system notifications (TRIG-01). User explicitly wants a custom phone-call-style floating UI instead — this was originally v2 (UI-01/UI-02) but is now the core Phase 3 deliverable. The call panel UI like Zoom's "X is inviting you to a meeting" popup is the primary product differentiator.

</domain>

<decisions>
## Implementation Decisions

### Call Panel UI
- **D-01:** Custom floating Electron BrowserWindow (always-on-top, frameless) that appears over all other apps — NOT a macOS notification
- **D-02:** The panel must look like Zoom's incoming call popup: centered on screen, shows meeting title, organizer, start time, with Accept (green) and Decline (red) buttons
- **D-03:** Clicking Accept triggers `joinMeeting()` via zoommtg:// deep link and closes the panel
- **D-04:** Clicking Decline dismisses the panel without joining — no snooze (that's Phase 4)
- **D-05:** If two meetings start at the same time, show both call panels simultaneously (separate windows)

### Ringtone
- **D-06:** Play a phone ringtone sound that loops continuously when the call panel appears
- **D-07:** Ringtone auto-stops after 60 seconds and the panel auto-dismisses (like a phone call timing out)
- **D-08:** Ringtone stops immediately when Accept or Decline is clicked

### Sleep/Wake Recovery
- **D-09:** On Mac wake from sleep, recalculate all pending meeting timers from the meeting cache
- **D-10:** If a meeting was missed while sleeping, show the call panel if the meeting started less than 10 minutes ago; skip if older
- **D-11:** Use Electron's `powerMonitor.on('resume')` event to detect wake

### Timer Management
- **D-12:** Scheduler reads from meetingCache in the store and sets timers for each upcoming meeting
- **D-13:** When sync updates meeting times (rescheduled), clear old timers and set new ones based on updated cache
- **D-14:** Timer approach is Claude's discretion (node-schedule vs setTimeout — pick what's most reliable for this use case)

### Claude's Discretion
- Timer implementation approach (node-schedule vs setTimeout)
- Call panel exact dimensions, colors, animation (should feel like Zoom's call popup)
- Ringtone audio file selection (a reasonable phone-ring sound)
- How to bundle the ringtone audio with the Electron app

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Research findings
- `.planning/research/STACK.md` — node-schedule, Electron powerMonitor recommendations
- `.planning/research/ARCHITECTURE.md` — Scheduler engine component, sleep/wake recovery pattern
- `.planning/research/PITFALLS.md` — macOS App Nap breaks timers, sleep/wake timing issues

### Phase 1 & 2 artifacts
- `src/main/deep-link.ts` — `joinMeeting()` function and `Notification` API usage pattern
- `src/main/store.ts` — `meetingCache` array with all meeting data
- `src/main/calendar/sync.ts` — `runSyncAll()` and sync loop that updates meetingCache
- `src/shared/types.ts` — `MeetingCacheEntry` with startTime, title, organizer, zoomMeetingId, zoomPassword
- `src/main/ipc-handlers.ts` — IPC registration pattern, `meetings:updated` event
- `src/preload/index.ts` — contextBridge pattern for new IPC channels

### Project context
- `.planning/PROJECT.md` — Core value: "rings you like a phone call"
- `.planning/REQUIREMENTS.md` — Phase 3 requirements: TRIG-01, TRIG-02, TRIG-03, APP-03

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/main/deep-link.ts` — `joinMeeting(meetingId, password?)` handles zoommtg:// join with Zoom install check
- `src/main/deep-link.ts` — `Notification` import already available as reference for native notifications
- `src/main/store.ts` — `meetingCache` and `syncState` for reading upcoming meetings and sync timing
- `src/main/settings-window.ts` — Pattern for creating separate BrowserWindows (reusable for call panel)
- `electron.vite.config.ts` — Multi-entry renderer config (needs a third entry for call panel)

### Established Patterns
- Separate BrowserWindow per UI surface (menubar popup, settings window — now call panel)
- IPC via `ipcMain.handle` + `contextBridge.exposeInMainWorld` for renderer communication
- `BrowserWindow.getAllWindows().forEach(win => win.webContents.send(...))` for cross-window events

### Integration Points
- Scheduler module → reads `store.get('meetingCache')` for upcoming meetings
- Scheduler module → listens on `store` changes or `meetings:updated` event to reschedule
- Call panel window → IPC to main process for accept/decline actions
- powerMonitor → scheduler recalculation on wake

</code_context>

<specifics>
## Specific Ideas

- The call panel should look and feel like Zoom's native "X is inviting you to a meeting" popup (see reference screenshot from user)
- This is the core product differentiator — not a notification, but an incoming call experience
- The ringtone should feel like a real phone ringing, not a chime or ding

</specifics>

<deferred>
## Deferred Ideas

- Snooze ("ring me again in N minutes") — Phase 4 (TRIG-04)
- Conflict detection (already in a Zoom call) — Phase 4 (TRIG-05)
- Custom ringtone selection — v2

</deferred>

---

*Phase: 03-meeting-trigger*
*Context gathered: 2026-03-25*
