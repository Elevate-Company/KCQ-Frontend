import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom';
import axios from 'axios';
import ManageTrips from './managetrip/manage_trips';
import ManageTickets from './manageticket/manage_tickets';

jest.mock('axios', () => ({ get: jest.fn() }));

const trip = {
  id: 7,
  origin: 'Cebu',
  destination: 'Ormoc',
  ferry_boat: 'KCQ Express',
  departure_time: '2026-12-31T16:30:00Z',
  arrival_time: '2026-12-31T18:30:00Z',
  available_seats: 80,
};

function Details() {
  const { id } = useParams();
  return <h1>Details for {id}</h1>;
}

function renderManagement(path, page) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={page} />
        <Route path="/trip-details/:id" element={<Details />} />
        <Route path="/ticket-details/:id" element={<Details />} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => jest.restoreAllMocks());

test('shows all filtered departures on their Philippine calendar date', async () => {
  jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-30T12:00:00Z'));
  const cancelledTrips = Array.from({ length: 10 }, (_, index) => ({
    ...trip, id: index + 10, destination: 'Bato', status: 'cancelled',
  }));
  axios.get.mockResolvedValue({ data: [trip, ...cancelledTrips] });
  renderManagement('/manage-trips', <ManageTrips />);

  fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
  expect(screen.getByRole('heading', { name: 'December 2026' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Dec 31, 2026, 0 trips' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
  expect(await screen.findByRole('button', { name: 'Jan 1, 2027, 11 trips' })).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(screen.getByRole('button', { name: 'Upcoming' }));
  expect(screen.getByRole('button', { name: 'Jan 1, 2027, 1 trip' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Jan 2, 2027, 0 trips' }));
  expect(screen.getByText('No trips to show on this date.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Jan 1, 2027, 1 trip' }));
  const departure = screen.getByRole('link', { name: /Cebu to Ormoc/ });
  expect(within(departure).getByText('12:30 AM')).toBeInTheDocument();
  fireEvent.click(departure);
  expect(screen.getByRole('heading', { name: 'Details for 7' })).toBeInTheDocument();
});

test('opens trip details from a table cell and preserves the delete dialog', async () => {
  axios.get.mockResolvedValue({ data: [trip] });
  renderManagement('/manage-trips', <ManageTrips />);

  const route = await screen.findByRole('link', { name: /Cebu\s*to\s*Ormoc/ });
  expect(route).toHaveAttribute('href', '/trip-details/7');
  fireEvent.click(screen.getByRole('button', { name: /Delete trip #7/ }));
  const dialog = await screen.findByRole('dialog', { name: 'Delete trip?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('cell', { name: '80' }));
  expect(screen.getByRole('heading', { name: 'Details for 7' })).toBeInTheDocument();
});

test('opens ticket details from a table cell and preserves the status and delete dialogs', async () => {
  axios.get.mockResolvedValue({ data: [{
    id: 1, ticket_number: 'KCQ-001', trip, passenger: { id: 5, name: 'Test Passenger' },
  }] });
  renderManagement('/manage-tickets', <ManageTickets />);

  const ticket = await screen.findByRole('link', { name: 'KCQ-001' });
  expect(ticket).toHaveAttribute('href', '/ticket-details/KCQ-001');
  fireEvent.click(screen.getByRole('button', { name: /Update boarding status/ }));
  const statusDialog = await screen.findByRole('dialog', { name: 'Update boarding status' });
  fireEvent.click(within(statusDialog).getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete ticket KCQ-001' }));
  const deleteDialog = await screen.findByRole('dialog', { name: 'Request ticket deletion?' });
  fireEvent.click(within(deleteDialog).getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByText('Test Passenger'));
  expect(screen.getByRole('heading', { name: 'Details for KCQ-001' })).toBeInTheDocument();
});
