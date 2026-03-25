# Phase 1: Foundation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-03-25
**Phase:** 01-foundation
**Areas discussed:** Spike validation, Menubar design, Signing & distribution, Data persistence

---

## Spike Validation

| Option | Description | Selected |
|--------|-------------|----------|
| Browser prompt is OK | Acceptable if it opens Zoom even with a 'Open Zoom?' dialog | ✓ |
| Must be seamless | If there's a browser prompt, pivot to a different approach | |
| You decide | Claude evaluates during the spike and picks the best path | |

**User's choice:** Browser prompt is OK
**Notes:** User is pragmatic about the join UX — a browser confirmation dialog is acceptable.

| Option | Description | Selected |
|--------|-------------|----------|
| Show error notification | Tell the user Zoom needs to be installed | ✓ |
| Open download page | Redirect to zoom.us/download | |
| You decide | Claude picks the most helpful behavior | |

**User's choice:** Show error notification
**Notes:** Simple error notification preferred over redirect.

---

## Menubar Design

| Option | Description | Selected |
|--------|-------------|----------|
| Upcoming meetings | List of next few meetings with times and join buttons | ✓ |
| Sync status | Last synced time, connected accounts indicator | ✓ |
| Settings access | Link to open settings/preferences window | ✓ |
| Quit option | Option to quit the app from the menu | ✓ |

**User's choice:** All options selected (upcoming meetings, sync status, settings access, quit)
**Notes:** Full-featured menubar dropdown.

| Option | Description | Selected |
|--------|-------------|----------|
| Simple phone icon | Minimal phone/call icon in the menubar | |
| Zoom-style icon | Something visually connected to Zoom's brand | ✓ |
| You decide | Claude picks an appropriate icon style | |

**User's choice:** Zoom-style icon

---

## Signing & Distribution

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, I have one | Ready to sign and notarize | |
| No, need to set up | Will need to create one before distribution | |
| Skip signing for now | Develop unsigned, add signing later | ✓ |

**User's choice:** Skip signing for now
**Notes:** No Apple Developer account currently — defer notarization.

| Option | Description | Selected |
|--------|-------------|----------|
| Right-click > Open | Manual bypass for testing | |
| Disable Gatekeeper | Turn off Gatekeeper system-wide during development | ✓ |
| You decide | Claude picks the simplest dev workflow | |

**User's choice:** Disable Gatekeeper

| Option | Description | Selected |
|--------|-------------|----------|
| .dmg installer | Full installer experience even without signing | |
| .app bundle only | Simpler — just the app, no installer packaging yet | |
| You decide | Claude picks what makes sense for this stage | ✓ |

**User's choice:** You decide (Claude's discretion)

---

## Data Persistence

| Option | Description | Selected |
|--------|-------------|----------|
| App settings | Quiet hours, conflict behavior, calendar filters — JSON config file | ✓ |
| Meeting cache | Cached calendar events/meetings for offline access and fast startup | ✓ |
| Sync state | Google Calendar syncToken so incremental sync resumes correctly | ✓ |
| You decide | Claude determines what's needed based on implementation | |

**User's choice:** App settings, Meeting cache, Sync state

| Option | Description | Selected |
|--------|-------------|----------|
| SQLite database | Structured storage, good for meetings and settings | |
| JSON files | Simple flat files in app data directory | |
| You decide | Claude picks based on data complexity | ✓ |

**User's choice:** You decide (Claude's discretion)

---

## Claude's Discretion

- Non-secret data storage format (SQLite vs JSON)
- .dmg vs .app bundle packaging for Phase 1
- Exact menubar dropdown layout and styling
- Spike test harness design

## Deferred Ideas

- Code signing and notarization — deferred until Apple Developer account is set up
- Custom floating call panel UI — v2 feature
