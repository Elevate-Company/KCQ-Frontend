/*
 * The first message the API sent back, e.g. {departure_time: ['Departure time must be in the future.']}
 * or {detail: '…'}, or the fallback when there is none (no connection, server error).
 */
export function apiErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (!data || typeof data !== 'object') return fallback;
  const first = data.detail || data.error || Object.values(data)[0];
  const text = Array.isArray(first) ? first[0] : first;
  return typeof text === 'string' && text ? text : fallback;
}
