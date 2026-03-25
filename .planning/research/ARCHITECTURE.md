# Architecture Research

**Domain:** macOS desktop background-service app with calendar polling + Zoom API integration
**Researched:** 2026-03-25
**Confidence:** MEDIUM — Core patterns are HIGH confidence; Zoom API invite mechanism is MEDIUM (confirmed to work but key constraint discovered); push notification architecture is MEDIUM (requires server relay for desktop apps)

## Critical Pre-Architecture Finding: Zoom API Constraint

**The `participant.invite` endpoint only works on meetings that are ALREADY IN PROGRESS.**

The `PATCH /live_meetings/{meetingId}/events` endpoint with `method: "participant.invite"` is an in-meeting control. The meeting must have been started by the host and be actively running before this endpoint can be called. It cannot be used to invite a user into a scheduled-but-not-yet-started meeting.

This fundamentally shapes the architecture: the app cannot simply fire the Zoom API at meeting start time. It must also trigger the host to start the meeting, or detect that the meeting has already started, before sending the invite.

**Implication for self-invite flow:**
1. App detects meeting start time approaching
2. App calls Zoom API to start meeting as host (or user must be host)
3. Once meeting is live, app calls `participant.invite` to ring the user's own Zoom client
4. User's Zoom desktop app displays the native incoming-call popup
5. User accepts — joins the meeting

If the user is an attendee (not host), the app cannot start the meeting for them. This is a feasibility blocker for non-hosted meetings that needs phase-specific research before implementation.

---

## Standard Architecture

### System Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                       macOS Process Space                         │
│                                                                   │
│  ┌────────────────────────────────────────────────────────────┐  │
│  │                    Main Process (Node.js / Electron)        │  │
│  │                                                             │  │
│  │  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐  │  │
│  │  │  Scheduler   │  │ Calendar     │  │  Zoom API        │  │  │
│  │  │  Engine      │  │ Sync Service │  │  Client          │  │  │
│  │  │  (node-cron  │  │              │  │                  │  │  │
│  │  │  + timers)   │  │  polls GCal  │  │  /live_meetings  │  │  │
│  │  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘  │  │
│  │         │                 │                    │            │  │
│  │  ┌──────▼─────────────────▼────────────────────▼─────────┐  │  │
│  │  │              Meeting Queue (in-memory + SQLite)        │  │  │
│  │  └──────────────────────────────┬────────────────────────┘  │  │
│  │                                 │                            │  │
│  │  ┌──────────────────────────────▼────────────────────────┐  │  │
│  │  │                    OAuth Manager                       │  │  │
│  │  │     (Google tokens + Zoom tokens + Keychain storage)  │  │  │
│  │  └──────────────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────────────┘  │
│                              │                                    │
│  ┌───────────────────────────▼────────────────────────────────┐  │
│  │              Renderer Process (Tray / Settings UI)          │  │
│  │       (HTML/CSS/JS — menubar popup, settings window)        │  │
│  └────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
                    │                          │
         ┌──────────▼──────────┐   ┌──────────▼──────────┐
         │  Google Calendar    │   │    Zoom REST API     │
         │  API (OAuth 2.0)    │   │  (OAuth 2.0 user)   │
         │  events.list()      │   │  /live_meetings/     │
         │  or push channel    │   │  {id}/events         │
         └─────────────────────┘   └─────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Communicates With |
|-----------|---------------|-------------------|
| Scheduler Engine | Maintains in-memory timers for each upcoming meeting; fires meeting trigger at T-0; reschedules after calendar sync | Meeting Queue, Zoom API Client |
| Calendar Sync Service | Polls Google Calendar API on interval; detects new/changed/cancelled events; updates Meeting Queue | Google Calendar API, OAuth Manager, Meeting Queue |
| Meeting Queue | Source of truth for upcoming meetings; deduplicates; tracks meeting state (pending / triggered / completed) | Scheduler Engine, Calendar Sync Service, SQLite |
| Zoom API Client | Wraps `PATCH /live_meetings/{id}/events`; handles meeting start if needed; sends `participant.invite` | OAuth Manager, Scheduler Engine |
| OAuth Manager | Stores/retrieves tokens via Electron safeStorage (backed by macOS Keychain); handles refresh; surfaces auth errors | Zoom API Client, Calendar Sync Service, Renderer (for auth flows) |
| Tray / UI | System tray icon; menubar popup showing upcoming meetings; settings window for OAuth flows, preferences | Main Process via IPC |
| SQLite Store | Persists meeting queue across restarts; stores user preferences; prevents duplicate triggers after app crash | Meeting Queue, OAuth Manager |

