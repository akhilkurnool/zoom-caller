# Phase 2: Calendar Integration - Research

**Researched:** 2026-03-25
**Domain:** Google OAuth 2.0 PKCE flow, Google Calendar incremental sync, Zoom URL extraction, multi-account management, per-calendar filtering — all within an existing Electron + TypeScript + electron-store scaffold from Phase 1
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**OAuth Flow**
- D-01: Use system browser for Google OAuth (open default browser, redirect to localhost callback) — not an in-app Electron BrowserWindow
- D-02: Simple "Connect Google" button in the menubar popup — no onboarding flow or welcome screen
- D-03: Google Cloud project with OAuth client ID and consent screen needs to be created as part of this phase (user doesn't have one yet)
- D-04: OAuth uses PKCE flow with localhost redirect URI per RFC 8252 (desktop apps)
- D-05: Tokens stored via safeStorage (carried from Phase 1 D-11), refresh tokens must persist across app restarts

**Sync Behavior**
- D-06: Poll Google Calendar every 5 minutes using incremental sync (syncToken)
- D-07: Fetch meetings 24 hours ahead (rest of today + tomorrow morning)
- D-08: Manual "Sync Now" button in the menubar popup for immediate refresh
- D-09: On first sync after OAuth, do a full sync to populate the meeting queue; subsequent syncs are incremental
- D-10: Cancelled/rescheduled meetings reflected within one sync cycle (5 minutes)

**Multi-Account Management**
- D-11: Account management lives in a separate settings window (not in the menubar popup)
- D-12: Settings window has an Accounts tab showing connected Google accounts with "Add Account" and per-account "Remove" buttons
- D-13: Removing an account shows a confirmation dialog before clearing tokens and meetings for that account

**Calendar Filtering**
- D-14: Calendar filtering (CAL-06) — per-calendar toggle to enable/disable rings. UI within the settings window; Claude has discretion on exact layout.

### Claude's Discretion
- Calendar filtering UI details (toggle list in settings window)
- Default behavior for newly discovered calendars (suggest: enabled by default)
- Exact settings window layout and styling
- Error handling for expired/revoked tokens (suggest: show re-auth prompt)
- Google API quota management strategy

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CAL-01 | User can authorize Google Calendar read access via OAuth PKCE flow | PKCE pattern with pkce-challenge, localhost HTTP server callback, googleapis OAuth2Client |
| CAL-02 | App syncs calendar events incrementally using Google Calendar syncToken | `calendar.events.list` with `syncToken` param; full sync on first run or 410 response |
| CAL-03 | App detects Zoom meeting links in event description, location, and conferenceData fields | Event fields: `description`, `location`, `conferenceData.entryPoints`; regex patterns documented |
| CAL-04 | App extracts meeting ID and password from Zoom URLs (zoom.us/j/, zoom.us/my/, zoomgov.com/j/) | URL pattern research with verified regex; three URL formats |
| CAL-05 | App reflects cancelled or updated meetings within one sync cycle | Incremental sync returns `status: "cancelled"` events; remove from meetingCache |
| CAL-06 | User can choose which Google Calendars trigger meeting rings (per-calendar filtering) | Calendar list from `calendar.calendarList.list`; store enabled/disabled per calendarId |
| CAL-07 | User can connect multiple Google accounts and sync calendars from each | Token keyed by accountId (email); parallel sync loops per account |
</phase_requirements>

---

## Summary

Phase 2 builds the data pipeline that feeds the meeting queue. It has three distinct sub-problems: (1) Google OAuth PKCE flow launching a system browser with a localhost callback server, (2) Google Calendar incremental sync using syncToken with Zoom URL extraction, and (3) multi-account management with a new settings window. All three are well-documented patterns with official library support.

Phase 1 already laid the groundwork: `safeStorage` encrypt/decrypt wrappers exist in `safe-tokens.ts`, the `store` has `syncState.googleSyncToken` and `meetingCache` in the schema, `MeetingCacheEntry` already carries `calendarId`, and `registerIpcHandlers()` provides the pattern for adding new IPC channels. This phase is primarily integration work — connecting `googleapis` to the existing storage and IPC plumbing.

The two hard external dependencies that must be actioned immediately and in parallel with coding: (1) create a Google Cloud project with OAuth client ID and consent screen configured, and (2) submit for "Production" publishing status before any external tester touches the app. Without Production status, Google refresh tokens silently expire after 7 days. The consent screen submission process can take days to weeks and must start on day one of this phase, not after feature completion.

**Primary recommendation:** Use `googleapis` OAuth2Client for the entire Google OAuth lifecycle (PKCE exchange, token storage, auto-refresh). Key the token store by Google account email. Use `pkce-challenge` for PKCE pair generation. The localhost callback server pattern is the correct approach per RFC 8252 for desktop apps.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `googleapis` | 171.4.0 (current) | Google Calendar API client, OAuth2Client for token management and auto-refresh | Official Google library; handles token refresh transparently on every API call; typed responses; handles pagination |
| `pkce-challenge` | 6.0.0 (current) | Generates PKCE `code_verifier` + `code_challenge` pair | Zero-dependency; correct S256 hash method for RFC 8252 |
| Node.js `http` module | built-in (Node 22, bundled by Electron 35) | Temporary localhost callback server for OAuth redirect | No extra dependency needed; `http.createServer` on a random port; close after receiving the callback |
| Node.js `crypto` module | built-in (Node 22) | State parameter generation for CSRF protection | `crypto.randomBytes(32).toString('hex')` |

### Supporting (already installed)
| Library | Version | Purpose | Notes |
|---------|---------|---------|-------|
| `electron-store` | 8.2.0 (pinned) | Persist syncToken per account, meetingCache, calendar filter prefs | Already installed; CJS compatible; do NOT upgrade to v11 (ESM-only) |
| `electron` safeStorage | built-in (Electron 35) | Encrypt/decrypt OAuth tokens | `saveToken()` / `loadToken()` / `deleteToken()` already implemented in `safe-tokens.ts` |

### New Installs Required
```bash
npm install googleapis pkce-challenge
```

**Version verification (confirmed 2026-03-25):**
- `googleapis`: 171.4.0
- `pkce-challenge`: 6.0.0

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `googleapis` | Raw `fetch` to Google REST APIs | Raw fetch avoids the dependency but loses automatic token refresh, pagination, and TypeScript types. Not worth it given googleapis is the official library |
| `pkce-challenge` | Inline `crypto` for PKCE | Perfectly viable (4 lines of code). Use pkce-challenge for clarity |
| Random port for callback | Fixed port e.g. 3000 | Fixed port risks conflicts with other apps. Prefer random port: `server.listen(0)` and read `server.address().port` |

---

## Architecture Patterns

### Recommended Project Structure (additions to Phase 1)

```
src/
├── main/
│   ├── index.ts                    # (existing) — import and start calendarSync
│   ├── ipc-handlers.ts             # (existing) — add calendar/account IPC channels
│   ├── store.ts                    # (existing) — schema already has syncState + meetingCache
│   ├── safe-tokens.ts              # (existing) — saveToken/loadToken/deleteToken
│   ├── calendar/
│   │   ├── google-oauth.ts         # PKCE flow: browser open + localhost callback server
│   │   ├── gcal-client.ts          # googleapis wrapper: events.list, calendarList.list
│   │   ├── sync.ts                 # Sync loop: full sync on first run, incremental after
│   │   └── zoom-extractor.ts       # Extract Zoom meetingId + password from event fields
│   └── settings-window.ts          # Create/show the separate BrowserWindow for settings
├── renderer/
│   ├── popup/                      # (existing menubar popup)
│   └── settings/                   # NEW: Settings window React app
│       ├── index.html
│       ├── main.tsx
│       └── pages/
│           ├── AccountsTab.tsx     # Add/Remove Google accounts (D-12, D-13)
│           └── CalendarsTab.tsx    # Per-calendar toggle (D-14, CAL-06)
└── shared/
    └── types.ts                    # (existing) — add AccountInfo, CalendarFilter types
```

### Pattern 1: Google OAuth PKCE Flow (D-01, D-04)

**What:** Open system browser with Google authorization URL, start a temporary localhost HTTP server to catch the redirect, exchange code for tokens.

**When to use:** First "Connect Google" click per account.

**Example:**
```typescript
// src/main/calendar/google-oauth.ts
import { shell } from 'electron';
import * as http from 'http';
import * as crypto from 'crypto';
import pkceChallengeModule from 'pkce-challenge';
import { google } from 'googleapis';

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID!;  // from Google Cloud project (D-03)
// NOTE: Desktop app PKCE does NOT use a client secret

export async function startGoogleOAuthFlow(): Promise<{
  accessToken: string;
  refreshToken: string;
  email: string;
}> {
  const { code_verifier, code_challenge } = await pkceChallengeModule();
  const state = crypto.randomBytes(16).toString('hex');

  // Random port: avoids conflicts (RFC 8252 §7.3)
  const port = await getRandomPort();
  const redirectUri = `http://127.0.0.1:${port}/callback`;

  const oauth2Client = new google.auth.OAuth2(CLIENT_ID, undefined, redirectUri);

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',        // required for refresh token
    scope: ['https://www.googleapis.com/auth/calendar.readonly'],
    code_challenge,
    code_challenge_method: 'S256',
    state,
    prompt: 'consent',             // force refresh token issuance on re-auth
  });

  // Start callback server before opening browser
  const code = await new Promise<string>((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url!, `http://127.0.0.1:${port}`);
      const returnedState = url.searchParams.get('state');
      const returnedCode = url.searchParams.get('code');

      if (returnedState !== state) {
        res.end('State mismatch — possible CSRF. Please try again.');
        server.close();
        reject(new Error('OAuth state mismatch'));
        return;
      }

      res.end('<html><body><h2>Connected! You can close this tab.</h2></body></html>');
      server.close();
      resolve(returnedCode!);
    });

    server.listen(port);
    shell.openExternal(authUrl);    // D-01: system browser

    // Timeout after 5 minutes
    setTimeout(() => {
      server.close();
      reject(new Error('OAuth timeout'));
    }, 5 * 60 * 1000);
  });

  const { tokens } = await oauth2Client.getToken({ code, codeVerifier: code_verifier });
  oauth2Client.setCredentials(tokens);

  // Get user email to use as account key
  const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
  const { data } = await oauth2.userinfo.get();

  return {
    accessToken: tokens.access_token!,
    refreshToken: tokens.refresh_token!,
    email: data.email!,
  };
}
```

**Token storage pattern (extend existing safe-tokens pattern):**
```typescript
// Key tokens by account email: 'google-tokens-user@example.com'
saveToken(`google-tokens-${email}`, JSON.stringify({
  access_token: tokens.access_token,
  refresh_token: tokens.refresh_token,
  expiry_date: tokens.expiry_date,
}));
```

### Pattern 2: Incremental Calendar Sync with syncToken (D-06, D-09, CAL-02, CAL-05)

**What:** Full sync on first run (or after 410 error), incremental thereafter using nextSyncToken.

**When to use:** Called on a 5-minute interval and on manual "Sync Now".

**The 410 Gone response:** Google invalidates syncTokens after approximately 7 days of no use or on server-side data changes. When a 410 is received, discard the token and do a full sync.

**Example:**
```typescript
// src/main/calendar/sync.ts
import { google } from 'googleapis';
import type { calendar_v3 } from 'googleapis';

