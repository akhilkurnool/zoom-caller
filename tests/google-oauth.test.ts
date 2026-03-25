import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// --- Mock pkce-challenge ---
const mockPkce = vi.fn();
vi.mock('pkce-challenge', () => ({
  default: (...args: any[]) => mockPkce(...args),
}));

// --- Mock electron shell ---
const mockShellOpenExternal = vi.fn();
vi.mock('electron', () => ({
  shell: {
    openExternal: (...args: any[]) => mockShellOpenExternal(...args),
  },
}));

// --- Mock safe-tokens ---
const mockSaveToken = vi.fn();
const mockLoadToken = vi.fn();
vi.mock('../src/main/safe-tokens', () => ({
  saveToken: (...args: any[]) => mockSaveToken(...args),
  loadToken: (...args: any[]) => mockLoadToken(...args),
}));

// --- Mock store ---
const mockAccounts: any[] = [];
const mockStoreGet = vi.fn();
const mockStoreSet = vi.fn();
vi.mock('../src/main/store', () => ({
  store: {
    get: (...args: any[]) => mockStoreGet(...args),
    set: (...args: any[]) => mockStoreSet(...args),
  },
}));

// --- Mock http ---
let requestCallback: ((req: any, res: any) => void) | null = null;
const mockServerListen = vi.fn();
const mockServerClose = vi.fn();
const mockServerOn = vi.fn();
const mockServerAddress = vi.fn();

vi.mock('http', () => ({
  default: {
    createServer: (cb: (req: any, res: any) => void) => {
      requestCallback = cb;
      return {
        listen: (...args: any[]) => {
          mockServerListen(...args);
          // call done callback if provided
          const cb = args.find((a) => typeof a === 'function');
          if (cb) cb();
        },
        close: (...args: any[]) => mockServerClose(...args),
        on: (...args: any[]) => mockServerOn(...args),
        address: () => mockServerAddress(),
      };
    },
  },
  createServer: (cb: (req: any, res: any) => void) => {
    requestCallback = cb;
    return {
      listen: (...args: any[]) => {
        mockServerListen(...args);
        const cb = args.find((a) => typeof a === 'function');
        if (cb) cb();
      },
      close: (...args: any[]) => mockServerClose(...args),
      on: (...args: any[]) => mockServerOn(...args),
      address: () => mockServerAddress(),
    };
  },
}));

// --- Mock googleapis ---
let capturedAuthUrl = '';
let capturedTokenParams: any = null;
const mockGenerateAuthUrl = vi.fn();
const mockGetToken = vi.fn();
const mockSetCredentials = vi.fn();
const mockUserinfoGet = vi.fn();
const mockOAuth2Constructor = vi.fn();

vi.mock('googleapis', () => {
  const OAuth2 = function (clientId: any, _secret: any, _redirectUri: any) {
    mockOAuth2Constructor(clientId, _secret, _redirectUri);
    return {
      generateAuthUrl: (params: any) => {
        capturedAuthUrl = mockGenerateAuthUrl(params);
        return capturedAuthUrl;
      },
      getToken: (params: any) => {
        capturedTokenParams = params;
        return mockGetToken(params);
      },
      setCredentials: (...args: any[]) => mockSetCredentials(...args),
      credentials: {},
      on: vi.fn(),
    };
  };

  return {
    google: {
      auth: { OAuth2 },
      oauth2: vi.fn(() => ({
        userinfo: {
          get: () => mockUserinfoGet(),
        },
      })),
    },
  };
});

// We import AFTER mocks are set up
import { startGoogleOAuthFlow } from '../src/main/calendar/google-oauth';
import { createAuthClient } from '../src/main/calendar/gcal-client';

// -----------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------

function simulateOAuthCallback(state: string, code = 'AUTH_CODE') {
  // Simulate an incoming HTTP request to the callback server
  setTimeout(() => {
    if (requestCallback) {
      const url = `/callback?state=${state}&code=${code}`;
      const mockReq = { url };
      const mockRes = {
        writeHead: vi.fn(),
        end: vi.fn(),
      };
      requestCallback(mockReq, mockRes);
    }
  }, 10);
}

