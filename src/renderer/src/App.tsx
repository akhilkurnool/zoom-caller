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

function formatMeetingTime(startTime: number): string {
  const now = Date.now();
  const diffMs = startTime - now;
  const diffMin = Math.round(diffMs / 60000);

  if (diffMin < 0) {
    // Already started
    const sinceMin = Math.abs(diffMin);
    if (sinceMin < 60) return `Started ${sinceMin}m ago`;
    return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(startTime);
  }

  if (diffMin === 0) return 'Starting now';
  if (diffMin < 60) return `in ${diffMin} min`;
  return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(startTime);
}

export default function App(): React.JSX.Element {
  const [meetings, setMeetings] = useState<MeetingCacheEntry[]>([]);
  const [accounts, setAccounts] = useState<AccountInfo[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [connectingGoogle, setConnectingGoogle] = useState(false);
  const [lastSynced, setLastSynced] = useState<number | null>(null);

  const loadData = async (): Promise<void> => {
    try {
      const [mtgs, accts] = await Promise.all([
        (window as any).electronAPI.getMeetings(),
        (window as any).electronAPI.getAccounts(),
      ]);
      // Show only upcoming meetings (within 2 hours from now or already started within 15 min)
      const now = Date.now();
      const twoHoursMs = 2 * 60 * 60 * 1000;
      const fifteenMinMs = 15 * 60 * 1000;
      const upcoming = (mtgs as MeetingCacheEntry[]).filter(
        (m) => m.startTime > now - fifteenMinMs && m.startTime < now + twoHoursMs
      );
      upcoming.sort((a, b) => a.startTime - b.startTime);
      setMeetings(upcoming);
      setAccounts(accts as AccountInfo[]);
    } catch (err) {
      console.error('Failed to load data:', err);
    }
  };

  useEffect(() => {
    loadData();
    // Refresh when calendar toggles change
    const cleanup = (window as any).electronAPI.onMeetingsUpdated?.(() => {
      loadData();
    });
    return () => cleanup?.();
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

  const lastSyncedText = lastSynced
    ? `Last synced: ${formatMeetingTime(lastSynced).replace('in ', 'Just now').replace('Starting now', 'Just now')}`
    : 'Last synced: Never';

  return (
    <div
      style={{
        fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
        padding: '12px',
        fontSize: '13px',
        color: '#333',
        userSelect: 'none',
        WebkitUserSelect: 'none',
      }}
    >
      {/* Header */}
      <div style={{ fontWeight: 600, marginBottom: '8px', fontSize: '13px' }}>
        Upcoming Meetings
      </div>

      {/* Meeting list */}
      {!hasAccounts ? (
        <div>
          <div style={{ color: '#999', padding: '12px 0', textAlign: 'center', fontSize: '12px' }}>
            No accounts connected
          </div>
          <button
            onClick={handleConnectGoogle}
            disabled={connectingGoogle}
            style={{
              background: '#4285f4',
              color: 'white',
              border: 'none',
              padding: '7px 14px',
              borderRadius: '4px',
              cursor: connectingGoogle ? 'not-allowed' : 'pointer',
              fontSize: '12px',
              width: '100%',
              marginBottom: '8px',
              opacity: connectingGoogle ? 0.7 : 1,
            }}
          >
            {connectingGoogle ? 'Connecting...' : 'Connect Google'}
          </button>
        </div>
      ) : meetings.length === 0 ? (
        <div style={{ color: '#999', padding: '12px 0', textAlign: 'center', fontSize: '12px' }}>
          No upcoming Zoom meetings
        </div>
      ) : (
        <div style={{ marginBottom: '8px' }}>
          {meetings.map((meeting) => (
            <div
              key={meeting.id}
              onClick={() => handleJoinMeeting(meeting)}
              style={{
                padding: '8px 6px',
                borderBottom: '1px solid #f0f0f0',
                cursor: 'pointer',
                borderRadius: '4px',
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLDivElement).style.background = '#f5f5f5';
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLDivElement).style.background = 'transparent';
              }}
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
              <div style={{ fontSize: '11px', color: '#888' }}>
                {formatMeetingTime(meeting.startTime)}
                {meeting.organizer && ` · ${meeting.organizer}`}
              </div>
            </div>
          ))}
        </div>
      )}

      <hr style={{ border: 'none', borderTop: '1px solid #e0e0e0', margin: '8px 0' }} />

      {/* Sync status and Sync Now button */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '4px',
        }}
      >
        <div style={{ color: '#999', fontSize: '11px' }}>{lastSyncedText}</div>
        {hasAccounts && (
          <button
            onClick={handleSyncNow}
            disabled={syncing}
            style={{
              background: 'none',
              border: '1px solid #ccc',
              cursor: syncing ? 'not-allowed' : 'pointer',
              color: syncing ? '#aaa' : '#555',
              fontSize: '11px',
              padding: '2px 8px',
              borderRadius: '3px',
            }}
          >
            {syncing ? 'Syncing...' : 'Sync Now'}
          </button>
        )}
      </div>

      <hr style={{ border: 'none', borderTop: '1px solid #e0e0e0', margin: '8px 0' }} />

      {/* Bottom row: Settings + Quit */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <button
          onClick={handleOpenSettings}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#555',
            fontSize: '12px',
            padding: '4px 0',
          }}
        >
          Settings
        </button>
        <button
          onClick={handleQuit}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            color: '#d32f2f',
            fontSize: '12px',
            padding: '4px 0',
          }}
        >
          Quit
        </button>
      </div>
    </div>
  );
}
