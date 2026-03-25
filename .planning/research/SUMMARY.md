# Project Research Summary

**Project:** Zoom Caller — macOS meeting auto-caller desktop app
**Domain:** macOS menubar/background app with Google Calendar sync and Zoom meeting auto-join
**Researched:** 2026-03-25
**Confidence:** MEDIUM

## Executive Summary

This project is a macOS menubar app that monitors a user's Google Calendar and triggers a join prompt at meeting start time. The core premise in the original brief — triggering Zoom's native "incoming call" popup via API — is **not achievable via Zoom's REST API**. All four research files converge on this finding: the `participant.invite` in-meeting controls endpoint requires a meeting to already be active, and Zoom staff have explicitly confirmed there is no API to programmatically ring a user's Zoom desktop client. The recommended pivot is the `zoommtg://` deep link approach: the app shows a native macOS notification at meeting time, and on user click, fires the deep link to launch Zoom and auto-join. This delivers the core value (one-click join at the right moment) without any Zoom REST API dependency — which also eliminates Zoom OAuth entirely from the MVP scope.

The recommended stack is Electron + TypeScript + React (Vite), with `googleapis` for calendar access, `node-schedule` for meeting timer management, and `electron.safeStorage` for secure token storage. This is a well-documented pattern for macOS menubar apps with OAuth integrations. The architecture isolates all business logic in the Electron main process, with the renderer serving only as a stateless UI — this is essential because timers and API calls must survive the menubar popup being closed or hidden. The critical non-obvious complexity is sleep/wake handling: macOS suspends Node.js timers during system sleep, so the app must recalculate all pending meetings on every wake event using Electron's `powerMonitor`.

Distribution carries two hard dependencies that must be set up in Phase 1, not post-launch: Apple Developer ID signing + notarization (macOS Sequoia removed the Control-click Gatekeeper bypass, making unsigned apps completely uninstallable), and Google OAuth consent screen in "Production" status (apps left in "Testing" mode have refresh tokens that silently expire after 7 days). Both are process/account setup tasks, not code tasks, but they gate all external testing and distribution.

---

## Key Findings

### Recommended Stack

The stack is Electron 35.x (LTS-adjacent) as the desktop shell, TypeScript 5.x throughout, React 18.x + Vite for the settings/onboarding UI window, and Node.js 22.x (bundled by Electron — no separate install). Electron is the right call over Tauri here: Tauri has documented macOS universal binary code-signing issues in 2025, requires Rust knowledge, and has a much smaller community. Swift/SwiftUI native is the right answer for a polished long-term commercial product but the wrong answer for an MVP from a web-background team.

