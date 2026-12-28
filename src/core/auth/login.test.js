import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Login from './login';

jest.mock('react-toastify', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

function renderLogin() {
  render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/dashboard" element={<p>Dashboard page</p>} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'staff' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } });
}

const submit = () => screen.getByRole('button', { name: /Log in|Signing in/ });
const answer = (status, body) => ({ ok: status < 400, status, json: async () => body });

afterEach(() => {
  jest.useRealTimers();
  delete global.fetch;
  localStorage.clear();
});

test('shows "Signing in…" and blocks a second press until the server answers', async () => {
  let reply;
  global.fetch = jest.fn(() => new Promise((resolve) => { reply = resolve; }));
  renderLogin();
  fireEvent.click(submit());
  expect(submit()).toBeDisabled();
  expect(submit()).toHaveTextContent('Signing in…');
  expect(screen.getByLabelText('Username')).toBeDisabled();
  fireEvent.click(submit());
  expect(global.fetch).toHaveBeenCalledTimes(1);

  await act(async () => reply(answer(200, { token: 't0k', first_name: 'Ana', last_name: 'Cruz', username: 'staff', employee_number: '7' })));
  expect(await screen.findByText('Dashboard page')).toBeInTheDocument();
  expect(localStorage.getItem('accessToken')).toBe('t0k');
});

test('says the server is waking up when the answer is slow', async () => {
  jest.useFakeTimers();
  global.fetch = jest.fn(() => new Promise(() => {}));
  renderLogin();
  fireEvent.click(submit());
  expect(screen.queryByText(/server is waking up/)).not.toBeInTheDocument();
  act(() => { jest.advanceTimersByTime(5000); });
  expect(screen.getByRole('status')).toHaveTextContent('The server is waking up. This can take up to a minute.');
});

test('a wrong password shows the error and the form works again', async () => {
  global.fetch = jest.fn(async () => answer(400, { error: 'Invalid credentials' }));
  renderLogin();
  await act(async () => { fireEvent.click(submit()); });
  expect(screen.getByRole('alert')).toHaveTextContent('Invalid credentials');
  expect(submit()).toBeEnabled();
  expect(submit()).toHaveTextContent('Log in');
  expect(screen.getByLabelText('Password')).toBeEnabled();
});

test('no connection gives a plain message instead of "Failed to fetch"', async () => {
  global.fetch = jest.fn(async () => { throw new TypeError('Failed to fetch'); });
  renderLogin();
  await act(async () => { fireEvent.click(submit()); });
  expect(screen.getByRole('alert')).toHaveTextContent("Can't reach the server. Check the internet connection and try again.");
  expect(submit()).toBeEnabled();
});
