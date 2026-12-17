import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import Scanner from './scanner';
import { createScannerDetector } from '../../utils/scannerDetector';

jest.mock('axios', () => ({ post: jest.fn() }));
jest.mock('react-toastify', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

const NUMBER = 'KCQ-AB23CD-1';

function pressKeys(keys, gap) {
  const prevented = [];
  let time = pressKeys.clock = (pressKeys.clock || 0) + 5000;
  keys.forEach((key) => {
    const event = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true });
    Object.defineProperty(event, 'timeStamp', { value: time });
    document.dispatchEvent(event);
    prevented.push(event.defaultPrevented);
    time += gap;
    jest.advanceTimersByTime(gap);
  });
  return prevented;
}

describe('scanner detection', () => {
  let onScan;
  let detector;

  beforeEach(() => {
    jest.useFakeTimers();
    onScan = jest.fn();
    detector = createScannerDetector(onScan);
    detector.init();
  });
  afterEach(() => {
    detector.destroy();
    jest.useRealTimers();
  });

  test('a scan is submitted once, with or without Enter', () => {
    pressKeys([...NUMBER, 'Enter'], 10);
    jest.advanceTimersByTime(1000);
    expect(onScan.mock.calls).toEqual([[NUMBER]]);
    pressKeys([...NUMBER], 10);
    jest.advanceTimersByTime(1000);
    expect(onScan.mock.calls).toEqual([[NUMBER], [NUMBER]]);
  });

  test('typing by hand is left to the form', () => {
    const prevented = pressKeys([...NUMBER, 'Enter'], 120);
    jest.advanceTimersByTime(1000);
    expect(onScan).not.toHaveBeenCalled();
    expect(prevented).not.toContain(true);
  });
});

test('an unknown ticket replaces the previous valid result', async () => {
  axios.post.mockResolvedValueOnce({ data: {
    valid: true, message: 'Ticket validated successfully',
    ticket: { ticket_number: NUMBER, passenger: { name: 'Juan Dela Cruz' }, boarding_status: 'BOARDED' },
  } });
  axios.post.mockRejectedValueOnce({ response: { status: 404, data: { message: 'Invalid ticket number' } } });
  render(<MemoryRouter><Scanner /></MemoryRouter>);

  const submit = async (value) => {
    fireEvent.change(screen.getByLabelText('Scan or type ticket number'), { target: { value } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Validate' })); });
  };
  await submit(NUMBER);
  expect(screen.getByText('Valid ticket')).toBeInTheDocument();
  await submit('KCQ-WRONG-9');
  expect(screen.getByText('Invalid ticket')).toBeInTheDocument();
  expect(screen.getByText('KCQ-WRONG-9')).toBeInTheDocument();
  expect(screen.queryByText('Valid ticket')).not.toBeInTheDocument();
});
