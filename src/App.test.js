import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

jest.mock('axios', () => ({ get: jest.fn().mockResolvedValue({ data: {} }) }));
jest.mock('./core/dashboard/dashboard', () => () => <h2>Staff dashboard</h2>);

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});

test('opens the dashboard after signing in from a protected route', async () => {
  window.history.replaceState({}, '', '/dashboard');
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ token: 'test-token', username: 'staff' }),
  });

  render(<App />);

  const username = await screen.findByLabelText('Username');
  expect(window.location.pathname).toBe('/login');
  fireEvent.change(username, { target: { value: 'staff' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

  expect(await screen.findByRole('heading', { name: 'Staff dashboard' })).toBeInTheDocument();
  expect(window.location.pathname).toBe('/dashboard');
});
