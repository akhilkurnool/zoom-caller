---
phase: 01-foundation
verified: 2026-03-25T14:08:00Z
status: human_needed
score: 8/9 must-haves verified (1 deferred by decision)
re_verification: false
human_verification:
  - test: "Confirm no dock icon appears at launch"
    expected: "macOS dock shows no Zoom Caller icon when app is running; icon appears only in the menubar"
    why_human: "Visual verification of dock state cannot be confirmed by static analysis; app.dock.hide() is present in code but runtime dock visibility requires a running app"
  - test: "Confirm app registers as login item"
    expected: "After launching once, app appears in System Settings > General > Login Items with 'openAtLogin: true'"
    why_human: "app.setLoginItemSettings is called in code but runtime registration state requires OS-level confirmation; cannot verify without running the app"
  - test: "INFRA-01 spike already validated by user (documented in 01-02-SUMMARY.md)"
    expected: "All 6 D-03 test scenarios passed; zoommtg:// confirmed viable"
    why_human: "Spike validation was a blocking manual gate task in Plan 01-02 — user signed off 'spike approved'. Result is documented but was human-verified, not automated."
  - test: "Confirm INFRA-02 and INFRA-03 status is understood as intentionally deferred"
    expected: "REQUIREMENTS.md marks INFRA-02 and INFRA-03 as 'Complete' but D-07/D-09 defer actual signing/notarization to a later phase. The config placeholder (identity:null, target:dir) is the Phase 1 deliverable for these requirements."
    why_human: "There is a definitional gap between REQUIREMENTS.md (marks both as Complete) and the actual deferred implementation. A human should confirm whether REQUIREMENTS.md status accurately reflects intent or should be changed to 'Deferred'."
---

# Phase 1: Foundation Verification Report

**Phase Goal:** A menubar app skeleton with validated zoommtg:// join mechanism and secure token storage, ready for calendar integration (signing/notarization deferred per D-07/D-09)
**Verified:** 2026-03-25T14:08:00Z
**Status:** human_needed (automated checks pass; 4 items need human confirmation; 1 intentional deferral noted)
**Re-verification:** No — initial verification

---

## Goal Achievement

### Observable Truths (from ROADMAP.md Success Criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | A signed and notarized .dmg installs on a fresh Mac without any Gatekeeper warning | ? DEFERRED | D-07/D-09 explicitly defers signing/notarization to a future phase. `electron-builder.config.json` has `identity: null` and `target: "dir"` as placeholders. REQUIREMENTS.md marks INFRA-02/INFRA-03 Complete — see human verification note. |
| 2 | The installed app appears as a menubar icon with no dock icon and no visible window | ? HUMAN | Code correct: `app.dock.hide()` in `src/main/index.ts`; `LSUIElement: true` in `electron-builder.config.json`. Runtime behavior needs human confirmation. |
| 3 | The app launches automatically after macOS login without any user action | ? HUMAN | `app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true })` called in `mb.on('ready')` in `src/main/index.ts`. Runtime OS registration needs human confirmation. |
| 4 | Clicking a zoommtg:// deep link (manually constructed) opens Zoom and joins a meeting with one click | ✓ VERIFIED | `src/main/deep-link.ts` implements `buildZoomUrl` + `joinMeeting` via `shell.openExternal`. 5 unit tests pass. INFRA-01 spike manually validated across all 6 D-03 scenarios (user confirmed "spike approved" in 01-02-SUMMARY.md). |
| 5 | OAuth tokens written via electron.safeStorage persist across app restarts and are unreadable without the app | ✓ VERIFIED | `src/main/safe-tokens.ts` implements `saveToken`/`loadToken`/`deleteToken` using `safeStorage.encryptString` → base64 → electron-store. 4 unit tests pass covering encrypt/store, decrypt/retrieve, null for missing key, and error when unavailable. |

**Score from Success Criteria:** 2/5 fully automated-verified; 2/5 code-verified pending human runtime confirmation; 1/5 intentionally deferred

