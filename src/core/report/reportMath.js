/*
 * Numbers for the Reports page. Days are counted in Manila time, like the backend.
 */
const manilaDay = (value) => new Date(value).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });

// Trips that have arrived, on a day from start to end ('YYYY-MM-DD', both included).
export function completedTripCount(trips, start, end, now = new Date()) {
  return (trips || []).filter((trip) => {
    if (!trip.arrival_time || new Date(trip.arrival_time) > now) return false;
    const day = manilaDay(trip.arrival_time);
    return day >= start && day <= end;
  }).length;
}

// Tickets sold ÷ seats on the trips that sold them, as a percent with one decimal ("12.5").
export function averageOccupancy(tickets) {
  const seats = new Map(); // trip id → seats on that trip
  (tickets || []).forEach((ticket) => seats.set(ticket.trip.id, Number(ticket.trip.available_seats) || 0));
  const total = [...seats.values()].reduce((sum, n) => sum + n, 0);
  return total ? ((tickets.length / total) * 100).toFixed(1) : '0.0';
}
