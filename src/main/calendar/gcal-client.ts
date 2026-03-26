import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';
import { loadToken, saveToken } from '../safe-tokens';
import { getGoogleClientId, getGoogleClientSecret } from './google-oauth';

/**
 * Create an authenticated OAuth2Client for the given Google account.
 *
 * Loads stored tokens from safeStorage and sets them on the client.
 * Sets up auto-refresh: when the googleapis library refreshes tokens,
 * the new tokens are merged with the existing ones and saved back.
 *
 * Returns null if no stored tokens exist for this account.
 */
export function createAuthClient(accountEmail: string): OAuth2Client | null {
  const raw = loadToken(`google-tokens-${accountEmail}`);
  if (!raw) return null;

  let storedTokens: Record<string, any>;
  try {
    storedTokens = JSON.parse(raw);
  } catch {
    return null;
  }

  const auth = new google.auth.OAuth2(getGoogleClientId(), getGoogleClientSecret());
  auth.setCredentials(storedTokens);

  // Auto-refresh: when googleapis silently refreshes the access token,
  // merge new tokens into the stored ones and save back to safeStorage.
  auth.on('tokens', (newTokens: Record<string, any>) => {
    const existing = (() => {
      const r = loadToken(`google-tokens-${accountEmail}`);
      if (!r) return {};
      try {
        return JSON.parse(r);
      } catch {
        return {};
      }
    })();
    const merged = { ...existing, ...newTokens };
    saveToken(`google-tokens-${accountEmail}`, JSON.stringify(merged));
  });

  return auth;
}
