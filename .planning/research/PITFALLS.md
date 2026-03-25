# Pitfalls Research

**Domain:** macOS desktop app integrating Zoom API + Google Calendar API for meeting auto-join
**Researched:** 2026-03-25
**Confidence:** MEDIUM (Zoom's `participant.invite` constraints partially unverified by official docs; most other findings HIGH)

---

## Critical Pitfalls

### Pitfall 1: The "Invite to Meeting" API Only Works on Active, In-Progress Meetings

**What goes wrong:**
The `PATCH /live_meetings/{meetingId}/events` endpoint with `method: "participant.invite"` is an **in-meeting controls** endpoint. The `live_meetings` prefix is literal — the meeting must already be started and actively running. Calling it before the host has launched the meeting returns an error. The entire core premise of triggering the popup "at scheduled time" breaks if the meeting hasn't been started yet by the host (which is common for meetings you're attending but not hosting).

**Why it happens:**
The PROJECT.md states "The Zoom 'invite to meeting' feature already exists — when someone invites you to an ongoing meeting..." The phrase "ongoing meeting" is the constraint. Developers assume "scheduled meeting" is sufficient.

**How to avoid:**
Validate this constraint immediately in Phase 1 (spike). Test whether `participant.invite` can invite a user to their own meeting when the meeting is not yet started. If confirmed broken, the entire triggering mechanism needs a fallback — options include: (a) deep-linking to open Zoom at the right meeting URL (`zoommtg://zoom.us/join?confno=...`) instead of API-triggering the popup, (b) polling the meeting status and sending the invite the moment the host starts it, (c) using the Zoom Meeting SDK instead of REST API.

**Warning signs:**
- Documentation for the endpoint lives under "In-Meeting Controls" not "Meeting Management"
- Error responses with "meeting not started" or code 3001 when testing against a scheduled (not running) meeting
- Forum post research confirms "in-meeting controls" are described as "limited in scope" and require live meeting state

**Phase to address:**
Phase 1 (technical spike) — this is existential to the product. Must be proven feasible before any other work.

---

### Pitfall 2: Zoom Private/Beta App User Limits Block Public Distribution

**What goes wrong:**
Zoom's private app (no marketplace listing) limits are:
- Account-level apps: 10 maximum users
- User-level apps: 100 maximum users

Beta apps allow limited external sharing but require Zoom approval (3-4 business day response), authorization URLs expire after 4 weeks, and you are explicitly prohibited from making the app public or using Zoom branding. To distribute to unlimited users, a full public Marketplace listing is required, which involves a security review, OWASP Top 10 testing, Technical Design Document (TDD) submission, and an indeterminate timeline.

**Why it happens:**
Developers build the full app assuming they can "just share the installer" the way a standard Mac app works. Zoom's OAuth system creates a hard gate: every user authorizing your app via OAuth must be permitted by Zoom's app approval state.

**How to avoid:**
Decide early whether the target is a public app (requires full Marketplace review) or a private/personal tool (capped at 100 users, cannot be publicly marketed). For public distribution, begin Marketplace submission early — treat review timeline as a parallel track, not post-launch. Build the TDD as you develop. For beta/MVP validation, use the beta sharing flow with individual invite links while pursuing approval.

**Warning signs:**
- Assuming "OAuth app" + "distribute installer" = done
- Not checking Zoom's app distribution docs before building
- Treating Zoom approval as an afterthought in the roadmap

**Phase to address:**
Phase 1 (project setup) — register the app type, understand the distribution path before writing code.

---

### Pitfall 3: Enterprise Zoom Accounts Block Third-Party OAuth Apps

**What goes wrong:**
Many corporate Zoom accounts (the exact users this app targets) have admin policies that block users from authorizing third-party OAuth apps. Users see "You cannot authorize this application" during the OAuth flow, with no recourse other than asking their IT admin to allowlist the app. This can silently exclude a significant portion of the target market.

**Why it happens:**
Zoom gives account admins granular control over which apps users can install. For security-sensitive organizations, all third-party OAuth apps are blocked by default. A publicly listed Marketplace app has a better chance of being reviewed and approved by enterprise IT than an unknown OAuth link.

**How to avoid:**
Publish to the Marketplace as a priority. Document the admin allowlist process for users. During beta, screen test users to ensure they're not on locked-down corporate Zoom accounts.