### Required Artifacts (Plan 01-01)

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/main/index.ts` | App entry with dock hiding and login item | ✓ VERIFIED | Contains `app.dock.hide()`, `app.setLoginItemSettings`, `createMenubar()`, `registerIpcHandlers()`, `app.requestSingleInstanceLock()` |
| `src/main/tray.ts` | Tray icon setup and menubar popup wiring | ✓ VERIFIED | `menubar()` call with icon, browserWindow (340x480), preload, contextIsolation:true, nodeIntegration:false |
| `electron-builder.config.json` | Build config with LSUIElement and dmg placeholder | ✓ VERIFIED | Contains `LSUIElement: true`, `identity: null`, `target: "dir"`, dmg contents block |
| `vitest.config.ts` | Vitest test runner configuration | ✓ VERIFIED | `defineConfig` with `environment: 'node'`, `include: ['tests/**/*.test.ts']`, `globals: true` |
| `src/shared/types.ts` | Shared TypeScript types | ✓ VERIFIED | Exports `AppSettings`, `SyncState`, `MeetingCacheEntry`, `TokenStore` — all 4 interfaces present |
| `src/preload/index.ts` | contextBridge IPC surface | ✓ VERIFIED | `contextBridge.exposeInMainWorld('electronAPI', ...)` with joinMeeting, saveToken, loadToken, deleteToken, getSettings, setSettings, quit |

### Required Artifacts (Plan 01-02)

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/main/safe-tokens.ts` | safeStorage encrypt/decrypt wrapper | ✓ VERIFIED | Exports `saveToken`, `loadToken`, `deleteToken`; uses `safeStorage.encryptString`; throws on unavailable encryption |
| `src/main/store.ts` | electron-store instance with typed schema | ✓ VERIFIED | Exports `store` singleton; `StoreSchema` interface; full defaults for settings/syncState/meetingCache/encryptedTokens |
| `src/main/deep-link.ts` | zoommtg:// URL builder and Zoom detection | ✓ VERIFIED | Exports `joinMeeting`, `buildZoomUrl`, `isZoomInstalled`; contains `zoommtg://`; checks both /Applications paths |
| `src/main/ipc-handlers.ts` | Centralized IPC handler registration | ✓ VERIFIED | `registerIpcHandlers()` wires meeting:join, token:save/load/delete, settings:get/set, app:quit |
| `tests/deep-link.test.ts` | Unit tests for URL construction and Zoom detection | ✓ VERIFIED | 5 tests: meeting ID only, with password, URL-encodes special chars, not installed, installed at /Applications — all pass |
| `tests/safe-tokens.test.ts` | Unit tests for token encrypt/decrypt | ✓ VERIFIED | 4 tests: encrypt+store, decrypt+retrieve, null for missing key, throw when unavailable — all pass |

### Key Link Verification (Plan 01-01)

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/main/index.ts` | `src/main/tray.ts` | `import { createMenubar }` | ✓ WIRED | Line 2: `import { createMenubar } from './tray'`; called at line 18 |
| `src/main/tray.ts` | `src/renderer/index.html` (via ELECTRON_RENDERER_URL in dev) | menubar index URL | ✓ WIRED | Uses `process.env['ELECTRON_RENDERER_URL']` in dev, `file://${path.join(__dirname, '../renderer/index.html')}` in prod |
| `src/preload/index.ts` | `src/main/index.ts` | `ipcRenderer.invoke` channels | ✓ WIRED | preload exposes all channels; `registerIpcHandlers()` called in index.ts via ipc-handlers.ts |

