import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Mock electron before any imports
vi.mock('electron', () => ({
  BrowserWindow: vi.fn().mockImplementation(() => ({
    setAlwaysOnTop: vi.fn(),
    setVisibleOnAllWorkspaces: vi.fn(),
    setPosition: vi.fn(),
    loadURL: vi.fn(),
    loadFile: vi.fn(),
    on: vi.fn(),
    close: vi.fn(),
    isDestroyed: vi.fn(() => false),
    webContents: { send: vi.fn(), on: vi.fn() },
  })),
  screen: {
    getPrimaryDisplay: vi.fn(() => ({ workAreaSize: { width: 1440, height: 900 } })),
  },
  powerMonitor: { on: vi.fn() },
}));

// Mock @electron-toolkit/utils for is.dev
vi.mock('@electron-toolkit/utils', () => ({
  is: { dev: false },
}));

// Mock the store
const mockStoreData: Record<string, any> = {
  meetingCache: [],
  dismissedMeetings: [],
};
vi.mock('../src/main/store', () => ({
  store: {
    get: vi.fn((key: string) => mockStoreData[key] ?? []),
    set: vi.fn((key: string, value: any) => { mockStoreData[key] = value; }),
  },
}));

import { BrowserWindow, powerMonitor } from 'electron';
import { store } from '../src/main/store';
import {
  scheduleMeetings,
  showCallPanel,
  closePanelForMeeting,
  registerSleepWakeHandler,
  getActiveTimerCount,
  getActivePanelCount,
} from '../src/main/scheduler';
import type { MeetingCacheEntry } from '../src/shared/types';

// Helper to create a fake meeting
function makeMeeting(overrides: Partial<MeetingCacheEntry> = {}): MeetingCacheEntry {
  return {
    id: 'meeting-001',
    title: 'Team Standup',
    startTime: Date.now() + 60 * 60 * 1000, // 1 hour from now
    zoomMeetingId: '123456789',
    zoomPassword: 'secret',
    organizer: 'boss@company.com',
    calendarId: 'calendar-1',
    accountEmail: 'user@company.com',
    ...overrides,
  };
}

describe('scheduleMeetings', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    mockStoreData.dismissedMeetings = [];
    scheduleMeetings([]);
  });

  afterEach(() => {
    vi.useRealTimers();
    // Clean up timers
    scheduleMeetings([]);
  });

  it('sets a timer for a future meeting', () => {
    const meeting = makeMeeting({ id: 'future-001', startTime: Date.now() + 60 * 60 * 1000 });
    scheduleMeetings([meeting]);
    expect(getActiveTimerCount()).toBe(1);
  });

  it('clears timer for cancelled meeting not in new cache', () => {
    const meeting = makeMeeting({ id: 'cancel-001', startTime: Date.now() + 60 * 60 * 1000 });
    scheduleMeetings([meeting]);
    expect(getActiveTimerCount()).toBe(1);

    // Now sync without this meeting (it was cancelled)
    scheduleMeetings([]);
    expect(getActiveTimerCount()).toBe(0);
  });

  it('clears old timer and sets new one for rescheduled meeting', () => {
    const originalTime = Date.now() + 60 * 60 * 1000;
    const meeting = makeMeeting({ id: 'reschedule-001', startTime: originalTime });
    scheduleMeetings([meeting]);
    const timerCount1 = getActiveTimerCount();
    expect(timerCount1).toBe(1);

    // Reschedule to a new time
    const rescheduled = { ...meeting, startTime: Date.now() + 2 * 60 * 60 * 1000 };
    scheduleMeetings([rescheduled]);
    // Should still be 1 timer (old cleared, new set)
    expect(getActiveTimerCount()).toBe(1);
  });

  it('skips meetings more than 10 minutes in the past', () => {
    const pastMeeting = makeMeeting({
      id: 'past-001',
      startTime: Date.now() - 15 * 60 * 1000, // 15 minutes ago
    });
    scheduleMeetings([pastMeeting]);
    // Should not set a timer and should not show panel
    expect(getActiveTimerCount()).toBe(0);
    expect(BrowserWindow).not.toHaveBeenCalled();
  });

  it('shows call panel immediately for meetings within 10 min grace window', () => {
    const graceMeeting = makeMeeting({
      id: 'grace-001',
      startTime: Date.now() - 5 * 60 * 1000, // 5 minutes ago (within grace)
    });
    scheduleMeetings([graceMeeting]);
    // Should have shown a call panel immediately
    expect(BrowserWindow).toHaveBeenCalledTimes(1);
    expect(getActivePanelCount()).toBe(1);
  });

  it('skips meetings more than 24 hours in the future', () => {
    const farFuture = makeMeeting({
      id: 'far-001',
      startTime: Date.now() + 25 * 60 * 60 * 1000, // 25 hours from now
    });
    scheduleMeetings([farFuture]);
    expect(getActiveTimerCount()).toBe(0);
    expect(BrowserWindow).not.toHaveBeenCalled();
  });

  it('fires the timer and shows call panel when timer expires', () => {
    const delay = 30 * 60 * 1000; // 30 minutes
    const meeting = makeMeeting({ id: 'timer-fire-001', startTime: Date.now() + delay });
    scheduleMeetings([meeting]);
    expect(getActiveTimerCount()).toBe(1);
    expect(BrowserWindow).not.toHaveBeenCalled();

    // Advance time past the meeting start
    vi.advanceTimersByTime(delay + 1000);
    expect(getActiveTimerCount()).toBe(0);
    expect(BrowserWindow).toHaveBeenCalledTimes(1);
  });
});

