import Store from 'electron-store';
import type { AppSettings, SyncState, MeetingCacheEntry, TokenStore, AccountInfo, CalendarInfo } from '../shared/types';

interface StoreSchema {
  settings: AppSettings;
  syncState: SyncState;
  meetingCache: MeetingCacheEntry[];
  encryptedTokens: TokenStore;
  accounts: AccountInfo[];
  calendars: CalendarInfo[];
  dismissedMeetings: string[];
}

const defaults: StoreSchema = {
  settings: {
    launchAtLogin: true,
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '08:00',
    googleClientId: '',
    googleClientSecret: '',
  },
  syncState: {
    googleSyncToken: null,
    lastSyncedAt: null,
  },
  meetingCache: [],
  encryptedTokens: {},
  accounts: [],
  calendars: [],
  dismissedMeetings: [],
};

export const store = new Store<StoreSchema>({ defaults });