// -----------------------------------------------------------------------
// Tests: startGoogleOAuthFlow
// -----------------------------------------------------------------------

describe('startGoogleOAuthFlow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requestCallback = null;

    // Default mock returns
    mockPkce.mockResolvedValue({
      code_verifier: 'test_verifier_abc',
      code_challenge: 'test_challenge_xyz',
    });
    mockServerAddress.mockReturnValue({ port: 54321 });
    mockGenerateAuthUrl.mockReturnValue('https://accounts.google.com/o/oauth2/auth?state=MOCK_STATE');
    mockGetToken.mockResolvedValue({
      tokens: {
        access_token: 'access-token-value',
        refresh_token: 'refresh-token-value',
        expiry_date: 9999999999000,
      },
    });
    mockUserinfoGet.mockResolvedValue({
      data: {
        email: 'user@example.com',
        name: 'Test User',
      },
    });
    mockStoreGet.mockReturnValue([]);
    mockStoreSet.mockReturnValue(undefined);
  });

  it('opens the system browser via shell.openExternal (D-01)', async () => {
    const stateCapture: string[] = [];

    mockGenerateAuthUrl.mockImplementation((params: any) => {
      stateCapture.push(params.state);
      const url = `https://accounts.google.com/o/oauth2/auth?state=${params.state}`;
      return url;
    });

    // simulate callback right after flow starts
    setTimeout(() => {
      if (stateCapture.length > 0 && requestCallback) {
        const mockReq = { url: `/callback?state=${stateCapture[0]}&code=AUTHCODE` };
        const mockRes = { writeHead: vi.fn(), end: vi.fn() };
        requestCallback(mockReq, mockRes);
      }
    }, 20);

    await startGoogleOAuthFlow();
    expect(mockShellOpenExternal).toHaveBeenCalledTimes(1);
  });

  it('auth URL contains code_challenge_method=S256', async () => {
    const paramCapture: any[] = [];
    const stateCapture: string[] = [];

    mockGenerateAuthUrl.mockImplementation((params: any) => {
      paramCapture.push(params);
      stateCapture.push(params.state);
      return `https://accounts.google.com/o/oauth2/auth?state=${params.state}`;
    });

    setTimeout(() => {
      if (stateCapture.length > 0 && requestCallback) {
        const mockReq = { url: `/callback?state=${stateCapture[0]}&code=AUTHCODE` };
        const mockRes = { writeHead: vi.fn(), end: vi.fn() };
        requestCallback(mockReq, mockRes);
      }
    }, 20);

    await startGoogleOAuthFlow();
    expect(paramCapture[0]).toMatchObject({ code_challenge_method: 'S256' });
  });

  it('auth URL contains access_type=offline', async () => {
    const paramCapture: any[] = [];
    const stateCapture: string[] = [];

    mockGenerateAuthUrl.mockImplementation((params: any) => {
      paramCapture.push(params);
      stateCapture.push(params.state);
      return `https://accounts.google.com/o/oauth2/auth?state=${params.state}`;
    });

    setTimeout(() => {
      if (stateCapture.length > 0 && requestCallback) {
        const mockReq = { url: `/callback?state=${stateCapture[0]}&code=AUTHCODE` };
        const mockRes = { writeHead: vi.fn(), end: vi.fn() };
        requestCallback(mockReq, mockRes);
      }
    }, 20);

    await startGoogleOAuthFlow();
    expect(paramCapture[0]).toMatchObject({ access_type: 'offline' });
  });

  it('auth URL contains prompt=consent', async () => {
    const paramCapture: any[] = [];
    const stateCapture: string[] = [];

    mockGenerateAuthUrl.mockImplementation((params: any) => {
      paramCapture.push(params);
      stateCapture.push(params.state);
      return `https://accounts.google.com/o/oauth2/auth?state=${params.state}`;
    });

    setTimeout(() => {
      if (stateCapture.length > 0 && requestCallback) {
        const mockReq = { url: `/callback?state=${stateCapture[0]}&code=AUTHCODE` };
        const mockRes = { writeHead: vi.fn(), end: vi.fn() };
        requestCallback(mockReq, mockRes);
      }
    }, 20);

    await startGoogleOAuthFlow();
    expect(paramCapture[0]).toMatchObject({ prompt: 'consent' });
  });

  it('redirect URI uses 127.0.0.1 not localhost', async () => {
    const constructorArgs: any[] = [];
    const stateCapture: string[] = [];

    mockOAuth2Constructor.mockImplementation((clientId: any, secret: any, redirectUri: any) => {
      constructorArgs.push({ clientId, secret, redirectUri });
    });

    mockGenerateAuthUrl.mockImplementation((params: any) => {
      stateCapture.push(params.state);
      return `https://accounts.google.com/auth?state=${params.state}`;
    });

    setTimeout(() => {
      if (stateCapture.length > 0 && requestCallback) {
        const mockReq = { url: `/callback?state=${stateCapture[0]}&code=AUTHCODE` };
        const mockRes = { writeHead: vi.fn(), end: vi.fn() };
        requestCallback(mockReq, mockRes);
      }
    }, 20);

    await startGoogleOAuthFlow();
    // The redirect URI passed to OAuth2 constructor should use 127.0.0.1
    expect(constructorArgs[0].redirectUri).toContain('127.0.0.1');
    expect(constructorArgs[0].redirectUri).not.toContain('localhost');
  });

  it('state mismatch in callback causes rejection', async () => {
    const stateCapture: string[] = [];

    mockGenerateAuthUrl.mockImplementation((params: any) => {
      stateCapture.push(params.state);
      return `https://accounts.google.com/auth?state=${params.state}`;
    });

    setTimeout(() => {
      if (requestCallback) {
        // Send a WRONG state
        const mockReq = { url: `/callback?state=WRONG_STATE&code=AUTHCODE` };
        const mockRes = { writeHead: vi.fn(), end: vi.fn() };
        requestCallback(mockReq, mockRes);
      }
    }, 20);

    await expect(startGoogleOAuthFlow()).rejects.toThrow(/state/i);
  });

  it('tokens are saved via saveToken with key google-tokens-{email}', async () => {
    const stateCapture: string[] = [];

    mockGenerateAuthUrl.mockImplementation((params: any) => {
      stateCapture.push(params.state);
      return `https://accounts.google.com/auth?state=${params.state}`;
    });

    setTimeout(() => {
      if (stateCapture.length > 0 && requestCallback) {
        const mockReq = { url: `/callback?state=${stateCapture[0]}&code=AUTHCODE` };
        const mockRes = { writeHead: vi.fn(), end: vi.fn() };
        requestCallback(mockReq, mockRes);
      }
    }, 20);

    await startGoogleOAuthFlow();

    expect(mockSaveToken).toHaveBeenCalledWith(
      'google-tokens-user@example.com',
      expect.any(String)
    );
  });
});

// -----------------------------------------------------------------------
// Tests: createAuthClient
// -----------------------------------------------------------------------

describe('createAuthClient', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when no stored token exists', () => {
    mockLoadToken.mockReturnValue(null);
    const result = createAuthClient('noaccount@example.com');
    expect(result).toBeNull();
  });

  it('returns configured OAuth2Client when token exists', () => {
    const tokenData = JSON.stringify({
      access_token: 'access-abc',
      refresh_token: 'refresh-xyz',
      expiry_date: 9999999999000,
    });
    mockLoadToken.mockReturnValue(tokenData);

    const result = createAuthClient('user@example.com');
    expect(result).not.toBeNull();
    expect(mockSetCredentials).toHaveBeenCalledWith(
      expect.objectContaining({ access_token: 'access-abc' })
    );
  });

  it('calls loadToken with key google-tokens-{email}', () => {
    mockLoadToken.mockReturnValue(null);
    createAuthClient('myaccount@example.com');
    expect(mockLoadToken).toHaveBeenCalledWith('google-tokens-myaccount@example.com');
  });
});
