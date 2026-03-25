# Phase 3: Meeting Trigger - Research

**Researched:** 2026-03-25
**Domain:** Electron always-on-top floating BrowserWindow, audio playback in renderer, node-schedule timer management, powerMonitor sleep/wake
**Confidence:** HIGH (core Electron APIs verified against official docs; audio approach verified via Electron docs; timer approach from project research + npm registry)

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

- **D-01:** Custom floating Electron BrowserWindow (always-on-top, frameless) — NOT a macOS notification
- **D-02:** Panel looks like Zoom's incoming call popup: centered on screen, shows meeting title, organizer, start time, Accept (green) and Decline (red) buttons
- **D-03:** Clicking Accept triggers `joinMeeting()` via zoommtg:// deep link and closes the panel
- **D-04:** Clicking Decline dismisses the panel without joining — no snooze (Phase 4)
- **D-05:** Simultaneous panels for overlapping meetings (separate BrowserWindow per meeting)
- **D-06:** Play a phone ringtone sound that loops continuously when the call panel appears
- **D-07:** Ringtone auto-stops after 60 seconds and panel auto-dismisses
- **D-08:** Ringtone stops immediately when Accept or Decline is clicked
- **D-09:** On Mac wake from sleep, recalculate all pending meeting timers from meeting cache
- **D-10:** If a meeting was missed while sleeping, show call panel if meeting started < 10 min ago; skip if older
- **D-11:** Use `powerMonitor.on('resume')` to detect wake
- **D-12:** Scheduler reads from meetingCache in the store and sets timers for each upcoming meeting
- **D-13:** When sync updates meeting times (rescheduled), clear old timers and set new ones

### Claude's Discretion

