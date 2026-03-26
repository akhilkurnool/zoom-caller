import React, { useEffect, useState } from 'react';

export default function CredentialsTab(): React.JSX.Element {
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      const settings = await (window as any).electronAPI.getSettings();
      setClientId(settings.googleClientId || '');
      setClientSecret(settings.googleClientSecret || '');
    })();
  }, []);

  const handleSave = async (): Promise<void> => {
    await (window as any).electronAPI.setSettings({
      googleClientId: clientId.trim(),
      googleClientSecret: clientSecret.trim(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '6px 8px',
    fontSize: '13px',
    border: '1px solid #ccc',
    borderRadius: '4px',
    boxSizing: 'border-box',
    fontFamily: 'monospace',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '12px',
    fontWeight: 500,
    marginBottom: '4px',
    color: '#444',
  };

  return (
    <div>
      <p style={{ fontSize: '12px', color: '#666', margin: '0 0 16px' }}>
        Enter your Google Cloud OAuth credentials. You can find these in the{' '}
        <span style={{ fontWeight: 500 }}>Google Cloud Console</span> under
        APIs &amp; Services &gt; Credentials.
      </p>

      <div style={{ marginBottom: '12px' }}>
        <label style={labelStyle}>Google Client ID</label>
        <input
          type="text"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          placeholder="xxxx.apps.googleusercontent.com"
          style={inputStyle}
        />
      </div>

      <div style={{ marginBottom: '16px' }}>
        <label style={labelStyle}>Google Client Secret</label>
        <input
          type="password"
          value={clientSecret}
          onChange={(e) => setClientSecret(e.target.value)}
          placeholder="GOCSPX-..."
          style={inputStyle}
        />
      </div>

      <button
        onClick={handleSave}
        style={{
          background: '#4285f4',
          color: 'white',
          border: 'none',
          padding: '8px 16px',
          borderRadius: '4px',
          cursor: 'pointer',
          fontSize: '13px',
        }}
      >
        {saved ? 'Saved!' : 'Save'}
      </button>
    </div>
  );
}
