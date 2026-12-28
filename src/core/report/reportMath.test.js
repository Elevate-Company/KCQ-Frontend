import { averageOccupancy, completedTripCount } from './reportMath';

const now = new Date('2026-12-28T15:00:00+08:00');
const trip = (arrival) => ({ arrival_time: arrival });

test('counts trips that arrived inside the period, in Manila days', () => {
  const trips = [
    trip('2026-12-28T10:00:00+08:00'), // today, arrived
    trip('2026-12-28T18:00:00+08:00'), // today, not arrived yet
    trip('2026-12-27T23:30:00+08:00'), // yesterday in Manila (15:30 UTC)
    trip('2026-11-30T12:00:00+08:00'), // last month
    trip('2025-06-01T12:00:00+08:00'), // last year
  ];
  expect(completedTripCount(trips, '2026-12-28', '2026-12-28', now)).toBe(1);
  expect(completedTripCount(trips, '2026-12-01', '2026-12-31', now)).toBe(2);
  expect(completedTripCount(trips, '2026-01-01', '2026-12-31', now)).toBe(3);
  expect(completedTripCount(undefined, '2026-01-01', '2026-12-31', now)).toBe(0);
});

test('average occupancy is tickets over the seats of the trips that sold them', () => {
  const t = (id, seats) => ({ trip: { id, available_seats: seats } });
  // 3 tickets on a 20-seat trip + 1 ticket on another 20-seat trip = 4 / 40
  expect(averageOccupancy([t(1, 20), t(1, 20), t(1, 20), t(2, 20)])).toBe('10.0');
  expect(averageOccupancy([])).toBe('0.0');
});