- Timer implementation approach (node-schedule vs setTimeout)
- Call panel exact dimensions, colors, animation (should feel like Zoom's call popup)
- Ringtone audio file selection (a reasonable phone-ring sound)
- How to bundle the ringtone audio with the Electron app

### Deferred Ideas (OUT OF SCOPE)

- Snooze ("ring me again in N minutes") — Phase 4 (TRIG-04)
- Conflict detection (already in a Zoom call) — Phase 4 (TRIG-05)
- Custom ringtone selection — v2
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| TRIG-01 | App shows a macOS notification at the exact scheduled meeting start time | Superseded by D-01: custom floating BrowserWindow panel instead of system notification |
| TRIG-02 | User can join the meeting with one click via zoommtg:// deep link | `joinMeeting()` in `src/main/deep-link.ts` already exists and is reusable — IPC from call panel renderer |
| TRIG-03 | Notification displays meeting title and organizer name | `MeetingCacheEntry` has `title` and `organizer` fields; passed as query params or IPC to call panel renderer |
| APP-03 | App recalculates pending meeting timers after macOS wake from sleep | `powerMonitor.on('resume')` confirmed working; scheduler recalculation pattern documented below |
</phase_requirements>

---

## Summary

Phase 3 builds the scheduler and call panel that constitute the app's core value. The implementation involves three distinct modules: a scheduler engine that reads `meetingCache` and sets per-meeting timers, a call panel BrowserWindow (new renderer entry) that displays the incoming call UI, and a sleep/wake handler that recalculates timers on `powerMonitor.on('resume')`.

The call panel uses `type: 'panel'` on the BrowserWindow constructor — this is the modern Electron approach for macOS non-activating panels that float above full-screened apps and appear on all Spaces. Audio playback lives in the call panel renderer (HTML5 Audio with `loop` attribute), triggered as soon as the panel loads. The panel communicates back to main via IPC for accept/decline actions.

The timer approach is `setTimeout` with diff-based reschedule on store changes — `node-schedule` is not currently installed and `setTimeout` is simpler for this use case (one-shot timers at future datetimes). The scheduler must not be rebuilt from scratch on each sync; only changed meetings get their timers cleared and reset.

**Primary recommendation:** Build three files — `src/main/scheduler.ts` (timer engine + sleep handler), `src/renderer/call-panel/` (new renderer entry with React UI + audio), and extend `electron.vite.config.ts` with a third renderer entry. Wire accept/decline via IPC, extend the preload bridge, and add powerMonitor registration to `src/main/index.ts`.

---

## Project Constraints (from CLAUDE.md)

Directives extracted from CLAUDE.md:

- All edits must go through a GSD workflow entry point (`/gsd:execute-phase`, etc.) — do not make direct repo edits outside GSD
- No dock icon: app.dock.hide() in dev + LSUIElement in electron-builder
- Use `--legacy-peer-deps` for npm installs (menubar peer dep issue)
- `electron-store` pinned to v8.2.0 — do NOT upgrade (v11 is ESM-only, incompatible with CJS bundling)
- PKCE uses Node crypto built-ins (not `pkce-challenge` package)
- Settings window uses singleton focus-or-create pattern — reuse this for call panels
- All IPC registration in `registerIpcHandlers()` inside `mb.on('ready')`
- Token storage via `safeStorage` only
- macOS only for v1

---

## Standard Stack

### Core (already installed — no new dependencies needed)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Electron | 35.7.5 (in package.json) | BrowserWindow, powerMonitor, IPC | All Electron APIs used here are built-in |
| React | 19.2.1 | Call panel renderer UI | Already used for settings window |
| TypeScript | 5.9.3 | All code | Project standard |
| electron-vite | 5.0.0 | Multi-entry renderer bundling | Already configured |

### New Dependency

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `node-schedule` | 2.1.1 (current npm) | Optional — see Timer Discretion below | If setTimeout complexity grows |

**Timer Discretion Resolution:** Use `setTimeout`-based timers, NOT `node-schedule`. Reasons:
1. `node-schedule` is not in `package.json` — adding a dependency for one-shot datetime scheduling is unnecessary
2. `setTimeout` with `delay = startTime - Date.now()` is idiomatic for one-off future events
3. `node-schedule` shines for recurring cron-pattern jobs; these are one-shot per-meeting timers
4. The scheduler needs diff-based updates anyway (cancel + reschedule changed timers), which `setTimeout` handles cleanly with a `Map<meetingId, NodeJS.Timeout>`

**Verified:** `node-schedule@2.1.1` is current npm version as of 2026-03-25. Not needed here.

### Audio Asset

| Asset | License | Source | Format |
|-------|---------|--------|--------|
| Phone ringtone MP3 | CC0 / Royalty-free no-attribution | Pixabay or Mixkit sound effects library | MP3, ~30s loop point |

**Recommendation:** Download from [Pixabay sound effects - ringtone](https://pixabay.com/sound-effects/search/ringtone/) or [Mixkit phone ring](https://mixkit.co/free-sound-effects/phone-ring/) — both provide CC0/Mixkit License (no attribution required, free for commercial use). Bundle as `src/renderer/call-panel/public/ringtone.mp3`.

### Installation

No new npm packages required. All dependencies are already installed.

If `node-schedule` were chosen (it is NOT recommended for this phase):
```bash
npm install node-schedule
npm install -D @types/node-schedule
```

---

## Architecture Patterns

### Recommended Project Structure (additions only)

```
src/
├── main/
│   ├── scheduler.ts         # NEW: timer engine + sleep/wake handler
│   └── index.ts             # MODIFY: import scheduler, register powerMonitor
├── renderer/
│   ├── call-panel/          # NEW: third renderer entry
│   │   ├── index.html       # Entry HTML for call panel
│   │   ├── main.tsx         # React root
│   │   ├── CallPanel.tsx    # UI component
│   │   └── public/
│   │       └── ringtone.mp3 # Bundled audio asset
│   ├── settings/            # EXISTING
│   └── src/                 # EXISTING (menubar popup)
├── preload/
│   └── index.ts             # MODIFY: add call-panel IPC channels
└── shared/
    └── types.ts             # MODIFY: add CallPanelPayload type
electron.vite.config.ts      # MODIFY: add call-panel entry
```

### Pattern 1: Call Panel BrowserWindow (floating, frameless, non-activating)

**What:** A BrowserWindow with `type: 'panel'` that mimics macOS NSPanel behavior — floats above all other windows including full-screen apps, appears on all Spaces, and does not steal focus from the current active app.

**When to use:** Any time an Electron app needs a heads-up display that must remain visible regardless of what the user is doing.

**Key options:**
```typescript
// Source: https://www.electronjs.org/docs/latest/api/structures/base-window-options
// Source: https://github.com/electron/electron/pull/34388 (panel type PR)
const callWin = new BrowserWindow({
  width: 360,
  height: 180,
  frame: false,           // No title bar, no chrome
  transparent: false,     // Solid background (custom rounded corners via CSS border-radius)
  alwaysOnTop: true,      // Belt-and-suspenders with type: 'panel'
  type: 'panel',          // macOS NSPanel behavior: all spaces, float over full-screen
  skipTaskbar: true,      // Don't appear in Cmd+Tab switcher
  focusable: false,       // Do NOT steal focus from user's current window
  hasShadow: true,        // Subtle macOS drop shadow
  resizable: false,
  movable: false,         // Position is controlled by main process
  webPreferences: {
    preload: join(__dirname, '../preload/index.js'),
    contextIsolation: true,
    nodeIntegration: false,
  },
});

// After creation, set level explicitly for belt-and-suspenders
callWin.setAlwaysOnTop(true, 'floating');
// Appear on all Spaces including full-screen Spaces
callWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
```

**macOS always-on-top levels (low to high):**
`normal` < `floating` < `torn-off-menu` < `modal-panel` < `main-menu` < `status` < `pop-up-menu` < `screen-saver`

Use `'floating'` — this is the correct level for utility panels like Zoom's call popup. `'screen-saver'` and above are reserved for system-level overlays (Apple discourages levels above screen-saver).

**Positioning:** Center on primary display:
```typescript
// Source: Electron docs - screen module
import { screen } from 'electron';
const { width, height } = screen.getPrimaryDisplay().workAreaSize;
callWin.setPosition(
  Math.round(width / 2 - 180),   // center x (window width 360)
  Math.round(height * 0.25)      // upper quarter of screen, like Zoom
);
```

**Anti-pattern:** Do NOT use `focusable: true` — the window should not steal keyboard focus from whatever the user is typing in.

### Pattern 2: Multiple Simultaneous Call Panels (D-05)

**What:** Maintain a `Map<meetingId, BrowserWindow>` in the scheduler module. Each meeting gets its own window instance. Panels stack vertically if more than one fires simultaneously.

```typescript
// Source: established project pattern from settings-window.ts
const callPanels = new Map<string, BrowserWindow>();

function showCallPanel(meeting: MeetingCacheEntry): void {
  // Don't double-show for same meeting
  if (callPanels.has(meeting.id)) return;

  const win = createCallPanelWindow();
  callPanels.set(meeting.id, win);

  // Offset stacked panels so they're visible
  const existingCount = callPanels.size - 1;
  offsetPanelPosition(win, existingCount);

  // Pass meeting data to renderer via query params or loadURL
  const url = buildCallPanelUrl(meeting);
  win.loadURL(url);

  win.on('closed', () => callPanels.delete(meeting.id));
}
```

### Pattern 3: Passing Meeting Data to Call Panel Renderer

**What:** Meeting data (title, organizer, meetingId, password, startTime) must reach the call panel renderer. Two approaches:

**Approach A — Query parameters (recommended for this case):**
```typescript
// In main process when creating window:
if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
  const params = new URLSearchParams({
    meetingId: meeting.zoomMeetingId,
    title: meeting.title,
    organizer: meeting.organizer,
    startTime: String(meeting.startTime),
    password: meeting.zoomPassword ?? '',
  });
  win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/call-panel/index.html?${params}`);
} else {
  win.loadFile(join(__dirname, '../renderer/call-panel/index.html'), {
    query: {
      meetingId: meeting.zoomMeetingId,
      title: meeting.title,
      organizer: meeting.organizer,
      startTime: String(meeting.startTime),
      password: meeting.zoomPassword ?? '',
    },
  });
}
```

**Approach B — IPC push after window ready:** Main sends `call-panel:init` event to the window's webContents once `did-finish-load` fires. More complex but avoids URL length limits (not a concern here).

**Recommendation:** Use query parameters (Approach A). Meeting data is small; query params are simpler and work identically in dev and prod.

### Pattern 4: Audio Playback in Renderer (HTML5 Audio)

**What:** The call panel renderer plays a looping ringtone using HTML5 `<audio>` with `loop` attribute. Audio starts as soon as the component mounts.

**Key:** Electron's BrowserWindow supports `autoplay-policy: no-user-gesture-required` by default in the main process. However, for programmatically triggered windows (no user gesture), add this once at app startup:

```typescript
// Source: Electron issue #12697, #13525 — confirmed working
// In src/main/index.ts, before app.whenReady():
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
```

**Renderer audio pattern:**
```tsx
// Source: HTML5 Audio API, standard web pattern
// In CallPanel.tsx
useEffect(() => {
  const audio = new Audio('/ringtone.mp3');
  audio.loop = true;
  audio.play().catch(() => {/* autoplay blocked — already handled by appendSwitch */});

  // Auto-dismiss after 60 seconds (D-07)
  const timeout = setTimeout(() => {
    audio.pause();
    window.electronAPI.declineMeeting(meetingId);
  }, 60_000);

  return () => {
    audio.pause();
    clearTimeout(timeout);
  };
}, []);
```

**Asset reference in dev vs prod:**
- Dev: electron-vite serves `src/renderer/call-panel/public/` at `/` — so `/ringtone.mp3` works
- Prod: electron-vite copies public assets to the renderer output root — same `/ringtone.mp3` reference works

Place the file at: `src/renderer/call-panel/public/ringtone.mp3`

**Do NOT use Node.js audio libraries** (`node-miniaudio`, etc.) — HTML5 Audio in the renderer is simpler, works with the existing stack, and has no native compilation requirements.

### Pattern 5: Scheduler Timer Engine

**What:** A module that maintains a `Map<meetingId, NodeJS.Timeout>` and sets one `setTimeout` per upcoming meeting. On sync update, only changed meetings get their timers replaced.

```typescript
// Source: Architecture pattern — diff-based timer management
// src/main/scheduler.ts

