import React from 'react';
import { webcrypto } from 'crypto';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import axios from 'axios';
import IssueTicket from './issue_ticket';

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn(), patch: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { error: jest.fn(), success: jest.fn(), info: jest.fn() } }));

const departure = new Date(Date.now() + 24 * 60 * 60 * 1000);
const at = (hours) => new Date(departure.getTime() + hours * 3600000).toISOString();
const TRIP = {
  id: 7, origin: 'Bokok', destination: 'Ormoc', available_seats: 40,
  departure_time: departure.toISOString(), arrival_time: at(4), ferry_boat: { slug: 'kcq-express-3' },
};
const PASSENGERS = [
  { id: 1, name: 'Juan Dela Cruz', phone: '09171234567' },
  { id: 2, name: 'Maria Santos', phone: '' },
  { id: 3, name: 'Lolo Ramon', phone: '09180000000' },
  { id: 4, name: 'Maria Busy', phone: '' },
];
// Maria Busy already travels on another trip at the same time.
const OTHER_TICKETS = [{
  id: 50, ticket_number: 'KCQ-OLD', seat_number: '9', boarding_status: 'NOT_BOARDED', passenger: { id: 4 },
  trip: { id: 318, departure_time: departure.toISOString(), arrival_time: at(2) },
}];

function IssuedTickets() {
  const { state } = useLocation();
  return <ol aria-label="Issued tickets">{state.tickets.map((ticket) => (
    <li key={ticket.ticket_number}>{ticket.passenger.name} · Seat {ticket.seat_number}</li>
  ))}</ol>;
}

function mockApi({ seatsLeft = 40, failFor = null } = {}) {
  let seat = 10;
  axios.get.mockImplementation(async (url) => {
    if (url.endsWith('/api/trips/')) return { data: [TRIP] };
    if (url.endsWith('/api/trips/seats-left/')) return { data: { 7: seatsLeft } };
    if (url.endsWith('/api/passengers/')) return { data: { passengers: PASSENGERS } };
    if (url.endsWith('/api/tickets/')) return { data: OTHER_TICKETS };
    if (url.endsWith('/booked-seats/')) return { data: { booked_seats: ['3'] } };
    throw Object.assign(new Error('not found'), { response: { status: 404, data: { detail: 'Not found.' } } });
  });
  axios.patch.mockImplementation(async (url, body) => ({ data: body }));
  axios.post.mockImplementation(async (url, body) => {
    if (url.endsWith('/api/passengers/')) return { data: { id: 99, name: body.name, phone: body.phone } };
    const passenger = PASSENGERS.find((p) => p.id === body.passenger_id) || { id: body.passenger_id, name: 'New' };
    if (failFor && failFor() === passenger.name) {
      throw Object.assign(new Error('bad'), { response: { status: 400, data: {
        error: "{'seat_number': [ErrorDetail(string='Seat 2 has already been taken on this sailing.', code='invalid')]}",
      } } });
    }
    return { data: { ...body, passenger, seat_number: body.seat_number || String(seat++) } };
  });
}

async function renderSale() {
  render(
    <MemoryRouter initialEntries={['/issue-ticket']}>
      <Routes>
        <Route path="/issue-ticket" element={<IssueTicket />} />
        <Route path="/ticket" element={<IssuedTickets />} />
      </Routes>
    </MemoryRouter>,
  );
  await screen.findByRole('option', { name: /Trip #7/ });
}

async function addPassenger(text) {
  const search = screen.getByLabelText('Add passenger by name or phone');
  fireEvent.change(search, { target: { value: text } });
  fireEvent.keyDown(search, { key: 'Enter' });
}

const payButton = () => screen.getByRole('button', { name: /Pay and print|Issue .* remaining/ });
const reason = () => document.getElementById('qs-pay-reason').textContent;

beforeAll(() => {
  if (!window.crypto?.getRandomValues) {
    Object.defineProperty(window, 'crypto', { configurable: true, value: webcrypto });
  }
});
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('accessToken', 'test-token');
  jest.clearAllMocks();
});

test('a cash sale for three passengers charges fares plus excess baggage and prints', async () => {
  mockApi();
  await renderSale();
  expect(reason()).toBe('Add a passenger');

  await addPassenger('juan');
  await addPassenger('maria s');
  await addPassenger('0918');
  fireEvent.change(screen.getByLabelText('Type for Maria Santos'), { target: { value: 'child' } });
  fireEvent.change(screen.getByLabelText('Seat for Maria Santos'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('Type for Lolo Ramon'), { target: { value: 'senior' } });
  fireEvent.change(screen.getByLabelText('Baggage kg for Lolo Ramon'), { target: { value: '12' } });
  expect(screen.getByText('Check ID')).toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'Seat 3' })).not.toBeInTheDocument(); // sold already

  // ₱480 + ₱240 + ₱384 + (12 − 7 kg) × ₱50
  expect(screen.getByTestId('sale-total')).toHaveTextContent('₱1,354.00');
  expect(reason()).toBe('Enter the cash received');
  fireEvent.change(screen.getByLabelText(/Cash received/), { target: { value: '1300' } });
  expect(reason()).toBe('Cash is short by ₱54.00');
  fireEvent.change(screen.getByLabelText(/Cash received/), { target: { value: '1400' } });
  expect(screen.getByText('₱46.00')).toBeInTheDocument();
  expect(reason()).toBe('Prints 3 tickets');

  await act(async () => { fireEvent.click(payButton()); });
  await screen.findByRole('list', { name: 'Issued tickets' });

  const posted = axios.post.mock.calls.map(([, ticket]) => ticket);
  // The specific seat goes first so automatic assignment can't take it.
  expect(posted.map((t) => [t.passenger_id, t.auto_assign_seat, t.seat_number])).toEqual([[2, false, '2'], [1, true, ''], [3, true, '']]);
  expect(posted.every((t) => t.payment_method === 'CASH' && t.cash_amount === 1400 && t.trip_id === 7)).toBe(true);
  expect(posted[2]).toMatchObject({ age_group: 'senior', baggage_ticket: true, baggage_weight: 12 });
  expect(screen.getAllByRole('listitem').map((item) => item.textContent))
    .toEqual(['Juan Dela Cruz · Seat 10', 'Maria Santos · Seat 2', 'Lolo Ramon · Seat 11']);
  // Coming back to Issue Ticket shows the finished sale, not a sale with a ticket still to issue.
  expect(JSON.parse(localStorage.getItem('kcqQuickSale')).rows.map((r) => r.status)).toEqual(['issued', 'issued', 'issued']);
});

