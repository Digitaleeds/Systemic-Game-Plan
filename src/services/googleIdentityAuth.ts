import type { GoogleProfileUser } from '../types/map';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';
const GOOGLE_IDENTITY_SCOPES = 'openid email profile';

interface GisTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
}

interface GisTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GisOAuth2Namespace {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    prompt?: string;
    callback: (response: GisTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GisTokenClient;
  revoke?: (token: string, done?: () => void) => void;
}

interface GoogleGisWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: GisOAuth2Namespace;
    };
  };
}

// Strictly in-memory OAuth access token (never written to localStorage or sessionStorage)
let inMemoryAccessToken: string | null = null;
let gisLoadPromise: Promise<GisOAuth2Namespace> | null = null;

export function getGoogleClientId(): string {
  const raw = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();
  if (!raw || raw === 'MY_GOOGLE_CLIENT_ID') {
    return '';
  }
  return raw;
}

export function isGoogleSignInConfigured(): boolean {
  return getGoogleClientId().length > 0;
}

function getOAuth2Namespace(): GisOAuth2Namespace | null {
  const win = window as GoogleGisWindow;
  return win.google?.accounts?.oauth2 ?? null;
}

function loadGoogleIdentityScript(timeoutMs = 10000): Promise<GisOAuth2Namespace> {
  const existing = getOAuth2Namespace();
  if (existing) {
    return Promise.resolve(existing);
  }
  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise<GisOAuth2Namespace>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      gisLoadPromise = null;
      reject(
        new Error(
          'Google Identity Services timed out while loading. Check your network connection and try again.'
        )
      );
    }, timeoutMs);

    const finishSuccess = () => {
      window.clearTimeout(timer);
      const ns = getOAuth2Namespace();
      if (ns) {
        resolve(ns);
      } else {
        gisLoadPromise = null;
        reject(new Error('Google Sign-In library loaded without OAuth support.'));
      }
    };

    const finishError = () => {
      window.clearTimeout(timer);
      gisLoadPromise = null;
      reject(
        new Error(
          'Unable to load Google Identity Services. Please check if third-party scripts are blocked.'
        )
      );
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GIS_SCRIPT_URL}"]`
    );
    if (existingScript) {
      existingScript.addEventListener('load', finishSuccess, { once: true });
      existingScript.addEventListener('error', finishError, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = finishSuccess;
    script.onerror = finishError;
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

async function fetchGoogleUserInfo(accessToken: string): Promise<GoogleProfileUser> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(GOOGLE_USERINFO_URL, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Google profile lookup failed (${res.status}).`);
    }

    const data = (await res.json()) as {
      sub?: string;
      name?: string;
      given_name?: string;
      email?: string;
      picture?: string;
    };

    const id = typeof data.sub === 'string' ? data.sub.trim() : '';
    const email = typeof data.email === 'string' ? data.email.trim() : '';
    const name =
      typeof data.name === 'string' && data.name.trim()
        ? data.name.trim()
        : email.split('@')[0] || 'Google Player';
    const givenName =
      typeof data.given_name === 'string' && data.given_name.trim()
        ? data.given_name.trim()
        : null;
    const avatarUrl =
      typeof data.picture === 'string' && data.picture.startsWith('https://')
        ? data.picture
        : null;

    if (!id || !email) {
      throw new Error('Google profile response was missing account details.');
    }

    return {
      id,
      name,
      givenName,
      email,
      avatarUrl,
      signedInAt: new Date().toISOString(),
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function signInWithGoogleIdentity(): Promise<GoogleProfileUser> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error(
      'Google Sign-In requires VITE_GOOGLE_CLIENT_ID to be configured in your environment.'
    );
  }

  const oauth2 = await loadGoogleIdentityScript();

  const accessToken = await new Promise<string>((resolve, reject) => {
    let settled = false;
    const client = oauth2.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_IDENTITY_SCOPES,
      prompt: 'select_account',
      callback: (response) => {
        if (settled) return;
        settled = true;
        if (response.error || !response.access_token) {
          reject(
            new Error(
              response.error_description ||
                response.error ||
                'Google sign-in did not complete.'
            )
          );
          return;
        }
        resolve(response.access_token);
      },
      error_callback: (err) => {
        if (settled) return;
        settled = true;
        if (err.type === 'popup_closed') {
          reject(new Error('Google sign-in popup was closed before finishing.'));
        } else if (err.type === 'popup_failed_to_open') {
          reject(
            new Error(
              'Popup was blocked by your browser. Allow popups for this site and try again.'
            )
          );
        } else {
          reject(
            new Error(err.message || 'Unable to start Google sign-in popup.')
          );
        }
      },
    });

    client.requestAccessToken({ prompt: 'select_account' });
  });

  inMemoryAccessToken = accessToken;
  return fetchGoogleUserInfo(accessToken);
}

export function signOutGoogleIdentity(): void {
  const token = inMemoryAccessToken;
  inMemoryAccessToken = null;
  if (!token) return;

  const oauth2 = getOAuth2Namespace();
  if (oauth2?.revoke) {
    try {
      oauth2.revoke(token);
    } catch {
      // Ignore revoke errors during sign-out
    }
  }
}
