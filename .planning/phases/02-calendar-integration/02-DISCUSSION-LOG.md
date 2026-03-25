# Phase 2: Calendar Integration - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-03-25
**Phase:** 02-calendar-integration
**Areas discussed:** OAuth flow UX, Sync behavior, Multi-account UI

---

## OAuth Flow UX

| Option | Description | Selected |
|--------|-------------|----------|
| System browser | Open default browser for Google login, redirect back to localhost callback | ✓ |
| In-app browser | Show Google login in an Electron BrowserWindow inside the app | |
| You decide | Claude picks the most reliable approach | |

**User's choice:** System browser

| Option | Description | Selected |
|--------|-------------|----------|
| Simple 'Connect Google' button | One button in the menubar popup, minimal UI | ✓ |
| Onboarding flow | First-launch welcome screen explaining what the app does, then connect | |
| You decide | Claude picks the right UX | |

**User's choice:** Simple 'Connect Google' button

| Option | Description | Selected |
|--------|-------------|----------|
| Need to create | No Google Cloud project yet | ✓ |
| Already have it | Google Cloud project exists | |
| Not sure | Haven't checked yet | |

**User's choice:** Need to create

---

## Sync Behavior

| Option | Description | Selected |
|--------|-------------|----------|
| Every 5 minutes | Balanced — catches changes without hitting API limits | ✓ |
| Every 1 minute | Near real-time but uses more quota | |
| Configurable | User sets interval | |
| You decide | Claude picks | |

**User's choice:** Every 5 minutes

| Option | Description | Selected |
|--------|-------------|----------|
| Today only | Just today's remaining meetings | |
| 24 hours | Rest of today + tomorrow morning | ✓ |
| 7 days | Full week ahead | |
| You decide | Claude picks | |

**User's choice:** 24 hours

| Option | Description | Selected |
|--------|-------------|----------|
| Yes | Add refresh/sync button | ✓ |
| No | Auto-sync only | |
| You decide | Claude picks | |

**User's choice:** Yes (manual Sync Now button)

---

## Multi-Account UI

| Option | Description | Selected |
|--------|-------------|----------|
| In menubar popup | Account list in dropdown | |
| In settings window | Separate settings window with Accounts tab | ✓ |
| You decide | Claude picks | |

**User's choice:** Settings window

| Option | Description | Selected |
|--------|-------------|----------|
| Click to remove | Simple remove button | |
| Confirm first | Confirmation dialog before removing | ✓ |
| You decide | Claude picks | |

**User's choice:** Confirm first

---

## Claude's Discretion

- Calendar filtering UI details
- Default behavior for new calendars
- Settings window layout
- Token expiry/revocation error handling
- Google API quota management

## Deferred Ideas

None