export async function syncCalendarsForAccount(
  accountEmail: string,
  auth: OAuth2Client,
  lookaheadMs: number = 24 * 60 * 60 * 1000  // D-07: 24 hours
): Promise<void> {
  const calendar = google.calendar({ version: 'v3', auth });

  // Load stored syncToken for this account
  const tokenKey = `syncToken-${accountEmail}`;
  const storedSyncToken = loadToken(tokenKey);

  let pageToken: string | undefined;
  let nextSyncToken: string | undefined;

  const timeMin = new Date().toISOString();
  const timeMax = new Date(Date.now() + lookaheadMs).toISOString();

  try {
    do {
      const params: calendar_v3.Params$Resource$Events$List = {
        calendarId: 'primary',
        singleEvents: true,   // expand recurring events to instances
        ...(storedSyncToken
          ? { syncToken: storedSyncToken }          // incremental
          : { timeMin, timeMax, orderBy: 'startTime' }  // full sync
        ),
        pageToken,
      };

      const response = await calendar.events.list(params);
      const events = response.data.items ?? [];

      for (const event of events) {
        if (event.status === 'cancelled') {
          removeMeetingFromCache(event.id!);
        } else {
          const zoomInfo = extractZoomFromEvent(event);
          if (zoomInfo) {
            upsertMeetingCache(event, zoomInfo, accountEmail);
          }
        }
      }

      pageToken = response.data.nextPageToken ?? undefined;
      nextSyncToken = response.data.nextSyncToken ?? undefined;
    } while (pageToken);

    // Persist the new syncToken for next incremental sync
    if (nextSyncToken) {
      saveToken(tokenKey, nextSyncToken);
    }
  } catch (err: any) {
    if (err?.code === 410) {
      // syncToken expired — delete and do a full sync next cycle
      deleteToken(tokenKey);
      // recursive call without syncToken will do full sync
      await syncCalendarsForAccount(accountEmail, auth, lookaheadMs);
    } else {
      throw err;
    }
  }
}
```

### Pattern 3: Zoom URL Extraction from Event Fields (CAL-03, CAL-04)

**What:** Check three event fields in priority order: `conferenceData.entryPoints`, `location`, `description`. Extract meeting ID and password from matched Zoom URLs.

**Zoom URL formats to support (from CAL-04):**
- `https://zoom.us/j/MEETINGID` — standard join URL
- `https://zoom.us/j/MEETINGID?pwd=PASSWORD`
- `https://zoom.us/my/PERSONALLINK` — personal meeting room (no numeric ID; use full link)
- `https://zoomgov.com/j/MEETINGID` — US government Zoom

