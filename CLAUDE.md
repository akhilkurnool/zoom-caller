<!-- GSD:project-start source:PROJECT.md -->
## Project

**Zoom Caller**

A macOS desktop app that turns scheduled Zoom meetings into incoming call-style notifications. Instead of manually opening Zoom at meeting time, users receive the native Zoom "X has invited you to a meeting" popup — the same one that appears when someone invites you mid-call — at the exact scheduled time, so they can accept or decline with one click.

**Core Value:** Every scheduled Zoom meeting rings you like a phone call at the exact start time, so you never forget to join.

### Constraints

- **Zoom API**: Must work within Zoom's API rate limits and OAuth scopes — the "invite to meeting" endpoint must support self-invitation
- **Platform**: macOS only for v1
- **Distribution**: Needs to be a downloadable app — Zoom and Google OAuth apps require review/approval for public distribution
- **Background execution**: Must run reliably as a background process without draining battery
<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->
## Technology Stack

## CRITICAL FEASIBILITY NOTE
- Reading Google Calendar events (fully supported)
- At meeting time: opening Zoom's join URL using the `zoommtg://` URL scheme via `shell.openExternal()` — this launches the Zoom client and joins the meeting directly (no popup, but achieves the core goal of auto-joining at the right time)
- Sending a native macOS system notification at meeting time that the user can click to join
- Showing a custom "meeting starting" overlay with a "Join Now" button that opens the Zoom deep link
## Recommended Stack
### Core Technologies
| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Electron | 35.x (latest stable ~41.x available, use LTS-adjacent) | Desktop app shell — main process, tray, OS notifications | Only mature cross-runtime option for menubar/tray apps with full Node.js access; well-documented OAuth callback server pattern; huge ecosystem; ships as distributable .dmg. Tauri is lighter but requires Rust knowledge and has documented macOS code-signing issues for universal binaries |
| TypeScript | 5.x | All application code | Type safety for OAuth token shapes, API responses, scheduling state; catches bugs at build time in async-heavy code |
| React | 18.x | Settings/onboarding UI window | Minimal UI needed (OAuth screens, settings panel); React + Vite is the standard Electron UI stack in 2025; could use plain HTML but React is worth it for OAuth callback states |
| Node.js | 22.x (LTS) | Runtime (bundled by Electron) | Electron 35+ bundles Node 22. Native fetch (no axios needed), good async/await, `crypto` for PKCE. Electron pins the version — no separate install needed |
### Supporting Libraries
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `googleapis` | 171.x | Google Calendar API client — OAuth2, token refresh, event listing | Reading calendar events; use `calendar.events.list` with `conferenceData` to extract Zoom links. Google's official library handles token refresh automatically |
| `electron-store` | 10.x | Persistent non-sensitive config — calendar sync state, user preferences, last-synced timestamp | App settings, sync state, last fetch times. NOT for OAuth tokens (use safeStorage instead) |
| `node-schedule` | 2.x | Scheduling meeting triggers at exact datetime | Meeting start times come from Google Calendar as ISO datetimes; node-schedule handles arbitrary datetime scheduling (unlike node-cron which is cron-pattern only). Runs in Electron main process |
| `menubar` (npm) | 6.x | High-level Electron menubar/tray app abstraction | Wraps Electron's Tray + BrowserWindow wiring for popup-on-click menubar pattern. Optional but saves boilerplate |
| `pkce-challenge` | 3.x | Generates PKCE code_verifier + code_challenge | Both Zoom and Google OAuth for native apps should use PKCE (RFC 8252). Tiny, zero-dep library |
### Development & Build Tools
| Tool | Purpose | Notes |
|------|---------|-------|
| electron-builder | Package, sign, notarize, and distribute .dmg | More downloads and wider macOS distribution support than electron-forge. Supports Apple notarization via `@electron/notarize`. Use "Developer ID Application" certificate for outside-App-Store distribution |
| Vite + `vite-plugin-electron` | Fast frontend bundling for React UI window | Standard pairing in 2025 for Electron + React. Much faster HMR than webpack |
| `electron-devtools-installer` | Install React DevTools in dev builds | Standard dev tooling |
| `@electron/notarize` | Apple notarization in afterSign hook | Required for Gatekeeper-clean distribution on macOS 10.15+ |
| ESLint + Prettier | Code style | TypeScript ESLint ruleset |
## OAuth Architecture (Both Providers)
## Token Storage Pattern
## Meeting Trigger Pattern
## Installation
# Init Electron + TypeScript + React + Vite project
# Core API libraries
# Electron utilities
# Build/distribution
# Dev tooling
## Alternatives Considered
| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Electron | Tauri 2.0 | If team has Rust experience AND bundle size is a hard constraint. Tauri produces ~5MB vs Electron's ~150MB. However: documented macOS universal binary code-signing issues in 2025, smaller community, and Rust learning curve make it higher risk for this project |
| Electron | Swift/SwiftUI native | If macOS-only is guaranteed forever AND the team is iOS/macOS developers. Native is the right answer if building a polished commercial product long-term. For a rapid prototype/MVP from a web developer, the cost is too high |
| Electron | NW.js | Never — effectively abandoned; Electron dominates this space |
| `node-schedule` | `node-cron` | If all scheduling can be expressed in cron syntax (e.g., "every 5 minutes"). node-schedule is better here because meeting times are arbitrary ISO datetimes, not cron patterns |
| `googleapis` | Raw fetch to Google APIs | If you want zero dependency. googleapis handles token refresh, pagination, and typed responses — significant value for the Calendar API use case |
| `electron.safeStorage` | `node-keytar` | keytar still works but is deprecated; safeStorage is the current Electron-native solution |
| `electron-builder` | `electron-forge` | electron-forge has better DX for scaffolding. electron-builder has broader macOS distribution support, more weekly downloads (1.1M vs 2K), and more mature notarization tooling |
## What NOT to Use
| Avoid | Why | Use Instead |
|-------|-----|-------------|
| Storing OAuth tokens in `electron-store` directly (plaintext) | JSON file in userData/ is readable by any process on the machine; token theft = full calendar + meeting access | `electron.safeStorage` to encrypt before writing to electron-store |
| `node-keytar` | Deprecated; requires native compilation; unmaintained (last release 2022); replaced by Electron's built-in `safeStorage` | `electron.safeStorage` |
| Python backend / separate process | Adds deployment complexity for no gain; Node.js in Electron main process handles all API calls natively; no inter-process comms needed | Node.js in Electron main process |
| Zoom Meeting SDK (embedded video client) | Wrong tool — this SDK embeds a Zoom video UI inside your app. The project does NOT need embedded video; it needs to launch the existing Zoom.app | `shell.openExternal("zoommtg://...")` URL scheme |
| `node-fetch` or `axios` | Node 22 (bundled in Electron 35+) has native `fetch` built-in | Native `globalThis.fetch` |
| `electron-packager` | Deprecated; replaced by electron-builder and electron-forge | `electron-builder` |
| Mac App Store distribution | Zoom requires localhost redirect URI support and a marketplace-reviewed OAuth app; sandbox restrictions in the App Store would complicate this significantly | Direct download .dmg via electron-builder + Developer ID signing |
## Stack Patterns by Variant
- Add scope `meeting:update:in_meeting_controls` to OAuth app
- POST to `POST /live_meetings/{meetingId}/events` with body `{"method": "participant.invite", "params": {"contacts": [{"email": "user@example.com"}]}}`
- This still requires the meeting to be live/active; the host must have started the meeting already
- The existing stack supports this — no framework change required
- Switch to Zoom "Account-level OAuth" or "Server-to-Server OAuth" app type
- Google: use a service account with domain-wide delegation
- Eliminates the per-user OAuth flow
- All other stack choices remain the same
- Electron handles this with minimal changes — it was designed for this
- `zoommtg://` deep link scheme works on Windows; Linux Zoom uses `zoommtg://` too
- electron-builder produces `.exe`/`.deb`/`.rpm` with same config
## Version Compatibility
| Package | Compatible With | Notes |
|---------|-----------------|-------|
| electron@35.x | Node.js 22.x (bundled) | Electron pins the Node version; do not install a separate Node.js in the app |
| electron-store@10.x | electron@30+ | electron-store 10.x dropped support for Electron < 30 |
| googleapis@171.x | Node.js 18+ | Works with Electron-bundled Node 22 |
| @electron/notarize@2.x | electron-builder@24+ | Use notarize in the `afterSign` hook in electron-builder config |
## Sources
- Zoom Developer Forum (Zoom staff, Elisa): confirmed no API to ring/popup Zoom client — https://devforum.zoom.us/t/ring-up-zoom-client-when-registering-participants-in-meetings/87249 (MEDIUM confidence — forum post, verified by staff response)
- Zoom Developer Forum: `/live_meetings/{meetingId}/events` method list — https://devforum.zoom.us/t/what-in-meeting-features-are-controllable-by-the-in-meeting-controls-endpoint-live-meetings-meetingid-events/74001 (MEDIUM confidence)
- Zoom granular OAuth scopes — https://developers.zoom.us/docs/integrations/oauth-scopes-granular/ (MEDIUM confidence — page content extracted)
- Google Calendar API Node.js quickstart — https://developers.google.com/workspace/calendar/api/quickstart/nodejs (HIGH confidence — official Google docs)
- googleapis npm latest version 171.4.0 — https://www.npmjs.com/package/googleapis (HIGH confidence — npm registry)
- Electron latest version 41.x / safeStorage API — https://www.electronjs.org/docs/latest/api/safe-storage (HIGH confidence — official Electron docs)
- electron-store GitHub (requires Electron 30+) — https://github.com/sindresorhus/electron-store (HIGH confidence — official repo)
- Tauri 2.0 stable release + system tray API — https://v2.tauri.app/blog/tauri-20/ (HIGH confidence — official Tauri blog)
- Tauri 2.0 macOS universal binary code-signing issues — https://www.dolthub.com/blog/2025-11-13-electron-vs-tauri/ (MEDIUM confidence — real-world case study, Nov 2025)
- Zoom `zoommtg://` URL scheme — https://devforum.zoom.us/t/url-scheme-and-personal-link-names/7830 (MEDIUM confidence — developer forum)
- RFC 8252 (OAuth 2.0 for Native Apps) — https://tools.ietf.org/html/rfc8252 (HIGH confidence — IETF standard)
- electron-builder macOS code signing — https://www.electronjs.org/docs/latest/tutorial/code-signing (HIGH confidence — official Electron docs)
- node-schedule npm — https://www.npmjs.com/package/node-schedule (HIGH confidence — npm registry)
- DoltHub Electron vs Tauri comparison (Nov 2025) — https://www.dolthub.com/blog/2025-11-13-electron-vs-tauri/ (MEDIUM confidence — real-world engineering post)
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->
## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->
## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:workflow-start source:GSD defaults -->
## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd:quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd:debug` for investigation and bug fixing
- `/gsd:execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->



<!-- GSD:profile-start -->
## Developer Profile

> Profile not yet configured. Run `/gsd:profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