test('GCash needs a reference number', async () => {
  mockApi();
  await renderSale();
  await addPassenger('juan');
  fireEvent.click(screen.getByRole('button', { name: 'GCash' }));
  expect(payButton()).toBeDisabled();
  expect(reason()).toBe('Enter the GCash reference no.');
  fireEvent.change(screen.getByLabelText('GCash reference no.'), { target: { value: '1234 5678' } });
  expect(payButton()).toBeEnabled();
});

test('a full trip cannot be sold', async () => {
  mockApi({ seatsLeft: 0 });
  await renderSale();
  expect(screen.getByRole('status')).toHaveTextContent('Full');
  await addPassenger('juan');
  fireEvent.click(screen.getByRole('button', { name: 'Exact' }));
  expect(payButton()).toBeDisabled();
  expect(reason()).toBe('This trip is full');
});

test('a passenger on an overlapping trip shows why, and a new passenger can be added inline', async () => {
  mockApi();
  await renderSale();
  const search = screen.getByLabelText('Add passenger by name or phone');
  fireEvent.change(search, { target: { value: 'maria busy' } });
  const blocked = within(screen.getByRole('list', { name: 'Matching passengers' })).getByRole('button', { name: /^Maria Busy/ });
  expect(blocked).toBeDisabled();
  expect(blocked).toHaveTextContent(/Already booked on Trip #318 at/);
  // Enter on a blocked match adds nobody and keeps the reason on screen.
  fireEvent.keyDown(search, { key: 'Enter' });
  expect(screen.queryByLabelText('Type for Maria Busy')).not.toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Matching passengers' })).toHaveTextContent(/Already booked on Trip #318/);

  // Enter with no saved match creates the passenger and adds the row, marked New.
  fireEvent.change(search, { target: { value: 'pedro penduko' } });
  await act(async () => { fireEvent.keyDown(search, { key: 'Enter' }); });
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/api/passengers/'), { name: 'Pedro Penduko', phone: null }, expect.anything());
  expect(screen.getByText('New')).toBeInTheDocument();

  // Its phone is typed right in the row and saved before the ticket is issued.
  fireEvent.change(screen.getByLabelText('Phone for Pedro Penduko'), { target: { value: '09995551234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Exact' }));
  await act(async () => { fireEvent.click(payButton()); });
  await screen.findByRole('list', { name: 'Issued tickets' });
  expect(axios.patch).toHaveBeenCalledWith(expect.stringContaining('/api/passengers/99/'), { phone: '09995551234' }, expect.anything());
  expect(axios.post.mock.calls[1][1]).toMatchObject({ passenger_id: 99, age_group: 'adult' });
  expect(JSON.parse(localStorage.getItem('kcqQuickSale')).rows.map((r) => r.status)).toEqual(['issued']);
});

test('a phone number with no match asks for the new passenger’s name', async () => {
  mockApi();
  await renderSale();
  await addPassenger('0999 555 1234');
  expect(screen.getByLabelText('Phone')).toHaveValue('0999 555 1234');
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'ana reyes' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Add to sale' })); });
  expect(axios.post).toHaveBeenCalledWith(expect.stringContaining('/api/passengers/'), { name: 'Ana Reyes', phone: '0999 555 1234' }, expect.anything());
  expect(screen.getByLabelText('Type for Ana Reyes')).toBeInTheDocument();
});

test('a failure midway shows who was issued, and retrying never issues a ticket twice', async () => {
  let failing = 'Maria Santos';
  mockApi({ failFor: () => failing });
  await renderSale();
  await addPassenger('juan');
  await addPassenger('maria s');
  fireEvent.click(screen.getByRole('button', { name: 'Exact' }));
  await act(async () => { fireEvent.click(payButton()); });

  const alert = screen.getByText(/1 ticket issued \(Juan Dela Cruz\)/);
  expect(alert).toHaveTextContent('Not issued yet: Maria Santos');
  expect(screen.getByText('Seat 2 has already been taken on this sailing.')).toBeInTheDocument();
  expect(screen.getByLabelText('Date')).toBeDisabled();

  failing = null;
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Issue 1 remaining ticket' })); });
  await screen.findByRole('list', { name: 'Issued tickets' });
  expect(axios.post.mock.calls.map(([, t]) => t.passenger_id)).toEqual([1, 2, 2]);
});
