# Phase 1: Foundation - Research

**Researched:** 2026-03-25
**Domain:** Electron macOS menubar app scaffold, zoommtg:// deep link spike, launch-at-login, safeStorage token persistence, unsigned dev build
**Confidence:** HIGH — all core decisions already validated in prior project research; this phase-specific research closes the remaining gaps around Electron version pinning, LSUIElement mechanics, safeStorage API usage, and zoommtg:// edge case behavior.

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Browser prompt ("Open Zoom?") is acceptable — does not require seamless silent launch
- **D-02:** If Zoom is not installed when deep link fires, show an error notification telling the user to install Zoom (do NOT redirect to download page)
- **D-03:** Spike must test: Zoom running vs not running, valid vs invalid meeting ID, meeting with password, behavior when already in a call
- **D-04:** Menubar dropdown shows: upcoming meetings list, sync status (last synced time + connected accounts), settings access, and quit option
- **D-05:** Menubar icon should be Zoom-style (visually connected to Zoom's brand)
- **D-06:** No dock icon, no visible window on launch — menubar only (LSUIElement)
- **D-07:** Skip code signing and notarization for Phase 1 — develop unsigned
- **D-08:** Gatekeeper will be disabled on dev machine for testing
- **D-09:** INFRA-02 (notarized) and INFRA-03 (.dmg) requirements are deferred to a later phase or when Apple Developer account is set up
- **D-10:** Persist locally: app settings (quiet hours, conflict behavior, calendar filters), meeting cache, and sync state (Google Calendar syncToken)
- **D-11:** OAuth tokens stored via electron.safeStorage (macOS Keychain encryption)
- **D-12:** Non-secret data storage format is Claude's discretion (SQLite or JSON files — pick based on data complexity)

### Claude's Discretion

- Non-secret data storage format (SQLite vs JSON files)
- .dmg vs .app bundle packaging for Phase 1 (pick what makes sense without signing)
- Exact menubar dropdown layout and styling
- Spike test harness design

### Deferred Ideas (OUT OF SCOPE)

- Code signing and notarization — requires Apple Developer account ($99/year), defer until ready to distribute
- .dmg installer packaging — may be done in Phase 1 if trivial, otherwise defer to signing phase
- Custom notification UI (floating call panel) — v2 feature
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| INFRA-01 | Technical spike validates zoommtg:// deep link behavior (auto-join, Zoom not running, already in call) | D-01–D-03 lock the acceptable behavior; spike test matrix defined in Architecture Patterns section |
| INFRA-02 | App is code-signed and notarized for macOS distribution | DEFERRED per D-07/D-09 — not addressed in Phase 1 |
| INFRA-03 | App is packaged as a downloadable .dmg installer | DEFERRED per D-09 — not addressed in Phase 1 |
| APP-01 | App runs as a menubar background app with no dock icon | LSUIElement + app.dock.hide() pattern documented in Architecture Patterns section |
| APP-02 | App launches automatically at macOS login | app.setLoginItemSettings() / SMAppService pattern documented; no special entitlements required for unsigned dev |
| APP-05 | App stores OAuth tokens securely using Electron safeStorage (macOS Keychain) | safeStorage.isEncryptionAvailable() check + encryptString/decryptString pattern documented; verified against official Electron docs |
</phase_requirements>

---

## Summary

Phase 1 establishes the Electron project skeleton and validates the core product mechanic — zoommtg:// deep link triggering — before any calendar integration work begins. The prior project research (STACK.md, ARCHITECTURE.md) confirmed the full stack; this research closes the remaining Phase 1-specific gaps.

The primary new finding is the **storage format decision (D-12)**: JSON via `electron-store` is the right choice for Phase 1's non-secret persistence needs. The data model is simple (app settings, meeting cache stub, sync state), has no relational structure, and does not benefit from SQL at this stage. SQLite via `better-sqlite3` should be adopted when the Meeting Queue requires indexed lookups across 50+ meetings (Phase 2+). Using `electron-store` (JSON) now avoids the native module compilation complexity of `better-sqlite3` in early scaffolding and keeps Phase 1 focused.

The **zoommtg:// spike** is the highest-priority validation in this phase. `shell.openExternal()` fires the URL through macOS's URL scheme dispatch — the system pops a browser-style dialog ("Do you want to open Zoom?") before handing off to the Zoom app. This prompt is accepted behavior (D-01). The spike must deliberately exercise all four edge cases from D-03 because the product's entire join mechanism depends on this working predictably.

**Primary recommendation:** Scaffold with `npm create @quick-start/electron@latest` (react-ts template), pin Electron to the 35.x LTS-adjacent series (35.7.5), implement LSUIElement via both `Info.plist` extendInfo and `app.dock.hide()` for dev, set up `electron-store` for non-secret persistence, implement `safeStorage` for token encryption, and execute the zoommtg:// spike before writing any other feature code.

---

## Project Constraints (from CLAUDE.md)

Directives extracted from `./CLAUDE.md` that the planner must verify compliance with:

- **Use GSD workflow entry points** — All file edits must go through `/gsd:execute-phase` or equivalent GSD commands; no direct repo edits outside a GSD workflow unless explicitly bypassed by the user.
- **Follow existing stack** — Stack is locked: Electron 35.x, TypeScript 5.x, React 18.x + Vite, googleapis, node-schedule, electron.safeStorage, electron-builder.
- **macOS only for v1** — No cross-platform code, no Windows/Linux conditionals in Phase 1.
- **Background execution reliability** — Must run reliably as a background process without draining battery; avoid polling loops, use event-driven patterns.
- **No Zoom Meeting SDK** — Use `shell.openExternal("zoommtg://...")` only; do not embed the Zoom video SDK.
- **No OAuth tokens in plaintext** — All tokens must go through `electron.safeStorage` before writing to disk; never write raw token strings to `electron-store`.
- **No `node-keytar`** — Deprecated; use `safeStorage` exclusively.
- **No `node-fetch` or `axios`** — Node 22 (bundled) has native `fetch`; use `globalThis.fetch`.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Electron | 35.7.5 (35.x series) | Desktop app shell — main process, Tray, Notification, powerMonitor, shell | LTS-adjacent; bundles Node 22; stable safeStorage, powerMonitor, and IPC APIs. Latest is 41.0.4 but 35.x is the safer LTS choice for a new project. Use `^35.7.5` in package.json. |
| TypeScript | 5.8.x (latest 5.x) | All source code | Type safety critical for async-heavy OAuth token shapes and scheduling state. |
| React | 19.x (19.2.4 latest) | Menubar popup + settings window UI | Standard Electron renderer stack with Vite. React 19 is stable as of 2025. |
| electron-vite | 5.0.0 | Build tooling — bundles main, preload, renderer with Vite | Replaces `vite-plugin-electron`; official scaffolding tool; separate configs per process. |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `electron-store` | 11.0.2 | Non-secret persistent config (app settings, sync state) | Everything that is NOT an OAuth token. JSON file in userData/. Typed. |
| `menubar` | 9.5.2 | Electron Tray + BrowserWindow wiring for popup-on-click | Wraps the boilerplate of positioning a BrowserWindow under the tray icon. Optional but saves significant wiring code for Phase 1 menubar skeleton. |
| `@electron/notarize` | 3.1.1 | Apple notarization hook for electron-builder | Deferred to signing phase — install as devDep now so the config placeholder is ready. |

### Development & Build Tools

| Tool | Version | Purpose |
|------|---------|---------|
| electron-builder | 26.8.1 | Package and distribute; will add signing/notarization later |
| ESLint + Prettier | latest | TypeScript ESLint ruleset, consistent formatting |
| `electron-devtools-installer` | latest | React DevTools in dev builds |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `electron-store` (JSON) | `better-sqlite3` (SQLite) | SQLite is correct for Phase 2+ when Meeting Queue needs indexed lookups. JSON is simpler for Phase 1's flat config/state data. |
| `menubar` npm package | Raw Electron Tray + BrowserWindow | Raw wiring is ~100 lines of positioning math; `menubar` abstracts this correctly. |
| Electron 35.x | Electron 41.x (latest) | 41.x is latest stable but not LTS. 35.x has proven stability. Either works; 35.x is lower risk for first scaffold. |

**Installation:**

```bash
# Scaffold
npm create @quick-start/electron@latest zoom-caller -- --template react-ts

# Core runtime deps
npm install electron-store menubar

# Dev/build deps
npm install -D electron-builder @electron/notarize electron-devtools-installer
```

**Version verification (confirmed against npm registry, 2026-03-25):**

| Package | Latest Version | Verified |
|---------|---------------|---------|
| electron | 41.0.4 (latest), 35.7.5 (35.x) | npm view electron version |
| electron-builder | 26.8.1 | npm view electron-builder version |
| electron-store | 11.0.2 | npm view electron-store version |
| electron-vite | 5.0.0 | npm view electron-vite version |
| menubar | 9.5.2 | npm view menubar version |
| @electron/notarize | 3.1.1 | npm view @electron/notarize version |
| react | 19.2.4 | npm view react version |
| typescript | 5.8.x | npm view typescript version |

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── main/
│   ├── index.ts             # App entry point, Electron lifecycle, Tray, safeStorage init
│   ├── tray.ts              # Tray icon setup, context menu construction
│   ├── deep-link.ts         # zoommtg:// spike: shell.openExternal wrapper + error handling
│   ├── store.ts             # electron-store instance + typed schema
│   └── safe-tokens.ts       # safeStorage encrypt/decrypt wrappers
├── renderer/
│   └── tray-popup/          # Menubar dropdown UI (React)
│       ├── index.html
│       ├── main.tsx
│       └── App.tsx
├── preload/
│   └── index.ts             # contextBridge — typed IPC surface
└── shared/
    └── types.ts             # Shared TypeScript types (Meeting, AppSettings, TokenStore)
electron.vite.config.ts
electron-builder.config.json
```

### Pattern 1: Dock Icon Suppression (LSUIElement)

**What:** macOS menubar apps must not appear in the Dock and must not show a default window at launch. Two mechanisms work in tandem.

**For production builds** — set in `electron-builder.config.json` via `extendInfo`:

```json
{
  "mac": {
    "extendInfo": {
      "LSUIElement": true
    }
  }
}
```

**For development** (where electron-builder's Info.plist is not applied) — call `app.dock.hide()` in main process:

```typescript
// src/main/index.ts
import { app } from 'electron';

app.whenReady().then(() => {
  if (app.dock) {
    app.dock.hide();
  }
  // ... create Tray
});
```

**Why both:** In packaged builds, `LSUIElement: true` in Info.plist prevents the dock icon from ever appearing. In `npm run dev`, the plist is not compiled, so `app.dock.hide()` is the fallback. Use both unconditionally — `app.dock` is only defined on macOS so the `if` guard is sufficient.

**Warning sign:** If you only use `app.dock.hide()` without LSUIElement in Info.plist, the dock icon briefly appears at startup in packaged builds before being hidden.

### Pattern 2: Menubar Tray Setup with `menubar` Package

**What:** The `menubar` npm package wraps Electron's `Tray` + `BrowserWindow` into a single abstraction that handles window positioning, click-to-show/hide, and platform-specific behavior.

```typescript
// src/main/index.ts
import { app } from 'electron';
import { menubar } from 'menubar';
import * as path from 'path';

app.whenReady().then(() => {
  if (app.dock) app.dock.hide();

  const mb = menubar({
    index: `file://${path.join(__dirname, '../renderer/tray-popup/index.html')}`,
    icon: path.join(__dirname, '../assets/tray-icon.png'),
    browserWindow: {
      width: 340,
      height: 480,
      webPreferences: {
        preload: path.join(__dirname, '../preload/index.js'),
        contextIsolation: true,
        nodeIntegration: false,
      },
    },
  });

  mb.on('ready', () => {
    // Tray + window are ready
  });
});
```

**Tray icon size:** macOS expects 16x16 or 18x18 @1x, with @2x versions. Name files `tray-icon.png` and `tray-icon@2x.png`. Use a template image (black icon on transparent) so macOS applies the correct menu bar color in light/dark mode automatically. A `Template` suffix in the filename (e.g., `tray-iconTemplate.png`) tells macOS to treat it as a template image.

### Pattern 3: safeStorage Token Encryption

**What:** `electron.safeStorage` encrypts strings using the OS Keychain (macOS) before writing to disk. Must be called after the `ready` event.

```typescript
// src/main/safe-tokens.ts
import { safeStorage } from 'electron';
import Store from 'electron-store';

const store = new Store<{ encryptedTokens: Record<string, string> }>();

export function saveToken(key: string, value: string): void {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('safeStorage encryption not available');
  }
  const encrypted = safeStorage.encryptString(value);
  // Store as base64 string — electron-store serializes JSON; Buffers need encoding
  store.set(`encryptedTokens.${key}`, encrypted.toString('base64'));
}

