import React from 'react';
import { render, screen } from '@testing-library/react';
import { contactRows } from './supportContact';
import NeedHelp from '../core/help/needhelp';

const CONTACT = {
  hotline: '',
  mobile: '0975 252 0515',
  email: 'kcqexpressbusiness@gmail.com',
  office_address: 'Ormoc City, Leyte',
  weekday_hours: 'Mon–Sat · 7:00 AM – 7:00 PM',
};

afterEach(() => { delete global.fetch; });

test('contact rows skip blank values', () => {
  expect(contactRows({ ...CONTACT, office_address: '' }).map((r) => r.label)).toEqual(['Email', 'Phone', 'Hours']);
  expect(contactRows(null)).toEqual([]);
});

test('Need Help shows KCQ contact details from the server', async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ contact: CONTACT }) });
  render(<NeedHelp />);
  expect(await screen.findByText('0975 252 0515')).toBeInTheDocument();
  expect(screen.getByText('Ormoc City, Leyte')).toBeInTheDocument();
  expect(screen.getAllByText('kcqexpressbusiness@gmail.com').length).toBeGreaterThan(0);
  expect(screen.queryByText(/234 567 890/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Montalban/)).not.toBeInTheDocument();
});

test('Need Help says to ask the admin when the details cannot load', async () => {
  global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
  render(<NeedHelp />);
  expect(await screen.findByText(/Contact details aren't available right now/)).toBeInTheDocument();
});
