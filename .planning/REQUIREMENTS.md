# Requirements: Zoom Caller

**Defined:** 2026-03-25
**Core Value:** Every scheduled Zoom meeting rings you like a phone call at the exact start time, so you never forget to join.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Calendar Integration

- [x] **CAL-01**: User can authorize Google Calendar read access via OAuth PKCE flow
- [x] **CAL-02**: App syncs calendar events incrementally using Google Calendar syncToken
- [x] **CAL-03**: App detects Zoom meeting links in event description, location, and conferenceData fields
- [x] **CAL-04**: App extracts meeting ID and password from Zoom URLs (zoom.us/j/, zoom.us/my/, zoomgov.com/j/)
- [x] **CAL-05**: App reflects cancelled or updated meetings within one sync cycle
- [x] **CAL-06**: User can choose which Google Calendars trigger meeting rings (per-calendar filtering)
- [x] **CAL-07**: User can connect multiple Google accounts and sync calendars from each

### Meeting Trigger

- [x] **TRIG-01**: App shows a macOS notification at the exact scheduled meeting start time
- [x] **TRIG-02**: User can join the meeting with one click on the notification via zoommtg:// deep link
- [x] **TRIG-03**: Notification displays meeting title and organizer name
- [ ] **TRIG-04**: User can snooze a notification and be re-notified after a configurable delay (1, 2, 5 minutes)
- [ ] **TRIG-05**: User can configure behavior when already in a Zoom call (still ring, skip, or snooze)

### macOS App

- [x] **APP-01**: App runs as a menubar background app with no dock icon
- [x] **APP-02**: App launches automatically at macOS login
- [x] **APP-03**: App recalculates pending meeting timers after macOS wake from sleep
- [ ] **APP-04**: User can configure quiet hours during which no notifications are shown
- [x] **APP-05**: App stores OAuth tokens securely using Electron safeStorage (macOS Keychain)

### Infrastructure

- [x] **INFRA-01**: Technical spike validates zoommtg:// deep link behavior (auto-join, Zoom not running, already in call)
- [x] **INFRA-02**: App is code-signed and notarized for macOS distribution
- [x] **INFRA-03**: App is packaged as a downloadable .dmg installer

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Custom Notification UI

- **UI-01**: Phone-call-style floating panel notification (custom NSPanel instead of system notification)
- **UI-02**: Accept/decline buttons in the floating panel matching Zoom's native incoming call UX
- **UI-03**: Custom notification sound (phone ring tone)

### Additional Calendar Sources

- **CSRC-01**: Outlook/Office 365 calendar integration
- **CSRC-02**: Apple Calendar (iCal) integration

### Additional Platforms

- **PLAT-01**: Windows support
- **PLAT-02**: Linux support

### Advanced Features

- **ADV-01**: Event keyword filtering (ring only if title matches pattern)
- **ADV-02**: Configurable advance notice (ring N minutes before meeting)
- **ADV-03**: Meeting analytics (how many meetings joined on time vs late)

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Automatic meeting join (no confirmation) | Users would be auto-joined into wrong meetings with camera/mic on unexpectedly |
| Meeting recording or transcription | Completely different product requiring Zoom recording permissions and AI summarization |
| Creating Zoom meetings or sending calendar invites | Scheduler territory, not this product's purpose |
| Teams / Google Meet / Webex support | Each platform has different URL schemes and API limitations; Zoom only for v1 |
| Custom notification sounds | Requires AVFoundation, sandbox entitlements, sound selection UI for marginal value |
| Zoom OAuth (v1) | Research shows zoommtg:// deep links don't require Zoom API auth; validate in spike |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CAL-01 | Phase 2 | Complete |
| CAL-02 | Phase 2 | Complete |
| CAL-03 | Phase 2 | Complete |
| CAL-04 | Phase 2 | Complete |
| CAL-05 | Phase 2 | Complete |
| CAL-06 | Phase 2 | Complete |
| CAL-07 | Phase 2 | Complete |
| TRIG-01 | Phase 3 | Complete |
| TRIG-02 | Phase 3 | Complete |
| TRIG-03 | Phase 3 | Complete |
| TRIG-04 | Phase 4 | Pending |
| TRIG-05 | Phase 4 | Pending |
| APP-01 | Phase 1 | Complete |
| APP-02 | Phase 1 | Complete |
| APP-03 | Phase 3 | Complete |
| APP-04 | Phase 4 | Pending |
| APP-05 | Phase 1 | Complete |
| INFRA-01 | Phase 1 | Complete |
| INFRA-02 | Phase 1 | Complete |
| INFRA-03 | Phase 1 | Complete |

**Coverage:**
- v1 requirements: 20 total
- Mapped to phases: 20
- Unmapped: 0

---
*Requirements defined: 2026-03-25*
*Last updated: 2026-03-25 after roadmap creation*
