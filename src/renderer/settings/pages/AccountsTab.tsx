import React, { useEffect, useState } from 'react';

interface AccountInfo {
  email: string;
  displayName: string;
  photoUrl?: string;
  addedAt: number;
}

export default function AccountsTab(): React.JSX.Element {
  const [accounts, setAccounts] = useState<AccountInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const loadAccounts = async (): Promise<void> => {
    const accts = await (window as any).electronAPI.getAccounts();
    setAccounts(accts);
  };

  useEffect(() => {
    loadAccounts();
  }, []);

  const handleConnect = async (): Promise<void> => {
    setLoading(true);
    try {
      await (window as any).electronAPI.connectGoogle();
      await loadAccounts();
    } catch (err) {
      console.error('OAuth failed:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (email: string): Promise<void> => {
    const confirmed = window.confirm(
      `Remove ${email}? This will delete all synced meetings and tokens for this account.`
    );
    if (!confirmed) return;
    await (window as any).electronAPI.removeAccount(email);
    await loadAccounts();
  };

  return (
    <div>
      <div style={{ marginBottom: '16px' }}>
        <button
          onClick={handleConnect}
          disabled={loading}
          style={{
            background: '#4285f4',
            color: 'white',
            border: 'none',
            padding: '8px 16px',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontSize: '13px',
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? 'Connecting...' : 'Add Google Account'}
        </button>
      </div>
      {accounts.length === 0 ? (
        <div style={{ color: '#999', textAlign: 'center', padding: '20px' }}>
          No accounts connected
        </div>
      ) : (
        accounts.map((acct) => (
          <div
            key={acct.email}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '8px 0',
              borderBottom: '1px solid #eee',
            }}
          >
            <div>
              <div style={{ fontWeight: 500, fontSize: '13px' }}>
                {acct.displayName || acct.email}
              </div>
              <div style={{ fontSize: '11px', color: '#777' }}>{acct.email}</div>
            </div>
            <button
              onClick={() => handleRemove(acct.email)}
              style={{
                background: 'none',
                border: '1px solid #d32f2f',
                color: '#d32f2f',
                padding: '4px 12px',
                borderRadius: '4px',
                cursor: 'pointer',
                fontSize: '12px',
              }}
            >
              Remove
            </button>
          </div>
        ))
      )}
    </div>
  );
}
