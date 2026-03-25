import { safeStorage } from 'electron';
import { store } from './store';

export function saveToken(key: string, value: string): void {
  if (!safeStorage.isEncryptionAvailable()) {
    throw new Error('safeStorage encryption not available');
  }
  const encrypted = safeStorage.encryptString(value);
  // Buffer -> base64 string for JSON serialization in electron-store
  store.set(`encryptedTokens.${key}` as any, encrypted.toString('base64'));
}

export function loadToken(key: string): string | null {
  const raw = store.get(`encryptedTokens.${key}` as any) as string | undefined;
  if (!raw) return null;
  return safeStorage.decryptString(Buffer.from(raw, 'base64'));
}

export function deleteToken(key: string): void {
  store.delete(`encryptedTokens.${key}` as any);
}
