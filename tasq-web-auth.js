import { firebaseConfig } from './tasq-firebase-config.js';

const storageKey = 'tasq.website.refresh';
let refreshToken = readRefreshToken();
let viewerPromise;

function readRefreshToken() {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function saveRefreshToken(value) {
  refreshToken = value;
  try {
    if (value) sessionStorage.setItem(storageKey, value);
    else sessionStorage.removeItem(storageKey);
  } catch {
    // The current page can still use its in-memory session.
  }
}

async function request(url, data, form = false) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json' },
    body: form ? new URLSearchParams(data) : JSON.stringify(data),
    credentials: 'omit',
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error('Firebase authentication request failed');
    error.code = result.error?.message?.split(' : ')[0];
    throw error;
  }
  return result;
}

function accountRequest(operation, data) {
  return request(`https://identitytoolkit.googleapis.com/v1/accounts:${operation}?key=${firebaseConfig.apiKey}`, data);
}

function identityFromToken(idToken, expiresIn) {
  const payload = idToken.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), char => char.charCodeAt(0))));
  return {
    idToken,
    expiresAt: Date.now() + Number(expiresIn) * 1000,
    email: claims.email ?? '',
    canEdit: claims.websiteTextEditor === true && claims.email_verified === true,
  };
}

function beginSession(result) {
  if (!result.idToken || !result.refreshToken || result.needConfirmation || result.isNewUser) {
    const error = new Error('An existing Tasq account is required');
    error.code = 'NO_EXISTING_ACCOUNT';
    throw error;
  }
  const viewer = identityFromToken(result.idToken, result.expiresIn);
  saveRefreshToken(result.refreshToken);
  viewerPromise = Promise.resolve(viewer);
  return viewer;
}

export async function signInWithPassword(email, password) {
  return beginSession(await accountRequest('signInWithPassword', { email, password, returnSecureToken: true }));
}

export async function signInWithGoogle(credential) {
  const postBody = new URLSearchParams({ id_token: credential, providerId: 'google.com' });
  return beginSession(await accountRequest('signInWithIdp', {
    requestUri: location.origin,
    postBody: postBody.toString(),
    autoCreate: false,
    returnSecureToken: true,
  }));
}

export async function sendResetEmail(email) {
  try {
    await accountRequest('sendOobCode', { requestType: 'PASSWORD_RESET', email });
  } catch (error) {
    if (error.code !== 'EMAIL_NOT_FOUND' && error.code !== 'USER_NOT_FOUND') throw error;
  }
}

async function refreshViewer() {
  if (!refreshToken) return null;
  try {
    const result = await request(`https://securetoken.googleapis.com/v1/token?key=${firebaseConfig.apiKey}`, {
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    }, true);
    const viewer = identityFromToken(result.id_token, result.expires_in);
    saveRefreshToken(result.refresh_token);
    return viewer;
  } catch (error) {
    if (['INVALID_REFRESH_TOKEN', 'TOKEN_EXPIRED', 'USER_DISABLED', 'USER_NOT_FOUND', 'INVALID_GRANT'].includes(error.code)) {
      saveRefreshToken(null);
      return null;
    }
    viewerPromise = null;
    throw error;
  }
}

export async function currentViewer({ fresh = false } = {}) {
  const viewer = await (viewerPromise ??= refreshViewer());
  if (viewer && (fresh || viewer.expiresAt - Date.now() < 60000)) {
    viewerPromise = refreshViewer();
    return viewerPromise;
  }
  return viewer;
}

export function signOut() {
  saveRefreshToken(null);
  viewerPromise = null;
}