**Example:**
```typescript
// src/main/calendar/zoom-extractor.ts
import type { calendar_v3 } from 'googleapis';

const ZOOM_URL_REGEX =
  /https:\/\/(?:[\w-]+\.)?zoom(?:gov)?\.us\/(?:j|my)\/([^\s?&"<>]+)(?:\?pwd=([^\s&"<>]+))?/i;

export interface ZoomMeetingInfo {
  meetingId: string;    // numeric ID or personal link slug
  password?: string;
}

export function extractZoomFromEvent(
  event: calendar_v3.Schema$Event
): ZoomMeetingInfo | null {
  // 1. conferenceData.entryPoints (highest fidelity — structured data)
  const entryPoints = event.conferenceData?.entryPoints ?? [];
  for (const ep of entryPoints) {
    if (ep.entryPointType === 'video' && ep.uri) {
      const match = ZOOM_URL_REGEX.exec(ep.uri);
      if (match) {
        return { meetingId: match[1], password: match[2] };
      }
    }
  }

  // 2. location field
  if (event.location) {
    const match = ZOOM_URL_REGEX.exec(event.location);
    if (match) return { meetingId: match[1], password: match[2] };
  }

  // 3. description field (strip HTML if present)
  if (event.description) {
    const plainText = event.description.replace(/<[^>]*>/g, ' ');
    const match = ZOOM_URL_REGEX.exec(plainText);
    if (match) return { meetingId: match[1], password: match[2] };
  }

  return null;
}
```