const timers = new Map<string, NodeJS.Timeout>();

export function scheduleMeetings(meetings: MeetingCacheEntry[]): void {
  const now = Date.now();
  const incomingIds = new Set(meetings.map((m) => m.id));

  // Cancel timers for meetings that are no longer in cache
  for (const [id] of timers) {
    if (!incomingIds.has(id)) {
      clearTimeout(timers.get(id)!);
      timers.delete(id);
    }
  }

  for (const meeting of meetings) {
    const delay = meeting.startTime - now;

    // Skip meetings in the past (beyond 10-min grace window)
    if (delay < -10 * 60 * 1000) continue;

    // If within 10-min grace (just woke from sleep), show immediately
    if (delay <= 0) {
      showCallPanel(meeting);
      continue;
    }

    // Cancel existing timer if rescheduled (D-13)
    if (timers.has(meeting.id)) {
      clearTimeout(timers.get(meeting.id)!);
    }

    const timer = setTimeout(() => {
      timers.delete(meeting.id);
      showCallPanel(meeting);
    }, delay);

    timers.set(meeting.id, timer);
  }
}
```

**Triggering reschedule on sync:** The scheduler must be called after every sync. Add to the existing `runSyncAll()` result chain:

```typescript
// In src/main/ipc-handlers.ts or calendar/sync.ts — after store.set('meetingCache', ...)
import { scheduleMeetings } from './scheduler';
scheduleMeetings(store.get('meetingCache'));
```

### Pattern 6: Sleep/Wake Recovery (D-09 through D-11)

**What:** `powerMonitor.on('resume')` fires when macOS wakes from sleep. The scheduler re-reads meetingCache and applies the same grace window logic.

```typescript
// Source: https://www.electronjs.org/docs/latest/api/power-monitor
// In src/main/scheduler.ts or src/main/index.ts
import { powerMonitor } from 'electron';

