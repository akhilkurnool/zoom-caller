export interface AppSettings {
  launchAtLogin: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;  // "HH:MM" 24h format
  quietHoursEnd: string;
}

export interface SyncState {
  googleSyncToken: string | null;
  lastSyncedAt: number | null;  // Unix timestamp ms
}

export interface MeetingCacheEntry {
  id: string;
  title: string;
  startTime: number;       // Unix timestamp ms
  zoomMeetingId: string;
  zoomPassword?: string;
  organizer: string;
  calendarId: string;
}

export interface TokenStore {
  [key: string]: string;   // key -> base64 encrypted token
}
