import { describe, it, expect, vi, beforeEach } from 'vitest';

// --- Mock googleapis ---
const mockEventsList = vi.fn();
const mockCalendarListList = vi.fn();
vi.mock('googleapis', () => ({
  google: {
    calendar: vi.fn(() => ({
      events: {
        list: (...args: any[]) => mockEventsList(...args),
      },
      calendarList: {
        list: (...args: any[]) => mockCalendarListList(...args),
      },
    })),
  },
}));

// --- Mock store ---
const mockStoreData: Record<string, any> = {};
const mockStoreGet = vi.fn((key: string) => mockStoreData[key]);
const mockStoreSet = vi.fn((key: string, value: any) => {
  mockStoreData[key] = value;
});
vi.mock('../src/main/store', () => ({
  store: {
    get: (...args: any[]) => mockStoreGet(...args),
    set: (...args: any[]) => mockStoreSet(...args),
  },
}));

// --- Mock safe-tokens ---
const mockTokenStore: Record<string, string | null> = {};
const mockSaveToken = vi.fn((key: string, value: string) => {
  mockTokenStore[key] = value;
});
const mockLoadToken = vi.fn((key: string) => mockTokenStore[key] ?? null);
const mockDeleteToken = vi.fn((key: string) => {
  delete mockTokenStore[key];
});
vi.mock('../src/main/safe-tokens', () => ({
  saveToken: (...args: any[]) => mockSaveToken(...args),
  loadToken: (...args: any[]) => mockLoadToken(...args),
  deleteToken: (...args: any[]) => mockDeleteToken(...args),
}));

// --- Mock zoom-extractor ---
const mockExtractZoom = vi.fn();
vi.mock('../src/main/calendar/zoom-extractor', () => ({
  extractZoomFromEvent: (...args: any[]) => mockExtractZoom(...args),
}));

// --- Mock gcal-client ---
const mockCreateAuthClient = vi.fn();
vi.mock('../src/main/calendar/gcal-client', () => ({
  createAuthClient: (...args: any[]) => mockCreateAuthClient(...args),
}));

// --- Mock scheduler (imported by sync.ts for startSyncLoop) ---
vi.mock('../src/main/scheduler', () => ({
  scheduleMeetings: vi.fn(),
}));

// Import after mocks
import { syncCalendarsForAccount, runSyncAll } from '../src/main/calendar/sync';

// -----------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------

function makeEvent(id: string, overrides: Record<string, any> = {}) {
  return {
    id,
    summary: `Meeting ${id}`,
    status: 'confirmed',
    organizer: { email: 'organizer@example.com' },
    start: { dateTime: '2026-03-25T14:00:00Z' },
    end: { dateTime: '2026-03-25T15:00:00Z' },
    ...overrides,
  };
}

function setupMocks({
  syncToken = null as string | null,
  events = [] as any[],
  nextSyncToken = 'NEXT_SYNC_TOKEN',
  calendars = [{ id: 'primary', summary: 'Test Cal', accountEmail: 'user@example.com', enabled: true }],
  accounts = [{ email: 'user@example.com', displayName: 'Test User' }],
  meetingCache = [] as any[],
} = {}) {
  // Store state
  mockStoreData['accounts'] = accounts;
  mockStoreData['calendars'] = calendars;
  mockStoreData['meetingCache'] = meetingCache;
  mockStoreData['syncState'] = { googleSyncToken: null, lastSyncedAt: null };

  // Token state — per-calendar syncToken key format
  for (const cal of calendars) {
    const key = `syncToken-${cal.accountEmail}-${cal.id}`;
    if (syncToken) {
      mockTokenStore[key] = syncToken;
    } else {
      delete mockTokenStore[key];
    }
  }

  // Auth client mock (non-null = authenticated)
  mockCreateAuthClient.mockReturnValue({ setCredentials: vi.fn() });

  // CalendarList response (for fetchCalendarList)
  mockCalendarListList.mockResolvedValue({
    data: {
      items: calendars.map((c) => ({ id: c.id, summary: c.summary })),
    },
  });

  // Calendar events response
  mockEventsList.mockResolvedValue({
    data: {
      items: events,
      nextSyncToken,
      nextPageToken: undefined,
    },
  });
}

// -----------------------------------------------------------------------
// Tests: syncCalendarsForAccount
// -----------------------------------------------------------------------