The `googleapis` library (171.x) handles Google Calendar OAuth token refresh automatically and provides typed responses — use it rather than raw fetch. `node-schedule` handles arbitrary ISO datetime scheduling (unlike node-cron which requires cron patterns). `electron.safeStorage` encrypts tokens with macOS Keychain under the hood and replaces the deprecated `node-keytar`. `electron-builder` is the correct build/distribution tool (1.1M weekly downloads vs electron-forge's 2K, broader macOS notarization tooling).

**Core technologies:**
- **Electron 35.x**: Desktop app shell — tray, OS notifications, main+renderer process model — only mature option for macOS menubar apps with Node.js access
- **TypeScript 5.x**: All code — type safety critical for async-heavy OAuth token shapes and scheduling state
- **React 18.x + Vite**: Settings/onboarding UI — standard Electron UI pairing in 2025
- **googleapis 171.x**: Google Calendar API client — handles OAuth token refresh, typed event responses, incremental sync
- **node-schedule 2.x**: Meeting timer scheduling — arbitrary ISO datetime scheduling, runs in main process
- **electron.safeStorage**: Token encryption — backed by macOS Keychain, replaces deprecated node-keytar
- **electron-builder**: Package, sign, notarize, distribute .dmg — most mature macOS distribution tooling

### Expected Features

The feature research is clear: the MVP is Google Calendar-only, deep-link join-only (no Zoom REST API), and Zoom-only for meeting services. The competitive gap is that no existing tool (MeetingBar, Dato, Fantastical) treats Zoom meetings as incoming phone calls — all competitors show banner notifications and require navigation. The phone-call frame (ring at meeting time → one-click accept) is the unique angle.

**Must have (table stakes for v1):**
- Google Calendar OAuth + read calendar events — the entire app depends on this
- Incremental calendar sync with `syncToken` (poll every 5 minutes) — keep meeting list fresh
- Zoom meeting link extraction from event description, location, conferenceData — identify which events are Zoom
- At-time macOS notification via `UserNotifications` — the core "ring"
- One-click join via `zoommtg://` deep link — the core "accept" action
- Menu bar app with `LSUIElement = YES`, launch at login — background service behavior
- Handle cancelled/updated meetings — stale data = false rings or missed rings
- Configurable advance notice (0, 1, 2, 5 minutes before start)

**Should have (competitive differentiators, v1.x):**
- Snooze ("remind me in 2 min") — no competitor has this
- Conflict handling (skip ring if already in active Zoom call) — no competitor has this
- Quiet hours / Do Not Disturb window — no competitor has this
- Per-calendar filtering (work vs personal) — power user feature, low effort
- Event keyword filtering (skip events without Zoom links in title) — noise reduction
- Custom floating panel notification (phone-call style) — the genuine UX differentiator, but HIGH complexity; ship system notification first

**Defer (v2+):**
- Multi-account Google Calendar support — adds auth complexity, validate single-account first
- Outlook / Office 365 calendar — different OAuth, doubles scope and maintenance
- Zoom OAuth + REST API integration — unnecessary if `zoommtg://` covers the join use case
- Per-meeting custom behavior (individual snooze length, sound) — too granular for MVP
- Windows/Linux support — macOS-specific APIs differ in practice; evaluate after macOS v1

**Hard anti-features (never build for v1):**
- Automatic meeting join with no confirmation click — users will be joined to wrong meetings with camera/mic on
- Meeting recording or transcription — completely different product
- Sending calendar invites or creating Zoom meetings — out of scope, Fantastical territory

### Architecture Approach

All business logic runs in the Electron main process. The renderer process is stateless UI only — it communicates via Electron IPC through a `contextBridge` preload. This is non-negotiable: timers and API calls in the renderer are silently lost when the menubar popup closes. The architecture separates concerns into four main process subsystems: Calendar Sync Service (polls Google Calendar, emits change events), Meeting Queue (in-memory + SQLite persistence, deduplicates, tracks state), Scheduler Engine (holds per-meeting `node-schedule` jobs, subscribes to queue events), and OAuth Manager (centralized token storage via `safeStorage`). The Scheduler Engine does not poll the database — it subscribes to Meeting Queue events and only rebuilds timers for changed meetings, preventing race conditions during sync rebuilds.

**Major components:**
1. **OAuth Manager** — encrypts/decrypts tokens via `electron.safeStorage`; handles Google + Zoom token refresh transparently; single source of truth for credentials
2. **Calendar Sync Service** — polls Google Calendar with `syncToken` every 5 min; handles `410 Gone` by doing a full resync; emits `meeting:changed` / `meeting:cancelled` events
3. **Meeting Queue (+ SQLite)** — deduplicates meetings; persists state across restarts; owns state machine (pending / triggered / completed); emits change events to Scheduler
4. **Scheduler Engine** — one `node-schedule` job per upcoming meeting; listens to queue events; recalculates on sleep/wake via `powerMonitor.on('resume')`; fires macOS notification + deep link at trigger time
5. **Tray UI (renderer)** — menubar popup showing upcoming meetings; settings/OAuth window; all commands go via IPC to main process

### Critical Pitfalls

1. **`participant.invite` requires a live, active meeting** — The Zoom in-meeting controls API does not work on scheduled-but-not-started meetings. The recommended pivot (and the approach this project should adopt) is `zoommtg://` deep links. This is confirmed feasible and is arguably better UX since it works for attendees, not just hosts. Validate in Phase 1 spike; if deep links are the chosen approach, this pitfall is neutralized early.

2. **macOS App Nap and sleep/wake kills timer precision** — Node.js timers are suspended during system sleep. A Mac sleeping through a meeting time means the ring never fires. Required fix: subscribe to `powerMonitor.on('resume')` and recalculate all pending meeting timers against `Date.now()` on every wake. Must be implemented in Phase 1/2, not patched later.

3. **Google OAuth refresh tokens expire in 7 days in "Testing" mode** — Apps left on Google's "Testing" publishing status have refresh tokens that silently expire after 7 days. Users see the app "stop working" with no visible error. Move to "Production" status before any external tester. This requires a privacy policy URL, domain verification, and Google review — start this process in Phase 2 alongside Google Calendar integration, not post-launch.

4. **macOS notarization required for distribution (Gatekeeper hard-blocks since Sequoia)** — macOS Sequoia removed the Control-click bypass for unnotarized apps. External testers on fresh Macs cannot open the app at all without notarization. Requires Apple Developer ID certificate ($99/year) and `xcrun notarytool` in the build pipeline. Set up in Phase 1 infrastructure alongside the project scaffold.

5. **Zoom private/beta app caps at 100 users** — Without a Zoom Marketplace listing, the OAuth app is capped at 100 authorized users and cannot be publicly marketed. If Zoom OAuth is used (for any feature), start the Marketplace submission process as a parallel track during development, treating review timeline as an external dependency. For the `zoommtg://`-only approach, Zoom OAuth is not required at all — this pitfall is sidestepped entirely.

6. **Google Calendar push notification channels expire after 7 days with no auto-renewal** — If using Google Calendar push webhooks (rather than pure polling), the watch channel must be renewed before expiry. Store the expiration timestamp and schedule renewal 24 hours in advance. Implement polling as a fallback for when push fails.

7. **Zoom granular scopes migration (March 2024)** — Classic Zoom OAuth scope syntax (`meeting:write`) is deprecated. Any tutorial or example from before mid-2024 uses the wrong format. Only use the granular scopes documentation. (Moot if Zoom OAuth is not used in the MVP.)

---

## Implications for Roadmap

Based on combined research, a four-phase structure is recommended. The dependency chain is clear: infrastructure and auth must precede API integration, which must precede scheduling, which must precede UX polish. Two of the eight pitfalls are pure setup tasks that must happen in Phase 1 regardless of feature work.

### Phase 1: Foundation and Infrastructure Spike

**Rationale:** Two hard pre-conditions must be established before any feature work: (1) Apple Developer ID + notarization setup — without this, no external testing is possible; (2) technical spike to validate the `zoommtg://` deep link approach as the core mechanism and explicitly close out the Zoom REST API question. These are not features but they gate everything downstream. Also establishes the Electron + TypeScript + Vite project scaffold and SQLite persistence layer.

**Delivers:** Distributable (notarized) skeleton app with menubar icon; validated `zoommtg://` join mechanism via prototype; SQLite schema for Meeting Queue; confirmed decision on Zoom OAuth yes/no.

**Addresses:** Launch at login (menu bar + `SMAppService`), project structure per ARCHITECTURE.md

**Avoids:** Gatekeeper distribution blocker (notarization), Zoom REST API dead end (spike), Zoom granular scopes error (only adopt if Zoom OAuth decided necessary), Zoom private app user cap (decide distribution strategy early)

**Research flag:** Needs spike research on `zoommtg://` behavior across Zoom client versions and macOS versions (does it prompt for confirmation? does it work if Zoom is not open?). Standard Electron scaffold patterns are well-documented — skip research-phase for that.

### Phase 2: Google Calendar Integration and OAuth

**Rationale:** Google Calendar OAuth + incremental sync is the data pipeline that feeds everything. The Meeting Queue and Scheduler Engine need real meeting data to be testable. This phase also includes the Google OAuth production status submission — which has a multi-day external review timeline and must start as early as possible.

**Delivers:** Working Google OAuth flow (PKCE, `safeStorage` token storage), incremental calendar sync with `syncToken`, Zoom meeting link extraction from event descriptions/conferenceData, Meeting Queue populated from real calendar data, Google OAuth consent screen in "Production" submission (process started).

**Uses:** `googleapis` (OAuth2Client + `calendar.events.list`), `electron.safeStorage`, `electron-store`, SQLite Meeting Queue, `pkce-challenge`

**Implements:** OAuth Manager, Calendar Sync Service, Meeting Queue, calendar event parser

**Avoids:** Google refresh token 7-day expiry (production status submission), Google Calendar push channel expiry (implement hybrid polling + push with renewal), full re-read anti-pattern (use `syncToken`)

**Research flag:** Standard patterns (well-documented by Google official docs). Skip research-phase for this phase.

### Phase 3: Scheduler Engine and Meeting Trigger

**Rationale:** With real calendar data flowing into the Meeting Queue, the Scheduler Engine can be built and tested against real meetings. This phase is where the core product loop closes: calendar data → scheduled notification → deep link join. Sleep/wake handling is the critical reliability requirement and must be built here, not retrofitted.

**Delivers:** Per-meeting `node-schedule` jobs firing macOS `UserNotifications` at the right time; `zoommtg://` deep link launched on notification click; sleep/wake recovery via `powerMonitor.on('resume')`; cancelled/rescheduled meeting handling (cancel old timer, schedule new one); configurable advance notice (N minutes before start).

**Uses:** `node-schedule`, Electron `Notification` API, `shell.openExternal()`, Electron `powerMonitor`

**Implements:** Scheduler Engine, sleep-handler, Meeting Queue state machine (pending → triggered → completed)

**Avoids:** App Nap timer drift (powerMonitor wake handler), timer rebuild race condition (diff-based scheduler, not full rebuild on sync), renderer timer anti-pattern (all timers in main process)

**Research flag:** Sleep/wake reliability testing requires physical testing on a MacBook (not CI). Plan for manual QA time in this phase. Standard Electron `powerMonitor` patterns are documented.

### Phase 4: UX Polish and Distribution Prep

**Rationale:** Once the core loop works, add the features that make the product feel polished and differentiated from competitors. This phase also includes the end-to-end distribution validation on a fresh Mac.

**Delivers:** Menubar popup showing upcoming meetings; settings UI (OAuth setup, advance notice config, per-calendar enable/disable); snooze functionality; quiet hours; event keyword filtering; conflict detection (already in Zoom); Gatekeeper-clean .dmg distribution via `electron-builder`; launch at login verified.

**Uses:** React + Vite renderer, Electron IPC, `menubar` npm package, `electron-builder` + `@electron/notarize`

**Implements:** Tray UI, settings window, IPC handlers, snooze timer, quiet hours check

**Avoids:** UX pitfall of no sync-failure indication (add menubar icon state change on error), cancelled event ring (verify Google `status: "cancelled"` handling), no pre-ring warning (show notification before auto-join)

**Research flag:** Custom floating panel notification (phone-call style) is a v1.x differentiator with HIGH complexity — flag for separate research-phase if it moves into scope. Standard menubar + settings patterns are well-documented (skip research for those).

### Phase Ordering Rationale

- Phase 1 before everything: notarization and the `zoommtg://` spike are hard gates — no external testing possible without notarization, no implementation confidence without the spike
- Phase 2 before Phase 3: the Scheduler Engine needs real Meeting Queue data; building it against mock data creates integration risk
- Phase 3 before Phase 4: UX polish on top of a working core loop is always safer than polishing before the loop is closed
- Zoom OAuth intentionally excluded from all phases: the `zoommtg://` approach eliminates the need for Zoom API access entirely in the MVP, removing the Zoom Marketplace review dependency, the 100-user cap, and the enterprise OAuth block pitfall simultaneously

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 1 (spike):** `zoommtg://` URL scheme behavior — does it work when Zoom is not running? Does it prompt for confirmation? Does behavior differ across Zoom client versions? Needs explicit testing or research before committing to this as the sole join mechanism.
- **Phase 4 (custom panel, if in scope):** Custom floating `NSPanel` notification over other windows — needs research on macOS Focus mode interaction, screen sharing compatibility, and entitlements for floating window level in a notarized app.

Phases with standard patterns (skip research-phase):
- **Phase 1 (Electron scaffold):** Well-documented `npm create electron-vite@latest` pattern; no research needed
- **Phase 2 (Google Calendar OAuth):** Official Google docs are excellent; `googleapis` library handles complexity; no research needed
- **Phase 2 (incremental sync):** `syncToken` pattern fully documented in Google Calendar guides
- **Phase 3 (Electron powerMonitor):** Well-documented Electron API; no research needed
- **Phase 4 (electron-builder + notarization):** Standard tooling with official docs; no research needed

---

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Core technology choices verified against official docs and real-world case studies. Electron vs Tauri decision backed by Nov 2025 engineering post with concrete macOS code-signing evidence. |
| Features | HIGH | Competitor analysis (MeetingBar open source, Dato) gives concrete baseline. Feature dependency chain is clear. MVP scope is well-defined. Anti-features are explicitly documented. |
| Architecture | MEDIUM | Component separation and data flow patterns are HIGH confidence (standard Electron patterns). The `participant.invite` flow in the original architecture diagram is LOW confidence and should be treated as already superseded by the `zoommtg://` approach. |
| Pitfalls | HIGH | Most pitfalls are verified with official sources (Google OAuth 7-day expiry, Zoom user limits, macOS Sequoia Gatekeeper). App Nap behavior is confirmed by Apple's own energy efficiency docs. |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address

- **`zoommtg://` edge cases:** Does the deep link work when Zoom.app is not installed? What happens if the meeting ID is invalid? What does the user experience look like if they're already in a different Zoom meeting? Validate in Phase 1 spike.
- **Google OAuth "Production" review timeline:** Google's review for sensitive scopes (even `calendar.readonly` on new apps) can take days to weeks. The roadmap should treat this as an external dependency with a conservative estimate, not a same-sprint task.
- **Zoom Marketplace path (if Zoom OAuth ever needed):** Marketplace review requires OWASP testing and a Technical Design Document. If the product ever needs Zoom OAuth (e.g., for a future feature), the review timeline must be planned as a multi-week external process. For now, the `zoommtg://` approach sidesteps this entirely.
- **Apple Developer account:** The $99/year Apple Developer Program membership is a prerequisite for notarization. If this account doesn't exist, it must be created before Phase 1 distribution testing can occur.

---

## Sources

### Primary (HIGH confidence)
- Google Calendar API official docs — OAuth 2.0 flow, incremental sync, push notifications, quota limits
- Electron official docs — safeStorage, powerMonitor, IPC, code signing, notarization
- googleapis npm 171.x official registry — version compatibility
- Apple developer docs — NSWorkspace didWakeNotification, App Nap energy efficiency, macOS Sequoia Gatekeeper changes
- electron-store GitHub (Sindre Sorhus) — Electron 30+ requirement

### Secondary (MEDIUM confidence)
- Zoom Developer Forum (Zoom staff responses) — confirmed no API for ringing Zoom client; `participant.invite` requires live meeting; `zoommtg://` URL scheme behavior
- DoltHub engineering post (Nov 2025) — Electron vs Tauri macOS universal binary code-signing real-world evidence
- Zoom Marketplace documentation — app review process, user limits for private/beta apps, granular scopes migration
- Google OAuth support article — Testing vs Production mode refresh token behavior
- MeetingBar GitHub (open source) — competitor feature baseline

### Tertiary (LOW confidence)
- Zoom developer forum threads (2021–2024) on `participant.invite` — behavior when meeting is not yet started; verified by forum consensus but not by official Zoom API documentation explicitly documenting the error codes
- `zoommtg://` deep link cross-version behavior — documented in community forum; not in official Zoom developer docs

---

*Research completed: 2026-03-25*
*Ready for roadmap: yes*