**Warning signs:**
- Auth errors like "you don't have the required permissions" during OAuth
- Test users on enterprise Zoom accounts
- Forum threads show this is a consistent complaint from 2023-2024

**Phase to address:**
Phase 2 (Zoom OAuth integration) — test against a non-admin corporate account early.

---

### Pitfall 4: Google OAuth Refresh Tokens Expire in 7 Days for Unverified Apps

**What goes wrong:**
While in Google Cloud's "Testing" publishing status (the default before verification), refresh tokens expire after 7 days. After 7 days, the user's Google Calendar auth silently stops working. The app will appear to run but fails to fetch events. Users don't understand why meetings stopped ringing.

**Why it happens:**
Developers leave the OAuth consent screen in "Testing" mode during development and early distribution without realizing this creates a hard 7-day expiry. The behavior is different from production (where refresh tokens last 6 months without use, or indefinitely if used regularly).

**How to avoid:**
Move the Google Cloud project to "Production" publishing status before any real user testing. This triggers Google's verification process (which requires a privacy policy URL, domain verification, and app review for sensitive scopes). Start this process in the same phase as Google Calendar integration. Use only the minimum scopes needed — `https://www.googleapis.com/auth/calendar.readonly` — and ensure the consent screen accurately describes usage to pass review.

**Warning signs:**
- Users reporting "it stopped working" about a week after onboarding
- 401 errors from Google Calendar API on token refresh
- OAuth consent screen still showing "Testing" status

**Phase to address:**
Phase 2 (Google Calendar integration) — initiate production status submission immediately.

---

### Pitfall 5: macOS App Nap and Timer Throttling Kills Background Timing Precision

**What goes wrong:**
macOS aggressively throttles background apps through App Nap. Timers in a background app can be delayed by seconds or more. For a meeting reminder app, even a 30-second delay means the user sees a popup after the meeting has started. NSTimer is especially unreliable. Additionally, if the Mac is asleep at meeting time, timers never fire at all — there is no automatic wake.

**Why it happens:**
Developers implement a simple "check every minute, fire at meeting time" timer loop. This works in testing (app in foreground) but degrades in production (app in background/sleep).

**How to avoid:**
Use `NSWorkspace.didWakeNotification` to recalculate the next trigger after wake from sleep. Implement the scheduling logic around `IOPMAssertionCreateWithName` or `NSProcessInfo.performActivity` to prevent App Nap on the scheduling thread. For precise wakeup timing, use `IOPMSchedulePowerEvent` or `NSBackgroundActivityScheduler`. Alternatively, use a launch daemon (rather than login item) which runs at system level and bypasses App Nap entirely. Consider scheduling a macOS calendar alert as a fallback trigger mechanism.

**Warning signs:**
- App works fine during development (open in foreground), breaks in real use
- Timers fire 1-5 minutes late during battery-saver scenarios
- No logic for handling system wake after sleep

**Phase to address:**
Phase 3 (background daemon/menubar app) — this is the core scheduling reliability challenge.

---

### Pitfall 6: Zoom Granular Scopes Migration — Classic Scopes Deprecated

**What goes wrong:**
Zoom deprecated classic scopes in March 2024 and migrated to granular scopes. Building an app using classic scope syntax (`meeting:write`, `meeting:read`) will either fail on new apps or break on existing apps that don't migrate. The granular scope system is more verbose and requires identifying specific action-level permissions (e.g., `meeting:write:invite_participant:admin`).

**Why it happens:**
Tutorials, blog posts, and Stack Overflow answers from before March 2024 use classic scopes. Developers copy examples without checking the Zoom changelog.

**How to avoid:**
Use only the granular scopes documentation at `developers.zoom.us/docs/integrations/oauth-scopes-granular/`. Do not copy classic scope names from any tutorial older than mid-2024. When building the app registration, start from the granular scope list and select only what's needed.

**Warning signs:**
- OAuth scope strings that don't follow the pattern `resource:action:qualifier`
- Error "Access Token Missing Required Scope" with a granular scope name
- Using scope names like `meeting:write` (classic) vs `meeting:write:admin` (granular prefix)

**Phase to address:**
Phase 1 (Zoom app registration) — use granular scopes from the start.

---

### Pitfall 7: Google Calendar Push Notification Channels Expire and Don't Auto-Renew

**What goes wrong:**
Google Calendar push notification webhook channels expire after 7 days maximum. The API does not send a warning before expiry. If the renewal logic fails or is absent, the app silently stops receiving change notifications and falls back on whatever polling interval is configured — or stops detecting new/cancelled meetings entirely.

