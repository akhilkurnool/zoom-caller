import React, { useState } from 'react';
import AccountsTab from './pages/AccountsTab';
import CalendarsTab from './pages/CalendarsTab';
import CredentialsTab from './pages/CredentialsTab';

type Tab = 'accounts' | 'calendars' | 'credentials';

export default function SettingsApp(): React.JSX.Element {
  const [tab, setTab] = useState<Tab>('accounts');

  const tabButtonStyle = (active: boolean): React.CSSProperties => ({
    background: 'none',
    border: 'none',
    cursor: 'pointer',
    fontSize: '13px',
    padding: '6px 12px',
    fontWeight: active ? 600 : 400,
    color: active ? '#1a73e8' : '#666',
    borderBottom: active ? '2px solid #1a73e8' : '2px solid transparent',
    marginBottom: '-1px',
  });

  return (
    <div style={{
      fontFamily: '-apple-system, BlinkMacSystemFont, sans-serif',
      padding: '16px',
      fontSize: '13px',
      color: '#333',
      minHeight: '100vh',
      boxSizing: 'border-box',
    }}>
      <h2 style={{ margin: '0 0 16px', fontSize: '16px', fontWeight: 600 }}>Settings</h2>
      <div style={{
        display: 'flex',
        gap: '0',
        marginBottom: '16px',
        borderBottom: '1px solid #e0e0e0',
      }}>
        <button onClick={() => setTab('accounts')} style={tabButtonStyle(tab === 'accounts')}>
          Accounts
        </button>
        <button onClick={() => setTab('calendars')} style={tabButtonStyle(tab === 'calendars')}>
          Calendars
        </button>
        <button onClick={() => setTab('credentials')} style={tabButtonStyle(tab === 'credentials')}>
          Credentials
        </button>
      </div>
      {tab === 'accounts' && <AccountsTab />}
      {tab === 'calendars' && <CalendarsTab />}
      {tab === 'credentials' && <CredentialsTab />}
    </div>
  );
}
