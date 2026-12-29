import { apiErrorMessage } from './apiError';

test('takes the first message the API sent', () => {
  const fieldError = { response: { data: { departure_time: ['Departure time must be in the future.'] } } };
  expect(apiErrorMessage(fieldError, 'x')).toBe('Departure time must be in the future.');
  expect(apiErrorMessage({ response: { data: { detail: 'Not allowed.' } } }, 'x')).toBe('Not allowed.');
});

test('falls back when there is no message', () => {
  expect(apiErrorMessage(new Error('Network Error'), 'Try again.')).toBe('Try again.');
  expect(apiErrorMessage({ response: { data: '<html>' } }, 'Try again.')).toBe('Try again.');
});
