import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { LuSearch, LuPlus, LuShip, LuAlertCircle, LuCalendarDays, LuList } from 'react-icons/lu';
import '../../css/managetrip/managetrips.css';
import ManageTripCard from './managetripcard';
import TripCalendar from './TripCalendar';
import { API_BASE_URL } from '../../config';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { TABLE_PAGE_SIZES, TableDisplayControls, TablePager } from '../../components/ui/TableControls';

// Segmented status filter: same values the filter state has always used.
const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];
const ICON = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };
const SORT_OPTIONS = [
  { value: 'upcoming', label: 'Upcoming first' },
  { value: 'latest', label: 'Latest first' },
  { value: 'earliest', label: 'Earliest first' },
];
const STATUS_ORDER = { upcoming: 0, ongoing: 1, completed: 2, cancelled: 3 };

function getTripStatus(trip, now, departure) {
  if (trip.status === 'cancelled') return 'cancelled';
  if (departure > now) return 'upcoming';
  if (trip.arrival_time && Date.parse(trip.arrival_time) < now) return 'completed';
  return 'ongoing';
}

function matchesTrip(trip, query) {
  const boat = trip.ferry_boat;
  const boatName = boat && typeof boat === 'object' ? boat.name || boat.slug : boat;
  return [`${trip.origin || ''} to ${trip.destination || ''}`, boatName || '']
    .some((field) => field.toLowerCase().includes(query));
}

function ManageTrips() {
  const [trips, setTrips] = useState([]);
  const [filter, setFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('upcoming');
  const [view, setView] = useState('list');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(TABLE_PAGE_SIZES[0]);
  
  const token = localStorage.getItem('accessToken');
  const navigate = useNavigate();
  useEffect(() => {
    const controller = new AbortController();
    axios.get(`${API_BASE_URL}/api/trips/`, {
      headers: { Authorization: `Token ${token}` },
      signal: controller.signal,
    }).then(({ data }) => {
      setTrips(data);
    }).catch((failure) => {
      if (controller.signal.aborted) return;
      console.error('Error fetching trips:', failure);
      setError('Failed to load trips. Please try again later.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [token]);

  const now = Date.now();
  const query = searchQuery.trim().toLowerCase();
  const filteredTrips = trips.map((trip) => {
    const departure = Date.parse(trip.departure_time);
    return { trip, departure, status: getTripStatus(trip, now, departure) };
  }).filter(({ trip, status }) => (filter === 'all' || filter === status) && matchesTrip(trip, query));
  filteredTrips.sort((a, b) => {
    if (sortOrder === 'earliest') return a.departure - b.departure;
    if (sortOrder === 'latest') return b.departure - a.departure;
    return (STATUS_ORDER[a.status] - STATUS_ORDER[b.status])
      || (a.status === 'upcoming' ? a.departure - b.departure : b.departure - a.departure);
  });

  const totalPages = Math.ceil(filteredTrips.length / itemsPerPage);
  const currentPage = Math.min(page, totalPages || 1);
  const indexOfFirstItem = (currentPage - 1) * itemsPerPage;
  const indexOfLastItem = Math.min(indexOfFirstItem + itemsPerPage, filteredTrips.length);
  const currentTrips = filteredTrips.slice(indexOfFirstItem, indexOfLastItem);

  if (error) {
    return (
      <section className="kcq-card" aria-label="Trips">
        <TableDisplayControls sortLabel="Departure order" sortOrder={sortOrder} sortOptions={SORT_OPTIONS}
          onSort={setSortOrder} pageSize={itemsPerPage} onPageSize={setItemsPerPage} />
        <div className="kcq-alert tone-bad" role="alert">
          <LuAlertCircle {...ICON} />
          <span>{error}</span>
        </div>
      </section>
    );
  }

  const isFiltered = filter !== 'all' || query !== '';
  const showEmpty = !loading && currentTrips.length === 0;

  return (
    <>
      <div className="kcq-toolbar">
        <div className="kcq-input-group trips-search">
          <LuSearch {...ICON} />
          <input
            type="search"
            className="kcq-input"
            placeholder="Search route or boat"
            aria-label="Search trips by origin, destination or boat"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
          />
        </div>
        <div className="kcq-segmented" role="group" aria-label="Filter trips by status">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => { setFilter(f.value); setPage(1); }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="kcq-toolbar-spacer" />
        <div className="kcq-segmented trips-view-switch" role="group" aria-label="Trip view">
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
            <LuList {...ICON} /> List
          </button>
          <button type="button" aria-pressed={view === 'calendar'} onClick={() => setView('calendar')}>
            <LuCalendarDays {...ICON} /> Calendar
          </button>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate('/addtrip')}
        >
          <LuPlus {...ICON} />
          Add trip
        </button>
      </div>

      {view === 'calendar' ? (
        <TripCalendar trips={filteredTrips} loading={loading} />
      ) : (
        <section className="kcq-card" aria-label="Trips" aria-busy={loading}>
          <TableDisplayControls sortLabel="Departure order" sortOrder={sortOrder} sortOptions={SORT_OPTIONS}
            onSort={(value) => { setSortOrder(value); setPage(1); }} pageSize={itemsPerPage}
            onPageSize={(value) => { setItemsPerPage(value); setPage(1); }} />
          <div className="kcq-table-wrap">
            <table className="kcq-table trips-table">
              <thead>
                <tr>
                  <th scope="col">Route</th>
                  <th scope="col">Status</th>
                  <th scope="col">Departure</th>
                  <th scope="col">Duration</th>
                  <th scope="col">Arrival</th>
                  <th scope="col">Boat</th>
                  <th scope="col" className="kcq-num">Seats</th>
                  <th scope="col"><span className="kcq-sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <SkeletonRows rows={Math.min(itemsPerPage, 10)} cols={8} />
                ) : (
                  currentTrips.map(({ trip, status }) => (
                    <ManageTripCard key={trip.id} trip={trip} tripStatus={status}
                      onDeleted={(id) => setTrips((list) => list.filter((t) => t.id !== id))} />
                  ))
                )}
              </tbody>
            </table>
          </div>

          {showEmpty && (
            <EmptyState
              icon={LuShip}
              title={isFiltered ? 'No trips match your filters' : 'No trips yet'}
              text={isFiltered ? 'Try another status or clear the search.' : 'Trips you add will appear here.'}
              action={isFiltered && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => { setFilter('all'); setSearchQuery(''); setPage(1); }}
                >
                  Clear filters
                </button>
              )}
            />
          )}

          <TablePager label="Trip pages" page={currentPage} pageSize={itemsPerPage}
            total={filteredTrips.length} onPageChange={setPage} />
        </section>
      )}
    </>
  );
}

export default ManageTrips;
