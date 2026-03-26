import { shell } from 'electron';
import * as http from 'http';
import * as crypto from 'crypto';
// PKCE challenge using Node built-in crypto (avoids ESM-only pkce-challenge package)
function generatePkce() {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return { code_verifier: verifier, code_challenge: challenge };
}
import { google } from 'googleapis';
import type { AddressInfo } from 'net';
import { saveToken } from '../safe-tokens';
import { store } from '../store';
import type { AccountInfo, AppSettings } from '../../shared/types';

export function getGoogleClientId(): string {
  return (store.get('settings') as AppSettings).googleClientId || '';
}

export function getGoogleClientSecret(): string {
  return (store.get('settings') as AppSettings).googleClientSecret || '';
}

/**
 * Initiate the Google OAuth 2.0 PKCE flow for desktop apps (RFC 8252).
 * Opens the system browser, starts a localhost callback server, and
 * exchanges the authorization code for tokens.
 *
 * Returns: accessToken, refreshToken, email, and expiryDate.
 */
export async function startGoogleOAuthFlow(): Promise<{
  accessToken: string;
  refreshToken: string;
  email: string;
  expiryDate: number;
}> {
  // 1. Generate PKCE pair
  const { code_verifier, code_challenge } = generatePkce();

  // 2. Generate state for CSRF protection
  const state = crypto.randomBytes(16).toString('hex');

  return new Promise((resolve, reject) => {
    let timeoutId: ReturnType<typeof setTimeout>;
    let oauth2Client: InstanceType<typeof google.auth.OAuth2>;

    const server = http.createServer(async (req, res) => {
      try {
        const reqUrl = new URL(req.url ?? '/', `http://127.0.0.1`);

        // Ignore non-callback requests (favicon, etc.)
        if (!reqUrl.pathname.startsWith('/callback')) {
          res.writeHead(404);
          res.end();
          return;
        }

        const returnedState = reqUrl.searchParams.get('state');
        const code = reqUrl.searchParams.get('code');
        const error = reqUrl.searchParams.get('error');

        if (error) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end('<h1>Authorization failed</h1><p>You may close this tab.</p>');
          clearTimeout(timeoutId);
          server.close();
          reject(new Error(`OAuth error: ${error}`));
          return;
        }

        // Verify state to prevent CSRF
        if (returnedState !== state) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end('<h1>Invalid state parameter</h1><p>You may close this tab.</p>');
          clearTimeout(timeoutId);
          server.close();
          reject(new Error('OAuth state mismatch — possible CSRF attack'));
          return;
        }

        if (!code) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end('<h1>No authorization code</h1><p>You may close this tab.</p>');
          clearTimeout(timeoutId);
          server.close();
          reject(new Error('No authorization code received'));
          return;
        }

        // Success response
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(
          '<h1>Authorization successful!</h1><p>You may close this tab and return to Zoom Caller.</p>'
        );

        clearTimeout(timeoutId);
        server.close();

        // 6. Exchange code for tokens
        const tokenResponse = await oauth2Client.getToken({
          code,
          codeVerifier: code_verifier,
        });
        const tokens = tokenResponse.tokens;
        oauth2Client.setCredentials(tokens);

        // 7. Get user email
        const oauth2Api = google.oauth2({ version: 'v2', auth: oauth2Client });
        const userInfo = await oauth2Api.userinfo.get();
        const email = userInfo.data.email!;
        const displayName = userInfo.data.name ?? email;

        // 8. Store tokens via safeStorage
        saveToken(
          `google-tokens-${email}`,
          JSON.stringify({
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            expiry_date: tokens.expiry_date,
          })
        );

        // 9. Add or update account in store
        const accounts = store.get('accounts') as AccountInfo[];
        const existing = accounts.findIndex((a) => a.email === email);
        const accountEntry: AccountInfo = {
          email,
          displayName,
          photoUrl: userInfo.data.picture ?? undefined,
          addedAt: Date.now(),
        };
        if (existing >= 0) {
          accounts[existing] = accountEntry;
        } else {
          accounts.push(accountEntry);
        }
        store.set('accounts', accounts);

        resolve({
          accessToken: tokens.access_token!,
          refreshToken: tokens.refresh_token!,
          email,
          expiryDate: tokens.expiry_date!,
        });
      } catch (err) {
        clearTimeout(timeoutId);
        server.close();
        reject(err);
      }
    });

    // 3. Start server on random port
    server.listen(0, () => {
      const port = (server.address() as AddressInfo).port;
      const redirectUri = `http://127.0.0.1:${port}/callback`;

      // 4. Create OAuth2 client (no client secret for PKCE desktop flow)
      oauth2Client = new google.auth.OAuth2(getGoogleClientId(), getGoogleClientSecret(), redirectUri);

      // 5. Generate auth URL
      const authUrl = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: [
          'https://www.googleapis.com/auth/calendar.readonly',
          'https://www.googleapis.com/auth/userinfo.email',
          'https://www.googleapis.com/auth/userinfo.profile',
        ],
        code_challenge,
        code_challenge_method: 'S256',
        state,
        prompt: 'consent',
      });

      // Open system browser (D-01)
      shell.openExternal(authUrl);

      // 5-minute timeout
      timeoutId = setTimeout(() => {
        server.close();
        reject(new Error('OAuth timeout: no response within 5 minutes'));
      }, 5 * 60 * 1000);
    });
  });
}
