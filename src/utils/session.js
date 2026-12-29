/*
 * When the saved login stops working (expired, removed, or the password was changed
 * elsewhere), the API answers 401. Then clear the login and go back to the login page,
 * which explains why, instead of leaving "Failed to load…" on every screen.
 */
export const SESSION_ENDED_KEY = 'kcqSessionEnded';
export const SESSION_ENDED_MESSAGE = 'Your session has ended. Please log in again.';

let ending = false;

export function endSession() {
  if (ending) return; // several requests can fail at once
  ending = true;
  localStorage.clear(); // same as Log out
  sessionStorage.setItem(SESSION_ENDED_KEY, '1');
  window.location.replace('/login');
}

// The login page shows this once, then calls clearSessionEnded().
export function sessionEndedMessage() {
  return sessionStorage.getItem(SESSION_ENDED_KEY) ? SESSION_ENDED_MESSAGE : '';
}

export function clearSessionEnded() {
  sessionStorage.removeItem(SESSION_ENDED_KEY);
}

export function installSessionGuard(client) {
  return client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error?.response?.status === 401 && localStorage.getItem('accessToken')) endSession();
      return Promise.reject(error);
    },
  );
}

// For tests.
export function resetSessionGuard() {
  ending = false;
}

// Tell the server someone logged out, for the Activity Logs. Never blocks or fails the logout.
export function recordLogout(client, apiBase) {
  const token = localStorage.getItem('accessToken');
  if (!token) return Promise.resolve();
  return client
    .post(`${apiBase}/api/auth/logout/`, null, { headers: { Authorization: `Token ${token}` } })
    .catch(() => {});
}