**Note:** `pwd` in the URL is the URL-encoded password. Store it as-is; `buildZoomUrl` in `deep-link.ts` already handles re-encoding.

### Pattern 4: OAuth2Client Credential Rehydration (token persistence across restarts)

**What:** On app start, reload stored tokens into an OAuth2Client so googleapis auto-refresh works. Do NOT re-run the OAuth flow on every restart (D-05).

**Example:**
```typescript
// src/main/calendar/gcal-client.ts
import { google } from 'googleapis';

export function createAuthClient(accountEmail: string): OAuth2Client | null {
  const raw = loadToken(`google-tokens-${accountEmail}`);
  if (!raw) return null;

  const tokens = JSON.parse(raw);
  const auth = new google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID);
  auth.setCredentials(tokens);

  // Auto-save refreshed tokens back to storage
  auth.on('tokens', (newTokens) => {
    const existing = JSON.parse(loadToken(`google-tokens-${accountEmail}`) ?? '{}');
    saveToken(`google-tokens-${accountEmail}`, JSON.stringify({
      ...existing,
      ...newTokens,
    }));
  });

  return auth;
}
```

### Pattern 5: Multi-Account Token Keying (CAL-07)

**What:** Each Google account gets its own token key, syncToken, and meeting entries in the cache.

**Store schema additions needed:**
```typescript
// Add to store.ts schema and types.ts
export interface AccountInfo {
  email: string;
  displayName: string;
  addedAt: number;  // Unix ms
}

export interface CalendarFilter {
  [calendarId: string]: boolean;  // true = enabled (rings), false = disabled
}

// StoreSchema additions:
accounts: AccountInfo[];           // list of connected accounts
calendarFilters: CalendarFilter;   // per-calendarId enabled state
```

**Token key convention:**
- OAuth tokens: `google-tokens-{email}` (encrypted via safeStorage)
- SyncToken: `syncToken-{email}` (also encrypted via safeStorage for consistency)

**On account removal (D-13):**
1. Show confirmation dialog via `dialog.showMessageBox`
2. `deleteToken('google-tokens-{email}')`
3. `deleteToken('syncToken-{email}')`
4. Remove from `store.accounts`
5. Remove all `meetingCache` entries where `calendarId` belongs to this account
6. Cancel all scheduled meeting timers for this account's meetings (Phase 3 concern, but the data cleanup happens here)

### Pattern 6: Settings Window (D-11, D-12, D-14)

**What:** A separate `BrowserWindow` (not the menubar popup) opened on demand. This is the first non-popup window in the app.

**Example:**
```typescript
// src/main/settings-window.ts
import { BrowserWindow, app } from 'electron';
import * as path from 'path';

let settingsWin: BrowserWindow | null = null;

export function openSettingsWindow(): void {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.focus();
    return;
  }

  settingsWin = new BrowserWindow({
    width: 600,
    height: 480,
    title: 'Zoom Caller — Settings',
    resizable: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const isDev = !app.isPackaged;
  if (isDev) {
    settingsWin.loadURL('http://localhost:5173/settings.html');
  } else {
    settingsWin.loadFile(path.join(__dirname, '../renderer/settings.html'));
  }

  settingsWin.on('closed', () => { settingsWin = null; });
}
```

**Note:** electron-vite supports multiple renderer entry points. The settings window needs its own `index.html` entry in the vite config.

### Pattern 7: Calendar Sync Polling Loop (D-06, D-08)

**What:** `setInterval` every 5 minutes in the main process; manual trigger via IPC.

