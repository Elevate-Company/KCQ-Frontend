import React from 'react';
import { webcrypto } from 'crypto';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import axios from 'axios';
import IssueTicket from './issue_ticket';
import Checkout from './checkout';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

function IssuedTickets() {
  const { state } = useLocation();
  return <ol aria-label="Issued tickets">{state.tickets.map((ticket) => (
    <li key={ticket.ticket_number}>{ticket.ticket_number} · Seat {ticket.seat_number}</li>
  ))}</ol>;
}

afterEach(() => localStorage.clear());

test('generates numbers and preserves specific seat choices alongside Anywhere', async () => {
  if (!window.crypto?.getRandomValues) {
    Object.defineProperty(window, 'crypto', { configurable: true, value: webcrypto });
  }
  const departure = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const trip = {
    id: 7, origin: 'Bokok', destination: 'Ormoc', available_seats: 4,
    departure_time: departure.toISOString(), arrival_time: new Date(departure.getTime() + 7200000).toISOString(),
  };
  localStorage.setItem('accessToken', 'test-token');
  axios.get.mockImplementation(async (url) => {
    if (url.endsWith('/api/trips/')) return { data: [trip] };
    if (url.endsWith('/api/passengers/')) return { data: { passengers: [
      { id: 1, name: 'Test Passenger One' }, { id: 2, name: 'Test Passenger Two' },
    ] } };
    if (url.endsWith('/booked-seats/')) return { data: { booked_seats: ['3'] } };
    return { data: [] };
  });
  axios.post.mockImplementation(async (_, data) => ({ data: {
    ticket_number: data.ticket_number, seat_number: data.auto_assign_seat ? '2' : data.seat_number,
  } }));

  render(
    <MemoryRouter initialEntries={['/issue-ticket']}>
      <Routes>
        <Route path="/issue-ticket" element={<IssueTicket />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/ticket" element={<IssuedTickets />} />
      </Routes>
    </MemoryRouter>
  );

  const numberInput = screen.getByLabelText('Ticket number');
  const first = numberInput.value;
  expect(first).toMatch(/^KCQ-[0-9A-F]{20}$/);
  expect(numberInput).toHaveAttribute('readonly');
  fireEvent.click(await screen.findByRole('radio', { name: /Bokok to Ormoc/ }));
  await screen.findByRole('option', { name: 'Seat 1' });

  const passenger = screen.getByLabelText('Passenger');
  const seat = screen.getByLabelText('Seat');
  expect(seat).toHaveValue('anywhere');
  fireEvent.change(passenger, { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add ticket' }));
  expect(screen.getByText(first)).toBeInTheDocument();

  const second = numberInput.value;
  expect(second).toMatch(/^KCQ-[0-9A-F]{20}$/);
  expect(second).not.toBe(first);
  fireEvent.change(passenger, { target: { value: '2' } });
  fireEvent.change(seat, { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add ticket' }));
  expect(seat).toHaveValue('anywhere');

  fireEvent.click(screen.getByRole('button', { name: 'Proceed to checkout' }));
  expect(await screen.findByText('Anywhere')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Generate tickets' }));
  await screen.findByRole('list', { name: 'Issued tickets' });

  expect(axios.post.mock.calls.map(([, ticket]) => [ticket.ticket_number, ticket.auto_assign_seat, ticket.seat_number]))
    .toEqual([[second, false, '1'], [first, true, '']]);
  expect(screen.getAllByRole('listitem').map((item) => item.textContent))
    .toEqual([`${first} · Seat 2`, `${second} · Seat 1`]);
});