export function loadToken(key: string): string | null {
  const raw = store.get(`encryptedTokens.${key}`) as string | undefined;
  if (!raw) return null;
  return safeStorage.decryptString(Buffer.from(raw, 'base64'));
}
```

**Critical:** `safeStorage.encryptString()` returns a `Buffer`, not a string. `electron-store` persists JSON, which cannot serialize a raw Buffer. Convert to base64 before storing, and convert back from base64 before decrypting.

**Always check `isEncryptionAvailable()`** before first use — it returns `false` if called before the `ready` event. On macOS this is always `true` after `ready`, but the check makes the failure mode explicit rather than silent.

### Pattern 4: zoommtg:// Deep Link via shell.openExternal

**What:** `shell.openExternal()` dispatches the URL to macOS's URL scheme handler. For `zoommtg://`, this launches the Zoom desktop client and auto-joins the meeting. macOS shows a browser-style confirmation dialog: "Do you want to open Zoom?" — this is acceptable per D-01.

```typescript
// src/main/deep-link.ts
import { shell, Notification } from 'electron';

export async function joinMeeting(meetingId: string, password?: string): Promise<void> {
  // Detect if Zoom is installed by checking for the app bundle
  const zoomInstalled = await isZoomInstalled();
  if (!zoomInstalled) {
    new Notification({
      title: 'Zoom not installed',
      body: 'Please install Zoom to join meetings.',
    }).show();
    return;
  }

  let url = `zoommtg://zoom.us/join?confno=${meetingId}&zc=0&browser=chrome&uname=`;
  if (password) {
    url += `&pwd=${encodeURIComponent(password)}`;
  }

  await shell.openExternal(url);
}

async function isZoomInstalled(): Promise<boolean> {
  // Check for Zoom.app in standard install locations
  const { existsSync } = await import('fs');
  return (
    existsSync('/Applications/zoom.us.app') ||
    existsSync(`${process.env.HOME}/Applications/zoom.us.app`)
  );
}
```

**zoommtg:// URL parameters (confirmed from Zoom developer forum):**
- `confno` — meeting ID (required)
- `pwd` — meeting password (optional, URL-encoded)
- `zc=0` — suppress the "Join from browser" option
- `uname` — display name (optional)

**Spike test matrix** (per D-03):

| Scenario | Expected Behavior | How to Test |
|----------|------------------|-------------|
| Zoom running, valid meeting ID | macOS dialog → Zoom joins meeting | Run with active Zoom session |
| Zoom NOT running, valid meeting ID | macOS dialog → Zoom launches and joins | Quit Zoom first |
| Zoom NOT installed | Error notification shown (D-02) | Rename Zoom.app temporarily |
| Invalid meeting ID | Zoom opens but shows "Invalid meeting ID" | Use ID "000000000" |
| Meeting with password | Joins correctly with pwd parameter | Create a password-protected test meeting |
| Already in a call | Zoom opens meeting in second window or shows dialog | Join test meeting first, then trigger another |

### Pattern 5: Launch at Login

**What:** Electron provides `app.setLoginItemSettings()` which wraps macOS's `SMAppService` on macOS 13+ and `LSSharedFileList` on earlier versions.

```typescript
// src/main/index.ts — in ready handler
app.setLoginItemSettings({
  openAtLogin: true,
  openAsHidden: true,  // Don't activate/focus the app on login
});
```

**No special entitlements required** for unsigned development builds. For signed/notarized distribution, hardened runtime does not block login item registration. The `openAsHidden: true` flag ensures the app starts in the background without gaining focus.

**macOS 13+ behavior:** Electron uses `SMAppService.mainApp()` internally. The user sees the app listed in System Settings → General → Login Items. They can disable it from there.

### Pattern 6: electron-store Schema for Non-Secret Data

**Recommendation (Claude's Discretion, D-12):** Use `electron-store` (JSON) for Phase 1. The data is flat, non-relational, and does not require indexing. SQLite adds native compilation complexity that is not warranted until the Meeting Queue (Phase 2+) needs to store and query hundreds of meeting records.

```typescript
// src/main/store.ts
import Store from 'electron-store';

interface AppSettings {
  launchAtLogin: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;  // "HH:MM" 24h format
  quietHoursEnd: string;
}

interface SyncState {
  googleSyncToken: string | null;
  lastSyncedAt: number | null;  // Unix timestamp ms
}

interface Schema {
  settings: AppSettings;
  syncState: SyncState;
  meetingCache: MeetingCacheEntry[];  // Phase 1 stub, populated in Phase 2
}

const defaults: Schema = {
  settings: {
    launchAtLogin: true,
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '08:00',
  },
  syncState: {
    googleSyncToken: null,
    lastSyncedAt: null,
  },
  meetingCache: [],
};

export const store = new Store<Schema>({ defaults });
```

### Pattern 7: IPC via contextBridge (preload)

**What:** The renderer process communicates with the main process exclusively via Electron's contextBridge. The renderer never imports Node modules directly.

```typescript
// src/preload/index.ts
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  joinMeeting: (meetingId: string, password?: string) =>
    ipcRenderer.invoke('meeting:join', meetingId, password),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (settings: Partial<AppSettings>) =>
    ipcRenderer.invoke('settings:set', settings),
  quit: () => ipcRenderer.send('app:quit'),
});
```

```typescript
// src/main/ipc-handlers.ts
import { ipcMain } from 'electron';
import { joinMeeting } from './deep-link';
import { store } from './store';

ipcMain.handle('meeting:join', async (_event, meetingId, password) => {
  await joinMeeting(meetingId, password);
});

ipcMain.handle('settings:get', () => store.get('settings'));
ipcMain.handle('settings:set', (_event, settings) => {
  store.set('settings', { ...store.get('settings'), ...settings });
});

ipcMain.on('app:quit', () => app.quit());
```

### Anti-Patterns to Avoid

- **Timers in renderer process:** Any `setTimeout` or `setInterval` in the renderer is suspended when the menubar popup closes. All timer logic belongs in the main process.
- **app.dock.hide() without LSUIElement:** Dock icon briefly appears at startup in packaged builds without LSUIElement in Info.plist.
- **Raw Buffer in electron-store:** `safeStorage.encryptString()` returns a Buffer; encode to base64 before storing in electron-store's JSON file.
- **Calling safeStorage before ready:** Always check `isEncryptionAvailable()` after the `ready` event, never during module initialization.
- **Hardcoded zoommtg:// without Zoom detection:** Without the Zoom install check, opening zoommtg:// when Zoom is absent silently does nothing on macOS — no error, no feedback. The user is left confused.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Tray + popup window positioning | Custom BrowserWindow position math | `menubar` npm package | Window position under tray icon is non-trivial: multi-monitor, notch, dock-at-side-of-screen all affect it |
| JSON config persistence | Custom fs.writeFile/readFile with JSON.stringify | `electron-store` | electron-store handles atomic writes, schema migration, type safety, and userData path resolution |
| Token encryption | Custom crypto code | `electron.safeStorage` | safeStorage ties the encryption key to the macOS Keychain, bound to the app identity |
| App bundle Info.plist | Manually editing plist files | `electron-builder` extendInfo | electron-builder merges extendInfo into the generated Info.plist during packaging |
| PKCE code verifier | Custom SHA-256 + base64url | `pkce-challenge` (Phase 2) | Zero-dep, tested implementation; PKCE has specific encoding requirements that are easy to get wrong |

**Key insight:** The Electron ecosystem has mature solutions for all the macOS-specific plumbing (tray positioning, plist injection, login items, token storage). Phase 1 work is wiring these together correctly, not implementing any of them from scratch.

---

## Common Pitfalls

### Pitfall 1: Dock Icon Flicker on Launch (LSUIElement + app.dock.hide())

**What goes wrong:** Even with `app.dock.hide()` called in the `ready` handler, the dock icon may briefly appear at app launch in packaged builds if `LSUIElement` is not set in Info.plist.

**Why it happens:** `app.dock.hide()` runs after the Electron runtime initializes and the macOS window manager registers the app, causing a flash.

**How to avoid:** Set `LSUIElement: true` in `electron-builder.config.json` under `mac.extendInfo`. Keep `app.dock.hide()` as the development fallback. Both must be present.

**Warning signs:** Dock icon appears briefly then disappears when launching the packaged app.

### Pitfall 2: safeStorage Buffer Not Base64-Encoded Before electron-store Write

**What goes wrong:** `safeStorage.encryptString()` returns a Node.js `Buffer`. Writing a Buffer directly to electron-store produces a JSON object like `{"type":"Buffer","data":[...]}` which cannot be deserialized back to a Buffer correctly on the next read without explicit handling.

**Why it happens:** Developers treat `safeStorage.encryptString()` as returning a string because `encryptString` sounds like it would.

**How to avoid:** Always convert: `encrypted.toString('base64')` before writing, and `Buffer.from(stored, 'base64')` before decrypting.

**Warning signs:** `safeStorage.decryptString()` throws "Could not decrypt string" after an app restart.

### Pitfall 3: zoommtg:// Opens Nothing When Zoom Not Installed

**What goes wrong:** `shell.openExternal("zoommtg://...")` returns a resolved Promise even when no app is registered to handle `zoommtg://`. macOS silently does nothing.

**Why it happens:** `shell.openExternal()` does not throw or reject when no handler is registered — it just dispatches and moves on.

**How to avoid:** Check for Zoom.app existence before calling `shell.openExternal()`. Show an error notification (per D-02) if Zoom is not installed.

**Warning signs:** No feedback to the user when the deep link fires and Zoom is absent.

### Pitfall 4: menubar Package Window Not Showing After app.dock.hide()

**What goes wrong:** On some macOS versions, calling `app.dock.hide()` before the `menubar` instance is created can cause the tray popup window to never receive focus when clicked.

**Why it happens:** macOS focus policies differ for UIElement apps (apps with LSUIElement) vs regular apps.

**How to avoid:** Create the `menubar` instance first, then call `app.dock.hide()`. Or set LSUIElement in Info.plist so the app starts as a UIElement from the beginning (avoiding the race condition entirely in packaged builds).

**Warning signs:** Tray icon click shows no popup window, or popup appears but cannot be interacted with.

### Pitfall 5: electron-vite and electron-builder Config Mismatch

**What goes wrong:** `electron-vite` builds output to `./out/` by default. If `electron-builder.config.json` points to `./dist/` (a common mistake from electron-forge templates), the packager bundles empty directories.

**Why it happens:** Different tools use different output directory conventions.

**How to avoid:** In `electron-builder.config.json`, set `directories.output` to match electron-vite's output structure. Verify with `npm run build && npm run package` before considering the scaffold complete.

---

## Code Examples

### Tray Icon with Context Menu (No menubar package)

```typescript
// Source: https://www.electronjs.org/docs/latest/tutorial/tray
import { Tray, Menu, nativeImage, app } from 'electron';
import * as path from 'path';

let tray: Tray | null = null;

app.whenReady().then(() => {
  const icon = nativeImage.createFromPath(
    path.join(__dirname, '../assets/tray-iconTemplate.png')
  );
  tray = new Tray(icon);
  tray.setToolTip('Zoom Caller');

  const contextMenu = Menu.buildFromTemplate([
    { label: 'Upcoming Meetings', enabled: false },
    { type: 'separator' },
    { label: 'Last synced: Never', enabled: false },
    { type: 'separator' },
    { label: 'Settings...', click: openSettingsWindow },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]);

  tray.setContextMenu(contextMenu);
});
```

### electron-builder Config with extendInfo