describe('showCallPanel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mockStoreData.dismissedMeetings = [];
    scheduleMeetings([]);
    closePanelForMeeting('future-001');
    closePanelForMeeting('grace-001');
    closePanelForMeeting('timer-fire-001');
    closePanelForMeeting('dedup-001');
    closePanelForMeeting('close-001');
    vi.useRealTimers();
    vi.clearAllMocks();
    mockStoreData.dismissedMeetings = [];
  });

  it('deduplicates — does not create second panel for same meeting', () => {
    const meeting = makeMeeting({ id: 'dedup-001' });
    showCallPanel(meeting);
    showCallPanel(meeting); // Second call should be a no-op
    expect(BrowserWindow).toHaveBeenCalledTimes(1);
    expect(getActivePanelCount()).toBe(1);
  });
});

describe('closePanelForMeeting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    mockStoreData.dismissedMeetings = [];
    scheduleMeetings([]);
    closePanelForMeeting('future-001');
    closePanelForMeeting('grace-001');
    closePanelForMeeting('timer-fire-001');
    closePanelForMeeting('dedup-001');
    closePanelForMeeting('close-001');
    vi.useRealTimers();
    vi.clearAllMocks();
    mockStoreData.dismissedMeetings = [];
  });

  it('destroys the window and removes from map', () => {
    const meeting = makeMeeting({ id: 'close-001' });
    showCallPanel(meeting);
    expect(getActivePanelCount()).toBe(1);

    closePanelForMeeting('close-001');
    // Window close() should have been called
    const mockWin = vi.mocked(BrowserWindow).mock.results[0].value;
    expect(mockWin.close).toHaveBeenCalled();
    expect(getActivePanelCount()).toBe(0);
  });
});

describe('registerSleepWakeHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStoreData.dismissedMeetings = [];
  });

  it('registers powerMonitor resume listener', () => {
    registerSleepWakeHandler();
    expect(powerMonitor.on).toHaveBeenCalledWith('resume', expect.any(Function));
  });

  it('calls scheduleMeetings with meetingCache on resume', () => {
    const meetings = [makeMeeting({ id: 'wake-001' })];
    vi.mocked(store.get).mockReturnValue(meetings as any);

    registerSleepWakeHandler();
    const resumeHandler = vi.mocked(powerMonitor.on).mock.calls[0][1] as () => void;

    // Simulate wake from sleep
    vi.useFakeTimers();
    resumeHandler();
    vi.useRealTimers();

    expect(store.get).toHaveBeenCalledWith('meetingCache');
  });
});
