import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Login from '../core/auth/login';
import { installSessionGuard, recordLogout, resetSessionGuard, SESSION_ENDED_KEY } from './session';

// Run the guard's error handler directly, the way axios would on a failed request.
const fail = (status) => {
  const client = { interceptors: { response: { use: jest.fn() } } };
  installSessionGuard(client);
  const onError = client.interceptors.response.use.mock.calls[0][1];
  return onError({ response: { status } }).catch(() => {});
};

const replace = jest.fn();
beforeAll(() => {
  delete window.location;
  window.location = { replace };
});

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  replace.mockClear();
  resetSessionGuard();
});

test('a 401 while logged in clears the login and goes to the login page', async () => {
  localStorage.setItem('accessToken', 'old-token');
  await fail(401);
  expect(localStorage.getItem('accessToken')).toBeNull();
  expect(sessionStorage.getItem(SESSION_ENDED_KEY)).toBe('1');
  expect(replace).toHaveBeenCalledWith('/login');
});

test('many 401s at once only redirect once', async () => {
  localStorage.setItem('accessToken', 'old-token');
  await Promise.all([fail(401), fail(401), fail(401)]);
  expect(replace).toHaveBeenCalledTimes(1);
});

test('other errors leave the login alone', async () => {
  localStorage.setItem('accessToken', 'good-token');
  await fail(400);
  await fail(500);
  expect(localStorage.getItem('accessToken')).toBe('good-token');
  expect(replace).not.toHaveBeenCalled();
});

test('the login page explains why, once', () => {
  sessionStorage.setItem(SESSION_ENDED_KEY, '1');
  const { unmount } = render(<MemoryRouter><Login /></MemoryRouter>);
  expect(screen.getByRole('status')).toHaveTextContent('Your session has ended. Please log in again.');
  unmount();
  render(<MemoryRouter><Login /></MemoryRouter>);
  expect(screen.queryByText(/session has ended/)).toBeNull();
});

test('logging out tells the server with the saved login', async () => {
  const client = { post: jest.fn().mockResolvedValue({}) };
  localStorage.setItem('accessToken', 'tok');
  await recordLogout(client, 'https://api');
  expect(client.post).toHaveBeenCalledWith('https://api/api/auth/logout/', null, { headers: { Authorization: 'Token tok' } });
});

test('logging out still works when the server call fails', async () => {
  const client = { post: jest.fn().mockRejectedValue(new Error('offline')) };
  localStorage.setItem('accessToken', 'tok');
  await expect(recordLogout(client, 'https://api')).resolves.toBeUndefined();
});
