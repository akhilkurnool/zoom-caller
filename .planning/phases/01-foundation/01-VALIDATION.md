---
phase: 1
slug: foundation
status: draft
nyquist_compliant: true
wave_0_complete: true
created: 2026-03-25
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts (created in Plan 01-01, Task 1 — Wave 0) |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~5 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 5 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01 | 1 | APP-01, INFRA-02, INFRA-03 | file check | `test -f vitest.config.ts && test -f electron-builder.config.json` | N/A | pending |
| 01-01-02 | 01 | 1 | APP-01, APP-02 | manual | verify tray icon, no dock icon, login item | N/A | pending |
| 01-02-01 | 02 | 2 | APP-05 | unit | `npx vitest run tests/safe-tokens.test.ts` | tests/safe-tokens.test.ts | pending |
| 01-02-02 | 02 | 2 | INFRA-01 | unit | `npx vitest run tests/deep-link.test.ts` | tests/deep-link.test.ts | pending |
| 01-02-03 | 02 | 2 | APP-05, INFRA-01 | file check | `test -f src/main/ipc-handlers.ts` | N/A | pending |
| 01-02-04 | 02 | 2 | INFRA-01 | manual | D-03 spike test matrix (6 scenarios) | N/A | pending |

*Status: pending / green / red / flaky*

---

## Wave 0 Requirements

- [x] `vitest.config.ts` — vitest configuration (created in Plan 01-01, Task 1)
- [x] vitest installed as dev dependency (created in Plan 01-01, Task 1)

*Wave 0 is satisfied by Plan 01-01 Task 1 which sets up vitest before Plan 01-02 TDD tasks run.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| zoommtg:// opens Zoom | INFRA-01 | Requires Zoom desktop client | 1. Construct URL `zoommtg://zoom.us/join?confno=TESTID` 2. Fire via shell.openExternal 3. Verify Zoom opens |
| No dock icon visible | APP-01 | Visual verification | 1. Launch app 2. Check dock has no app icon 3. Check menubar has icon |
| Launch at login | APP-02 | Requires macOS restart/login | 1. Enable setting 2. Log out and back in 3. Verify app running |
| Zoom not installed error | INFRA-01 | Requires uninstalling Zoom | 1. Rename Zoom.app 2. Fire deep link 3. Verify error notification |
| INFRA-02 (notarized) | INFRA-02 | Deferred — no signing in Phase 1 | Placeholder config in electron-builder.config.json |
| INFRA-03 (.dmg) | INFRA-03 | Deferred — no signing in Phase 1 | Placeholder dmg config in electron-builder.config.json |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references (vitest setup in Plan 01-01)
- [x] No watch-mode flags
- [x] Feedback latency < 5s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved
