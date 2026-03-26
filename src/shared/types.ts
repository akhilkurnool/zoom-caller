export interface AppSettings {
  launchAtLogin: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;  // "HH:MM" 24h format
  quietHoursEnd: string;
  googleClientId: string;
  googleClientSecret: string;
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
  accountEmail: string;    // which Google account owns this meeting
  description?: string;
  attendeeCount?: number;
}

export interface TokenStore {
  [key: string]: string;   // key -> base64 encrypted token
}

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

export interface ZoomMeetingInfo {
  meetingId: string;    // numeric ID or personal link slug
  password?: string;
}

export interface CallPanelPayload {
  meetingId: string;
  title: string;
  organizer: string;
  startTime: string;  // stringified timestamp for URL params
  password: string;
}