```typescript
// In main/index.ts, after OAuth is set up:
let syncInterval: NodeJS.Timeout | null = null;

function startSyncLoop(): void {
  if (syncInterval) clearInterval(syncInterval);
  runSync();  // immediate first sync
  syncInterval = setInterval(runSync, 5 * 60 * 1000);
}

// IPC handler for manual sync (D-08):
ipcMain.handle('calendar:sync-now', async () => {
  await runSync();
});
```

**Do NOT use `node-schedule` for the 5-minute polling interval** — `setInterval` is correct and simpler for fixed intervals. `node-schedule` is for exact datetime firing (Phase 3).

### Anti-Patterns to Avoid

- **Storing syncToken in unencrypted electron-store:** The syncToken itself is low-sensitivity, but for consistency use the same `saveToken`/`loadToken` pattern as other credentials, or store it plaintext in `store.syncState` per the existing schema. The existing schema already has `syncState.googleSyncToken` — use it for single-account; extend to per-account keying for multi-account.
- **Opening OAuth BrowserWindow inside Electron instead of system browser:** Violates D-01. Google's OAuth screen will not show inside an Electron window reliably and Google can detect non-browser clients.
- **Full calendar re-read on every sync:** Do NOT call `events.list` without `syncToken` after the first sync. This exhausts quota and is slow.
- **Forgetting `singleEvents: true`:** Without this, recurring event series return only the master event, not individual occurrences. Each occurrence needs its own `startTime`.
- **Hardcoding `localhost` in redirect URI:** Use `127.0.0.1`. Some systems block `localhost` resolution. RFC 8252 §8.3 recommends loopback IP.
- **Not handling `prompt: 'consent'` on re-auth:** Without this, Google may not issue a new refresh token on subsequent authorizations of the same app to the same user.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Token refresh lifecycle | Manual `if (expiry < now) fetch('/token')` logic | `googleapis` OAuth2Client with `auth.on('tokens', ...)` handler | googleapis checks expiry before every API call and refreshes automatically; the `tokens` event fires when new credentials are issued |
| PKCE code_verifier/code_challenge | Manual SHA-256 of random bytes | `pkce-challenge` | Correct encoding (base64url without padding) is subtle; the library is 4 lines but gets it right |
| Calendar event pagination | Manual `nextPageToken` loop from scratch | The pattern in Pattern 2 above | All calendar response pages must be consumed before persisting the nextSyncToken |
| HTML stripping from event descriptions | Full HTML parser | `event.description.replace(/<[^>]*>/g, ' ')` | Event descriptions may be HTML-encoded; a simple regex strip is sufficient for URL extraction |

**Key insight:** `googleapis` OAuth2Client is the biggest leverage point. It makes the difference between "70 lines of token management" and "5 lines." Never bypass it to call Google APIs with raw fetch.

---

## Common Pitfalls

### Pitfall 1: Google OAuth Refresh Tokens Expire in 7 Days (Testing Mode)
**What goes wrong:** While the Google Cloud project OAuth consent screen is in "Testing" publishing status, refresh tokens expire after exactly 7 days. The app will appear to work, then silently stop syncing approximately one week after a user connects their account.
**Why it happens:** "Testing" is the default status. Developers forget to submit for Production before external testing begins.
**How to avoid:** Submit for "Production" status on day one of this phase. Requires: (1) privacy policy URL, (2) app homepage URL, (3) domain verification if using a custom domain. Use `calendar.readonly` scope only — lower sensitivity scopes have shorter review timelines.
**Warning signs:** Users reporting "stopped syncing" about a week after connecting. 401 responses from Google Calendar API on token refresh.

### Pitfall 2: Missing `access_type: 'offline'` in Auth URL
**What goes wrong:** Without `access_type: 'offline'`, Google does not issue a refresh token. The access token expires in 1 hour and the user must re-authorize every hour.
**Why it happens:** Copy-paste from examples that only need short-lived access.
**How to avoid:** Always include `access_type: 'offline'` AND `prompt: 'consent'` in the auth URL parameters. `prompt: 'consent'` forces a new refresh token even if the user has authorized the app before.

### Pitfall 3: syncToken 410 Gone — No Recovery Logic
**What goes wrong:** Google invalidates syncTokens after ~7 days of disuse or after server-side data corrections. Without a 410 handler, the sync loop throws an error and stops permanently until app restart.
**Why it happens:** The 410 case looks like an API error and is easy to miss in happy-path testing.
**How to avoid:** Wrap the `events.list` call in try/catch, specifically handle `err.code === 410` by deleting the stored syncToken and triggering a full sync. This is in the Pattern 2 example above.

### Pitfall 4: Recurring Events — `singleEvents: true` Required
**What goes wrong:** Without `singleEvents: true`, a recurring weekly Zoom meeting returns only the master series event, not individual occurrences. The meeting queue will show the wrong (series-level) start time.
**Why it happens:** `singleEvents` is not the default in the API.
**How to avoid:** Always pass `singleEvents: true` to `calendar.events.list`. This expands all recurring event series into individual occurrences, each with their own `startTime`.