describe('syncCalendarsForAccount', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset token store and mock store data
    for (const k in mockTokenStore) delete mockTokenStore[k];
    for (const k in mockStoreData) delete mockStoreData[k];

    mockStoreGet.mockImplementation((key: string) => mockStoreData[key]);
    mockStoreSet.mockImplementation((key: string, value: any) => {
      mockStoreData[key] = value;
    });
    mockLoadToken.mockImplementation((key: string) => mockTokenStore[key] ?? null);
    mockSaveToken.mockImplementation((key: string, value: string) => {
      mockTokenStore[key] = value;
    });
    mockDeleteToken.mockImplementation((key: string) => {
      delete mockTokenStore[key];
    });
  });

  it('returns early when createAuthClient returns null (not authenticated)', async () => {
    mockCreateAuthClient.mockReturnValue(null);
    mockStoreData['accounts'] = [];
    mockStoreData['calendars'] = [];
    mockStoreData['meetingCache'] = [];

    await syncCalendarsForAccount('noauth@example.com');
    expect(mockEventsList).not.toHaveBeenCalled();
  });

  it('full sync (no syncToken): params include timeMin, timeMax, singleEvents=true, orderBy', async () => {
    setupMocks({ syncToken: null });
    mockExtractZoom.mockReturnValue(null);

    await syncCalendarsForAccount('user@example.com');

    expect(mockEventsList).toHaveBeenCalledTimes(1);
    const callArgs = mockEventsList.mock.calls[0][0];
    expect(callArgs).toMatchObject({
      singleEvents: true,
      orderBy: 'startTime',
    });
    expect(callArgs.timeMin).toBeDefined();
    expect(callArgs.timeMax).toBeDefined();
    expect(callArgs.syncToken).toBeUndefined();
  });

  it('incremental sync (has syncToken): params include syncToken, no timeMin/timeMax', async () => {
    setupMocks({ syncToken: 'EXISTING_SYNC_TOKEN' });
    mockExtractZoom.mockReturnValue(null);

    await syncCalendarsForAccount('user@example.com');

    const callArgs = mockEventsList.mock.calls[0][0];
    expect(callArgs.syncToken).toBe('EXISTING_SYNC_TOKEN');
    expect(callArgs.timeMin).toBeUndefined();
    expect(callArgs.timeMax).toBeUndefined();
  });

  it('410 response deletes syncToken and retries as full sync', async () => {
    setupMocks({ syncToken: 'STALE_TOKEN' });
    mockExtractZoom.mockReturnValue(null);

    // First call throws 410, second call succeeds
    const error410 = Object.assign(new Error('Gone'), { code: 410 });
    mockEventsList
      .mockRejectedValueOnce(error410)
      .mockResolvedValueOnce({
        data: { items: [], nextSyncToken: 'NEW_SYNC_TOKEN', nextPageToken: undefined },
      });

    await syncCalendarsForAccount('user@example.com');

    // syncToken should be deleted on 410
    expect(mockDeleteToken).toHaveBeenCalledWith('syncToken-user@example.com-primary');
    // Should have been called twice (initial + retry)
    expect(mockEventsList).toHaveBeenCalledTimes(2);
    // Second call should be full sync (no syncToken)
    const secondCallArgs = mockEventsList.mock.calls[1][0];
    expect(secondCallArgs.syncToken).toBeUndefined();
    expect(secondCallArgs.timeMin).toBeDefined();
  });

  it('cancelled event (status: cancelled) removes from meetingCache', async () => {
    const existingMeeting = {
      id: 'event-123',
      title: 'My Meeting',
      startTime: 1000,
      zoomMeetingId: '123',
      zoomPassword: undefined,
      organizer: 'org@example.com',
      calendarId: 'primary',
      accountEmail: 'user@example.com',
    };
    setupMocks({
      events: [makeEvent('event-123', { status: 'cancelled' })],
      meetingCache: [existingMeeting],
    });

    await syncCalendarsForAccount('user@example.com');

    const updatedCache = mockStoreData['meetingCache'];
    expect(updatedCache.find((m: any) => m.id === 'event-123')).toBeUndefined();
  });

  it('event with Zoom URL is upserted into meetingCache', async () => {
    setupMocks({
      events: [makeEvent('event-zoom', { summary: 'Zoom Meeting' })],
      meetingCache: [],
    });
    mockExtractZoom.mockReturnValue({ meetingId: '999888777', password: 'abc' });

    await syncCalendarsForAccount('user@example.com');

    const updatedCache = mockStoreData['meetingCache'];
    const entry = updatedCache.find((m: any) => m.id === 'event-zoom');
    expect(entry).toBeDefined();
    expect(entry.zoomMeetingId).toBe('999888777');
    expect(entry.zoomPassword).toBe('abc');
  });

  it('event without Zoom URL is NOT added to meetingCache', async () => {
    setupMocks({
      events: [makeEvent('event-no-zoom')],
      meetingCache: [],
    });
    mockExtractZoom.mockReturnValue(null);

    await syncCalendarsForAccount('user@example.com');

    const updatedCache = mockStoreData['meetingCache'];
    expect(updatedCache.find((m: any) => m.id === 'event-no-zoom')).toBeUndefined();
  });

  it('nextSyncToken is saved after successful sync', async () => {
    setupMocks({ syncToken: null });
    mockExtractZoom.mockReturnValue(null);

    await syncCalendarsForAccount('user@example.com');

    expect(mockSaveToken).toHaveBeenCalledWith(
      'syncToken-user@example.com-primary',
      'NEXT_SYNC_TOKEN'
    );
  });

  it('events from disabled calendars are skipped', async () => {
    setupMocks({
      events: [makeEvent('event-disabled-cal')],
      calendars: [
        { id: 'primary', summary: 'Main Calendar', accountEmail: 'user@example.com', enabled: false },
      ],
      meetingCache: [],
    });
    mockExtractZoom.mockReturnValue({ meetingId: '111222333', password: undefined });

    await syncCalendarsForAccount('user@example.com');

    // Should not upsert since calendar is disabled
    const updatedCache = mockStoreData['meetingCache'];
    expect(updatedCache.find((m: any) => m.id === 'event-disabled-cal')).toBeUndefined();
  });

  it('all-day event (start.date, no start.dateTime) does not crash', async () => {
    setupMocks({
      events: [
        makeEvent('event-allday', {
          start: { date: '2026-03-26' },
          end: { date: '2026-03-27' },
        }),
      ],
      meetingCache: [],
    });
    mockExtractZoom.mockReturnValue({ meetingId: '123456789', password: undefined });

    await expect(syncCalendarsForAccount('user@example.com')).resolves.not.toThrow();
    const updatedCache = mockStoreData['meetingCache'];
    const entry = updatedCache.find((m: any) => m.id === 'event-allday');
    expect(entry).toBeDefined();
  });
});

