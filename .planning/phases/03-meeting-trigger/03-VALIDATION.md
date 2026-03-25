---
phase: 3
slug: meeting-trigger
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-03-25
---

# Phase 3 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest (already configured) |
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
| 03-01-01 | 01 | 1 | TRIG-01 | unit | `npx vitest run tests/scheduler.test.ts` | ❌ W0 | pending |
| 03-01-02 | 01 | 1 | APP-03 | unit | `npx vitest run tests/scheduler.test.ts` | ❌ W0 | pending |
| 03-02-01 | 02 | 2 | TRIG-01, TRIG-03 | manual | Verify call panel appears with meeting info | N/A | pending |
| 03-02-02 | 02 | 2 | TRIG-02 | manual | Click Accept, verify Zoom joins | N/A | pending |
| 03-02-03 | 02 | 2 | TRIG-01 | manual | Verify ringtone plays and loops | N/A | pending |

*Status: pending / green / red / flaky*

---

## Wave 0 Requirements

- [ ] `tests/scheduler.test.ts` — stubs for scheduler timer logic
- [ ] `ringtone.mp3` — royalty-free phone ringtone audio file

*Wave 0 test stubs and audio asset must exist before implementation.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Call panel floats over all apps | TRIG-01 | Visual verification | 1. Trigger a meeting 2. Verify panel appears on top of all windows |
| Accept joins Zoom | TRIG-02 | Requires Zoom client | 1. Click Accept 2. Verify zoommtg:// fires and Zoom opens |
| Ringtone plays and loops | TRIG-01 | Audio verification | 1. Trigger meeting 2. Verify ringtone sound 3. Verify it loops 4. Verify stops on accept/decline |
| 60-second timeout | TRIG-01 | Timing verification | 1. Trigger meeting 2. Wait 60s 3. Verify panel auto-dismisses |
| Sleep/wake recovery | APP-03 | Requires sleep/wake cycle | 1. Schedule meeting 2. Sleep Mac 3. Wake after meeting time 4. Verify panel appears if <10 min late |
| Rescheduled meeting | APP-03 | Requires calendar change | 1. Have meeting scheduled 2. Reschedule in Google Calendar 3. Wait for sync 4. Verify timer fires at new time |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 10s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
