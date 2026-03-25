# Feature Research

**Domain:** macOS desktop app — Zoom meeting auto-caller via calendar sync
**Researched:** 2026-03-25
**Confidence:** MEDIUM (core features HIGH; Zoom API popup triggering LOW — see critical caveat below)

---

## Critical Research Caveat: The Core Mechanism Is Unconfirmed

The PROJECT.md premise is that the app will "trigger Zoom's native invite popup via Zoom API." Research found **no publicly documented Zoom REST API endpoint that causes the native incoming-call popup to ring on another user's Zoom desktop client.**

Multiple Zoom developer forum threads (2021–2024) confirm developers have asked for exactly this. Zoom's official responses: "we do not have an endpoint that will allow you to programmatically 'ring' a registrant" and "we do not have Webhooks or APIs for this feature."

**What does exist:**
- `zoommtg://zoom.us/join?confno=MEETINGID&pwd=PASS` — URL scheme that opens Zoom and joins a meeting directly (no popup, just auto-joins)
- In-meeting controls `participant.invite` (via Meeting SDK, not REST) — invites another participant *already in the meeting* to use a Zoom App
- Chat message API — can send a Zoom chat message that triggers a desktop notification (but it's a chat notification, not an incoming-call popup)
- Native Zoom reminder — Zoom's own built-in reminder popup (user-configured, 5 min before) which the user triggers themselves

**Implication:** The `zoommtg://` deep link approach (launching Zoom and auto-joining) may be the actual viable path, rather than triggering a native "someone is calling you" popup. This distinction matters for the UX design of the notification — the app would show its own macOS notification, then on user click, fire the `zoommtg://` deep link. This delivers the core value (one-click join at meeting time) via a different technical path.

This must be investigated before roadmap phase 1. See PITFALLS.md for details.

---

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Google Calendar sync | App is useless without reading the schedule | MEDIUM | Use incremental sync with syncToken (not constant polling). Google Calendar API supports push notifications (webhooks) to avoid polling. Quota: 1M queries/day for most operations. |
| Zoom meeting link extraction from calendar events | Must identify which events are Zoom meetings | LOW | Zoom links appear in: event description, event location field, `conferenceData.entryPoints[].uri`. Parse `zoom.us/j/MEETINGID`, `zoom.us/my/VANITY`, `zoomgov.com/j/MEETINGID`. Also extract `pwd=` param. |
| At-time trigger — ring/alert at meeting start | The entire core value of the product | MEDIUM | Given API limitations, most likely via macOS `UserNotifications` framework + `zoommtg://` deep link on click. Custom popup (NSPanel) is an alternative to system notifications. |
| One-click join | Users expect to accept with a single action | LOW | `zoommtg://` URL scheme handles this. On click: open the URL, Zoom client launches (if not open) and joins. |
| Background operation as menu bar app | Users expect it to run silently without a dock icon | MEDIUM | macOS `LSUIElement = YES` in Info.plist. Menu bar icon via `NSStatusBar`. Must handle app launch at login. |
| Launch at login | Background tools are expected to start with the system | LOW | macOS `SMAppService.mainApp.register()` (macOS 13+) or legacy `LaunchAgent` plist. |
| Google OAuth | Required to access Google Calendar | MEDIUM | Standard OAuth 2.0 + PKCE. Scopes: `calendar.readonly`. Refresh token persistence. |
| Zoom OAuth (if API used) | Required if calling Zoom API endpoints | MEDIUM | If app only uses `zoommtg://` deep links, Zoom OAuth may not be required at all — this simplifies the auth story significantly. |
| Respect cancelled/updated meetings | Stale data causes false rings or missed rings | MEDIUM | Incremental sync with syncToken picks up deletions and changes. Re-sync on calendar change webhook. |
| Configurable advance notice | Users want to know a meeting is coming before it starts | LOW | Simple: fire notification N minutes before start time. Common values: 1, 2, 5 minutes. |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valued.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Phone-call-style notification UX (not a banner) | Competitors (MeetingBar, Dato, Fantastical) show banners. A full-screen or floating "incoming call" style macOS panel would be genuinely novel. | HIGH | Requires custom `NSPanel` or `NSWindow` with `NSWindowLevel.floating`. Cannot use standard `UserNotifications` for this — needs custom UI. |
| Conflict handling — configurable "already in Zoom" behavior | Unique to this product's use case (back-to-back meetings). Skip ring vs. ring anyway vs. ring with different sound. | MEDIUM | Detect active Zoom process + check if in a meeting via Zoom's local state or window title scraping. |
| Snooze: "Ring me again in N minutes" | Reduces anxiety for users who are in the middle of something and need 2 more minutes | LOW | Simple timer restart. Values: 1, 2, 5 min. |
| Per-calendar filtering (ring only for work calendar, not personal) | Multi-calendar users don't want personal events to trigger | LOW | Google Calendar API returns `calendarId`. Simple include/exclude list in settings. |
| Event keyword filtering (ring only if title contains "Zoom", skip "Lunch", "OOO") | Power user feature to avoid false rings from non-Zoom events that happen to contain Zoom links | LOW | Simple string matching on event title. |
| Quiet hours / Do Not Disturb mode | Don't ring on weekends or after 6pm | LOW | Check current time against configured window before firing notification. Also check macOS Focus status via `DND` or `NEHotspotHelper` (or simply skip and let macOS suppress notifications if DND is enabled). |
| Multi-calendar support (personal + work Google accounts) | Many professionals have 2+ Google accounts | MEDIUM | Requires multiple OAuth token sets. UI to add/remove accounts. |
| Meeting preview in notification | Show meeting title, next attendee or organizer name in the notification | LOW | Data already available from calendar event. Reduces "which meeting is this?" anxiety. |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Custom notification UI that replaces Zoom's popup entirely | Users want a "phone call" feel | Enormous scope creep. Building reliable fullscreen notification that works in all macOS Focus modes, over other windows, and doesn't interfere with screen sharing is a significant engineering effort. | Ship with macOS system notification first. Add custom floating panel as a v1.x differentiator after validating core loop. |
| Outlook / iCal / Office 365 calendar support | Many enterprise users use Outlook | Each calendar source is a significant integration (different OAuth, different event format, different sync patterns). Doubles the scope and maintenance. | Ship Google-only. Add Outlook after Google is stable. |
| Automatic meeting join (no confirmation click) | "I just want it to join for me" | Users will be auto-joined into wrong meetings, at wrong times, with camera/mic on unexpectedly. High complaint surface area. | Always require one click. Make the click as fast as possible. |
| Meeting recording or transcription | Some users want auto-notes | Completely different product. Requires Zoom recording permissions, storage, AI summarization. | Not this product. |
| Sending calendar invites / creating Zoom meetings | Natural extension | Out of scope for v1. This is Fantastical/Zoom Scheduler territory. | |
| Windows / Linux support | Broader audience | macOS-specific APIs (`NSStatusBar`, `zoommtg://` behavior, `SMAppService`, `UserNotifications`) differ on Windows. Two separate codebases in practice. | macOS v1, then evaluate. |
| Notification sounds beyond system default | "Make it sound like a phone" | Custom audio requires `AVFoundation`, App Sandbox audio entitlements, and user-facing sound selection UI. Adds complexity for marginal value. | Use system sound (`NSSound.beep()` or `UserNotification` default) for v1. |
| Teams / Google Meet / Webex support | Logical extension | Each platform has different URL schemes, different API limitations. Scope creep. `zoommtg://` is well-documented. Others vary. | Zoom-only for v1. |

---

## Feature Dependencies

```
[Google Calendar OAuth]
    └──required by──> [Calendar Sync]
                          └──required by──> [Zoom Link Extraction]
                                               └──required by──> [At-Time Trigger]
                                                                     └──required by──> [One-Click Join]

[At-Time Trigger]
    └──enhanced by──> [Advance Notice Config]
    └──enhanced by──> [Snooze]
    └──enhanced by──> [Conflict Handling]
    └──enhanced by──> [Quiet Hours]

[Calendar Sync]
    └──enhanced by──> [Per-Calendar Filtering]
    └──enhanced by──> [Event Keyword Filtering]
    └──enhanced by──> [Multi-Calendar Support]

[Menu Bar App]
    └──required by──> [Launch at Login]

[Zoom OAuth]
    └──only required if──> [Zoom REST API used]
    └──NOT required if──> [zoommtg:// deep link approach used]
```

### Dependency Notes

- **Calendar Sync requires Google Calendar OAuth:** No OAuth = no calendar access. OAuth must be phase 1.
- **One-Click Join requires Zoom Link Extraction:** Can't join a meeting you haven't parsed a join URL for.
- **At-Time Trigger is the core loop:** Everything else either feeds it (calendar sync, URL extraction) or enriches it (snooze, quiet hours, conflict handling).
- **Zoom OAuth dependency is conditional:** If the implementation uses `zoommtg://` deep links only (no REST API calls to Zoom), the Zoom OAuth flow is unnecessary — which dramatically simplifies distribution and the auth UX. This is a key architectural decision. If the native popup approach turns out to be feasible via Zoom API, Zoom OAuth becomes required.
- **Conflict handling requires process inspection:** Detecting "currently in a Zoom call" requires checking running processes or Zoom window state — this is macOS-specific and has no API; it's a local heuristic.

---

## MVP Definition

### Launch With (v1)

Minimum viable product — what's needed to validate the concept.

- [ ] Google Calendar OAuth + read calendar events — without this nothing works
- [ ] Incremental calendar sync (poll every 5 minutes OR use push webhook) — keep meeting list fresh
- [ ] Zoom meeting link extraction from event description/location — identify which events are Zoom
- [ ] At-time notification (macOS `UserNotifications`) at meeting start — the core ring
- [ ] One-click join via `zoommtg://` deep link — the core accept action
- [ ] Menu bar app with launch at login — background service behavior
- [ ] Basic settings: advance notice timing (0, 1, 2, 5 minutes), enable/disable per calendar
- [ ] Handle cancelled/updated meetings (re-sync removes stale scheduled rings)

### Add After Validation (v1.x)

Features to add once core is working and users confirm value.

- [ ] Snooze ("remind me in 2 min") — add when users report they need more time to wrap up
- [ ] Conflict handling (skip ring if already in Zoom) — add when back-to-back meeting users report duplicate notifications as annoying
- [ ] Quiet hours / scheduled silence window — add when users report weekend/evening false rings
- [ ] Event keyword filtering — add when users report noise from non-Zoom calendar events
- [ ] Custom floating panel notification (phone-call style) — add if system notification feels too passive

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] Multi-account Google Calendar support — defer; adds auth complexity, validate single-account first
- [ ] Outlook / Office 365 calendar source — defer; different OAuth, different sync API
- [ ] Zoom OAuth + REST API integration — defer unless the `zoommtg://` approach proves insufficient
- [ ] Per-meeting custom behavior (snooze length, sound) — defer; too granular for MVP
- [ ] Meeting history log (what was joined, missed) — defer; analytics feature

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Google Calendar OAuth | HIGH | MEDIUM | P1 |
| Calendar sync (incremental) | HIGH | MEDIUM | P1 |
| Zoom link extraction | HIGH | LOW | P1 |
| At-time notification | HIGH | LOW | P1 |
| One-click join (zoommtg://) | HIGH | LOW | P1 |
| Menu bar + launch at login | HIGH | MEDIUM | P1 |
| Advance notice config | MEDIUM | LOW | P1 |
| Handle cancelled meetings | HIGH | LOW | P1 |
| Snooze | MEDIUM | LOW | P2 |
| Conflict handling (already in Zoom) | MEDIUM | MEDIUM | P2 |
| Quiet hours | MEDIUM | LOW | P2 |
| Event keyword filtering | MEDIUM | LOW | P2 |
| Custom floating panel notification | HIGH | HIGH | P2 |
| Multi-account calendar | MEDIUM | HIGH | P3 |
| Outlook support | MEDIUM | HIGH | P3 |
| Zoom OAuth / REST API | LOW* | HIGH | P3 |

*Low value if `zoommtg://` covers the join use case entirely

**Priority key:**
- P1: Must have for launch
- P2: Should have, add when possible
- P3: Nice to have, future consideration

---

## Competitor Feature Analysis

| Feature | MeetingBar (open source) | Dato (menubar app) | Fantastical | Our Approach |
|---------|--------------------------|-------------------|-------------|--------------|
| Calendar integration | All macOS calendars (Google, Exchange, iCloud, Yahoo) | All macOS calendars | All macOS calendars | Google Calendar API directly (not via macOS Calendar) |
| Meeting link detection | 50+ services auto-detected | Yes, click to join | 30+ services | Zoom-only, directly parsed |
| Notification style | macOS notification banner | Notification banner | Notification banner | macOS notification (v1), custom panel (v1.x) |
| Auto-join behavior | Click to join from menu | Click to join | Click to join | Click notification to join instantly |
| Zoom-specific popup trigger | No | No | No | Goal (via `zoommtg://`) |
| Snooze | No | No | No | Differentiator |
| Already-in-meeting handling | No | No | No | Differentiator |
| Quiet hours | No | No | Via Focus | v1.x |
| Calendar management | Read-only | Read-only | Full (create/edit events) | Read-only |
| Price | Free / open source | $7 one-time | $5/month subscription | TBD |
| Zoom-first design | No (multi-platform) | No (multi-platform) | No (multi-platform) | Yes — Zoom-only, phone-call UX |

**Competitive gap:** No existing tool treats Zoom meetings as incoming phone calls. All competitors show banners and require the user to navigate to the notification. The phone-call frame (ring → accept/decline) is the unique angle.

---

## Sources

- [Zoom Developer Forum: Ring up Zoom Client when registering participants](https://devforum.zoom.us/t/ring-up-zoom-client-when-registering-participants-in-meetings/87249) — confirmed no API for ringing
- [Zoom Developer Forum: Push notification for calling/invite a user](https://devforum.zoom.us/t/push-notification-mobile-desktop-for-calling-invite-a-user/6737) — confirmed no webhook/API for this
- [Zoom Developer Forum: Invite Meeting API](https://devforum.zoom.us/t/invite-meeting-api/102696) — discusses available endpoints
- [Zoom Apps: Inviting Participants](https://developers.zoom.us/docs/zoom-apps/guides/invite-participants/) — in-meeting SDK, not REST
- [Google Calendar API: Synchronize resources efficiently](https://developers.google.com/workspace/calendar/api/guides/sync) — incremental sync with syncToken
- [Google Calendar API: Quotas](https://developers.google.com/workspace/calendar/api/guides/quota) — rate limits
- [MeetingBar GitHub](https://github.com/leits/MeetingBar) — competitor feature baseline, open source
- [Dato — Sindre Sorhus](https://sindresorhus.com/dato) — competitor feature baseline
- [Zoom URL scheme documentation (community)](https://devforum.zoom.us/t/zoom-url-scheme-query/50832) — `zoommtg://zoom.us/join?confno=MEETINGID&pwd=PASS`
- [regex101: Detect zoom meeting links](https://regex101.com/library/zWR4lJ) — URL parsing patterns

---
*Feature research for: Zoom Caller — macOS meeting auto-caller desktop app*
*Researched: 2026-03-25*
