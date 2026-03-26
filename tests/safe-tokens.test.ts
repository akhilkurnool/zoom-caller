import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock electron safeStorage
const mockEncryptString = vi.fn();
const mockDecryptString = vi.fn();
const mockIsEncryptionAvailable = vi.fn();

vi.mock('electron', () => ({
  safeStorage: {
    encryptString: (...args: any[]) => mockEncryptString(...args),
    decryptString: (...args: any[]) => mockDecryptString(...args),
    isEncryptionAvailable: () => mockIsEncryptionAvailable(),
  },
}));

// Mock electron-store — mirrors the real store's schema with encryptedTokens as a flat object
const mockStore = new Map<string, any>();
vi.mock('../src/main/store', () => ({
  store: {
    get: (key: string) => mockStore.get(key),
    set: (key: string, value: any) => mockStore.set(key, value),
    delete: (key: string) => mockStore.delete(key),
  },
}));

import { saveToken, loadToken } from '../src/main/safe-tokens';

describe('safe-tokens', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStore.clear();
    mockStore.set('encryptedTokens', {});
    mockIsEncryptionAvailable.mockReturnValue(true);
  });

  it('saveToken encrypts and stores as base64', () => {
    const fakeEncrypted = Buffer.from('encrypted-data');
    mockEncryptString.mockReturnValue(fakeEncrypted);

    saveToken('google-access', 'my-secret-token');

    expect(mockEncryptString).toHaveBeenCalledWith('my-secret-token');
    const tokens = mockStore.get('encryptedTokens');
    expect(tokens['google-access']).toBe(fakeEncrypted.toString('base64'));
  });

  it('loadToken decrypts base64 back to original', () => {
    const fakeEncrypted = Buffer.from('encrypted-data');
    mockStore.set('encryptedTokens', { 'google-access': fakeEncrypted.toString('base64') });
    mockDecryptString.mockReturnValue('my-secret-token');

    const result = loadToken('google-access');

    expect(mockDecryptString).toHaveBeenCalled();
    expect(result).toBe('my-secret-token');
  });

  it('loadToken returns null for missing key', () => {
    const result = loadToken('nonexistent-key');
    expect(result).toBeNull();
  });

  it('saveToken throws when encryption unavailable', () => {
    mockIsEncryptionAvailable.mockReturnValue(false);

    expect(() => saveToken('key', 'value')).toThrow(
      'safeStorage encryption not available'
    );
  });
});
