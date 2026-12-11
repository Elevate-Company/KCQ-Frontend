import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import '../../css/manageticket/manageticket.css';
import TicketCard from './ticketcard';
import axios from 'axios';
import { LuSearch, LuTicket, LuAlertCircle } from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { TABLE_PAGE_SIZES, TableDisplayControls, TablePager } from '../../components/ui/TableControls';

// Status filter options (same values as before; rendered as a segmented control)
const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const COLUMN_COUNT = 6;
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest issued first' },
  { value: 'oldest', label: 'Oldest issued first' },
  { value: 'upcoming', label: 'Upcoming departures first' },
];

function matchesStatus(ticket, filter, now) {
  if (filter === 'upcoming') {
    return ticket.boarding_status === 'NOT_BOARDED' && Date.parse(ticket.trip?.departure_time) > now;
  }
  if (filter === 'completed') return ticket.boarding_status === 'BOARDED';
  if (filter === 'cancelled') return ticket.boarding_status === 'CANCELLED';
  return true;
}

function compareTickets(first, second, order, now) {
  const firstIssued = Date.parse(first.created_at || first.issue_date) || 0;
  const secondIssued = Date.parse(second.created_at || second.issue_date) || 0;
  if (order === 'oldest') return firstIssued - secondIssued || first.id - second.id;
  if (order === 'upcoming') {
    const firstDeparture = Date.parse(first.trip?.departure_time);
    const secondDeparture = Date.parse(second.trip?.departure_time);
    const firstUpcoming = firstDeparture > now;
    const secondUpcoming = secondDeparture > now;
    if (firstUpcoming !== secondUpcoming) return Number(secondUpcoming) - Number(firstUpcoming);
    if (firstUpcoming && firstDeparture !== secondDeparture) return firstDeparture - secondDeparture;
  }
  return secondIssued - firstIssued || second.id - first.id;
}

function ManageTickets() {
  const [tickets, setTickets] = useState([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const [sortOrder, setSortOrder] = useState('newest');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(TABLE_PAGE_SIZES[0]);
  const token = localStorage.getItem('accessToken');
  const filter = searchParams.get('status') || 'all';
  const searchQuery = searchParams.get('search') || '';

  useEffect(() => setPage(1), [filter, searchQuery]);

  function setFilterParam(name, value) {
    const params = new URLSearchParams(searchParams);
    if (value) params.set(name, value);
    else params.delete(name);
    setSearchParams(params, { replace: true });
  }

  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${API_BASE_URL}/api/tickets/`, {
      headers: { Authorization: `Token ${token}` },
      signal: controller.signal,
    }).then(({ data }) => {
      setTickets(data || []);
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      console.error('Error fetching tickets:', failure);
      setError('Failed to fetch tickets.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [token]);

  const now = Date.now();
  const query = searchQuery.trim().toLowerCase();
  const filteredTickets = tickets.filter((ticket) =>
    matchesStatus(ticket, filter, now) &&
    [ticket.passenger?.name || '', ticket.ticket_number || ''].some((field) => field.toLowerCase().includes(query))
  ).sort((first, second) => compareTickets(first, second, sortOrder, now));
  const totalPages = Math.ceil(filteredTickets.length / itemsPerPage);
  const currentPage = Math.min(page, totalPages || 1);
  const currentTickets = filteredTickets.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  const isFiltered = filter !== 'all' || query !== '';
  const clearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  if (error) {
    return (
      <section className="kcq-card" aria-label="Tickets">
        <TableDisplayControls sortLabel="Ticket order" sortOrder={sortOrder} sortOptions={SORT_OPTIONS}
          onSort={setSortOrder} pageSize={itemsPerPage} onPageSize={setItemsPerPage} />
        <div className="kcq-alert tone-bad" role="alert">
          <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{error}</span>
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="kcq-toolbar">
        <div className="kcq-input-group tickets-search">
          <LuSearch size={16} strokeWidth={1.75} aria-hidden="true" />
          <input
            type="search"
            className="kcq-input"
            placeholder="Search name, ticket or booking"
            aria-label="Search by passenger name, ticket number or booking reference"
            value={searchQuery}
            onChange={(e) => setFilterParam('search', e.target.value)}
          />
        </div>
        <div className="kcq-segmented" role="group" aria-label="Filter tickets by status">
          {FILTERS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilterParam('status', option.value === 'all' ? '' : option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="kcq-toolbar-spacer" />
        <span className="tickets-hint">Click a status to update it</span>
      </div>

      <section className="kcq-card" aria-label="Tickets" aria-busy={loading}>
        <TableDisplayControls sortLabel="Ticket order" sortOrder={sortOrder} sortOptions={SORT_OPTIONS}
          onSort={(value) => { setSortOrder(value); setPage(1); }} pageSize={itemsPerPage}
          onPageSize={(value) => { setItemsPerPage(value); setPage(1); }} />
        <div className="kcq-table-wrap">
          <table className="kcq-table tickets-table">
            <thead>
              <tr>
                <th scope="col">Ticket #</th>
                <th scope="col">Passenger</th>
                <th scope="col">Trip</th>
                <th scope="col">Boat</th>
                <th scope="col">Boarding status</th>
                <th scope="col"><span className="kcq-sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={Math.min(itemsPerPage, 10)} cols={COLUMN_COUNT} />
              ) : (
                currentTickets.map((ticket) => (
                  <TicketCard key={ticket.id || ticket.ticket_number} ticket={ticket} />
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && currentTickets.length === 0 && (
          <EmptyState
            icon={LuTicket}
            title="No tickets found"
            text="Issued tickets appear here. Try adjusting your search or filter."
            action={isFiltered ? (
              <button type="button" className="btn btn-outline btn-sm" onClick={clearFilters}>
                Clear filters
              </button>
            ) : null}
          />
        )}

        <TablePager label="Ticket pages" page={currentPage} pageSize={itemsPerPage}
          total={filteredTickets.length} onPageChange={setPage} />
      </section>
    </>
  );
}

export default ManageTickets;
