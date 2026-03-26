# Zoom Caller

A macOS menubar app that turns your scheduled Zoom meetings into incoming call-style notifications. Instead of manually checking your calendar and opening Zoom, you get a ringtone and a call panel at the exact meeting start time -- accept to join instantly, or decline to dismiss.

![Platform: macOS](https://img.shields.io/badge/platform-macOS-lightgrey)
![Electron](https://img.shields.io/badge/electron-35-blue)
![TypeScript](https://img.shields.io/badge/typescript-5-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-green)

## How It Works

1. **Connect** your Google account(s) via OAuth
2. **Zoom Caller** syncs your calendars and finds meetings with Zoom links
3. At the scheduled start time, a **call panel** appears with a ringtone
4. **Accept** to launch Zoom and join instantly, or **Decline** to dismiss

The app lives in your macOS menu bar and runs silently in the background.

## Features

- **Incoming call notifications** -- ringtone + accept/decline panel at meeting time
- **Google Calendar sync** -- automatic background sync every minute
- **Multi-account support** -- connect multiple Google accounts
- **Per-calendar filtering** -- choose which calendars trigger notifications
- **Menu bar popup** -- view upcoming Zoom meetings at a glance
- **Zoom deep linking** -- joins meetings via `zoommtg://` URL scheme (launches Zoom.app directly)
- **Auto-dismiss** -- call panel auto-dismisses after 60 seconds
- **Sleep/wake awareness** -- reschedules missed meetings after laptop wake
- **Secure token storage** -- OAuth tokens encrypted via macOS Keychain (`safeStorage`)

## Prerequisites

- **macOS** (tested on macOS 13+)
- **Node.js** 20+ and npm
- **Zoom desktop client** installed
- **Google Cloud project** with OAuth 2.0 credentials (see [Setup](#google-cloud-setup))

## Installation

```bash
git clone https://github.com/your-username/zoom-caller.git
cd zoom-caller
npm install
```

## Google Cloud Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or use an existing one)
3. Enable the **Google Calendar API**
4. Go to **APIs & Services > Credentials**
5. Create an **OAuth 2.0 Client ID** (application type: Desktop app)
6. Copy the **Client ID** and **Client Secret**

Then in the app:

1. Run `npm run dev`
2. Click the menu bar icon > **Settings** > **Credentials** tab
3. Paste your Client ID and Client Secret, then click **Save**
4. Go to the **Accounts** tab and click **Add Google Account**

## Usage

### Development

```bash
npm run dev
```

### Build

```bash
# Build renderer and main process
npm run build

# Package as .dmg
npm run package
```

### Test

```bash
npm test
```

### Lint & Typecheck

```bash
npm run lint
npm run typecheck
```

## Project Structure

```
src/
├── main/                   # Electron main process
│   ├── index.ts            # App entry point, menubar setup
│   ├── tray.ts             # Menu bar tray configuration
│   ├── scheduler.ts        # Meeting timer scheduling
│   ├── call-panel-window.ts # Incoming call notification window
│   ├── deep-link.ts        # zoommtg:// URL builder and launcher
│   ├── store.ts            # Persistent config (electron-store)
│   ├── safe-tokens.ts      # Encrypted token storage (safeStorage)
│   ├── ipc-handlers.ts     # IPC bridge between main and renderer
│   ├── settings-window.ts  # Settings window manager
│   └── calendar/
│       ├── google-oauth.ts # Google OAuth 2.0 PKCE flow
│       ├── gcal-client.ts  # Authenticated Google API client
│       ├── sync.ts         # Calendar sync engine
│       └── zoom-extractor.ts # Zoom link parser from calendar events
├── preload/
│   └── index.ts            # Context bridge (secure IPC API)
├── renderer/
│   ├── src/                # Main menubar popup (React)
│   ├── settings/           # Settings window (React)
│   └── call-panel/         # Incoming call notification (React)
└── shared/
    └── types.ts            # Shared TypeScript interfaces
```

## Tech Stack

| Technology | Purpose |
|------------|---------|
| Electron 35 | Desktop shell, tray, OS integration |
| TypeScript 5 | Type safety across all code |
| React 19 | UI for menubar popup, settings, and call panel |
| Vite (electron-vite) | Fast build tooling and HMR |
| googleapis | Google Calendar API client |
| electron-store | Persistent app configuration |
| electron.safeStorage | Encrypted OAuth token storage via macOS Keychain |
| menubar | Electron menubar/tray abstraction |
| Vitest | Unit testing |
| electron-builder | Packaging and distribution |

## License

MIT
