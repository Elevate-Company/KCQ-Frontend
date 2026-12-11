import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Navbar from './navbar';
import ManageTickets from '../manageticket/manage_tickets';

jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { success: jest.fn() } }));

const existing = {
  reference: 'KCQ-OLD', paid_at: '2026-12-11T01:00:00Z',
  origin: 'Ormoc', destination: 'Camotes', ticket_count: 1,
};
const incoming = { ...existing, reference: 'KCQ-NEW', paid_at: '2026-12-11T02:00:00Z', ticket_count: 2 };

afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
  localStorage.clear();
});

test('notifies once, opens the booking’s tickets, and keeps cleared entries dismissed', async () => {
  jest.useFakeTimers();
  localStorage.setItem('accessToken', 'test-token');
  let feed = [existing];
  axios.get.mockImplementation(async (url) => {
    if (url.endsWith('/booking-notifications/')) return { data: feed };
    if (url.endsWith('/tickets/')) return {
      data: ['KCQ-OLD-1', 'KCQ-NEW-1', 'KCQ-NEW-2'].map((ticket_number, id) => ({
        id, ticket_number, boarding_status: 'NOT_BOARDED',
      })),
    };
    return { data: {} };
  });

  await act(async () => {
    render(
      <MemoryRouter initialEntries={['/manage-tickets?status=cancelled']}>
        <Navbar />
        <Routes><Route path="/manage-tickets" element={<ManageTickets />} /></Routes>
      </MemoryRouter>
    );
  });

  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  let dialog = screen.getByRole('dialog', { name: 'Notifications' });
  expect(within(dialog).getByText(/KCQ-OLD confirmed/)).toBeInTheDocument();
  expect(toast.success).not.toHaveBeenCalled();

  feed = [incoming, existing];
  await act(async () => jest.advanceTimersByTime(10000));
  expect(screen.getByRole('button', { name: 'Notifications, 1 unread' })).toBeInTheDocument();
  expect(toast.success).toHaveBeenCalledWith(expect.stringContaining('KCQ-NEW confirmed'));

  fireEvent.click(within(dialog).getByRole('button', { name: /KCQ-NEW confirmed/ }));
  expect(screen.getByRole('searchbox')).toHaveValue('KCQ-NEW');
  expect(screen.getByRole('link', { name: 'KCQ-NEW-1' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'KCQ-NEW-2' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'KCQ-OLD-1' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  dialog = screen.getByRole('dialog', { name: 'Notifications' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Clear all' }));
  await act(async () => jest.advanceTimersByTime(10000));
  expect(within(dialog).getByText('No new notifications')).toBeInTheDocument();
  expect(toast.success).toHaveBeenCalledTimes(1);
});
