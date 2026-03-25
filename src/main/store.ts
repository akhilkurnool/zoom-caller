import Store from 'electron-store';
import type { AppSettings, SyncState, MeetingCacheEntry, TokenStore } from '../shared/types';

interface StoreSchema {
  settings: AppSettings;
  syncState: SyncState;
  meetingCache: MeetingCacheEntry[];
  encryptedTokens: TokenStore;
}

const defaults: StoreSchema = {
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
  encryptedTokens: {},
};

export const store = new Store<StoreSchema>({ defaults });
