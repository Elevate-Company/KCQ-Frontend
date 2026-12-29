import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ForgotPassword from './forgotpassword';
import ResetPassword from './resetpassword';
import Login from './login';

jest.mock('react-toastify', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

const answer = (status, body) => ({ ok: status < 400, status, json: async () => body });

function renderAt(path) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      </Routes>
    </MemoryRouter>,
  );
}

afterEach(() => {
  delete global.fetch;
});

describe('Forgot password', () => {
  test('asks the server to email a link and shows its answer', async () => {
    global.fetch = jest.fn().mockResolvedValue(answer(200, { message: 'If a staff account uses that email, we sent it a link.' }));
    renderAt('/forgot-password');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: ' ana@example.com ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByText('If a staff account uses that email, we sent it a link.')).toBeInTheDocument();
    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toMatch(/\/api\/auth\/password-reset\/$/);
    expect(JSON.parse(options.body)).toEqual({ email: 'ana@example.com' });
    expect(screen.getByRole('button', { name: 'Send again' })).toBeEnabled();
  });

  test('says when there are too many tries', async () => {
    global.fetch = jest.fn().mockResolvedValue(answer(429, { detail: 'Request was throttled.' }));
    renderAt('/forgot-password');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Too many tries');
  });

  test('says when the server cannot be reached', async () => {
    global.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    renderAt('/forgot-password');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ana@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach the server");
  });
});

describe('Reset password', () => {
  test('a good link lets staff set a new password, then the login page says so', async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce(answer(200, { username: 'ana' }))
      .mockResolvedValueOnce(answer(200, { message: 'Your password was changed.' }));
    renderAt('/reset-password?uid=MQ&token=abc-123');

    expect(await screen.findByText('ana')).toBeInTheDocument();
    expect(global.fetch.mock.calls[0][0]).toMatch(/password-reset\/confirm\/\?uid=MQ&token=abc-123$/);

    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassw0rd!' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'NewPassw0rd!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));

    expect(await screen.findByText('Your password was changed. Log in with your new password.')).toBeInTheDocument();
    expect(JSON.parse(global.fetch.mock.calls[1][1].body)).toEqual({
      uid: 'MQ', token: 'abc-123', new_password: 'NewPassw0rd!', confirm_password: 'NewPassw0rd!',
    });
  });

  test('a used or expired link says so and offers a new one', async () => {
    global.fetch = jest.fn().mockResolvedValue(answer(400, { error: 'This reset link is invalid, already used or expired. Ask for a new one.' }));
    renderAt('/reset-password?uid=MQ&token=old');
    expect(await screen.findByRole('alert')).toHaveTextContent('already used or expired');
    expect(screen.getByRole('button', { name: 'Get a new link' })).toBeInTheDocument();
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
  });

  test('passwords that do not match are caught before sending', async () => {
    global.fetch = jest.fn().mockResolvedValue(answer(200, { username: 'ana' }));
    renderAt('/reset-password?uid=MQ&token=abc');
    await screen.findByText('ana');
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'NewPassw0rd!' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'Different1!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  test("shows the server's password rule message under the field", async () => {
    global.fetch = jest.fn()
      .mockResolvedValueOnce(answer(200, { username: 'ana' }))
      .mockResolvedValueOnce(answer(400, { new_password: ['This password is too common.'] }));
    renderAt('/reset-password?uid=MQ&token=abc');
    await screen.findByText('ana');
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'password1' } });
    fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'password1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByText('This password is too common.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('New password')).toHaveAttribute('aria-invalid', 'true'));
  });
});