export function registerSleepWakeHandlers(): void {
  powerMonitor.on('resume', () => {
    // Re-run scheduleMeetings — it handles past/near/future meetings correctly
    scheduleMeetings(store.get('meetingCache'));
  });
}
```

`powerMonitor` is a main-process-only API. Must be called after `app.whenReady()`.

### Pattern 7: IPC Channels for Call Panel

New IPC channels needed:

| Direction | Channel | Payload | Purpose |
|-----------|---------|---------|---------|
| renderer → main | `call-panel:accept` | `{ meetingId, password }` | Trigger joinMeeting + close panel |
| renderer → main | `call-panel:decline` | `{ meetingId }` | Close panel, no join |

**In preload/index.ts (additions):**
```typescript
acceptMeeting: (meetingId: string, password?: string) =>
  ipcRenderer.invoke('call-panel:accept', meetingId, password),
declineMeeting: (meetingId: string) =>
  ipcRenderer.invoke('call-panel:decline', meetingId),
```

**In ipc-handlers.ts (additions):**
```typescript
ipcMain.handle('call-panel:accept', async (_event, meetingId: string, password?: string) => {
  await joinMeeting(meetingId, password);
  closePanelForMeeting(meetingId);   // exported from scheduler.ts
});

ipcMain.handle('call-panel:decline', (_event, meetingId: string) => {
  closePanelForMeeting(meetingId);
});
```

### Pattern 8: electron-vite Third Renderer Entry

**What:** Add `call-panel` entry to `electron.vite.config.ts`:

```typescript
// Source: electron-vite.org/guide/assets — renderer multi-entry is the existing pattern
// electron.vite.config.ts — renderer.build.rollupOptions.input additions
input: {
  main: resolve(__dirname, 'src/renderer/index.html'),
  settings: resolve(__dirname, 'src/renderer/settings/index.html'),
  'call-panel': resolve(__dirname, 'src/renderer/call-panel/index.html'),  // NEW
}
```

### Anti-Patterns to Avoid

- **Rebuilding all timers on every sync:** Cancel ALL timers and re-create from scratch every 5 minutes. This risks missing timers that fire during the rebuild window. Use diff-based updates (Pattern 5).
- **Scheduling timers in the renderer:** Renderer process is suspended when the BrowserWindow is hidden. All timers must live in `src/main/scheduler.ts`.
- **Using `type: 'panel'` without `setVisibleOnAllWorkspaces`:** The panel type alone may not cover all Space configurations. Always call `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })` after creation.
- **Calling `powerMonitor` before `app.whenReady()`:** powerMonitor events only work after app is ready. Register in the `mb.on('ready')` callback or after `app.whenReady()`.
- **Using `alwaysOnTop` level `screen-saver` or higher:** Apple discourages going above screen-saver. Use `'floating'` — this is correct for utility panels.
- **Importing audio files into the renderer bundle:** Do NOT `import ringtone from './ringtone.mp3'`. Place the file in `public/` and reference as `/ringtone.mp3`. The public/ folder is served as-is without transform.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Floating always-on-top window | Custom NSPanel via native module | `BrowserWindow` with `type: 'panel'` | Electron 35+ supports this natively via the panel type; native NSPanel bindings would require native module compilation |
| Audio playback | Node.js audio library | HTML5 `new Audio()` in renderer | Electron's renderer is a Chromium context; Web Audio API and HTML5 Audio are built-in and work without dependencies |
| Timer scheduling for datetimes | Custom cron runner | `setTimeout` with `startTime - Date.now()` | One-shot timers for arbitrary datetimes are exactly what setTimeout is designed for |
| Cross-window communication | postMessage or global state | Electron IPC (`ipcMain.handle` + `ipcRenderer.invoke`) | Already established project pattern; type-safe via shared types |

**Key insight:** Every capability needed for this phase is already available via built-in Electron/Web APIs and the existing project stack. Zero new npm dependencies are required.

---

## Common Pitfalls

### Pitfall 1: App Nap Breaks setTimeout Timing

**What goes wrong:** macOS App Nap throttles background app timers. A `setTimeout` set for T+30min in a backgrounded app may fire 1-5 minutes late. This is the core scheduling reliability challenge called out in `PITFALLS.md`.

**Why it happens:** App Nap coalesces timer wakeups to save energy. The Electron main process runs in Node.js/libuv which is subject to App Nap.

**How to avoid:**
1. The `powerMonitor.on('resume')` handler provides recovery from sleep — but does not prevent App Nap delay during normal wake operation.
2. For typical use (user's Mac is awake), setTimeout delay will be at most seconds off — acceptable for a meeting reminder that fires at T=0 (not T-2min).
3. The 10-minute grace window on wake recovery (D-10) handles the sleep case.
4. Do NOT try to prevent App Nap with power assertions (`IOPMAssertionCreateWithName`) — this drains battery and is not appropriate for a menubar app.

**Warning signs:** Meeting rings appear 30-60 seconds late when app has been backgrounded for an extended period. This is acceptable behavior for this product.

### Pitfall 2: Audio Autoplay Blocked in Programmatically-Opened Windows

**What goes wrong:** Electron/Chromium's default autoplay policy blocks audio that plays without a user gesture. A call panel opened by the main process has no preceding user gesture, so `audio.play()` may be blocked.

**Why it happens:** Chromium 66+ introduced autoplay restrictions that carry over into Electron renderer windows by default.

**How to avoid:** Add `app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')` in `src/main/index.ts` BEFORE `app.whenReady()`. This sets the Chromium flag at startup and applies to all BrowserWindows.

**Warning signs:** Audio plays in development (first run, user has interacted with app) but silently fails on subsequent programmatic windows, or fails on cold launch.

### Pitfall 3: focusable Window Steals User's Keyboard Focus

**What goes wrong:** Setting `focusable: true` (the default) on the call panel means when it appears, it may receive keyboard focus, interrupting the user's typing or active app.

**Why it happens:** Default BrowserWindow behavior is to be focusable.

**How to avoid:** Set `focusable: false` in the BrowserWindow options. The call panel is a passive notification — the user should be able to ignore it without their work being interrupted. The Accept/Decline buttons are still clickable even with `focusable: false`.

### Pitfall 4: panel type Not Available in Electron < 22

**What goes wrong:** The `type: 'panel'` option was added in Electron via PR #34388. If the project were using an older Electron, this would silently fall back to a normal window.

**Why it happens:** Feature was added relatively recently.

**How to avoid:** Not a concern — the project uses Electron 35.7.5. `type: 'panel'` is fully supported.

### Pitfall 5: Timer Not Cleared When Meeting is Cancelled

**What goes wrong:** A meeting is cancelled via Google Calendar sync → `meetingCache` is updated → scheduler is called with new cache → old timer for cancelled meeting still fires because it was not in the diff.

**Why it happens:** Timer diff logic only processes meetings that ARE in the new cache. Removed meetings must be explicitly cancelled.

**How to avoid:** In `scheduleMeetings()`, iterate the existing `timers` Map and cancel any timer whose `meetingId` is not present in the incoming `meetings` array (see Pattern 5 code above). The architecture in ARCHITECTURE.md calls this the "diff engine" approach.

### Pitfall 6: Multiple Windows for Same Meeting

**What goes wrong:** If `scheduleMeetings()` is called while a call panel is already showing for a meeting (e.g., sync fires during the 60s display window), a second panel appears for the same meeting.

**Why it happens:** The timer fires once, but if `scheduleMeetings` is called again with the same future meeting, a new timer is set and fires again.

**How to avoid:** In `showCallPanel()`, check `callPanels.has(meeting.id)` before creating a new window. If a window for that meeting already exists, skip. This is analogous to the singleton pattern in `settings-window.ts`.

### Pitfall 7: Long Delay setTimeout Overflow

**What goes wrong:** Meetings more than ~24.8 days in the future create a `setTimeout` with a delay that overflows the 32-bit signed integer limit (~2,147,483,647 ms). Node.js handles this by firing immediately.

**Why it happens:** Node.js uses a 32-bit delay internally for setTimeout.

**How to avoid:** Only schedule timers for meetings starting within the next 24 hours. Filter `meetingCache` to `startTime < Date.now() + 24 * 60 * 60 * 1000` before scheduling. The calendar sync runs every 5 minutes and will pick up meetings as they enter the 24h window.

---

## Code Examples

### Full Call Panel BrowserWindow Creation

```typescript
// Source: Electron docs - BrowserWindow, screen module
// src/main/scheduler.ts
import { BrowserWindow, screen } from 'electron';
import { join } from 'path';
import { is } from '@electron-toolkit/utils';

export function createCallPanelWindow(meeting: MeetingCacheEntry): BrowserWindow {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  const win = new BrowserWindow({
    width: 360,
    height: 180,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    type: 'panel',           // macOS NSPanel: all spaces, float over full-screen apps
    skipTaskbar: true,
    focusable: false,
    hasShadow: true,
    resizable: false,
    movable: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  // Center horizontally, upper-quarter vertically (like Zoom's call popup)
  const offset = callPanels.size * 190; // Stack additional panels below
  win.setPosition(
    Math.round(width / 2 - 180),
    Math.round(height * 0.25) + offset
  );

  const params = new URLSearchParams({
    meetingId: meeting.zoomMeetingId,
    title: meeting.title,
    organizer: meeting.organizer,
    startTime: String(meeting.startTime),
    password: meeting.zoomPassword ?? '',
  });

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/call-panel/index.html?${params}`);
  } else {
    win.loadFile(join(__dirname, '../renderer/call-panel/index.html'), {
      query: Object.fromEntries(params),
    });
  }

  return win;
}
```

### CallPanel React Component (skeleton)

```tsx
// Source: HTML5 Audio API, React hooks, standard Electron IPC pattern
// src/renderer/call-panel/CallPanel.tsx
import { useEffect, useState } from 'react';

export function CallPanel() {
  const params = new URLSearchParams(window.location.search);
  const meetingId = params.get('meetingId') ?? '';
  const password = params.get('password') ?? '';
  const title = params.get('title') ?? 'Zoom Meeting';
  const organizer = params.get('organizer') ?? '';

  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const audio = new Audio('/ringtone.mp3');
    audio.loop = true;
    audio.play().catch(() => {});

    // Auto-dismiss after 60s (D-07)
    const timeout = setTimeout(() => {
      audio.pause();
      window.electronAPI.declineMeeting(meetingId);
    }, 60_000);

    return () => {
      audio.pause();
      clearTimeout(timeout);
    };
  }, [meetingId]);

  if (dismissed) return null;

  return (
    <div className="call-panel">
      <div className="meeting-info">
        <h2>{title}</h2>
        <p>{organizer}</p>
      </div>
      <div className="actions">
        <button
          className="decline"
          onClick={() => { setDismissed(true); window.electronAPI.declineMeeting(meetingId); }}
        >
          Decline
        </button>
        <button
          className="accept"
          onClick={() => { setDismissed(true); window.electronAPI.acceptMeeting(meetingId, password); }}
        >
          Accept
        </button>
      </div>
    </div>
  );
}
```

### powerMonitor Registration

```typescript
// Source: https://www.electronjs.org/docs/latest/api/power-monitor
// In src/main/index.ts, inside mb.on('ready') callback
import { powerMonitor } from 'electron';
import { scheduleMeetings } from './scheduler';
import { store } from './store';