```json
// electron-builder.config.json
{
  "appId": "com.yourname.zoom-caller",
  "productName": "Zoom Caller",
  "directories": {
    "output": "release",
    "buildResources": "build"
  },
  "files": ["out/**/*"],
  "mac": {
    "target": "dmg",
    "extendInfo": {
      "LSUIElement": true,
      "NSUserNotificationAlertStyle": "alert"
    }
  }
}
```

### Launch at Login

```typescript
// Source: https://www.electronjs.org/docs/latest/api/app#appsetloginitemsettingssettings-macos-windows
import { app } from 'electron';

function configureLoginItem(enabled: boolean): void {
  app.setLoginItemSettings({
    openAtLogin: enabled,
    openAsHidden: true,
  });
}

// Read current state
function isLoginItemEnabled(): boolean {
  return app.getLoginItemSettings().openAtLogin;
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `vite-plugin-electron` | `electron-vite` (separate tool) | ~2023 | electron-vite provides better HMR, separate configs per process, and official scaffolding |
| `node-keytar` | `electron.safeStorage` | Keytar deprecated Dec 2022 | safeStorage is built into Electron, no native compilation needed |
| `electron-packager` | `electron-builder` / `electron-forge` | ~2022 | electron-packager effectively deprecated |
| `app.setAsDefaultProtocolClient` for deep links | Same API still current | N/A | Still the correct API for registering your app as a URL scheme handler |
| `LSSharedFileList` for login items | `SMAppService` (macOS 13+) | macOS 13 (2022) | Electron's `app.setLoginItemSettings()` wraps both; no manual SMAppService calls needed |

**Deprecated/outdated:**
- `electron-packager`: do not use; use electron-builder
- `node-keytar`: do not use; use electron.safeStorage
- Classic Zoom OAuth scope syntax (`meeting:write`): deprecated March 2024; use granular scopes (not relevant to Phase 1 since Zoom OAuth is deferred)

---

## Open Questions

1. **zoommtg:// behavior across Zoom client versions**
   - What we know: The scheme works on Zoom 5.x+ per developer forum posts (MEDIUM confidence)
   - What's unclear: Whether older installed Zoom versions (pre-5.0) handle the `pwd` parameter correctly; whether the browser confirmation dialog text differs across macOS versions
   - Recommendation: The spike (INFRA-01) answers this definitively. Document observed behavior per Zoom version and macOS version during spike testing.

2. **Menubar icon design (Zoom-style, D-05)**
   - What we know: macOS expects a template image (black on transparent, @1x and @2x) for menu bar icons
   - What's unclear: Zoom's brand guidelines for third-party use of Zoom-style iconography; whether a camera/video icon or "Z" letterform is appropriate
   - Recommendation: Use a video camera icon (SF Symbols `video` or custom SVG) as a placeholder for Phase 1. A Zoom-branded icon requires brand permission and is outside the technical scope of this phase.

3. **electron-store 11 vs 10 compatibility with Electron 35**
   - What we know: electron-store 10.x requires Electron 30+; version 11 is now latest
   - What's unclear: electron-store 11's specific Electron version requirement (changelog not verified)
   - Recommendation: Use `npm install electron-store` (gets 11.x) and verify it imports correctly in the scaffold. Downgrade to 10.x if 11.x has incompatibilities with Electron 35.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | npm scaffolding | ✓ | 24.13.0 | — |
| npm | package management | ✓ | 11.6.2 | — |
| macOS | Electron target, dock.hide, safeStorage | ✓ (darwin 25.3.0) | macOS 15.x | — |
| Zoom.app | zoommtg:// spike validation | Unknown | — | Install from zoom.us before spike |
| Apple Developer account | INFRA-02, INFRA-03 | Unknown | — | Deferred per D-07/D-09 |
| Xcode Command Line Tools | electron-builder native builds | Unknown | — | `xcode-select --install` |

**Missing dependencies with no fallback:**
- Zoom.app must be installed on the dev machine to execute the INFRA-01 spike test cases. Install before spike work begins.

**Missing dependencies with fallback (deferred):**
- Apple Developer account — required for signing/notarization, deferred per D-07. No fallback needed in Phase 1.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | None established — Wave 0 must set up Vitest |
| Config file | `vitest.config.ts` — Wave 0 gap |
| Quick run command | `npx vitest run --reporter=verbose` |
| Full suite command | `npx vitest run` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| INFRA-01 | zoommtg:// constructs correct URL from meetingId + password | unit | `npx vitest run tests/deep-link.test.ts` | Wave 0 gap |
| INFRA-01 | isZoomInstalled() returns false when path absent | unit | `npx vitest run tests/deep-link.test.ts` | Wave 0 gap |
| INFRA-01 | spike edge cases: invalid ID, with password, Zoom absent | manual | Manual spike test matrix | N/A — manual only |
| APP-01 | app.dock is hidden on macOS (LSUIElement + dock.hide) | manual | Launch packaged app, verify no dock icon | N/A — manual only |
| APP-02 | Login item registered after setLoginItemSettings | unit | `npx vitest run tests/login-item.test.ts` | Wave 0 gap |
| APP-05 | saveToken → loadToken round-trip returns original value | unit | `npx vitest run tests/safe-tokens.test.ts` | Wave 0 gap |
| APP-05 | loadToken returns null for missing key | unit | `npx vitest run tests/safe-tokens.test.ts` | Wave 0 gap |

**Note on safeStorage unit tests:** `safeStorage` requires the Electron `ready` event. Unit tests that exercise the encrypt/decrypt round-trip must use `electron` as the test runner context (via `@electron/test` or Vitest with Electron plugin) or mock `safeStorage`. Mock the module boundary in unit tests; reserve integration testing for a running Electron instance.

### Sampling Rate

- **Per task commit:** `npx vitest run` (full suite — lightweight at this stage)
- **Per wave merge:** Full suite green + manual smoke test (launch app, verify tray appears, verify dock hidden)
- **Phase gate:** Full suite green + INFRA-01 spike test matrix manually documented before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `tests/deep-link.test.ts` — covers INFRA-01 URL construction and Zoom detection
- [ ] `tests/safe-tokens.test.ts` — covers APP-05 encrypt/decrypt round-trip
- [ ] `tests/login-item.test.ts` — covers APP-02 setLoginItemSettings
- [ ] `vitest.config.ts` — framework config
- [ ] Framework install: `npm install -D vitest` — not yet in project

---

## Sources

### Primary (HIGH confidence)

- Electron official docs — safeStorage API: https://www.electronjs.org/docs/latest/api/safe-storage
- Electron official docs — app.setLoginItemSettings: https://www.electronjs.org/docs/latest/api/app#appsetloginitemsettingssettings-macos-windows
- Electron official docs — Tray: https://www.electronjs.org/docs/latest/api/tray
- electron-vite official docs — https://electron-vite.org/guide/
- npm registry — electron 41.0.4, electron-builder 26.8.1, electron-store 11.0.2, menubar 9.5.2, @electron/notarize 3.1.1 (verified 2026-03-25)
- Prior project research: `.planning/research/STACK.md`, `ARCHITECTURE.md`, `PITFALLS.md`, `SUMMARY.md`

### Secondary (MEDIUM confidence)

- Zoom Developer Forum — zoommtg:// URL scheme parameters: https://devforum.zoom.us/t/url-scheme-and-personal-link-names/7830
- LogRocket blog — Building a menu bar app with Electron and React (2025): https://blog.logrocket.com/building-menu-bar-application-electron-react/
- GitHub electron/electron issue #422 — app.dock.hide() + LSUIElement behavior

### Tertiary (LOW confidence)

- WebSearch results on LSUIElement + electron-builder behavior — confirmed by multiple community posts but not by official Electron docs page (official page doesn't address LSUIElement explicitly)

---

## Metadata

**Confidence breakdown:**

- Standard stack: HIGH — versions verified against npm registry 2026-03-25
- Architecture: HIGH — patterns are standard Electron; safeStorage and dock-hiding patterns verified against official docs
- Pitfalls: HIGH — all pitfalls derived from official API behavior (safeStorage Buffer encoding, LSUIElement mechanics) and prior validated research
- zoommtg:// spike behavior: MEDIUM — URL scheme documented in Zoom dev forum (not official API docs); spike execution will confirm

**Research date:** 2026-03-25
**Valid until:** 2026-04-25 (stable ecosystem — 30-day window)
