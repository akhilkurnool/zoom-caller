# Roadmap: Zoom Caller

## Overview

Four phases deliver a macOS menubar app that rings you like a phone call when a Zoom meeting starts. Phase 1 validates the core technical mechanism and establishes the distribution pipeline. Phase 2 builds the Google Calendar data pipeline. Phase 3 closes the core product loop: calendar data flows into a scheduler that fires notifications with one-click join. Phase 4 polishes the user experience with snooze, conflict detection, quiet hours, and a settings UI.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation** - Electron scaffold, notarization pipeline, and zoommtg:// spike validate the entire approach (completed 2026-03-25)
- [x] **Phase 2: Calendar Integration** - Google OAuth, incremental sync, and Zoom link extraction feed the meeting queue (completed 2026-03-25)
- [x] **Phase 3: Meeting Trigger** - Scheduler fires custom floating call panel at meeting time with one-click zoommtg:// join (completed 2026-03-25)
- [ ] **Phase 4: UX Polish** - Snooze, conflict detection, quiet hours, settings UI, and distribution packaging

## Phase Details

### Phase 1: Foundation
**Goal**: A menubar app skeleton with validated zoommtg:// join mechanism and secure token storage, ready for calendar integration (signing/notarization deferred per D-07/D-09)
**Depends on**: Nothing (first phase)
**Requirements**: INFRA-01, INFRA-02, INFRA-03, APP-01, APP-02, APP-05
**Success Criteria** (what must be TRUE):
  1. A signed and notarized .dmg installs on a fresh Mac without any Gatekeeper warning
  2. The installed app appears as a menubar icon with no dock icon and no visible window
  3. The app launches automatically after macOS login without any user action
  4. Clicking a zoommtg:// deep link (manually constructed) opens Zoom and joins a meeting with one click
  5. OAuth tokens written via electron.safeStorage persist across app restarts and are unreadable without the app
**Plans:** 2/2 plans complete
Plans:
- [x] 01-01-PLAN.md — Scaffold Electron project and build menubar app skeleton with tray, dock hiding, login item
- [x] 01-02-PLAN.md — Core modules (safeStorage, deep link, store, IPC) with tests and zoommtg:// spike validation

### Phase 2: Calendar Integration
**Goal**: Users can connect their Google Calendar and the app maintains a live, accurate queue of upcoming Zoom meetings
**Depends on**: Phase 1
**Requirements**: CAL-01, CAL-02, CAL-03, CAL-04, CAL-05, CAL-06, CAL-07
**Success Criteria** (what must be TRUE):
  1. User can authorize Google Calendar access via OAuth and the token survives app restart (no re-auth required)
  2. After authorization, the app populates an internal meeting queue from real calendar events within one sync cycle
  3. A calendar event containing a Zoom URL in its description, location, or conferenceData is recognized as a Zoom meeting
  4. A meeting that is cancelled or rescheduled in Google Calendar is reflected in the app's queue within one sync cycle (5 minutes)
  5. User can disable specific calendars so events from those calendars do not trigger rings
**Plans:** 3/3 plans complete
Plans:
- [x] 02-01-PLAN.md — Install dependencies, extend types, and implement Zoom URL extractor with TDD
- [x] 02-02-PLAN.md — Google OAuth PKCE flow, GCal client, and calendar sync engine
- [x] 02-03-PLAN.md — Settings window, account/calendar management UI, and menubar popup update
**UI hint**: yes

### Phase 3: Meeting Trigger
**Goal**: The app rings the user at the exact scheduled meeting start time via a custom floating call panel and they can join Zoom with one click
**Depends on**: Phase 2
**Requirements**: TRIG-01, TRIG-02, TRIG-03, APP-03
**Success Criteria** (what must be TRUE):
  1. At the scheduled meeting start time, a custom floating call panel appears showing the meeting title and organizer name
  2. Clicking Accept on the call panel opens Zoom and joins the correct meeting via zoommtg:// without any further user action
  3. If the Mac sleeps through a meeting start time and wakes afterward, the scheduler correctly handles the missed trigger (no false ring, no crash)
  4. A meeting rescheduled between sync cycles fires at the new time, not the old one
**Plans:** 2/2 plans complete
Plans:
- [x] 03-01-PLAN.md — Scheduler engine, call panel BrowserWindow, sleep/wake recovery, IPC wiring
- [x] 03-02-PLAN.md — Call panel renderer UI (React), ringtone audio, electron-vite config, end-to-end verification
**UI hint**: yes

### Phase 4: UX Polish
**Goal**: Users can configure how the app behaves and the experience feels complete enough to share with others
**Depends on**: Phase 3
**Requirements**: TRIG-04, TRIG-05, APP-04
**Success Criteria** (what must be TRUE):
  1. User can snooze a notification and receive a follow-up ring after 1, 2, or 5 minutes (configurable)
  2. User can configure what happens when they are already in a Zoom call — ring anyway, skip, or snooze
  3. User can set quiet hours during which no meeting notifications appear
**Plans**: TBD
**UI hint**: yes

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 2/2 | Complete   | 2026-03-25 |
| 2. Calendar Integration | 3/3 | Complete   | 2026-03-25 |
| 3. Meeting Trigger | 2/2 | Complete   | 2026-03-25 |
| 4. UX Polish | 0/? | Not started | - |
