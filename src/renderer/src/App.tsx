import React, { useEffect, useState } from 'react';

interface MeetingCacheEntry {
  id: string;
  title: string;
  startTime: number;
  zoomMeetingId: string;
  zoomPassword?: string;
  organizer: string;
  calendarId: string;
  accountEmail: string;
}

interface AccountInfo {
  email: string;
  displayName: string;
  photoUrl?: string;
  addedAt: number;
}

function dayLabel(startTime: number): string {
  const now = new Date();
  const start = new Date(startTime);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getTime() + 86400000);
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  if (startDay.getTime() === today.getTime()) return 'Today';
  if (startDay.getTime() === tomorrow.getTime()) return 'Tomorrow';
  return '';
}

function formatMeetingTime(startTime: number): string {
  const now = Date.now();
  const diffMs = startTime - now;
  const diffMin = Math.round(diffMs / 60000);
  const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(startTime);
  const day = dayLabel(startTime);
  const prefix = day ? `${day}, ` : '';

  if (diffMin < 0) {
    const sinceMin = Math.abs(diffMin);
    if (sinceMin < 60) return `${prefix}Started ${sinceMin}m ago`;
    return `${prefix}${timeFmt}`;
  }

  if (diffMin === 0) return `${prefix}Starting now`;
  if (diffMin < 60) return `${prefix}in ${diffMin} min`;
  return `${prefix}${timeFmt}`;
}

export default function App(): React.JSX.Element {
  const [meetings, setMeetings] = useState<MeetingCacheEntry[]>([]);
  const [accounts, setAccounts] = useState<AccountInfo[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [lastSynced, setLastSynced] = useState<number | null>(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  const loadData = async (): Promise<void> => {
    try {
      const [mtgs, accts, syncState] = await Promise.all([
        (window as any).electronAPI.getMeetings(),
        (window as any).electronAPI.getAccounts(),
        (window as any).electronAPI.getSyncState(),
      ]);
      // Show meetings from 10 min ago to 24 hours ahead
      const now = Date.now();
      const tenMinMs = 10 * 60 * 1000;
      const twentyFourHoursMs = 24 * 60 * 60 * 1000;
      const upcoming = (mtgs as MeetingCacheEntry[]).filter(
        (m) => m.startTime > now - tenMinMs && m.startTime < now + twentyFourHoursMs
      );
      upcoming.sort((a, b) => a.startTime - b.startTime);
      setMeetings(upcoming);
      setAccounts(accts as AccountInfo[]);
      if (syncState?.lastSyncedAt) {
        setLastSynced(syncState.lastSyncedAt);
      }
    } catch (err) {
      console.error('Failed to load data:', err);
    }
  };

  useEffect(() => {
    loadData();
    // Refresh when background sync completes or calendar toggles change
    const cleanup = (window as any).electronAPI.onMeetingsUpdated?.(() => {
      loadData();
    });
    // Refresh when popup is shown via menubar (fired by executeJavaScript in main)
    const onMenubarShow = (): void => { loadData(); };
    window.addEventListener('menubar-show', onMenubarShow);
    // Track online/offline status
    const goOffline = (): void => setIsOffline(true);
    const goOnline = (): void => { setIsOffline(false); loadData(); };
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    // Refresh every 30s so relative times ("in 5 min") stay accurate
    const timer = setInterval(loadData, 30_000);
    return () => {
      cleanup?.();
      window.removeEventListener('menubar-show', onMenubarShow);
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
      clearInterval(timer);
    };
  }, []);

  const handleSyncNow = async (): Promise<void> => {
    setSyncing(true);
    try {
      await (window as any).electronAPI.syncNow();
      setLastSynced(Date.now());
      await loadData();
    } catch (err) {
      console.error('Sync failed:', err);
    } finally {
      setSyncing(false);
    }
  };

  const handleConnectGoogle = async (): Promise<void> => {
    setConnectingGoogle(true);
    try {
      await (window as any).electronAPI.connectGoogle();
      await loadData();
    } catch (err) {
      console.error('Connect Google failed:', err);
    } finally {
      setConnectingGoogle(false);
    }
  };

  const handleJoinMeeting = (meeting: MeetingCacheEntry): void => {
    (window as any).electronAPI.joinMeeting(meeting.zoomMeetingId, meeting.zoomPassword);
  };

  const handleOpenSettings = (): void => {
    (window as any).electronAPI.openSettings();
  };

  const handleQuit = (): void => {
    (window as any).electronAPI.quit();
  };

  const hasAccounts = accounts.length > 0;

  const lastSyncedText = (() => {
    if (!lastSynced) return 'Last synced: Never';
    const agoMin = Math.round((Date.now() - lastSynced) / 60000);
    if (agoMin < 1) return 'Last synced: Just now';
    if (agoMin === 1) return 'Last synced: 1 min ago';
    if (agoMin < 60) return `Last synced: ${agoMin} mins ago`;
    return `Last synced: ${Math.floor(agoMin / 60)}h ago`;
  })();

  return (
    <div
      style={{
        fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
        fontSize: '13px',
        color: 'var(--text)',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
      }}
    >
      {isOffline && (
        <div style={{
          background: '#d32f2f',
          color: '#fff',
          fontSize: '11px',
          textAlign: 'center',
          padding: '4px 12px',
          flexShrink: 0,
        }}>
          Cannot connect to internet
        </div>
      )}

      {/* Header */}
      <div style={{ fontWeight: 600, padding: '12px 12px 8px', fontSize: '13px', flexShrink: 0 }}>
        Upcoming Meetings
      </div>

      {/* Meeting list — scrollable */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px', minHeight: 0 }}>
        {!hasAccounts ? (
          <div>
            <div style={{ color: 'var(--text-muted)', padding: '12px 0', textAlign: 'center', fontSize: '12px' }}>
              No accounts connected
            </div>
            <button
              className="btn-connect"
              onClick={handleConnectGoogle}
              disabled={connectingGoogle}
            >
              {connectingGoogle ? 'Connecting...' : 'Connect Google'}
            </button>
          </div>
        ) : meetings.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', padding: '12px 0', textAlign: 'center', fontSize: '12px' }}>
            No upcoming Zoom meetings
          </div>
        ) : (
          <div>
            {meetings.map((meeting) => (
              <div
                key={meeting.id}
                className="meeting-row"
                onClick={() => handleJoinMeeting(meeting)}
              >
                <div
                  style={{
                    fontWeight: 500,
                    fontSize: '12px',
                    marginBottom: '2px',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {meeting.title}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  {formatMeetingTime(meeting.startTime)}
                  {meeting.organizer && ` · ${meeting.organizer}`}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Footer — always pinned at bottom */}
      <div style={{ flexShrink: 0, padding: '0 12px 12px' }}>
        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '8px 0' }} />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '4px',
          }}
        >
          <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>{lastSyncedText}</div>
          {hasAccounts && (
            <button
              className="btn-sync"
              onClick={handleSyncNow}
              disabled={syncing}
            >
              {syncing ? 'Syncing...' : 'Sync Now'}
            </button>
          )}
        </div>

        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '8px 0' }} />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button className="btn-footer btn-settings" onClick={handleOpenSettings}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.32 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            Settings
          </button>
          <button className="btn-footer btn-quit" onClick={handleQuit}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
              <line x1="12" y1="2" x2="12" y2="12" />
            </svg>
            Quit
          </button>
        </div>
      </div>
    </div>
  );
}