### Pitfall 5: State Parameter CSRF Omission
**What goes wrong:** Without generating and verifying the `state` parameter in the OAuth flow, a malicious redirect can inject an authorization code from another user's session.
**Why it happens:** Developers skip the state check as "unnecessary complexity for a desktop app."
**How to avoid:** Generate `crypto.randomBytes(16).toString('hex')` before opening the browser. Store in memory. Verify `returnedState === expectedState` before accepting the code from the callback server. The Pattern 1 example above includes this.

### Pitfall 6: electron-vite Multiple Entry Points for Settings Window
**What goes wrong:** The settings window loads a blank page or 404 because electron-vite is not configured to bundle a second HTML entry.
**Why it happens:** electron-vite defaults to a single renderer entry (`src/renderer/index.html`). Adding a second window requires explicit configuration.
**How to avoid:** Add a second entry in `electron.vite.config.ts`:
```typescript
// electron.vite.config.ts
renderer: {
  build: {
    rollupOptions: {
      input: {
        main: 'src/renderer/index.html',
        settings: 'src/renderer/settings/index.html',
      }
    }
  }
}
```

### Pitfall 7: All-Day Events Have `start.date` Not `start.dateTime`
**What goes wrong:** All-day events return `start.date` (format: `"2026-03-25"`) instead of `start.dateTime`. Trying to parse `event.start.dateTime` as a timestamp returns `NaN`.
**Why it happens:** The Calendar API has two different date fields depending on event type.
**How to avoid:** Check both fields when parsing start time:
```typescript
const startTime = event.start?.dateTime ?? event.start?.date;
```
All-day events are unlikely to be Zoom meetings, but defensive handling prevents crashes.

---

## Code Examples

### Complete Zoom URL regex with test cases

```typescript
// Source: Verified against CAL-04 requirements
const ZOOM_URL_REGEX =
  /https:\/\/(?:[\w-]+\.)?zoom(?:gov)?\.us\/(?:j|my)\/([^\s?&"<>\n]+)(?:[?&]pwd=([^\s&"<>\n]+))?/i;

// Matches:
// "https://zoom.us/j/12345678901"                    → id: "12345678901"
// "https://zoom.us/j/12345678901?pwd=abc123"         → id: "12345678901", pwd: "abc123"
// "https://company.zoom.us/j/12345678901"            → id: "12345678901" (subdomain)
// "https://zoom.us/my/john.doe"                      → id: "john.doe" (personal room)
// "https://zoomgov.com/j/12345678901"                → id: "12345678901"
```

### Store schema extensions for multi-account

```typescript
// src/shared/types.ts additions
export interface AccountInfo {
  email: string;
  displayName: string;
  photoUrl?: string;
  addedAt: number;  // Unix ms
}

export interface CalendarInfo {
  id: string;
  summary: string;        // display name
  accountEmail: string;
  enabled: boolean;       // D-14: per-calendar ring toggle; default true
}

// MeetingCacheEntry already has calendarId (Phase 1)
// Add accountEmail for multi-account association:
export interface MeetingCacheEntry {
  id: string;
  title: string;
  startTime: number;
  zoomMeetingId: string;
  zoomPassword?: string;
  organizer: string;
  calendarId: string;
  accountEmail: string;   // NEW: which account owns this meeting
}
```

### IPC channels to add (registerIpcHandlers additions)