**Why it happens:**
Developers implement the initial `watch()` call but forget that it must be renewed on a schedule. The expiry is not surfaced prominently in the docs.

**How to avoid:**
Store the channel expiration timestamp in persistent storage. Implement a background task that renews the channel 24 hours before expiry. During renewal overlap (old + new channel both active), deduplicate incoming notifications by event ID. Treat calendar sync as a resilient polling + push hybrid: polling every 15 minutes is the fallback if push notification setup fails.

**Warning signs:**
- No scheduled channel renewal logic in the codebase
- Push notifications working at launch but silently failing after a week
- `expiration` field from `watch()` response not stored

**Phase to address:**
Phase 2 (Google Calendar integration) — implement renewal from day one.

---

### Pitfall 8: macOS Notarization Required for Distribution Outside App Store

**What goes wrong:**
macOS Sequoia (2024) tightened Gatekeeper enforcement. Users can no longer bypass Gatekeeper with Control-click for unsigned/unnotarized apps. Without notarization, users see a hard block: "Apple cannot check it for malicious software." This is a showstopper for distributing a downloadable installer.

**Why it happens:**
Developers test locally (their own machine trusts their developer certificate) and only discover the issue when distributing to others. Notarization requires an Apple Developer account ($99/year), correct entitlements, and hardened runtime.

**How to avoid:**
Set up code signing and notarization in Phase 1 infrastructure. Use `xcrun notarytool` and configure CI to notarize every release build. The app must run with hardened runtime enabled, which may require specific entitlements for network access, keychain access, and launch-at-login.

**Warning signs:**
- Building without a Developer ID certificate
- No notarization step in the release/build process
- App Sandbox or hardened runtime settings not configured

