# Phase 3: Meeting Trigger - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-03-25
**Phase:** 03-meeting-trigger
**Areas discussed:** Notification design (call panel), Sleep/wake handling, Timer management

---

## Notification Design → Call Panel UI

**CRITICAL PIVOT:** User explicitly rejected macOS system notifications. The entire purpose of the project is a phone-call-like incoming call UI, not a banner notification. This was originally v2 scope (UI-01/UI-02) but is now the core Phase 3 deliverable.

User provided reference screenshot: Zoom's native "X is inviting you to a meeting" popup with Accept/Decline buttons.

| Option | Description | Selected |
|--------|-------------|----------|
| Floating over all apps | Always-on-top window like a real phone call | ✓ |
| Regular window | Normal window that can go behind other apps | |
| You decide | | |

**User's choice:** Floating over all apps

| Option | Description | Selected |
|--------|-------------|----------|
| Yes, phone ringtone | Looping ringtone until accepted/declined | ✓ |
| Yes, single chime | Short alert once | |
| No sound | Visual only | |

**User's choice:** Phone ringtone (looping)

| Option | Description | Selected |
|--------|-------------|----------|
| Dismiss only | Just close panel | ✓ |
| Dismiss + snooze | Close + optional remind later | |
| You decide | | |

**User's choice:** Dismiss only (snooze is Phase 4)

| Option | Description | Selected |
|--------|-------------|----------|
| Stop after 30 seconds | | |
| Stop after 60 seconds | Ring for 1 min then auto-dismiss | ✓ |
| Keep ringing | | |
| You decide | | |

**User's choice:** Stop after 60 seconds

---

## Sleep/Wake Handling

| Option | Description | Selected |
|--------|-------------|----------|
| Ring if within 10 min | Show call panel if meeting started <10 min ago | ✓ |
| Ring if within 5 min | Only very recent | |
| Always ring | Any missed meeting | |
| You decide | | |

**User's choice:** Ring if within 10 minutes

---

## Timer Management

| Option | Description | Selected |
|--------|-------------|----------|
| Show both sequentially | One after another | |
| Show both at once | Two call panels simultaneously | ✓ |
| You decide | | |

**User's choice:** Show both at once

---

## Claude's Discretion

- Timer implementation (node-schedule vs setTimeout)
- Call panel dimensions, colors, animation
- Ringtone audio file
- Audio bundling approach

## Deferred Ideas

- Snooze — Phase 4
- Conflict detection — Phase 4
- Custom ringtone selection — v2