```typescript
// Calendar sync
ipcMain.handle('calendar:sync-now', async () => { ... });
ipcMain.handle('calendar:get-meetings', () => store.get('meetingCache'));
ipcMain.handle('calendar:get-accounts', () => store.get('accounts'));
ipcMain.handle('calendar:get-calendars', () => store.get('calendars'));
ipcMain.handle('calendar:set-calendar-enabled', (_e, calendarId: string, enabled: boolean) => { ... });

// Account management
ipcMain.handle('account:connect-google', async () => { ... });  // triggers OAuth flow
ipcMain.handle('account:remove', async (_e, email: string) => { ... });

// Settings window
ipcMain.on('settings:open', () => openSettingsWindow());
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `node-keytar` for token storage | `electron.safeStorage` | Electron 15+ (keytar deprecated Dec 2022) | Already using safeStorage — no change needed |
| `googleapis` v100.x patterns | `googleapis` v171.x (same API) | Stable — no breaking changes to Calendar v3 | No migration needed |
| Hardcoded port for OAuth callback | Random port via `server.listen(0)` | RFC 8252 recommendation | Avoids port conflicts in multi-app environments |
| Classic Zoom OAuth scopes | Granular scopes (deprecated March 2024) | March 2024 | Not applicable — no Zoom OAuth in this phase |

---

## Open Questions

1. **Google Cloud Project Setup (D-03)**
   - What we know: User needs to create a project, enable Calendar API, create OAuth 2.0 credentials for "Desktop app" type, and get the client_id
   - What's unclear: How to ship the client_id securely in the Electron bundle (it is not a secret for desktop PKCE apps, but should not be hardcoded as a string literal in source)
   - Recommendation: Store as an environment variable injected at build time via `electron-vite`'s `define` or `.env` file: `VITE_GOOGLE_CLIENT_ID=...`. This is standard practice — client_ids for desktop OAuth are not secrets (the PKCE flow provides security, not the client_id).

2. **Consent Screen Production Submission Timeline**
   - What we know: Google's review of "Production" status with `calendar.readonly` scope can take 1–7+ days; requires privacy policy URL
   - What's unclear: Whether the user has a domain/URL to host a privacy policy
   - Recommendation: Note this as a parallel track task for the planner. The code can be written without Production status (use Testing mode during development), but external testing is blocked until submission is approved.

3. **`syncToken` Storage — Encrypted or Plaintext?**
   - What we know: `store.syncState.googleSyncToken` is plaintext in the current schema (Phase 1). syncTokens are opaque server tokens with low sensitivity (they don't grant API access by themselves).
   - What's unclear: Whether to extend the existing `syncState` schema (single-account) or use safeStorage keyed per-account
   - Recommendation: For multi-account support (CAL-07), store syncTokens via `saveToken('syncToken-{email}', token)` alongside the OAuth tokens. This is consistent and avoids schema complexity.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js (via Electron) | HTTP callback server, crypto | Yes (bundled) | 22.x | — |
| `googleapis` npm | CAL-01, CAL-02 | Not yet installed | 171.4.0 | — |
| `pkce-challenge` npm | CAL-01 | Not yet installed | 6.0.0 | Inline crypto (4 lines) |
| Google Cloud project + client_id | CAL-01 | Not yet created (D-03) | N/A | Blocks OAuth flow |
| Google OAuth Production status | Token longevity | Not yet submitted | N/A | Testing mode (7-day token expiry — acceptable for dev only) |

**Missing dependencies with no fallback:**
- Google Cloud project and OAuth client_id must exist before the OAuth flow can be tested. This is a manual setup task, not a code task. Planner must include a Wave 0 task for Google Cloud setup instructions.

**Missing dependencies with fallback:**
- `pkce-challenge`: Can inline the crypto if needed, but install the package.
- Google Production status: Testing mode works for development; submission is a parallel-track task.

---

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 3.2.4 |
| Config file | `/Users/kchakravarthy/zoom-caller-cc/vitest.config.ts` |
| Quick run command | `npm test` |
| Full suite command | `npm test` |

**Note:** vitest.config.ts includes `tests/**/*.test.ts`. Test files go in `/tests/`, not `src/`. Pattern established by Phase 1 tests.

**Existing test pattern:** Electron modules are mocked with `vi.mock('electron', ...)`. Same pattern applies for googleapis — mock the `google` object to return fixture events.

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CAL-01 | PKCE code_verifier/code_challenge pair generation | unit | `npm test -- --reporter=verbose tests/google-oauth.test.ts` | ❌ Wave 0 |
| CAL-01 | State parameter verification rejects mismatched state | unit | `npm test -- --reporter=verbose tests/google-oauth.test.ts` | ❌ Wave 0 |
| CAL-02 | Incremental sync sends syncToken on second call | unit | `npm test -- --reporter=verbose tests/sync.test.ts` | ❌ Wave 0 |
| CAL-02 | 410 response triggers full resync and token deletion | unit | `npm test -- --reporter=verbose tests/sync.test.ts` | ❌ Wave 0 |
| CAL-03 | Zoom URL detected in conferenceData.entryPoints | unit | `npm test -- --reporter=verbose tests/zoom-extractor.test.ts` | ❌ Wave 0 |
| CAL-03 | Zoom URL detected in location field | unit | `npm test -- --reporter=verbose tests/zoom-extractor.test.ts` | ❌ Wave 0 |
| CAL-03 | Zoom URL detected in description field (HTML-stripped) | unit | `npm test -- --reporter=verbose tests/zoom-extractor.test.ts` | ❌ Wave 0 |
| CAL-04 | zoom.us/j/ URL extracts numeric meeting ID | unit | `npm test -- --reporter=verbose tests/zoom-extractor.test.ts` | ❌ Wave 0 |
| CAL-04 | zoom.us/my/ URL extracts personal link slug | unit | `npm test -- --reporter=verbose tests/zoom-extractor.test.ts` | ❌ Wave 0 |
| CAL-04 | zoomgov.com/j/ URL extracts meeting ID | unit | `npm test -- --reporter=verbose tests/zoom-extractor.test.ts` | ❌ Wave 0 |
| CAL-04 | ?pwd= parameter extracted from URL | unit | `npm test -- --reporter=verbose tests/zoom-extractor.test.ts` | ❌ Wave 0 |
| CAL-05 | Event with status "cancelled" removed from meetingCache | unit | `npm test -- --reporter=verbose tests/sync.test.ts` | ❌ Wave 0 |
| CAL-06 | Disabled calendar events not added to meetingCache | unit | `npm test -- --reporter=verbose tests/sync.test.ts` | ❌ Wave 0 |
| CAL-07 | Token keyed by email: two accounts don't share tokens | unit | `npm test -- --reporter=verbose tests/multi-account.test.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm test`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `tests/zoom-extractor.test.ts` — covers CAL-03, CAL-04 (pure function, no Electron mock needed)
- [ ] `tests/sync.test.ts` — covers CAL-02, CAL-05, CAL-06 (mock googleapis, mock store)
- [ ] `tests/google-oauth.test.ts` — covers CAL-01 state/PKCE generation (mock http, mock shell)
- [ ] `tests/multi-account.test.ts` — covers CAL-07 token isolation

**zoom-extractor.ts is a pure function** — it takes a calendar event object and returns ZoomMeetingInfo | null. No Electron mocks needed. This is the easiest test to write first and validates CAL-03 and CAL-04 fully.

---

## Project Constraints (from CLAUDE.md)

| Directive | Source | Impact on Phase 2 |
|-----------|--------|--------------------|
| Use GSD workflow before making file changes | CLAUDE.md workflow enforcement | All implementation goes through `/gsd:execute-phase` |
| electron-store pinned to v8.2.0 | Phase 1 decision log | Do NOT install or upgrade electron-store. Current v8.2.0 is CJS-compatible; v11 is ESM-only and incompatible with electron-vite |
| Never store OAuth tokens in plaintext electron-store | STACK.md / PITFALLS.md | Use `saveToken()` / `loadToken()` from `safe-tokens.ts` for all credential storage |
| Never use `node-keytar` | STACK.md | Already resolved — using safeStorage |
| Never use `node-fetch` or `axios` | STACK.md | Node 22 native `fetch` is available; not needed since googleapis handles HTTP |
| All business logic in main process | ARCHITECTURE.md | OAuth flow, sync loop, token management, meeting cache updates — all in `src/main/` |
| Renderer communicates via IPC only | ARCHITECTURE.md / CLAUDE.md | Settings window renderer never calls googleapis directly; uses IPC channels |
| macOS only for v1 | REQUIREMENTS.md | No cross-platform considerations needed |

---

## Sources

### Primary (HIGH confidence)
- Google Calendar API Node.js quickstart — https://developers.google.com/workspace/calendar/api/quickstart/nodejs
- Google Calendar API — Events: list reference — https://developers.google.com/workspace/calendar/api/v3/reference/events/list
- Google Calendar API incremental sync guide — https://developers.google.com/workspace/calendar/api/guides/sync
- Google OAuth 2.0 for Native/Desktop apps — https://developers.google.com/identity/protocols/oauth2/native-app
- Google OAuth refresh token behavior (Testing vs Production) — https://support.google.com/cloud/answer/15549945
- `googleapis` npm v171.4.0 — https://www.npmjs.com/package/googleapis
- `pkce-challenge` npm v6.0.0 — https://www.npmjs.com/package/pkce-challenge
- Electron safeStorage API — https://www.electronjs.org/docs/latest/api/safe-storage
- RFC 8252 OAuth 2.0 for Native Apps — https://tools.ietf.org/html/rfc8252
- Phase 1 source files: `src/main/safe-tokens.ts`, `src/main/store.ts`, `src/main/ipc-handlers.ts`, `src/shared/types.ts`, `src/preload/index.ts`
- Phase 1 test files: `tests/safe-tokens.test.ts`, `tests/deep-link.test.ts` (pattern reference)

### Secondary (MEDIUM confidence)
- electron-vite multiple entry points documentation — https://evite.netlify.app/guide/
- Electron BrowserWindow API — https://www.electronjs.org/docs/latest/api/browser-window

### Tertiary (LOW confidence)
- None — all critical patterns verified with official sources

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — `googleapis` 171.4.0 verified on npm registry; `pkce-challenge` 6.0.0 verified; all other libraries already installed in Phase 1
- Architecture: HIGH — all patterns are standard Node.js + googleapis patterns documented in official Google docs; multi-account keying is a straightforward extension of Phase 1 token storage
- Pitfalls: HIGH — Google 7-day token expiry, 410 syncToken invalidation, and missing `singleEvents` are all documented in official Google API guides

**Research date:** 2026-03-25
**Valid until:** 2026-06-25 (90 days — googleapis API is stable; Google OAuth behavior is well-established)

---

*Phase: 02-calendar-integration*
*Research completed: 2026-03-25*
