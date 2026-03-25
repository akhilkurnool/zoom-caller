# Phase 1: Foundation - Context

**Gathered:** 2026-03-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Electron app scaffold with menubar skeleton, zoommtg:// deep link spike, launch-at-login, secure token storage via safeStorage, and basic packaging. Code signing and notarization are deferred — development uses Gatekeeper-disabled macOS.

</domain>

<decisions>
## Implementation Decisions

### Spike Validation (zoommtg://)
- **D-01:** Browser prompt ("Open Zoom?") is acceptable — does not require seamless silent launch
- **D-02:** If Zoom is not installed when deep link fires, show an error notification telling the user to install Zoom (do NOT redirect to download page)
- **D-03:** Spike must test: Zoom running vs not running, valid vs invalid meeting ID, meeting with password, behavior when already in a call

### Menubar Design
- **D-04:** Menubar dropdown shows: upcoming meetings list, sync status (last synced time + connected accounts), settings access, and quit option
- **D-05:** Menubar icon should be Zoom-style (visually connected to Zoom's brand)
- **D-06:** No dock icon, no visible window on launch — menubar only (LSUIElement)

### Signing & Distribution
- **D-07:** Skip code signing and notarization for Phase 1 — develop unsigned
- **D-08:** Gatekeeper will be disabled on dev machine for testing
- **D-09:** INFRA-02 (notarized) and INFRA-03 (.dmg) requirements are deferred to a later phase or when Apple Developer account is set up

### Data Persistence
- **D-10:** Persist locally: app settings (quiet hours, conflict behavior, calendar filters), meeting cache, and sync state (Google Calendar syncToken)
- **D-11:** OAuth tokens stored via electron.safeStorage (macOS Keychain encryption)
- **D-12:** Non-secret data storage format is Claude's discretion (SQLite or JSON files — pick based on data complexity)

### Claude's Discretion
- Non-secret data storage format (SQLite vs JSON files)
- .dmg vs .app bundle packaging for Phase 1 (pick what makes sense without signing)
- Exact menubar dropdown layout and styling
- Spike test harness design

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Research findings
- `.planning/research/STACK.md` — Technology stack recommendations (Electron 35+, googleapis, node-schedule, safeStorage)
- `.planning/research/ARCHITECTURE.md` — Component boundaries, data flow, build order
- `.planning/research/PITFALLS.md` — macOS App Nap, sleep/wake timing, OAuth token expiry risks
- `.planning/research/SUMMARY.md` — Synthesized findings and critical zoommtg:// pivot

### Project context
- `.planning/PROJECT.md` — Core value, constraints, key decisions
- `.planning/REQUIREMENTS.md` — Phase 1 requirements: INFRA-01, INFRA-02, INFRA-03, APP-01, APP-02, APP-05

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- None — greenfield project

### Established Patterns
- None — patterns to be established in this phase

### Integration Points
- Electron main process ↔ renderer process (IPC for menubar UI)
- electron.safeStorage ↔ macOS Keychain (token encryption)
- shell.openExternal ↔ zoommtg:// URLs (deep link trigger)

</code_context>

<specifics>
## Specific Ideas

- Menubar icon should feel connected to Zoom's visual brand
- The zoommtg:// spike is the highest-priority validation — if it doesn't work acceptably, the entire product approach needs to pivot before investing in calendar integration

</specifics>

<deferred>
## Deferred Ideas

- Code signing and notarization — requires Apple Developer account ($99/year), defer until ready to distribute
- .dmg installer packaging — may be done in Phase 1 if trivial, otherwise defer to signing phase
- Custom notification UI (floating call panel) — v2 feature

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-foundation*
*Context gathered: 2026-03-25*