**Phase to address:**
Phase 1 (project setup / distribution infrastructure).

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Polling Google Calendar every minute instead of push+polling hybrid | Simpler code | Rate limit exhaustion, delayed detection | Never for production |
| Storing OAuth tokens in plaintext file instead of macOS Keychain | Easy to debug | Security vulnerability, App Store rejection | Never |
| Skipping Zoom Marketplace submission, staying on beta share links | Avoids review process | Hard cap of 100 users, 4-week expiring URLs, can't market app publicly | Only for private/personal use |
| Using classic Zoom OAuth scopes | Faster copy-paste setup | Scopes deprecated since 2024, will break | Never — use granular from start |
| Using `NSTimer` for meeting trigger scheduling | Simple implementation | Fires late/never in background, sleep breaks it | Never as sole mechanism |
| Skipping notarization for early testers | Faster dev loop | Blocked by Gatekeeper on macOS Sequoia | Only for the developer's own machine |
| Not handling Google OAuth "Testing" vs "Production" state | Less setup | Refresh tokens expire after 7 days silently | Never for external testers |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Zoom `participant.invite` | Calling on a scheduled-but-not-started meeting | Verify meeting is live first; have fallback to deep-link join |
| Zoom OAuth | Using account-level app (requires admin consent) for personal use | Use user-level app so individual users can authorize without IT approval |
| Zoom OAuth | Assuming any user can authorize immediately | Enterprise accounts may have third-party app restrictions blocking OAuth |
| Zoom API rate limits | No rate limit handling, crashing on 429 | Implement exponential backoff; stay within 30 req/sec (Pro), 1000/day (free) |
| Google Calendar API | Polling all events on every sync (full re-read) | Use incremental sync with `syncToken` to fetch only changes |
| Google Calendar API | Assuming `start.dateTime` is always present | All-day events use `start.date` (no time component); handle both formats |
| Google Calendar API | Parsing timezone from event as UTC offset | Use IANA timezone IDs, not offset strings; DST transitions shift offsets |
| Google Calendar recurring events | Reading `start.dateTime` from the series master | Each occurrence has its own `start.dateTime`; use `instances()` endpoint |
| Google OAuth | Leaving consent screen in "Testing" mode | Move to "Production" before any external user testing |
| macOS Keychain | Different service name at write vs. read | Use a single constant for the keychain service name throughout the app |
| macOS OAuth redirect | Hardcoding `localhost` redirect URI | Prefer loopback IP `127.0.0.1`; `localhost` can be blocked by some firewalls |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Fetching full calendar event list on every sync cycle | Slow sync, hits quota at scale | Use `syncToken` for incremental syncs; only full-sync on first run or token invalidation | At ~50 calendars or events lists >250 items |
| Checking all upcoming events every second to find "now" | CPU spike, battery drain complaints | Schedule next wake time precisely; use one timer per upcoming meeting, not a polling loop | Immediately on laptop battery |
| Opening a new HTTP connection per API call | Slow API response times | Reuse HTTP client with connection pooling | At high sync frequency |
| Subscribing to push notifications without deduplication | Duplicate meeting triggers | Track processed notification channel IDs + event IDs | On channel renewal overlap period |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Storing OAuth access tokens in `UserDefaults` or plaintext plist | Tokens accessible to any process; readable from disk | Use macOS Keychain (`SecItemAdd`/`SecItemCopyMatching`) with `kSecAttrAccessibleAfterFirstUnlock` |
| Storing OAuth refresh tokens in the same location as access tokens with weaker protection | Refresh token compromise = permanent access | Store refresh tokens with stricter Keychain accessibility attribute (`kSecAttrAccessibleWhenUnlocked`) |
| Using inconsistent Keychain service names between write and read paths | Auth failures across sessions; token loss | Define a single constant for the service name used in all Keychain operations |
| Not validating the OAuth state parameter on redirect callback | CSRF attack during authorization | Generate cryptographically random `state`, verify it matches on callback before exchanging code |
| Embedding OAuth client secrets in the distributed binary | Secret extraction from app bundle | For desktop OAuth with PKCE, no client secret is needed; use PKCE flow only and do not embed secrets |
| Requesting overly broad Zoom or Google scopes | Zoom/Google review rejection; unnecessary data access | Request minimum scopes: `calendar.readonly` for Google; only the specific in-meeting invite granular scope for Zoom |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Triggering the Zoom invite popup with no notice | Jarring, disorienting — popup appears suddenly mid-other-work | Show a 30-second menubar countdown or system notification before triggering the popup |
| No indication when calendar sync fails | User misses meetings silently — app looks fine but isn't working | Show sync status in menubar icon (badge/color change on error) |
| OAuth flows that open a browser tab the user can't close cleanly | Confusing auth experience, multiple browser tabs accumulate | Use local server redirect that self-closes the browser tab after auth |
| Popping invite for meetings the user already joined | Redundant interruption | Check Zoom meeting status before triggering; skip if user is already in meeting |
| Ringing for cancelled/updated meetings | Alert for meetings that no longer exist | Respect `status: "cancelled"` from Google Calendar; re-read event before triggering |
| No option to snooze or dismiss the next meeting ring | User feels trapped — only accept/decline via Zoom popup | Before triggering, show pre-ring menubar notification with "Snooze 5 min" option |

---

## "Looks Done But Isn't" Checklist

