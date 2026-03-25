---
phase: 2
slug: calendar-integration
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-25
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (already configured from Phase 1) |
| **Config file** | vitest.config.ts |
| **Quick run command** | `npx vitest run --reporter=verbose` |
| **Full suite command** | `npx vitest run` |
| **Estimated runtime** | ~10 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npx vitest run --reporter=verbose`
- **After every plan wave:** Run `npx vitest run`
- **Before `/gsd:verify-work`:** Full suite must be green
- **Max feedback latency:** 10 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|-----------|-------------------|-------------|--------|
| 02-01-01 | 01 | 1 | CAL-01 | unit | `npx vitest run tests/google-auth.test.ts` | ❌ W0 | pending |
| 02-01-02 | 01 | 1 | CAL-01 | manual | OAuth flow in system browser | N/A | pending |
| 02-02-01 | 02 | 1 | CAL-02, CAL-03, CAL-04 | unit | `npx vitest run tests/calendar-sync.test.ts` | ❌ W0 | pending |
| 02-02-02 | 02 | 1 | CAL-03, CAL-04 | unit | `npx vitest run tests/zoom-extractor.test.ts` | ❌ W0 | pending |
| 02-03-01 | 03 | 2 | CAL-06, CAL-07 | unit | `npx vitest run tests/settings-window.test.ts` | ❌ W0 | pending |
| 02-03-02 | 03 | 2 | CAL-05 | manual | Verify cancelled meetings removed from queue | N/A | pending |

*Status: pending / green / red / flaky*

---

## Wave 0 Requirements

- [ ] `tests/google-auth.test.ts` — stubs for OAuth flow
- [ ] `tests/calendar-sync.test.ts` — stubs for sync + meeting queue
- [ ] `tests/zoom-extractor.test.ts` — stubs for Zoom URL extraction
- [ ] `pkce-challenge` installed as dependency

*Wave 0 test stubs should be created before implementation tasks.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Google OAuth login flow | CAL-01 | Requires real Google account | 1. Click "Connect Google" 2. Browser opens 3. Login 4. Redirect back 5. Token persists after restart |
| Cancelled meeting removal | CAL-05 | Requires real calendar changes | 1. Create Zoom meeting in calendar 2. Wait for sync 3. Cancel meeting 4. Wait for sync 5. Verify removed from queue |
| Calendar filtering | CAL-06 | Requires multiple calendars | 1. Connect account with multiple calendars 2. Open settings 3. Disable a calendar 4. Verify its meetings don't appear |
| Multi-account | CAL-07 | Requires two Google accounts | 1. Connect first account 2. Connect second account 3. Verify meetings from both appear |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