---

## Recommended Project Structure

```
src/
├── main/                    # Electron main process (Node.js)
│   ├── index.ts             # App entry, Electron lifecycle, tray setup
│   ├── scheduler/
│   │   ├── engine.ts        # Timer management, meeting trigger logic
│   │   └── sleep-handler.ts # NSWorkspace wake/sleep event handling
│   ├── calendar/
│   │   ├── sync.ts          # Google Calendar polling loop
│   │   ├── parser.ts        # Extract Zoom meeting IDs from event descriptions
│   │   └── gcal-client.ts   # Typed wrapper around googleapis
│   ├── zoom/
│   │   ├── api-client.ts    # PATCH /live_meetings/{id}/events wrapper
│   │   └── meeting-starter.ts  # Logic to start meeting if not yet live
│   ├── auth/
│   │   ├── oauth-manager.ts # Token storage via Electron safeStorage
│   │   ├── google-oauth.ts  # Google OAuth 2.0 flow (PKCE for desktop)
│   │   └── zoom-oauth.ts    # Zoom OAuth 2.0 flow
│   ├── store/
│   │   ├── db.ts            # SQLite via better-sqlite3
│   │   └── meeting-queue.ts # Meeting CRUD, state transitions
│   └── ipc/
│       └── handlers.ts      # IPC bridge — main ↔ renderer
├── renderer/                # Electron renderer process (web UI)
│   ├── tray-popup/          # Menubar popup UI
│   └── settings/            # OAuth setup, preferences window
├── shared/
│   └── types.ts             # Shared TypeScript types (Meeting, Token, etc.)
└── preload.ts               # Electron contextBridge for safe IPC
```

### Structure Rationale

