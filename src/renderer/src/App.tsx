import React from 'react';

export default function App(): React.JSX.Element {
  return (
    <div style={{
      fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
      padding: '12px',
      fontSize: '13px',
      color: '#333',
      userSelect: 'none',
      WebkitUserSelect: 'none',
    }}>
      <div style={{ fontWeight: 600, marginBottom: '8px' }}>Upcoming Meetings</div>
      <div style={{ color: '#999', padding: '20px 0', textAlign: 'center' }}>
        No meetings scheduled
      </div>

      <hr style={{ border: 'none', borderTop: '1px solid #e0e0e0', margin: '8px 0' }} />

      <div style={{ color: '#999', fontSize: '11px' }}>
        Last synced: Never
      </div>
      <div style={{ color: '#999', fontSize: '11px', marginTop: '2px' }}>
        Connected accounts: None
      </div>

      <hr style={{ border: 'none', borderTop: '1px solid #e0e0e0', margin: '8px 0' }} />

      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <button
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#555', fontSize: '12px', padding: '4px 0' }}
        >
          Settings
        </button>
        <button
          onClick={() => (window as any).electronAPI?.quit()}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#d32f2f', fontSize: '12px', padding: '4px 0' }}
        >
          Quit
        </button>
      </div>

      {/* Spike test panel — INFRA-01 deep link validation */}
      <div style={{ marginTop: '16px', padding: '8px', background: '#f5f5f5', borderRadius: '4px', fontSize: '11px' }}>
        <div style={{ fontWeight: 600, marginBottom: '4px', color: '#666' }}>
          INFRA-01 Spike Test
        </div>
        <input
          type="text"
          placeholder="Meeting ID"
          id="spike-meeting-id"
          style={{ width: '100%', marginBottom: '4px', padding: '4px', fontSize: '11px', boxSizing: 'border-box' }}
        />
        <input
          type="text"
          placeholder="Password (optional)"
          id="spike-password"
          style={{ width: '100%', marginBottom: '4px', padding: '4px', fontSize: '11px', boxSizing: 'border-box' }}
        />
        <button
          onClick={() => {
            const meetingId = (document.getElementById('spike-meeting-id') as HTMLInputElement)?.value;
            const password = (document.getElementById('spike-password') as HTMLInputElement)?.value;
            if (meetingId) {
              (window as any).electronAPI?.joinMeeting(meetingId, password || undefined);
            }
          }}
          style={{ background: '#2196f3', color: 'white', border: 'none', cursor: 'pointer', padding: '6px 12px', borderRadius: '3px', fontSize: '11px', width: '100%' }}
        >
          Join via zoommtg://
        </button>
      </div>
    </div>
  );
}
