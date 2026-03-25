# Phase 2: Calendar Integration - Context

**Gathered:** 2026-03-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Google OAuth flow, incremental calendar sync with syncToken, Zoom meeting link extraction from events, per-calendar filtering, and multi-Google-account support. This phase builds the data pipeline that feeds the meeting queue — notification triggering is Phase 3.

</domain>

<decisions>
## Implementation Decisions

### OAuth Flow
- **D-01:** Use system browser for Google OAuth (open default browser, redirect to localhost callback) — not an in-app Electron BrowserWindow
- **D-02:** Simple "Connect Google" button in the menubar popup — no onboarding flow or welcome screen
- **D-03:** Google Cloud project with OAuth client ID and consent screen needs to be created as part of this phase (user doesn't have one yet)
- **D-04:** OAuth uses PKCE flow with localhost redirect URI per RFC 8252 (desktop apps)
- **D-05:** Tokens stored via safeStorage (carried from Phase 1 D-11), refresh tokens must persist across app restarts

### Sync Behavior
- **D-06:** Poll Google Calendar every 5 minutes using incremental sync (syncToken)
- **D-07:** Fetch meetings 24 hours ahead (rest of today + tomorrow morning)
- **D-08:** Manual "Sync Now" button in the menubar popup for immediate refresh
- **D-09:** On first sync after OAuth, do a full sync to populate the meeting queue; subsequent syncs are incremental
- **D-10:** Cancelled/rescheduled meetings reflected within one sync cycle (5 minutes)

### Multi-Account Management
- **D-11:** Account management lives in a separate settings window (not in the menubar popup)
- **D-12:** Settings window has an Accounts tab showing connected Google accounts with "Add Account" and per-account "Remove" buttons
- **D-13:** Removing an account shows a confirmation dialog before clearing tokens and meetings for that account

### Calendar Filtering
- **D-14:** Calendar filtering (CAL-06) — per-calendar toggle to enable/disable rings. Not discussed in depth; Claude has discretion on the UI within the settings window.

### Claude's Discretion
- Calendar filtering UI details (toggle list in settings window)
- Default behavior for newly discovered calendars (suggest: enabled by default)
- Exact settings window layout and styling
- Error handling for expired/revoked tokens (suggest: show re-auth prompt)
- Google API quota management strategy

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Research findings
- `.planning/research/STACK.md` — googleapis library recommendation, OAuth patterns
- `.planning/research/ARCHITECTURE.md` — Calendar sync component, data flow, incremental sync pattern
- `.planning/research/PITFALLS.md` — Google OAuth 7-day token expiry in Testing mode, quota limits
- `.planning/research/SUMMARY.md` — Synthesized findings

### Phase 1 artifacts
- `.planning/phases/01-foundation/01-CONTEXT.md` — D-10 (persist sync state), D-11 (safeStorage), D-12 (electron-store JSON)
- `src/shared/types.ts` — MeetingCacheEntry, SyncState, TokenStore types already defined
- `src/main/store.ts` — electron-store singleton with StoreSchema (settings, syncState, meetingCache, encryptedTokens)
- `src/main/safe-tokens.ts` — safeStorage encrypt/decrypt wrappers
- `src/main/ipc-handlers.ts` — existing IPC handler registration pattern
- `src/preload/index.ts` — contextBridge electronAPI surface

### Project context
- `.planning/PROJECT.md` — Core value, constraints, key decisions
- `.planning/REQUIREMENTS.md` — Phase 2 requirements: CAL-01 through CAL-07

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `src/main/store.ts` — electron-store with `syncState.googleSyncToken` and `meetingCache` already in schema
- `src/main/safe-tokens.ts` — `saveToken()`, `loadToken()`, `deleteToken()` for OAuth token storage
- `src/main/ipc-handlers.ts` — `registerIpcHandlers()` pattern for adding new calendar/account IPC channels
- `src/preload/index.ts` — contextBridge pattern for exposing new APIs to renderer
- `src/shared/types.ts` — `MeetingCacheEntry` with calendarId, `SyncState` with googleSyncToken

### Established Patterns
- IPC: main process handles logic, renderer communicates via `ipcRenderer.invoke` through preload bridge
- Token storage: encrypt via safeStorage → base64 → electron-store; decrypt on load
- Types: shared types in `src/shared/types.ts`, imported by both main and renderer

### Integration Points
- New Google Calendar sync module → called from main process on timer
- New OAuth flow → launches system browser, listens on localhost for callback
- New settings window → separate BrowserWindow (not the menubar popup)
- Meeting queue updates → update `store.meetingCache`, renderer reads via IPC

</code_context>

<specifics>
## Specific Ideas

- OAuth should feel seamless — click "Connect Google" → browser opens → user logs in → app shows connected account
- The settings window is new UI beyond the menubar popup — first time the app has a separate window

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-calendar-integration*
*Context gathered: 2026-03-25*