- **main/scheduler/**: Isolated so it can be tested without UI; owns all timer state
- **main/calendar/ vs main/zoom/**: Separate because Google and Zoom have different auth, different rate limits, and different failure modes
- **main/auth/**: Centralized token management prevents token state scattered across modules
- **main/store/**: Persistence layer isolated so it can be swapped; protects against lost timers on crash
- **renderer/**: Electron renderer is UI-only; all business logic stays in main process — avoids state split across processes

---

## Architectural Patterns

### Pattern 1: Scheduler-Queue Separation

**What:** The Scheduler Engine does not poll the database. Instead, the Calendar Sync Service updates the Meeting Queue, which notifies the Scheduler Engine of changes. The Scheduler Engine only holds in-memory timers derived from Queue state.

**When to use:** Any time you have a background process that needs to survive database writes without losing scheduled work.

**Trade-offs:** Slightly more complexity at startup (must reload queue into memory); but prevents the Scheduler from doing expensive DB reads on a hot path.

**Example:**
```typescript
// meeting-queue.ts
class MeetingQueue extends EventEmitter {
  upsert(meeting: Meeting) {
    db.upsert(meeting);
    this.emit('meeting:changed', meeting);
  }
  cancel(meetingId: string) {
    db.delete(meetingId);
    this.emit('meeting:cancelled', meetingId);
  }
}

// engine.ts
queue.on('meeting:changed', (meeting) => {
  clearExisting(meeting.id);
  scheduleTimer(meeting);
});
queue.on('meeting:cancelled', (id) => clearExisting(id));
```

### Pattern 2: Dual-Token OAuth Manager

**What:** One OAuth Manager owns both Google and Zoom tokens. It uses Electron's `safeStorage` API (backed by macOS Keychain on macOS) to encrypt tokens at rest. Expiry is checked before every API call; refresh happens transparently.

**When to use:** Any desktop app with multiple OAuth integrations.

**Trade-offs:** Single module owns a lot; but centralizing prevents scattered token state and ensures consistent refresh logic.

**Example:**
```typescript
// oauth-manager.ts
async function getZoomToken(): Promise<string> {
  const stored = loadEncrypted('zoom_tokens');
  if (isExpired(stored.accessToken)) {
    const refreshed = await refreshZoomToken(stored.refreshToken);
    saveEncrypted('zoom_tokens', refreshed);
    return refreshed.accessToken;
  }
  return stored.accessToken;
}
```

**Token storage:** `electron.safeStorage.encryptString(token)` → stored as encrypted Buffer in SQLite. On macOS this uses the system Keychain under the hood. Preferred over `keytar` (unmaintained since Dec 2022).

### Pattern 3: Graceful Sleep/Wake Recovery

**What:** macOS suspends Node.js timers when the system sleeps. On wake, expired timers do not fire retroactively. The app must recalculate the current time relative to all pending meetings on every wake event.

**When to use:** Any macOS background app that schedules future work.

**Trade-offs:** Required — without this, meetings will be silently missed when Mac sleeps through a meeting time.

**Example:**
```typescript
// sleep-handler.ts — uses Electron's powerMonitor
import { powerMonitor } from 'electron';

powerMonitor.on('resume', () => {
  const now = Date.now();
  for (const meeting of queue.getUpcoming()) {
    if (meeting.startTime < now) {
      // missed while sleeping
      handleMissedMeeting(meeting);
    } else {
      // reschedule — original setTimeout may have been suspended
      reschedule(meeting);
    }
  }
});
```

### Pattern 4: Main-Process-Only Business Logic

**What:** All scheduling, API calls, OAuth management, and database access run in the Electron main process. The renderer process only renders UI and sends commands via IPC.

**When to use:** Electron apps where background tasks must run even when UI is hidden (which is always the case for menubar apps).

**Trade-offs:** Requires IPC boilerplate; but prevents the renderer from holding critical state that would be lost when the window closes.

---

## Data Flow

### Primary Flow: Calendar Event → Zoom Invite

```
[Google Calendar API]
    ↓ (poll every 5 min via events.list with syncToken)
[Calendar Sync Service]
    ↓ (parse Zoom meeting ID from description/conferenceData)
[Meeting Queue] ←→ [SQLite]
    ↓ (emit 'meeting:changed')
[Scheduler Engine]
    ↓ (setTimeout to T-0, or T+30s to allow host start)
--- at meeting time ---
[Zoom Meeting Starter] → PATCH /users/me/meetings/{id}/status (start)
    ↓ (wait for meeting to be live ~2-5s)
[Zoom API Client] → PATCH /live_meetings/{meetingId}/events
    body: { method: "participant.invite", params: { contacts: [{ email: user }] } }
    ↓
[Zoom Desktop Client] — native ring popup appears for user
```

### OAuth Flow: First-Time Setup

```
[Tray UI — "Connect Google"]
    ↓ (IPC: 'auth:google:start')
[Main Process — google-oauth.ts]
    ↓ (open system browser with OAuth URL, PKCE)
[Local HTTP server on localhost:PORT listens for callback]
    ↓ (exchange code for tokens)
[OAuth Manager] → safeStorage.encryptString(tokens) → SQLite
    ↓ (IPC: 'auth:google:complete')
[Tray UI — shows "Connected"]
```

### Sleep Recovery Flow

```
[macOS wake event]
    ↓ (powerMonitor 'resume')
[sleep-handler.ts]
    ↓ (compare queue startTimes against Date.now())
    ├── startTime < now - 2min → mark as missed, skip
    ├── startTime between now-2min and now → trigger immediately
    └── startTime > now → reschedule setTimeout with remaining ms
```

### Calendar Sync State Machine

```
[Sync running]
    ↓ (every 5 minutes — node-cron)
[events.list with syncToken]
    ├── 410 Gone (token expired) → full resync, reset syncToken
    ├── 200 with nextSyncToken → update stored token, process deltas
    └── error → backoff, retry, surface in UI after 3 failures
```

---

## Component Boundaries

### What Talks to What

| Caller | Callee | Interface | Notes |
|--------|--------|-----------|-------|
| Calendar Sync | Google Calendar API | HTTPS REST, googleapis Node client | Only read scope needed |
| Calendar Sync | Meeting Queue | EventEmitter / direct method calls | In-process |
| Scheduler Engine | Zoom API Client | Direct method call | In-process |
| Scheduler Engine | Meeting Queue | EventEmitter subscription | In-process |
| Zoom API Client | Zoom REST API | HTTPS REST | Requires meeting to be live |
| OAuth Manager | SQLite | better-sqlite3 | Sync API; encrypted blobs |
| Renderer | Main Process | Electron IPC (contextBridge) | Never let renderer call APIs directly |
| Main Process | macOS | Electron powerMonitor, shell, Notification | Platform APIs |

### Explicit Isolation Rules

1. The renderer process NEVER holds tokens — always requests them from main via IPC
2. The Zoom API Client does NOT know about Google Calendar — only receives meeting IDs
3. The Scheduler Engine does NOT parse calendar events — only consumes Meeting objects from the Queue
4. The OAuth Manager does NOT know about scheduling or calendar sync — it is a pure credential store

---

## Suggested Build Order

Dependencies between components drive this order:

1. **SQLite store + Meeting Queue model** — everything else depends on persistent state
2. **OAuth Manager** (with safeStorage) — needed before any API calls
3. **Google OAuth flow + Calendar Sync Service** — proves data can flow in
4. **Calendar event parser** (extract Zoom IDs) — bridges calendar and Zoom worlds
5. **Zoom OAuth flow** — needed before Zoom API calls
6. **Zoom API Client** — test `participant.invite` in isolation with a live meeting
7. **Scheduler Engine** (timers + sleep recovery) — wires calendar data to Zoom trigger
8. **Tray UI + IPC** — wraps everything in macOS-native shell
9. **Launch at login** — final polish

**Critical path:** Items 1–6 are the technical unknowns. Items 7–9 are standard Electron patterns.

---

## Anti-Patterns

### Anti-Pattern 1: Timers in Renderer Process

**What people do:** Schedule `setTimeout` in the renderer/webview because it is simpler to wire to UI state.

**Why it is wrong:** When the menubar popup closes (BrowserWindow hidden), the renderer process may be suspended or garbage collected. Timers are silently lost. Meetings will be missed.

**Do this instead:** All timers live in the main process. Renderer is stateless UI.

### Anti-Pattern 2: Polling on Short Intervals Without syncToken

**What people do:** Call `events.list` with a 1-minute interval and fetch all events every time.

**Why it is wrong:** Google Calendar API has a 1 million requests/day quota per project. Fetching all events repeatedly hits quota fast and is slow.

**Do this instead:** Use `syncToken` from the previous response. Only changed events are returned. Reduce poll to 5–15 minutes. Supplement with Google Calendar push notifications if near-real-time sync is needed.

### Anti-Pattern 3: Storing Raw Tokens in SQLite Plaintext

**What people do:** Store `access_token` and `refresh_token` as plaintext strings in a SQLite column.

**Why it is wrong:** Any process on the machine can read the SQLite file. Refresh tokens provide long-lived access to the user's Google account.

**Do this instead:** Use `electron.safeStorage.encryptString()` before storing. The decryption key is stored in macOS Keychain, tied to the app identity.

### Anti-Pattern 4: Calling participant.invite Without Starting the Meeting First

**What people do:** Schedule `PATCH /live_meetings/{id}/events` at meeting start time and assume the endpoint will work.

**Why it is wrong:** The `/live_meetings` endpoint requires the meeting to already be active. If the meeting is not started, the call returns a 404 or 400 error.

**Do this instead:** At trigger time — (1) call `PATCH /meetings/{id}/status` with `action: "start"` to start the meeting, (2) poll meeting status until `status: "started"`, (3) then call `participant.invite`. Add a timeout/fallback if the meeting never starts.

### Anti-Pattern 5: Single Global Timer Rebuilt on Every Calendar Sync

**What people do:** Cancel all scheduled timers and re-create them from scratch every 5 minutes when calendar syncs.

**Why it is wrong:** Any timer scheduled to fire during the rebuild window may be missed. Race conditions between sync and trigger are easy to introduce.

**Do this instead:** Treat the scheduler as a diff engine. On sync, only cancel/reschedule meetings whose times actually changed. Meetings with unchanged start times keep their existing timers.

---

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Google Calendar API | REST via `googleapis` npm client; OAuth 2.0 with offline access | Use `syncToken` for incremental sync; quota: 1M req/day |
| Zoom REST API | HTTPS REST with `Authorization: Bearer`; OAuth 2.0 user-level | `meeting:write:admin` or `meeting:write` scope required; in-meeting controls need meeting to be live |
| macOS Keychain | Via Electron `safeStorage` | Backed by Keychain on macOS; encrypt before store |
| macOS power events | Electron `powerMonitor` | Subscribe to `resume` and `suspend` events |
| macOS Login Items | `SMAppService.mainApp().register()` (macOS 13+) or `app.setLoginItemSettings()` (Electron API) | Required for launch at login |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| Main ↔ Renderer | Electron IPC via contextBridge | Define typed channels; never expose Node APIs to renderer |
| Scheduler ↔ Queue | Node.js EventEmitter | Keep synchronous; avoid async in event handlers |
| Zoom Client ↔ OAuth Manager | Async function call | Zoom Client calls `getZoomToken()` before each request |
| Calendar Sync ↔ Meeting Queue | Direct method call + events | Sync calls `queue.upsert()` / `queue.cancel()` |

---

## Scaling Considerations

This is a single-user desktop app. Traditional scaling concerns do not apply. The relevant performance considerations are:

| Concern | Approach |
|---------|----------|
| Too many calendar events | Filter at API layer — only fetch events with Zoom links in next 24h window |
| Timer drift over long uptime | Recalculate all timer delays from `Date.now()` on each calendar sync, not from original schedule time |
| Battery drain | Minimize wake-lock usage; poll at 5–15 min not 1 min; no CPU work between polls |
| Zoom API rate limits | Zoom API allows 100 req/second per account; one invite per meeting trigger is well within limits |
| App size (Electron bundle) | Use `electron-builder` with ASAR; full Electron bundle is ~150MB — acceptable for desktop |

---

## Sources

- [Zoom in-meeting controls endpoint discussion (Oct 2024)](https://devforum.zoom.us/t/ending-meeting-doesnt-stop-invite/120112) — MEDIUM confidence; confirms `participant.invite` payload format and behavior
- [Zoom: ring up Zoom client API forum (2023)](https://devforum.zoom.us/t/ring-up-zoom-client-when-registering-participants-in-meetings/87249) — confirms Zoom confirmed no direct "ring" API without the meeting being live
- [Zoom in-meeting controls methods list](https://devforum.zoom.us/t/what-in-meeting-features-are-controllable-by-the-in-meeting-controls-endpoint-live-meetings-meetingid-events/74001) — lists `participant.invite` as supported method
- [Google Calendar push notifications guide](https://developers.google.com/calendar/api/guides/push) — HIGH confidence; official docs
- [Electron safeStorage docs](https://www.electronjs.org/docs/latest/api/safe-storage) — HIGH confidence; official Electron docs
- [Replacing keytar with safeStorage](https://freek.dev/2103-replacing-keytar-with-electrons-safestorage-in-ray) — MEDIUM confidence; confirms keytar deprecated Dec 2022
- [Electron IPC docs](https://www.electronjs.org/docs/latest/tutorial/ipc) — HIGH confidence; official Electron docs
- [Electron powerMonitor (didWakeNotification)](https://developer.apple.com/documentation/appkit/nsworkspace/didwakenotification) — HIGH confidence; Apple official docs
- [Google Calendar Node.js quickstart](https://developers.google.com/calendar/api/quickstart/nodejs) — HIGH confidence; official Google docs

---

*Architecture research for: macOS Zoom auto-caller desktop app (calendar + Zoom API integration)*
*Researched: 2026-03-25*
