---
phase: 1
slug: foundation
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-25
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (bundled with electron-vite) |
| **Config file** | none — Wave 0 installs |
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
| 01-01-01 | 01 | 1 | INFRA-01 | manual | zoommtg:// deep link test | N/A | ⬜ pending |
| 01-02-01 | 02 | 1 | APP-01 | manual | verify no dock icon | N/A | ⬜ pending |
| 01-02-02 | 02 | 1 | APP-02 | manual | verify launch at login | N/A | ⬜ pending |
| 01-02-03 | 02 | 1 | APP-05 | unit | `npx vitest run` | ❌ W0 | ⬜ pending |
| 01-03-01 | 03 | 1 | INFRA-02 | manual | Gatekeeper check (deferred) | N/A | ⬜ pending |
| 01-03-02 | 03 | 1 | INFRA-03 | manual | .dmg install test | N/A | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `tests/setup.ts` — vitest config and shared test utilities
- [ ] `tests/safe-storage.test.ts` — stubs for safeStorage encrypt/decrypt
- [ ] vitest installed as dev dependency

*Most Phase 1 requirements are manual verification (desktop app behavior, deep links, packaging).*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| zoommtg:// opens Zoom | INFRA-01 | Requires Zoom desktop client | 1. Construct URL `zoommtg://zoom.us/join?confno=TESTID` 2. Fire via shell.openExternal 3. Verify Zoom opens |
| No dock icon visible | APP-01 | Visual verification | 1. Launch app 2. Check dock has no app icon 3. Check menubar has icon |
| Launch at login | APP-02 | Requires macOS restart/login | 1. Enable setting 2. Log out and back in 3. Verify app running |
| Zoom not installed error | INFRA-01 | Requires uninstalling Zoom | 1. Rename Zoom.app 2. Fire deep link 3. Verify error notification |
| .dmg installs correctly | INFRA-03 | Requires fresh install test | 1. Build .dmg 2. Mount 3. Drag to Applications 4. Launch |
| Notarized app (deferred) | INFRA-02 | Requires Apple Developer ID | Deferred — no signing in Phase 1 |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 5s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