### Key Link Verification (Plan 01-02)

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/main/safe-tokens.ts` | `src/main/store.ts` | `import { store }` | ✓ WIRED | Line 2: `import { store } from './store'`; used for `store.set`, `store.get`, `store.delete` |
| `src/main/deep-link.ts` | `electron` | `shell.openExternal` + `Notification` | ✓ WIRED | Line 1: `import { shell, Notification } from 'electron'`; both used in `joinMeeting()` |
| `src/main/ipc-handlers.ts` | `src/main/deep-link.ts` | `meeting:join` handler calls `joinMeeting` | ✓ WIRED | Line 3: `import { joinMeeting } from './deep-link'`; called in `ipcMain.handle('meeting:join', ...)` |
| `src/main/ipc-handlers.ts` | `src/main/safe-tokens.ts` | `token:save/load` handlers | ✓ WIRED | Line 4: `import { saveToken, loadToken, deleteToken } from './safe-tokens'`; all three used in handlers |

### Data-Flow Trace (Level 4)

The renderer (`App.tsx`) does not yet fetch or display dynamic data — it shows intentional placeholders ("No meetings scheduled", "Last synced: Never") documented as future work (Plans 01-03+). The spike test panel in App.tsx directly calls `window.electronAPI.joinMeeting()` → IPC → `joinMeeting()` in deep-link.ts → `shell.openExternal()`. This is a complete, unbroken data path for the INFRA-01 deliverable.

No hollow-prop or disconnected data issues for Phase 1 scope.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| All unit tests pass | `npx vitest run` | 9/9 tests passed (2 files, deep-link + safe-tokens) | ✓ PASS |
| buildZoomUrl produces correct URL | Covered by test: `buildZoomUrl('12345678901')` | `zoommtg://zoom.us/join?confno=12345678901&zc=0` | ✓ PASS |
| Password URL-encoded correctly | Covered by test: `buildZoomUrl('12345678901', 'pass word&test=1')` | Contains `pwd=pass%20word%26test%3D1` | ✓ PASS |
| safeStorage save/load round-trip | Covered by test: encrypt → base64 → store → base64 → decrypt | Returns original value | ✓ PASS |
| safeStorage throws when unavailable | Covered by test | Throws `'safeStorage encryption not available'` | ✓ PASS |
| zoommtg:// spike (6 D-03 scenarios) | Manual gate task in Plan 01-02 Task 4 | All 6 scenarios passed; user confirmed "spike approved" | ✓ HUMAN VERIFIED |

---

## Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|------------|-------------|--------|----------|
| APP-01 | 01-01 | App runs as menubar background app with no dock icon | ✓ SATISFIED (code-verified) | `app.dock.hide()` in index.ts; `LSUIElement: true` in electron-builder.config.json; `showDockIcon: false` in tray.ts; runtime behavior needs human confirmation |
| APP-02 | 01-01 | App launches automatically at macOS login | ✓ SATISFIED (code-verified) | `app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true })` called in `mb.on('ready')`; runtime registration needs human confirmation |
| APP-05 | 01-01, 01-02 | Stores OAuth tokens securely using Electron safeStorage | ✓ SATISFIED | `src/main/safe-tokens.ts` fully implemented; 4 unit tests verify encrypt/decrypt/null/error paths; IPC wired through handlers |
| INFRA-01 | 01-02 | Technical spike validates zoommtg:// deep link behavior | ✓ SATISFIED | `src/main/deep-link.ts` built and tested; 5 unit tests pass; all 6 D-03 spike scenarios manually validated and user-approved |
| INFRA-02 | 01-01 | App is code-signed and notarized for macOS distribution | ⚠️ DEFERRED (D-07/D-09) | `electron-builder.config.json` contains placeholder config (`identity: null`, `@electron/notarize` installed). Actual signing deferred per explicit decision D-07/D-09. REQUIREMENTS.md marks this Complete — see human verification note. |
| INFRA-03 | 01-01 | App is packaged as a downloadable .dmg installer | ⚠️ DEFERRED (D-07/D-09) | `electron-builder.config.json` has `target: "dir"` (not dmg) and dmg contents block as placeholder. Actual dmg creation deferred per D-09. REQUIREMENTS.md marks this Complete — see human verification note. |

### Orphaned Requirements Check

All Phase 1 requirements in REQUIREMENTS.md traceability table (APP-01, APP-02, APP-05, INFRA-01, INFRA-02, INFRA-03) are claimed by plans in this phase. No orphaned requirements.

---

## Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `electron-builder.yml` | 1-44 | Scaffold default config with generic `appId: com.electron.app` and no LSUIElement; conflicts with `electron-builder.config.json` | ⚠️ Warning | `electron-builder` picks up `electron-builder.yml` by default before `electron-builder.config.json`; the `package` script explicitly passes `--config electron-builder.config.json` so the correct config is used, but the orphaned yml could confuse future tooling or CI |
| `src/renderer/src/App.tsx` | 43-72 | INFRA-01 spike test panel left in production renderer code (not gated by DEV_MODE) | ℹ️ Info | Plan 01-02-SUMMARY.md documents this as intentional for spike validation; plan notes it "will be removed after INFRA-01 confirmed". Now that spike is approved, this should be cleaned up before Phase 2. Not a blocker. |
| `src/renderer/src/App.tsx` | 15-16 | "No meetings scheduled" / "Last synced: Never" — hardcoded placeholders | ℹ️ Info | Intentional scaffolding stubs documented in both SUMMARY files. Will be wired in Phase 2 (calendar integration). Not a blocker for Phase 1 goal. |

---

## Human Verification Required

### 1. Dock Icon Suppression at Runtime

**Test:** Launch the app with `npm run dev`
**Expected:** Zoom Caller icon appears in the macOS menubar; the macOS dock shows no Zoom Caller icon at any point during or after launch
**Why human:** `app.dock.hide()` is present in `src/main/index.ts` and `LSUIElement: true` is in `electron-builder.config.json`, but actual dock visibility can only be confirmed by observing the running app

### 2. Login Item Registration

**Test:** Launch the app once, then open System Settings > General > Login Items
**Expected:** "Zoom Caller" appears in the Login Items list
**Why human:** `app.setLoginItemSettings({ openAtLogin: true })` is called in code, but OS-level registration state requires confirming via System Settings or re-logging in

### 3. INFRA-01 Spike (Already Completed — Documentation Only)

**Test:** Already completed as Plan 01-02 Task 4 — all 6 D-03 scenarios tested manually
**Expected:** User confirmed "spike approved" — documented in 01-02-SUMMARY.md
**Why human:** This was a blocking manual gate. User sign-off is on record. Noting here for traceability.

### 4. INFRA-02 / INFRA-03 Requirements Status Clarification

**Test:** Review whether REQUIREMENTS.md should mark INFRA-02 and INFRA-03 as "Complete" or "Deferred"
**Expected:** REQUIREMENTS.md currently marks both as `[x] Complete`. Decision D-09 says "INFRA-02 and INFRA-03 requirements are deferred to a later phase or when Apple Developer account is set up." The Phase 1 deliverable for these requirements is the *configuration placeholder*, not actual signing/notarization.
**Why human:** This is a definitional question — does "Complete" mean "config placeholder in place" (the Phase 1 interpretation) or "actual signed and notarized .dmg exists" (the strict requirement reading)? The ROADMAP.md Success Criterion #1 ("A signed and notarized .dmg installs on a fresh Mac") is clearly not met by a placeholder. A human should decide whether to (a) accept the current interpretation, (b) update REQUIREMENTS.md status to reflect deferred state, or (c) address signing/notarization before closing Phase 1.

---

## Gaps Summary

No automated verification gaps. All code artifacts exist, are substantive, and are wired. The 9-test suite passes. The INFRA-01 spike is validated by human sign-off.

The only open items are:

1. **INFRA-02/INFRA-03 definitional gap** — REQUIREMENTS.md marks both as Complete but actual signing and .dmg creation are deferred per D-07/D-09. The Phase 1 goal text ("signing/notarization deferred per D-07/D-09") acknowledges this, but the success criterion #1 in ROADMAP.md is not met by the current state. A human decision is needed on whether to accept this as-is or restate the requirement status.

2. **Orphaned `electron-builder.yml`** — The scaffold default config file (`appId: com.electron.app`, no LSUIElement) coexists with the correct `electron-builder.config.json`. The `package` script passes `--config electron-builder.config.json` explicitly, so packaging is not broken, but the orphaned yml could cause confusion. Recommend removing or overwriting `electron-builder.yml` with the correct values from `electron-builder.config.json`.

3. **Spike test panel in production renderer** — `App.tsx` contains the INFRA-01 spike test UI. The plan notes it should be removed after spike confirmation. Recommend cleaning up before Phase 2.

---

_Verified: 2026-03-25T14:08:00Z_
_Verifier: Claude (gsd-verifier)_
