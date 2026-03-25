import React, { useEffect, useState } from 'react';

interface CalendarInfo {
  id: string;
  summary?: string;
  name?: string;
  accountEmail: string;
  enabled: boolean;
}

export default function CalendarsTab(): React.JSX.Element {
  const [calendars, setCalendars] = useState<CalendarInfo[]>([]);
  const [localState, setLocalState] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const loadCalendars = async (): Promise<void> => {
    const cals = await (window as any).electronAPI.getCalendars();
    setCalendars(cals);
    const state: Record<string, boolean> = {};
    for (const cal of cals) {
      state[cal.id] = cal.enabled;
    }
    setLocalState(state);
    setDirty(false);
  };

  useEffect(() => {
    loadCalendars();
  }, []);

  const toggleLocal = (calendarId: string, enabled: boolean): void => {
    setLocalState((prev) => ({ ...prev, [calendarId]: enabled }));
    setDirty(true);
  };

  const handleSave = async (): Promise<void> => {
    setSaving(true);
    try {
      // Update each changed calendar (fast — no sync per toggle)
      const changed = calendars.filter((cal) => localState[cal.id] !== cal.enabled);
      for (const cal of changed) {
        await (window as any).electronAPI.setCalendarEnabled(cal.id, localState[cal.id]);
      }
      // Single sync after all toggles applied
      await (window as any).electronAPI.saveAndSyncCalendars();
      await loadCalendars();
    } catch (err) {
      console.error('Failed to save calendar settings:', err);
    } finally {
      setSaving(false);
    }
  };

  // Group calendars by accountEmail
  const grouped = calendars.reduce<Record<string, CalendarInfo[]>>((acc, cal) => {
    if (!acc[cal.accountEmail]) {
      acc[cal.accountEmail] = [];
    }
    acc[cal.accountEmail].push(cal);
    return acc;
  }, {});

  return (
    <div>
      {Object.keys(grouped).length === 0 ? (
        <div style={{ color: '#999', textAlign: 'center', padding: '20px' }}>
          No calendars found. Connect a Google account first.
        </div>
      ) : (
        <>
          {Object.entries(grouped).map(([email, cals]) => (
            <div key={email} style={{ marginBottom: '16px' }}>
              <div
                style={{
                  fontSize: '12px',
                  color: '#777',
                  fontWeight: 600,
                  marginBottom: '8px',
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                {email}
              </div>
              {cals.map((cal) => (
                <label
                  key={cal.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 0',
                    cursor: saving ? 'not-allowed' : 'pointer',
                    fontSize: '13px',
                    opacity: saving ? 0.6 : 1,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={localState[cal.id] ?? cal.enabled}
                    onChange={(e) => toggleLocal(cal.id, e.target.checked)}
                    disabled={saving}
                    style={{ cursor: saving ? 'not-allowed' : 'pointer' }}
                  />
                  {cal.summary || cal.name || cal.id}
                </label>
              ))}
            </div>
          ))}
          {dirty && (
            <div style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button
                onClick={handleSave}
                disabled={saving}
                style={{
                  padding: '8px 20px',
                  backgroundColor: saving ? '#999' : '#2D8CFF',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: saving ? 'not-allowed' : 'pointer',
                }}
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
              {saving && (
                <span style={{ fontSize: '12px', color: '#777' }}>
                  Syncing calendars...
                </span>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