- [ ] **Zoom invite trigger:** Works in development with your own hosted test meeting — verify it works for a meeting you did NOT create (attendee role, not host)
- [ ] **Google OAuth:** Works on your own Google account in Testing mode — verify tokens still work after 7 days by checking Production mode is enabled before any external testers
- [ ] **macOS background timing:** Works when app is frontmost window — verify timing accuracy when app has been backgrounded for 30+ minutes with screen locked
- [ ] **Sleep/wake handling:** Timer fires correctly after normal use — test with Mac that sleeps and wakes while a meeting is due; verify the trigger fires within ±30 seconds of scheduled time
- [ ] **Recurring events:** Works for standalone events — test with weekly recurring Zoom meeting, verify DST boundary week still shows correct start time
- [ ] **Cancelled meetings:** Ring fires correctly when event is active — cancel a Google Calendar event 5 minutes before scheduled time, verify ring does NOT fire
- [ ] **Enterprise Zoom account:** Works with personal Zoom account — test with a corporate Zoom account to verify OAuth authorization is not blocked by admin policy
- [ ] **Distribution:** App runs on developer machine — test on a fresh Mac that has never installed the app to verify notarization passes Gatekeeper
- [ ] **Token refresh:** Works on day 1 — test on day 8+ to confirm both Google and Zoom token refresh works without re-authorization prompt

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| `participant.invite` only works on live meetings — core feature broken | HIGH | Pivot to deep-link approach (`zoommtg://` URL scheme) to open Zoom and auto-join; this is a full redesign of the trigger mechanism |
| Zoom private app user limit hit (100 users) | MEDIUM | Expedite Marketplace submission; in the interim, manage a waitlist and add users as old ones deauthorize |
| Google OAuth tokens expired across all users (7-day issue) | MEDIUM | Push app update that detects expired tokens and re-prompts users; move to Production status immediately |
| macOS Gatekeeper blocks distribution | LOW-MEDIUM | Set up Developer ID signing + notarization (1-2 day setup); re-release; existing users need to re-download |
| Push notification channel expiry breaks calendar sync | LOW | Add renewal logic; all missed changes recovered on next full sync |
| Classic Zoom scopes deprecated mid-development | MEDIUM | Rebuild app registration with granular scopes; existing authorized users must re-authorize |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| `participant.invite` requires live meeting | Phase 1 (technical spike) | API call to `participant.invite` succeeds on a meeting you don't host |
| Zoom private app user limits | Phase 1 (app registration) | App registered as user-level; Marketplace submission track planned |
| Enterprise Zoom OAuth blocks | Phase 2 (Zoom OAuth) | OAuth flow tested with non-admin corporate Zoom account |
| Google refresh token 7-day expiry | Phase 2 (Google OAuth) | OAuth consent screen in "Production" status before first external tester |
| App Nap and sleep timer drift | Phase 3 (background daemon) | Timer accuracy tested after 30 min background + sleep/wake cycle |
| Zoom granular scopes | Phase 1 (app registration) | All scope strings match granular format; no classic scope strings in codebase |
| Google Calendar push channel expiry | Phase 2 (calendar sync) | Channel renewal runs before expiry; tested by manually expiring channel in staging |
| macOS notarization requirement | Phase 1 (project setup) | Fresh Mac install test passes Gatekeeper without any overrides |
| Recurring event DST drift | Phase 2 (calendar sync) | Weekly recurring event across DST boundary shows correct local time |
| Cancelled event ring | Phase 2 (calendar sync) | Cancel event 5 min before time; confirm no popup fires |

---

## Sources

- [Zoom In-Meeting Controls endpoint discussion](https://devforum.zoom.us/t/what-in-meeting-features-are-controllable-by-the-in-meeting-controls-endpoint-live-meetings-meetingid-events/74001) — confirms `participant.invite` scope, notes limited feature set
- [Zoom Rate Limits documentation](https://developers.zoom.us/docs/api/rate-limits/) — specific per-second and per-day limits by account tier
- [Zoom App Review Process](https://developers.zoom.us/docs/distribute/app-review-process/) — review requirements including TDD, OWASP testing
- [Zoom Sharing Private and Beta Apps](https://developers.zoom.us/docs/distribute/sharing-private-and-beta-apps/) — 10/100 user limits, 4-week URL expiry
- [Zoom Granular Scopes Migration](https://developers.zoom.us/docs/integrations/migrate/) — classic scopes deprecated March 2024
- [Zoom "You cannot authorize" forum thread](https://devforum.zoom.us/t/you-cannot-authorize-because-of-required-permissions/105996) — enterprise admin blocking pattern
- [Google Calendar Push Notifications](https://developers.google.com/workspace/calendar/api/guides/push) — 7-day channel expiry, no auto-renewal
- [Google Calendar Quota Documentation](https://developers.google.com/workspace/calendar/api/guides/quota) — quota limits, exponential backoff guidance
- [Google OAuth Refresh Token 7-Day Expiry](https://support.google.com/cloud/answer/15549945) — Testing mode behavior
- [Google OAuth for Native Apps](https://developers.google.com/identity/protocols/oauth2/native-app) — PKCE flow, localhost redirect patterns
- [Apple Energy Efficiency Guide — Timers](https://developer.apple.com/library/archive/documentation/Performance/Conceptual/power_efficiency_guidelines_osx/Timers.html) — App Nap timer throttling
- [Apple Energy Efficiency Guide — App Nap](https://developer.apple.com/library/archive/documentation/Performance/Conceptual/power_efficiency_guidelines_osx/AppNap.html) — background app behavior
- [macOS Sequoia Gatekeeper changes](https://developer.apple.com/news/?id=saqachfa) — Control-click bypass removed, stricter notarization enforcement
- [NSWorkspace didWakeNotification](https://developer.apple.com/documentation/appkit/nsworkspace/didwakenotification) — sleep/wake handling API

---
*Pitfalls research for: Zoom Caller — macOS meeting auto-join desktop app*
*Researched: 2026-03-25*
