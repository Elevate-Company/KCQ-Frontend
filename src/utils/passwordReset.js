/*
 * Forgot password: ask the API to email a reset link, check the link, set the new password.
 * Uses fetch like the login page, since these pages are used while logged out.
 */
import { API_BASE_URL } from '../config';
import { apiErrorMessage } from './apiError';

export const NO_CONNECTION = "Can't reach the server. Check the internet connection and try again.";
export const PASSWORD_CHANGED_NOTICE = 'Your password was changed. Log in with your new password.';

async function call(path, options, fallback) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, options);
  } catch {
    return { ok: false, message: NO_CONNECTION, data: {} };
  }
  const data = await response.json().catch(() => ({}));
  if (response.ok) return { ok: true, data };
  if (response.status === 429) {
    return { ok: false, data, message: 'Too many tries. Wait a while, then try again.' };
  }
  const serverFallback = response.status >= 500 ? 'The server had a problem. Try again in a moment.' : fallback;
  return { ok: false, data, message: apiErrorMessage({ response: { data } }, serverFallback) };
}

const json = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export function requestResetLink(email) {
  return call('/api/auth/password-reset/', json({ email }), "Couldn't send the reset link. Try again.");
}

export function checkResetLink(uid, token) {
  const query = new URLSearchParams({ uid: uid || '', token: token || '' });
  return call(`/api/auth/password-reset/confirm/?${query}`, { method: 'GET' }, 'This reset link is invalid or expired.');
}

export function setNewPassword(uid, token, newPassword, confirmPassword) {
  return call(
    '/api/auth/password-reset/confirm/',
    json({ uid, token, new_password: newPassword, confirm_password: confirmPassword }),
    "Couldn't change the password. Try again.",
  );
}