// -----------------------------------------------------------------------
// Tests: runSyncAll
// -----------------------------------------------------------------------

describe('runSyncAll', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const k in mockTokenStore) delete mockTokenStore[k];
    for (const k in mockStoreData) delete mockStoreData[k];

    mockStoreGet.mockImplementation((key: string) => mockStoreData[key]);
    mockStoreSet.mockImplementation((key: string, value: any) => {
      mockStoreData[key] = value;
    });
    mockLoadToken.mockImplementation((key: string) => mockTokenStore[key] ?? null);
    mockSaveToken.mockImplementation((key: string, value: string) => {
      mockTokenStore[key] = value;
    });
  });

  it('syncs all accounts from store', async () => {
    mockStoreData['accounts'] = [
      { email: 'user1@example.com', displayName: 'User 1' },
      { email: 'user2@example.com', displayName: 'User 2' },
    ];
    mockStoreData['calendars'] = [];
    mockStoreData['meetingCache'] = [];
    mockCreateAuthClient.mockReturnValue(null); // returns null = no-op per account

    await runSyncAll();

    // createAuthClient called for each account
    expect(mockCreateAuthClient).toHaveBeenCalledWith('user1@example.com');
    expect(mockCreateAuthClient).toHaveBeenCalledWith('user2@example.com');
  });

  it('does not throw when one account fails', async () => {
    mockStoreData['accounts'] = [
      { email: 'good@example.com', displayName: 'Good User' },
    ];
    mockStoreData['calendars'] = [];
    mockStoreData['meetingCache'] = [];
    mockCreateAuthClient.mockImplementation((email: string) => {
      if (email === 'good@example.com') throw new Error('unexpected error');
      return null;
    });

    // Should not throw
    await expect(runSyncAll()).resolves.not.toThrow();
  });
});
