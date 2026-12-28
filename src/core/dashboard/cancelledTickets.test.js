import { render, screen } from '@testing-library/react';
import axios from 'axios';
import TicketSales from './ticket_sales';
import TicketSold from './ticket_sold';
import { soldTickets } from '../../utils/tickets';

jest.mock('axios', () => ({ get: jest.fn() }));

const tickets = [
  { price: '480.00', boarding_status: 'NOT_BOARDED' },
  { price: '240.00', boarding_status: 'BOARDED' },
  { price: '480.00', boarding_status: 'CANCELLED' },
];

beforeEach(() => axios.get.mockResolvedValue({ data: tickets }));

test('soldTickets leaves out cancelled tickets', () => {
  expect(soldTickets(tickets)).toHaveLength(2);
  expect(soldTickets(undefined)).toEqual([]);
});

test('Dashboard ticket sales leaves out cancelled tickets', async () => {
  render(<TicketSales />);
  expect(await screen.findByText('₱720.00')).toBeInTheDocument();
});

test('Dashboard tickets sold leaves out cancelled tickets', async () => {
  render(<TicketSold />);
  expect(await screen.findByText('2')).toBeInTheDocument();
});
