import { firebaseConfig } from './tasq-firebase-config.js';
import {
  currentViewer, sendResetEmail, signInWithGoogle, signInWithPassword, signOut,
} from './tasq-web-auth.js';

const login = document.querySelector('#account-login');
const email = document.querySelector('#account-email');
const password = document.querySelector('#account-password');
const reset = document.querySelector('#account-reset');
const profile = document.querySelector('#signed-in-panel');
const signInPanel = document.querySelector('#sign-in-panel');
const guide = document.querySelector('#account-editor-guide');
const status = document.querySelector('#account-status');
const googleButton = document.querySelector('#account-google');
let busy = false;

function announce(message, error = false) {
  status.textContent = message;
  status.toggleAttribute('data-error', error);
}

function render(viewer) {
  signInPanel.hidden = Boolean(viewer);
  profile.hidden = !viewer;
  guide.hidden = !viewer?.canEdit;
  document.querySelector('#account-identity').textContent = viewer?.email ?? '';
  document.dispatchEvent(new CustomEvent('tasq-viewer', { detail: { signedIn: Boolean(viewer), canEdit: Boolean(viewer?.canEdit) } }));
  if (!viewer && firebaseConfig.googleClientId && googleButton.hidden) loadGoogle();
}

function errorMessage(error) {
  switch (error.code) {
    case 'INVALID_LOGIN_CREDENTIALS':
    case 'INVALID_PASSWORD':
    case 'EMAIL_NOT_FOUND':
    case 'USER_DISABLED':
      return 'Check your email and password and try again.';
    case 'NO_EXISTING_ACCOUNT':
    case 'USER_NOT_FOUND':
      return 'Use the Google account you already use in the Tasq app.';
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return 'Too many attempts. Please wait a little and try again.';
    default:
      return 'Tasq couldn’t complete that request. Please try again.';
  }
}

async function run(action) {
  if (busy) return;
  busy = true;
  login.querySelector('button[type="submit"]').disabled = true;
  reset.disabled = true;
  announce('One moment…');
  try {
    announce(await action() ?? '');
  } catch (error) {
    announce(errorMessage(error), true);
  } finally {
    busy = false;
    login.querySelector('button[type="submit"]').disabled = false;
    reset.disabled = false;
  }
}

function loadGoogle() {
  googleButton.hidden = false;
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.async = true;
  script.addEventListener('error', () => { googleButton.hidden = true; });
  script.addEventListener('load', () => {
    google.accounts.id.initialize({
      client_id: firebaseConfig.googleClientId,
      callback: ({ credential }) => run(async () => render(await signInWithGoogle(credential))),
    });
    google.accounts.id.renderButton(googleButton, {
      theme: 'outline',
      size: 'large',
      text: 'signin_with',
    });
  }, { once: true });
  document.head.append(script);
}

login.addEventListener('submit', (event) => {
  event.preventDefault();
  run(async () => {
    const viewer = await signInWithPassword(email.value.trim(), password.value);
    password.value = '';
    render(viewer);
    profile.querySelector('button').focus();
  });
});
reset.addEventListener('click', () => {
  if (!email.reportValidity()) return;
  run(async () => {
    await sendResetEmail(email.value.trim());
    return 'If that address has a Tasq account, look for a password reset email.';
  });
});
document.querySelector('#account-sign-out').addEventListener('click', () => {
  signOut();
  email.value = '';
  password.value = '';
  render(null);
  announce('Signed out.');
  email.focus();
});

try {
  render(await currentViewer());
  announce('');
} catch {
  render(null);
  announce('Tasq couldn’t check your session. Sign in to try again.', true);
}
