# Zoom Caller

## What This Is

A macOS desktop app that turns scheduled Zoom meetings into incoming call-style notifications. Instead of manually opening Zoom at meeting time, users receive the native Zoom "X has invited you to a meeting" popup — the same one that appears when someone invites you mid-call — at the exact scheduled time, so they can accept or decline with one click.

## Core Value

Every scheduled Zoom meeting rings you like a phone call at the exact start time, so you never forget to join.

## Requirements

### Validated

- ✓ App runs as a background service (menubar app on macOS) — Phase 1
- ✓ zoommtg:// deep link mechanism validated as join approach — Phase 1
- ✓ Secure OAuth token storage via electron safeStorage — Phase 1
- ✓ Google Calendar OAuth integration with PKCE — Phase 2
- ✓ Incremental calendar sync with per-calendar syncTokens — Phase 2
- ✓ Zoom meeting link extraction from calendar events — Phase 2
- ✓ Multi-account Google Calendar support — Phase 2
- ✓ Per-calendar filtering with settings window — Phase 2

### Active

- [ ] App reads upcoming meetings from user's Google Calendar via Google Calendar API
- [ ] App detects Zoom meeting links in calendar events (meeting URLs, meeting IDs)
- [ ] At the exact scheduled meeting time, app triggers Zoom's native "invite to meeting" popup via Zoom API
- [ ] User can accept or decline the popup using Zoom's existing UI
- [ ] Works for all meetings — both hosted and attended
- [ ] User can configure behavior when already in a Zoom call (still ring vs. skip)
- [ ] Zoom OAuth flow — user authorizes the app to act on their behalf
- [ ] Google OAuth flow — user authorizes calendar read access
- [ ] App runs as a background service (menubar app on macOS)
- [ ] App syncs calendar periodically to pick up new/changed/cancelled meetings
- [ ] Downloadable desktop app that anyone can install

### Out of Scope

- Windows/Linux support — macOS only for v1
- Mobile app — desktop only
- Non-Zoom meeting platforms (Teams, Meet) — Zoom only
- Custom notification UI — relies entirely on Zoom's native invite popup
- Calendar sources other than Google Calendar (Outlook, iCal) — Google only for v1

## Context

- The Zoom "invite to meeting" feature already exists — when someone invites you to an ongoing meeting, Zoom shows a native popup with accept/decline. This app exploits that same API endpoint to trigger the popup for scheduled meetings at their start time.
- Zoom has a REST API and OAuth app ecosystem. The app will need to be registered as a Zoom OAuth app (or Zoom App) to get the permissions needed to send meeting invites.
- Google Calendar API provides read access to events including their descriptions and conferenceData where Zoom links live.
- Target users are professionals who have many back-to-back Zoom meetings and frequently miss or are late to calls because calendar reminders aren't disruptive enough.

## Constraints

- **Zoom API**: Must work within Zoom's API rate limits and OAuth scopes — the "invite to meeting" endpoint must support self-invitation
- **Platform**: macOS only for v1
- **Distribution**: Needs to be a downloadable app — Zoom and Google OAuth apps require review/approval for public distribution
- **Background execution**: Must run reliably as a background process without draining battery

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Use Zoom's native invite popup rather than custom UI | Leverages existing UX users already understand; no need to build notification UI | — Pending |
| Google Calendar as sole schedule source | Most common in target user's company; simplest to start | — Pending |
| macOS first | Developer's primary platform; can validate concept before going cross-platform | — Pending |
| Tech stack | To be determined by research | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-03-25 after Phase 2 completion*