powerMonitor.on('resume', () => {
  // Re-evaluate all pending meetings; scheduler handles grace window internally
  scheduleMeetings(store.get('meetingCache'));
});
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `NSPanel` via native module bindings | `BrowserWindow` with `type: 'panel'` | Electron 22+ (PR #34388) | No native compilation needed |
| `node-keytar` for token storage | `electron.safeStorage` (already used in project) | Electron 15+ | Project already uses correct approach |
| `autoplay-policy` via Chromium flags | `app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')` | Chrome 66+ (Electron 3+) | Must be set before app.whenReady() |

**Note:** `type: 'panel'` is macOS-specific. On Windows/Linux it falls back to a normal BrowserWindow. Since v1 is macOS-only, this is acceptable.

---

## Open Questions

1. **node-schedule not installed — confirm setTimeout is sufficient**
   - What we know: node-schedule v2.1.1 is available. setTimeout handles one-shot future timers natively.
   - What's unclear: Node.js has a documented quirk where very long setTimeout delays can fire immediately (32-bit overflow). Mitigated by the 24h scheduling window recommendation.
   - Recommendation: Use setTimeout with 24h window filter. No new dependency needed.

2. **Ringtone audio file sourcing**
   - What we know: Pixabay and Mixkit both offer CC0/free commercial phone-ring sounds.
   - What's unclear: Exact file to use. Any "classic phone ring" 3-5 second loop works.
   - Recommendation: Download one MP3 from Pixabay sound effects (no attribution required), commit to `src/renderer/call-panel/public/ringtone.mp3`.

3. **App Nap timer precision**
   - What we know: Background setTimeout can be delayed by macOS App Nap. The sleep/wake resume handler mitigates the sleep case.
   - What's unclear: How much delay App Nap introduces for a menubar app (vs a fully backgrounded app).
   - Recommendation: Accept minor delay (seconds) for non-sleep case. The 10-minute grace window covers sleep. Test empirically during implementation.

---

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Electron | BrowserWindow, powerMonitor, IPC | Yes | 35.7.5 | — |
| React | Call panel UI renderer | Yes | 19.2.1 | — |
| electron-vite | Third renderer entry | Yes | 5.0.0 | — |
| vitest | Test suite | Yes | 3.2.4 | — |
| node-schedule | Timer scheduling (optional) | Not installed | 2.1.1 available | Use setTimeout (recommended) |
| Audio file (ringtone.mp3) | Ringtone playback | Not yet present | — | Must be downloaded and committed |

**Missing dependencies with no fallback:**
- `ringtone.mp3` — must be sourced from Pixabay/Mixkit and committed before the call panel can play audio. Wave 0 task.

**Missing dependencies with fallback:**
- `node-schedule` — not needed; setTimeout is the recommended approach.

---

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | vitest 3.2.4 |
| Config file | `vitest.config.ts` (exists) |
| Quick run command | `npm test` |
| Full suite command | `npm test` |
| Test directory | `tests/` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| TRIG-01/D-01 | Call panel window is created with correct options (frameless, alwaysOnTop, type:panel) | unit | `npm test -- --reporter=verbose tests/scheduler.test.ts` | No — Wave 0 |
| TRIG-02 | Accept action calls joinMeeting with correct meetingId + password | unit | `npm test -- tests/scheduler.test.ts` | No — Wave 0 |
| TRIG-03 | Meeting title and organizer are passed to call panel as query params | unit | `npm test -- tests/scheduler.test.ts` | No — Wave 0 |
| APP-03 | powerMonitor resume triggers scheduleMeetings() call | unit | `npm test -- tests/scheduler.test.ts` | No — Wave 0 |
| D-07 | Auto-dismiss fires after 60s | unit (fake timers) | `npm test -- tests/scheduler.test.ts` | No — Wave 0 |
| D-10 | Meetings > 10 min past are skipped on resume | unit | `npm test -- tests/scheduler.test.ts` | No — Wave 0 |
| D-13 | Rescheduled meeting clears old timer and sets new one | unit | `npm test -- tests/scheduler.test.ts` | No — Wave 0 |

**Manual-only tests:**
- Visual: Call panel appears correctly on screen (frameless, correct position, correct UI)
- Audio: Ringtone plays and loops correctly
- Integration: Accept button launches Zoom via zoommtg:// deep link
- Sleep/wake: Panel appears after MacBook wakes with meeting in grace window

### Sampling Rate

- **Per task commit:** `npm test`
- **Per wave merge:** `npm test`
- **Phase gate:** Full suite green before `/gsd:verify-work`

### Wave 0 Gaps

- [ ] `tests/scheduler.test.ts` — covers timer creation, diff-based updates, sleep/wake, auto-dismiss (all TRIG/APP-03 requirements above)
- [ ] `src/renderer/call-panel/public/ringtone.mp3` — audio asset must be present before renderer can load

**Existing infrastructure covers:** vitest config exists, `tests/` directory exists with established Electron mock pattern (see `tests/deep-link.test.ts` for `vi.mock('electron', ...)`). Reuse that mock pattern for `powerMonitor` and `BrowserWindow` in scheduler tests.

---

## Sources

### Primary (HIGH confidence)
- [Electron BrowserWindow docs](https://www.electronjs.org/docs/latest/api/browser-window) — BrowserWindow options, setAlwaysOnTop levels, setVisibleOnAllWorkspaces
- [Electron BaseWindowConstructorOptions](https://www.electronjs.org/docs/latest/api/structures/base-window-options) — frame, transparent, alwaysOnTop, focusable, hasShadow, type options with defaults
- [Electron powerMonitor docs](https://www.electronjs.org/docs/latest/api/power-monitor) — resume, suspend, lock-screen, unlock-screen events confirmed
- [electron-vite asset handling](https://electron-vite.org/guide/assets.html) — public/ directory location at `src/renderer/`, assets served at `/` in dev and copied to output root in prod
- `package.json` in project — Electron 35.7.5, React 19.2.1, vitest 3.2.4, no node-schedule installed
- `vitest.config.ts` in project — `tests/**/*.test.ts`, globals: true, environment: node
- `tests/deep-link.test.ts` in project — vi.mock('electron') pattern for unit testing main process modules

### Secondary (MEDIUM confidence)
- [Electron PR #34388 — panel type](https://github.com/electron/electron/pull/34388) — confirms `type: 'panel'` adds NSWindowStyleMaskNonactivatingPanel, floats over full-screen apps, appears on all Spaces
- [Electron issue #13525 — autoplay policy](https://github.com/electron/electron/issues/13525) — `app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')` confirmed as correct fix
- [npm: node-schedule](https://www.npmjs.com/package/node-schedule) — version 2.1.1, confirmed not in project dependencies
- [Pixabay sound effects - ringtone](https://pixabay.com/sound-effects/search/ringtone/) — CC0, no attribution required
- [Mixkit phone ring sounds](https://mixkit.co/free-sound-effects/phone-ring/) — Mixkit License, free for commercial use

### Tertiary (LOW confidence — no direct verification needed, training data)
- macOS App Nap timer throttling behavior — flagged in PITFALLS.md, accepted as known limitation

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — all libraries are already installed; verified against package.json
- Architecture: HIGH — BrowserWindow panel type verified via official Electron docs and merged PR; patterns extrapolate from existing project patterns (settings-window.ts, ipc-handlers.ts)
- Pitfalls: HIGH — autoplay policy verified via Electron issues; App Nap from PITFALLS.md (MEDIUM); timer overflow is well-documented Node.js behavior

**Research date:** 2026-03-25
**Valid until:** 2026-04-25 (Electron API stability: HIGH; 30-day window)
