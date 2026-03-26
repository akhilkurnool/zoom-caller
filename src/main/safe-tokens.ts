import { safeStorage } from 'electron';
import { store } from './store';

// electron-store uses dot notation for nested paths, so keys containing
// dots (e.g. email addresses like "user@example.com") get split incorrectly.
// We read/write the entire encryptedTokens map to avoid this.

export function saveToken(key: string, value: string): void {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('safeStorage encryption not available');
  }
  const encrypted = safeStorage.encryptString(value);
  const tokens = store.get('encryptedTokens');
  tokens[key] = encrypted.toString('base64');
  store.set('encryptedTokens', tokens);
}

export function loadToken(key: string): string | null {
  const tokens = store.get('encryptedTokens');
  const raw = tokens[key];
  if (!raw || typeof raw !== 'string') return null;
  return safeStorage.decryptString(Buffer.from(raw, 'base64'));
}

export function deleteToken(key: string): void {
  const tokens = store.get('encryptedTokens');
  delete tokens[key];
  store.set('encryptedTokens', tokens);
}
