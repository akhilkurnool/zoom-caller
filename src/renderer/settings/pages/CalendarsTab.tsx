import React, { useEffect, useState } from 'react';

interface CalendarInfo {
  id: string;
  summary: string;
  accountEmail: string;
  enabled: boolean;
}

export default function CalendarsTab(): React.JSX.Element {
  const [calendars, setCalendars] = useState<CalendarInfo[]>([]);

  const loadCalendars = async (): Promise<void> => {
    const cals = await (window as any).electronAPI.getCalendars();
    setCalendars(cals);
  };

  useEffect(() => {
    loadCalendars();
  }, []);

  const toggleCalendar = async (calendarId: string, enabled: boolean): Promise<void> => {
    await (window as any).electronAPI.setCalendarEnabled(calendarId, enabled);
    await loadCalendars();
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
        Object.entries(grouped).map(([email, cals]) => (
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
                  cursor: 'pointer',
                  fontSize: '13px',
                }}
              >
                <input
                  type="checkbox"
                  checked={cal.enabled}
                  onChange={(e) => toggleCalendar(cal.id, e.target.checked)}
                  style={{ cursor: 'pointer' }}
                />
                {cal.summary}
              </label>
            ))}
          </div>
        ))
      )}
    </div>
  );
}
