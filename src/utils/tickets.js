/*
 * A cancelled ticket is not a sale: leave it out of sales, ticket counts and reports.
 *   soldTickets([{ boarding_status: 'BOARDED' }, { boarding_status: 'CANCELLED' }]) → [{ boarding_status: 'BOARDED' }]
 */
export function isCancelled(ticket) {
  return ticket?.boarding_status === 'CANCELLED';
}

export function soldTickets(tickets) {
  return (tickets || []).filter((ticket) => !isCancelled(ticket));
}
