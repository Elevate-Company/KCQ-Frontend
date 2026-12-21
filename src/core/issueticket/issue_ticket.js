/*
 * Issue Ticket: a quick sale on one screen. Pick the trip, add passengers as table
 * rows (one row = one ticket), take payment and print.
 *
 * The sale in progress is kept in localStorage, so a page refresh doesn't lose it.
 * Tickets are posted one by one; a row that was issued is never posted again, so a
 * failure halfway can be retried without issuing (or charging) anyone twice.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  LuAlertCircle,
  LuCheck,
  LuContact,
  LuLoader2,
  LuPlus,
  LuPrinter,
  LuSearch,
  LuShip,
  LuUserPlus,
  LuX,
} from 'react-icons/lu';
import '../../css/issueticket/issueticket.css';
import { API_BASE_URL, BASE_FARE } from '../../config';
import EmptyState from '../../components/ui/EmptyState';
import { peso, formatTime } from '../../utils/format';

const STORAGE_KEY = 'kcqQuickSale';
const LEGACY_KEYS = ['tickets', 'totalAmount', 'selectedTrip', 'selectedPassenger'];
const ANY_SEAT = 'any';
const LOW_SEATS = 20;
const FREE_KG = 7;
const PER_EXCESS_KG = 50;
const DEFAULT_TRIP_HOURS = 3;
const MAX_MATCHES = 8;

const TYPES = [
  { value: 'adult', label: 'Adult', multiplier: 1 },
  { value: 'child', label: 'Child · 50% off', multiplier: 0.5 },
  { value: 'senior', label: 'Senior · 20% off', multiplier: 0.8, checkId: true },
  { value: 'student', label: 'Student · 20% off', multiplier: 0.8, checkId: true },
  { value: 'infant', label: 'Infant · free', multiplier: 0 },
];
const TYPE_BY_VALUE = Object.fromEntries(TYPES.map((type) => [type.value, type]));

const METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'GCASH', label: 'GCash' },
  { value: 'MAYA', label: 'Maya' },
];
const METHOD_LABEL = Object.fromEntries(METHODS.map((method) => [method.value, method.label]));

const round2 = (n) => Math.round(n * 100) / 100;
const fareFor = (type) => round2(BASE_FARE * (TYPE_BY_VALUE[type] || TYPES[0]).multiplier);
const kgOf = (row) => Math.max(0, Number.parseFloat(row.kg) || 0);
const baggageFee = (kg) => (kg > FREE_KG ? round2((kg - FREE_KG) * PER_EXCESS_KG) : 0);
const manilaDay = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
const longDay = (iso) => new Date(iso).toLocaleDateString('en-US', {
  weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila',
});
// "2026-12-22" → "Tue, Dec 22 · Tomorrow"
const dayLabel = (day) => {
  const label = longDay(`${day}T12:00:00+08:00`);
  const today = manilaDay(new Date().toISOString());
  const tomorrow = manilaDay(new Date(Date.now() + 86400000).toISOString());
  if (day === today) return `${label} · Today`;
  if (day === tomorrow) return `${label} · Tomorrow`;
  return label;
};
const titleCase = (text) => text.trim().replace(/\s+/g, ' ').replace(/(^|\s)(\S)/g, (_, space, c) => space + c.toUpperCase());
const routeOf = (trip) => `${trip.origin} → ${trip.destination}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const auth = () => ({ headers: { Authorization: `Token ${localStorage.getItem('accessToken')}` } });

function generateTicketNumber() {
  const bytes = window.crypto.getRandomValues(new Uint8Array(10));
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `KCQ-${suffix}`;
}

function emptySale(tripId = null) {
  return { tripId, rows: [], method: 'CASH', cash: '', reference: '' };
}

function loadSale() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.rows)) return { ...emptySale(), ...saved };
  } catch {
    // A damaged saved sale starts over.
  }
  return emptySale();
}

function tripTimes(trip) {
  const departs = new Date(trip.departure_time).getTime();
  const arrives = trip.arrival_time ? new Date(trip.arrival_time).getTime() : departs + DEFAULT_TRIP_HOURS * 3600000;
  return [departs, arrives];
}

// Why this passenger can't travel on the trip (another live ticket on it or at the same time).
function tripConflict(passenger, trip) {
  if (!trip) return null;
  const [departs, arrives] = tripTimes(trip);
  for (const ticket of passenger.tickets || []) {
    if (!ticket.trip || ticket.boarding_status === 'CANCELLED') continue;
    if (ticket.trip.id === trip.id) {
      return `Already booked on this trip${ticket.seat_number ? ` (seat ${ticket.seat_number})` : ''}`;
    }
    const [otherDeparts, otherArrives] = tripTimes(ticket.trip);
    if (departs <= otherArrives && otherDeparts <= arrives) {
      return `Already booked on Trip #${ticket.trip.id} at ${formatTime(ticket.trip.departure_time)}`;
    }
  }
  return null;
}

// Readable message from an API error. Ticket errors arrive as {"error": "{'field': [ErrorDetail(string='…')]}"}.
function apiError(error) {
  const data = error.response?.data;
  if (!data) return 'No connection to the server. Check the internet connection and try again.';
  const raw = typeof data === 'string' ? data : data.error || data.detail || Object.values(data).flat().join(' ');
  const quoted = [...String(raw).matchAll(/string='([^']+)'/g)].map((match) => match[1]);
  return quoted.length ? quoted.join(' ') : String(raw);
}

function IssueTicket() {
  const navigate = useNavigate();
  const [trips, setTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(true);
  const [passengers, setPassengers] = useState([]);
  const [passengersLoading, setPassengersLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [taken, setTaken] = useState(new Set());
  const [sale, setSale] = useState(loadSale);
  const [day, setDay] = useState('');
  const [route, setRoute] = useState('');
  const [query, setQuery] = useState('');
  const [newPassenger, setNewPassenger] = useState(null);
  const [creating, setCreating] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [busy, setBusy] = useState(false);
  const searchRef = useRef(null);
  const restored = useRef(false);
  const leaving = useRef(false);

  const { rows, method, cash, reference } = sale;
  const trip = trips.find((t) => t.id === sale.tripId) || null;
  const update = (changes) => setSale((current) => ({ ...current, ...changes }));
  const setRows = (change) => setSale((current) => ({ ...current, rows: change(current.rows) }));

  // ---- Data ----
  const loadTrips = useCallback(async () => {
    try {
      const [tripsResponse, seatsResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/trips/`, auth()),
        axios.get(`${API_BASE_URL}/api/trips/seats-left/`, auth()).catch(() => ({ data: {} })),
      ]);
      const now = Date.now();
      const upcoming = (tripsResponse.data || [])
        .filter((t) => new Date(t.departure_time).getTime() > now)
        .sort((a, b) => new Date(a.departure_time) - new Date(b.departure_time))
        .map((t) => ({ ...t, seatsLeft: seatsResponse.data?.[t.id] ?? t.available_seats }));
      setTrips(upcoming);
    } catch (error) {
      setLoadError('Trips could not be loaded. Refresh the page to try again.');
    } finally {
      setTripsLoading(false);
    }
  }, []);

  const loadPassengers = useCallback(async () => {
    try {
      const [passengersResponse, ticketsResponse] = await Promise.all([
        axios.get(`${API_BASE_URL}/api/passengers/`, auth()),
        axios.get(`${API_BASE_URL}/api/tickets/`, auth()).catch(() => ({ data: [] })),
      ]);
      const ticketsByPassenger = {};
      (ticketsResponse.data || []).forEach((ticket) => {
        if (ticket.passenger) (ticketsByPassenger[ticket.passenger.id] ||= []).push(ticket);
      });
      setPassengers((passengersResponse.data?.passengers || []).map((p) => ({ ...p, tickets: ticketsByPassenger[p.id] || [] })));
    } catch (error) {
      setLoadError('Passengers could not be loaded. Refresh the page to try again.');
    } finally {
      setPassengersLoading(false);
    }
  }, []);

  useEffect(() => {
    LEGACY_KEYS.forEach((key) => localStorage.removeItem(key));
    loadTrips();
    loadPassengers();
  }, [loadTrips, loadPassengers]);

  useEffect(() => {
    // Once the finished sale is saved for the print page, an older save still queued must not replace it.
    if (!leaving.current) localStorage.setItem(STORAGE_KEY, JSON.stringify(sale));
  }, [sale]);

  // Seats already sold or held online on the chosen trip.
  useEffect(() => {
    if (!sale.tripId) return undefined;
    let cancelled = false;
    axios.get(`${API_BASE_URL}/api/trips/${sale.tripId}/booked-seats/`, auth())
      .then(({ data }) => { if (!cancelled) setTaken(new Set((data.booked_seats || []).map(String))); })
      .catch(() => { if (!cancelled) setTaken(new Set()); });
    return () => { cancelled = true; };
  }, [sale.tripId]);

  // ---- Trip bar ----
  const days = useMemo(() => [...new Set(trips.map((t) => manilaDay(t.departure_time)))], [trips]);
  const tripsOnDay = trips.filter((t) => manilaDay(t.departure_time) === day);
  const routes = [...new Set(tripsOnDay.map(routeOf))];
  const departures = tripsOnDay.filter((t) => routeOf(t) === route);
  const firstSellable = (list) => list.find((t) => t.seatsLeft > 0) || list[0] || null;
  const issuedCount = rows.filter((r) => r.status === 'issued').length;
  const tripLocked = issuedCount > 0 || busy;

  const chooseTrip = useCallback((next) => {
    setSale((current) => ({
      ...current,
      tripId: next ? next.id : null,
      // A specific seat belongs to the old trip.
      rows: current.rows.map((r) => (r.status === 'issued' ? r : { ...r, seat: ANY_SEAT, error: '' })),
    }));
  }, []);

  const chooseDay = useCallback((value, list = trips) => {
    setDay(value);
    const onDay = list.filter((t) => manilaDay(t.departure_time) === value);
    const next = firstSellable(onDay);
    setRoute(next ? routeOf(next) : '');
    chooseTrip(next);
  }, [trips, chooseTrip]);

  const chooseRoute = (value) => {
    setRoute(value);
    chooseTrip(firstSellable(tripsOnDay.filter((t) => routeOf(t) === value)));
  };

  // After trips load: resume the saved sale's trip, or start on the first sellable departure.
  useEffect(() => {
    if (tripsLoading || restored.current) return;
    restored.current = true;
    const saved = trips.find((t) => t.id === sale.tripId);
    if (saved) {
      setDay(manilaDay(saved.departure_time));
      setRoute(routeOf(saved));
      return;
    }
    if (sale.tripId && sale.rows.length && !sale.rows.some((r) => r.status === 'issued')) {
      setLoadError('The unfinished sale was for a trip that has left or was removed, so it was cleared.');
      setSale(emptySale());
    }
    const first = firstSellable(trips);
    if (first) chooseDay(manilaDay(first.departure_time), trips);
  }, [tripsLoading, trips, sale.tripId, sale.rows, chooseDay]);

  // ---- Passengers in the sale ----
  const addRow = (passenger, isNew = false) => {
    setRows((current) => [...current, {
      ticket_number: generateTicketNumber(),
      passenger: { id: passenger.id, name: passenger.name, phone: passenger.phone || '', email: passenger.email || '' },
      isNew,
      savedPhone: passenger.phone || '',
      type: 'adult',
      seat: ANY_SEAT,
      kg: '',
      status: 'new',
      error: '',
    }]);
    setQuery('');
    setNewPassenger(null);
    setSearchError('');
    searchRef.current?.focus();
  };

  const editRow = (ticketNumber, changes) => {
    setRows((current) => current.map((r) => (r.ticket_number === ticketNumber ? { ...r, ...changes, error: '' } : r)));
  };

  const removeRow = (ticketNumber) => setRows((current) => current.filter((r) => r.ticket_number !== ticketNumber));

  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, '');
  const looksLikePhone = digits.length >= 7 && digits.length >= q.replace(/\s/g, '').length - 2;
  const inSale = new Set(rows.map((r) => r.passenger.id));
  const matches = q
    ? passengers
      .filter((p) => !inSale.has(p.id))
      .filter((p) => p.name.toLowerCase().includes(q)
        || (digits.length >= 3 && (p.phone || '').replace(/\D/g, '').includes(digits)))
      .map((p) => ({ passenger: p, reason: tripConflict(p, trip) }))
      .sort((a, b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason)))
      .slice(0, MAX_MATCHES)
    : [];
  const firstAvailable = matches.find((m) => !m.reason) || null;
  // Enter makes a new passenger only when nobody saved matches; a blocked match keeps its reason on screen.
  const enterAddsNew = Boolean(q) && !matches.length;

  // POST /api/passengers/, then the passenger becomes a row marked "New".
  const createPassenger = async (name, phone) => {
    setCreating(true);
    setSearchError('');
    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/passengers/`, { name, phone: phone || null }, auth());
      const created = { ...data, tickets: [] };
      setPassengers((current) => [...current, created]);
      addRow(created, true);
    } catch (error) {
      const message = `The passenger could not be added. ${apiError(error)}`;
      if (newPassenger) setNewPassenger((current) => ({ ...current, error: message }));
      else setSearchError(message);
    } finally {
      setCreating(false);
    }
  };

  // A phone number alone isn't a name: ask for the name first.
  const addNewPassenger = () => {
    if (!q || creating) return;
    if (looksLikePhone) setNewPassenger({ name: '', phone: query.trim(), error: '' });
    else createPassenger(titleCase(query), '');
  };

  const handleSearchKey = (event) => {
    if (event.key === 'Escape') {
      setQuery('');
      setNewPassenger(null);
      setSearchError('');
      return;
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    if (!q || !trip) return;
    if (firstAvailable) addRow(firstAvailable.passenger);
    else if (enterAddsNew) addNewPassenger();
  };

  const submitNamedPassenger = (event) => {
    event.preventDefault();
    const name = titleCase(newPassenger.name);
    if (!name) {
      setNewPassenger((current) => ({ ...current, error: 'Enter the passenger’s name.' }));
      return;
    }
    createPassenger(name, newPassenger.phone.trim());
  };

  // The phone of a passenger made in this sale can be fixed right in the row.
  const savePhone = async (row) => {
    const phone = row.passenger.phone.trim();
    if (!row.isNew || phone === row.savedPhone) return true;
    try {
      await axios.patch(`${API_BASE_URL}/api/passengers/${row.passenger.id}/`, { phone: phone || null }, auth());
      setRows((current) => current.map((r) => (r.ticket_number === row.ticket_number ? { ...r, savedPhone: phone } : r)));
      setPassengers((current) => current.map((p) => (p.id === row.passenger.id ? { ...p, phone } : p)));
      return true;
    } catch (error) {
      setRows((current) => current.map((r) => (r.ticket_number === row.ticket_number
        ? { ...r, error: `The phone number could not be saved. ${apiError(error)}` } : r)));
      return false;
    }
  };

  const editPhone = (ticketNumber, phone) => {
    setRows((current) => current.map((r) => (r.ticket_number === ticketNumber
      ? { ...r, passenger: { ...r.passenger, phone }, error: '' } : r)));
  };

  // ---- Totals and what blocks payment ----
  const pending = rows.filter((r) => r.status !== 'issued');
  const ticketTotal = round2(rows.reduce((sum, r) => sum + fareFor(r.type), 0));
  const baggageTotal = round2(rows.reduce((sum, r) => sum + baggageFee(kgOf(r)), 0));
  const total = round2(ticketTotal + baggageTotal);
  const cashValue = Number.parseFloat(cash);
  const hasCash = cash !== '' && !Number.isNaN(cashValue);
  const change = hasCash ? round2(cashValue - total) : 0;
  const done = rows.length > 0 && pending.length === 0;

  const rowProblem = (row) => {
    if (row.status === 'issued') return null;
    const passenger = passengers.find((p) => p.id === row.passenger.id) || row.passenger;
    const conflict = tripConflict(passenger, trip);
    if (conflict) return conflict;
    if (row.seat !== ANY_SEAT && taken.has(row.seat)) return `Seat ${row.seat} has just been taken. Choose another seat.`;
    return null;
  };

  const blocker = (() => {
    if (!trip) return 'Choose a trip';
    if (!rows.length) return 'Add a passenger';
    if (trip.seatsLeft <= 0) return 'This trip is full';
    if (pending.length > trip.seatsLeft) return `Only ${plural(trip.seatsLeft, 'seat')} left on this trip`;
    const problemRow = pending.find(rowProblem);
    if (problemRow) return `${problemRow.passenger.name}: ${rowProblem(problemRow)}`;
    if (method === 'CASH') {
      if (!hasCash) return 'Enter the cash received';
      if (cashValue < total) return `Cash is short by ${peso(total - cashValue)}`;
    } else if (!reference.trim()) {
      return `Enter the ${METHOD_LABEL[method]} reference no.`;
    }
    return null;
  })();

  // ---- Issuing ----
  const issueRow = async (row) => {
    const kg = kgOf(row);
    const payload = {
      trip_id: trip.id,
      passenger_id: row.passenger.id,
      ticket_number: row.ticket_number,
      seat_number: row.seat === ANY_SEAT ? '' : row.seat,
      auto_assign_seat: row.seat === ANY_SEAT,
      age_group: row.type,
      price: fareFor(row.type),
      discount: round2(BASE_FARE - fareFor(row.type)),
      baggage_ticket: kg > 0,
      payment_method: method,
      payment_reference: method === 'CASH' ? null : reference.trim(),
      cash_amount: method === 'CASH' ? round2(cashValue) : null,
    };
    if (kg > 0) payload.baggage_weight = round2(kg);
    try {
      const { data } = await axios.post(`${API_BASE_URL}/api/tickets/`, payload, auth());
      return { status: 'issued', issued: data, error: '' };
    } catch (error) {
      const message = apiError(error);
      // The ticket may already exist from an earlier try whose answer never arrived.
      if (/ticket.?number|unique/i.test(message)) {
        try {
          const { data } = await axios.get(`${API_BASE_URL}/api/tickets/${encodeURIComponent(row.ticket_number)}/`, auth());
          if (data.passenger?.id === row.passenger.id) return { status: 'issued', issued: data, error: '' };
        } catch {
          // Fall through to the original error.
        }
      }
      // Another counter (or the website) sold this seat after the page loaded.
      if (payload.seat_number && /seat_number/.test(message) && /unique/i.test(message)) {
        setTaken((current) => new Set(current).add(payload.seat_number));
        return { status: 'failed', error: `Seat ${payload.seat_number} was just sold elsewhere. Choose another seat.` };
      }
      return { status: 'failed', error: message };
    }
  };

  const paySale = async () => {
    if (blocker || busy) return;
    setBusy(true);
    // A phone typed in a new passenger's row but not saved yet (F9 straight from the box).
    for (const row of pending) {
      // eslint-disable-next-line no-await-in-loop
      if (!(await savePhone(row))) {
        setBusy(false);
        return;
      }
    }
    // Specific seats first, so automatic assignment can't take them.
    const queue = [...pending].sort((a, b) => Number(a.seat === ANY_SEAT) - Number(b.seat === ANY_SEAT));
    const results = {};
    for (const row of queue) {
      // eslint-disable-next-line no-await-in-loop
      const result = await issueRow(row);
      results[row.ticket_number] = result;
      setRows((current) => current.map((r) => (r.ticket_number === row.ticket_number ? { ...r, ...result } : r)));
      if (result.status !== 'issued') break;
      const seat = String(result.issued.seat_number);
      setTaken((current) => new Set(current).add(seat));
      setTrips((current) => current.map((t) => (t.id === trip.id ? { ...t, seatsLeft: Math.max(0, t.seatsLeft - 1) } : t)));
    }
    setBusy(false);
    // Every ticket issued: open the print page. Coming back shows "N tickets issued" with New sale.
    const finalRows = rows.map((r) => ({ ...r, ...results[r.ticket_number] }));
    if (finalRows.every((r) => r.status === 'issued')) {
      // Save now: leaving the page unmounts it before the save effect sees the last row.
      leaving.current = true;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...sale, rows: finalRows }));
      navigate('/ticket', { state: { tickets: finalRows.map((r) => r.issued) } });
    }
  };

  // F9 = Pay and print.
  const payRef = useRef(paySale);
  payRef.current = paySale;
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'F9') {
        event.preventDefault();
        payRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const printTickets = () => navigate('/ticket', { state: { tickets: rows.map((r) => r.issued) } });

  const newSale = () => {
    setSale(emptySale(trip ? trip.id : null));
    setQuery('');
    setNewPassenger(null);
    setSearchError('');
    loadTrips();
    loadPassengers();
    if (trip) {
      axios.get(`${API_BASE_URL}/api/trips/${trip.id}/booked-seats/`, auth())
        .then(({ data }) => setTaken(new Set((data.booked_seats || []).map(String))))
        .catch(() => {});
    }
    setTimeout(() => searchRef.current?.focus(), 0);
  };

  // ---- Render ----
  const seatsTone = !trip ? 'tone-neu' : trip.seatsLeft <= 0 ? 'tone-bad' : trip.seatsLeft <= LOW_SEATS ? 'tone-warn' : 'tone-neu';
  const seatsText = !trip ? '—'
    : trip.seatsLeft <= 0 ? 'Full: no seats left'
      : trip.seatsLeft <= LOW_SEATS ? `${plural(trip.seatsLeft, 'seat')} left on this trip`
        : `${plural(trip.seatsLeft, 'seat')} open`;
  const allSeats = trip ? Array.from({ length: trip.available_seats || 0 }, (_, i) => String(i + 1)) : [];
  const failed = rows.find((r) => r.status === 'failed');
  const tickets = plural(rows.length, 'ticket');
  const kbd = (key) => <kbd className="qs-kbd">{key}</kbd>;

  const doneSummary = () => {
    const sold = trip || rows[0]?.issued?.trip;
    const where = sold ? `${routeOf(sold)} · ${longDay(sold.departure_time)} · ${formatTime(sold.departure_time)}. ` : '';
    const paid = method === 'CASH'
      ? `Paid ${peso(total)} by cash, change ${peso(Math.max(0, change))}.`
      : `Paid ${peso(total)} by ${METHOD_LABEL[method]}, ref ${reference.trim()}.`;
    return where + paid;
  };

  return (
    <div className="qs-page">
      <div className="qs-hints" aria-hidden="true">
        <span>{kbd('Enter')} add passenger</span>
        <span>{kbd('Tab')} next field</span>
        <span>{kbd('Esc')} clear search</span>
        <span>{kbd('F9')} pay and print</span>
      </div>

      {loadError && (
        <div className="kcq-alert tone-warn" role="alert">
          <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      )}

      <section className="kcq-card qs-tripbar" aria-label="Trip">
        {!tripsLoading && trips.length === 0 ? (
          <EmptyState icon={LuShip} title="No upcoming trips" text="New departures appear here once they're added in Manage Trips." />
        ) : (
          <>
            <div className="qs-trip-fields">
              <div className="kcq-field">
                <label htmlFor="qs-day" className="kcq-field-label">Date</label>
                <select id="qs-day" className="form-select" value={day} disabled={tripsLoading || tripLocked}
                  onChange={(e) => chooseDay(e.target.value)}>
                  {tripsLoading && <option value="">Loading trips…</option>}
                  {days.map((d) => <option key={d} value={d}>{dayLabel(d)}</option>)}
                </select>
              </div>
              <div className="kcq-field">
                <label htmlFor="qs-route" className="kcq-field-label">Route</label>
                <select id="qs-route" className="form-select" value={route} disabled={tripsLoading || tripLocked}
                  onChange={(e) => chooseRoute(e.target.value)}>
                  {routes.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div className="kcq-field">
                <label htmlFor="qs-departure" className="kcq-field-label">Departure</label>
                <select id="qs-departure" className="form-select" value={trip ? trip.id : ''} disabled={tripsLoading || tripLocked}
                  onChange={(e) => chooseTrip(departures.find((t) => t.id === Number(e.target.value)))}>
                  {departures.map((t) => (
                    <option key={t.id} value={t.id}>
                      {formatTime(t.departure_time)} · Trip #{t.id}{t.seatsLeft <= 0 ? ' · Full' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="qs-trip-status">
              {trip && (
                <span className="qs-trip-meta">
                  {trip.ferry_boat?.slug ? `${trip.ferry_boat.slug} · ` : ''}adult fare {peso(BASE_FARE)}
                </span>
              )}
              <span className={`kcq-badge ${seatsTone}`} role="status">{seatsText}</span>
            </div>
          </>
        )}
      </section>

      {done ? (
        <section className="kcq-card qs-done" role="status">
          <span className="qs-done-icon"><LuCheck size={24} strokeWidth={2.5} aria-hidden="true" /></span>
          <div className="qs-done-text">
            <h2 className="qs-done-title">{tickets} issued</h2>
            <p className="qs-done-sub">{doneSummary()}</p>
          </div>
          <div className="qs-done-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={printTickets}>
              <LuPrinter size={18} strokeWidth={1.75} aria-hidden="true" /> Print tickets
            </button>
            <button type="button" className="btn btn-outline btn-lg" onClick={newSale}>New sale</button>
          </div>
        </section>
      ) : (
        <>
          <section className="kcq-card qs-sale" aria-labelledby="qs-sale-title">
            <div className="qs-sale-head">
              <h2 id="qs-sale-title" className="kcq-card-title">Passengers on this sale</h2>
              <span className="qs-sub">Change type, seat or baggage right in the row</span>
            </div>
            <div className="kcq-table-wrap">
              <table className="kcq-table qs-table">
                <thead>
                  <tr>
                    <th scope="col" className="qs-col-n">#</th>
                    <th scope="col">Passenger</th>
                    <th scope="col">Phone</th>
                    <th scope="col">Type</th>
                    <th scope="col">Seat</th>
                    <th scope="col">Baggage</th>
                    <th scope="col" className="kcq-num">Fare</th>
                    <th scope="col" className="qs-col-x"><span className="kcq-sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const issued = row.status === 'issued';
                    const problem = row.error || rowProblem(row);
                    const kg = kgOf(row);
                    const fee = baggageFee(kg);
                    const otherSeats = new Set(rows.filter((r) => r !== row && r.seat !== ANY_SEAT).map((r) => r.seat));
                    const seatOptions = allSeats.filter((s) => s === row.seat || (!taken.has(s) && !otherSeats.has(s)));
                    const name = row.passenger.name;
                    return (
                      <tr key={row.ticket_number} className={issued ? 'is-issued' : problem ? 'is-problem' : undefined}>
                        <td className="qs-col-n">{index + 1}</td>
                        <th scope="row" className="qs-pax">
                          <span className="qs-pax-line">
                            <span className="kcq-strong">{name}</span>
                            {row.isNew && !issued && <span className="kcq-badge tone-ok">New</span>}
                            {TYPE_BY_VALUE[row.type]?.checkId && !issued && (
                              <span className="kcq-badge tone-warn qs-checkid">
                                <LuContact size={12} strokeWidth={2} aria-hidden="true" /> Check ID
                              </span>
                            )}
                            {issued && <span className="kcq-badge tone-ok">Issued</span>}
                          </span>
                          {problem && !issued && <span className="qs-row-error" role="alert">{problem}</span>}
                        </th>
                        <td>
                          {row.isNew && !issued ? (
                            <input type="tel" className="kcq-input qs-input-sm qs-phone" placeholder="Add phone"
                              aria-label={`Phone for ${name}`} value={row.passenger.phone} disabled={busy}
                              onChange={(e) => editPhone(row.ticket_number, e.target.value)}
                              onBlur={() => savePhone(row)} />
                          ) : (
                            <span className="qs-phone-text">{row.passenger.phone || '—'}</span>
                          )}
                        </td>
                        <td>
                          <select className="form-select qs-input-sm" aria-label={`Type for ${name}`} value={row.type}
                            disabled={issued || busy} onChange={(e) => editRow(row.ticket_number, { type: e.target.value })}>
                            {TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                          </select>
                        </td>
                        <td>
                          {issued ? (
                            <span className="kcq-tnum">Seat {row.issued?.seat_number}</span>
                          ) : (
                            <select className="form-select qs-input-sm qs-seat" aria-label={`Seat for ${name}`} value={row.seat}
                              disabled={busy || !trip} onChange={(e) => editRow(row.ticket_number, { seat: e.target.value })}>
                              <option value={ANY_SEAT}>Any seat</option>
                              {seatOptions.map((s) => <option key={s} value={s}>Seat {s}</option>)}
                            </select>
                          )}
                        </td>
                        <td>
                          <span className="qs-kg">
                            <input type="number" className="kcq-input qs-input-sm" min="0" step="0.5" inputMode="decimal"
                              placeholder="None" aria-label={`Baggage kg for ${name}`} value={row.kg}
                              disabled={issued || busy} onChange={(e) => editRow(row.ticket_number, { kg: e.target.value })} />
                            <span className={`qs-fee${fee ? ' is-fee' : ''}`}>{fee ? `+${peso(fee)}` : kg ? 'Free' : 'kg'}</span>
                          </span>
                        </td>
                        <td className="kcq-num kcq-strong">{fareFor(row.type) ? peso(fareFor(row.type)) : 'Free'}</td>
                        <td className="qs-col-x">
                          {!issued && (
                            <button type="button" className="btn btn-ghost btn-icon btn-sm qs-remove" disabled={busy}
                              aria-label={`Remove ${name}`} title="Remove" onClick={() => removeRow(row.ticket_number)}>
                              <LuX size={16} strokeWidth={1.75} aria-hidden="true" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  <tr className="qs-search-row">
                    <td className="qs-col-n">{rows.length + 1}</td>
                    <td colSpan={7}>
                      <div className="kcq-input-group qs-search">
                        <LuSearch size={16} strokeWidth={1.75} aria-hidden="true" />
                        <input
                          ref={searchRef}
                          type="search"
                          className="kcq-input"
                          placeholder={trip ? 'Type a name or phone, then Enter' : 'Choose a trip first'}
                          aria-label="Add passenger by name or phone"
                          value={query}
                          disabled={!trip || busy || creating}
                          autoComplete="off"
                          onChange={(e) => { setQuery(e.target.value); setNewPassenger(null); setSearchError(''); }}
                          onKeyDown={handleSearchKey}
                        />
                        {creating && <LuLoader2 size={16} className="kcq-spinner" aria-label="Adding passenger" />}
                      </div>
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr>
                    <td className="qs-col-n" />
                    <th scope="row">{plural(rows.length, 'passenger')}</th>
                    <td colSpan={3} />
                    <td className="qs-foot-bag">{baggageTotal ? `+${peso(baggageTotal)}` : 'No excess'}</td>
                    <td className="kcq-num kcq-strong">{peso(ticketTotal)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            {searchError && <p className="kcq-error qs-search-error" role="alert">{searchError}</p>}

            {q && !newPassenger && (
              <div className="qs-matches">
                <div className="qs-matches-title">
                  {passengersLoading ? 'Loading passengers…' : matches.length ? 'Saved passengers' : `No saved passenger matches “${query.trim()}”`}
                </div>
                <ul aria-label="Matching passengers">
                  {matches.map(({ passenger, reason }) => (
                    <li key={passenger.id} className={reason ? 'is-blocked' : undefined}>
                      <button type="button" className="qs-match" disabled={Boolean(reason)} onClick={() => addRow(passenger)}>
                        <span className="qs-match-text">
                          <span className="qs-match-name">{passenger.name}</span>
                          <span className={reason ? 'qs-match-reason' : 'qs-sub'}>{reason || passenger.phone || 'No phone'}</span>
                        </span>
                        {firstAvailable?.passenger.id === passenger.id && kbd('Enter')}
                        <span className="qs-match-act">{reason ? 'Can’t add' : 'Add'}</span>
                      </button>
                    </li>
                  ))}
                  <li>
                    <button type="button" className="qs-match is-new" disabled={creating} onClick={addNewPassenger}>
                      <LuPlus size={16} strokeWidth={2} aria-hidden="true" />
                      <span className="qs-match-text">
                        {looksLikePhone ? `Add a new passenger with phone ${query.trim()}` : `Add “${titleCase(query)}” as a new passenger`}
                      </span>
                      {enterAddsNew && kbd('Enter')}
                    </button>
                  </li>
                </ul>
              </div>
            )}

            {newPassenger && (
              <form className="qs-new" onSubmit={submitNamedPassenger} onKeyDown={(e) => e.key === 'Escape' && setNewPassenger(null)}>
                <span className="qs-new-title">New passenger</span>
                <div className="kcq-field">
                  <label htmlFor="qs-new-name" className="kcq-field-label">Name</label>
                  <input id="qs-new-name" className="kcq-input" value={newPassenger.name} autoFocus
                    onChange={(e) => setNewPassenger({ ...newPassenger, name: e.target.value, error: '' })} />
                </div>
                <div className="kcq-field">
                  <label htmlFor="qs-new-phone" className="kcq-field-label">Phone</label>
                  <input id="qs-new-phone" className="kcq-input" value={newPassenger.phone} inputMode="tel"
                    onChange={(e) => setNewPassenger({ ...newPassenger, phone: e.target.value, error: '' })} />
                </div>
                <div className="qs-new-actions">
                  <button type="submit" className="btn btn-secondary" disabled={creating}>
                    {creating ? <LuLoader2 size={16} className="kcq-spinner" aria-hidden="true" /> : <LuUserPlus size={16} strokeWidth={1.75} aria-hidden="true" />}
                    Add to sale
                  </button>
                  <button type="button" className="btn btn-ghost btn-icon" aria-label="Cancel new passenger" onClick={() => setNewPassenger(null)}>
                    <LuX size={16} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
                {newPassenger.error && <p className="kcq-error qs-new-error" role="alert">{newPassenger.error}</p>}
              </form>
            )}

            {failed && (
              <div className="kcq-alert tone-bad qs-partial" role="alert">
                <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {issuedCount > 0
                    ? `${plural(issuedCount, 'ticket')} issued (${rows.filter((r) => r.status === 'issued').map((r) => r.passenger.name).join(', ')}). `
                    : 'No tickets were issued. '}
                  Not issued yet: {pending.map((r) => r.passenger.name).join(', ')}. Fix the row and press the button again;
                  tickets already issued won't be issued or charged again.
                </span>
              </div>
            )}
          </section>

          <section className="kcq-card qs-paybar" aria-label="Payment">
            <div className="kcq-field qs-method">
              <span className="kcq-field-label">Payment</span>
              <div className="kcq-segmented" role="group" aria-label="Payment method">
                {METHODS.map((m) => (
                  <button key={m.value} type="button" aria-pressed={method === m.value} disabled={tripLocked}
                    onClick={() => update({ method: m.value })}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {method === 'CASH' ? (
              <>
                <div className="kcq-field qs-cash">
                  <label htmlFor="qs-cash" className="kcq-field-label">Cash received (₱)</label>
                  <div className="qs-cash-row">
                    <input id="qs-cash" type="number" min="0" step="1" inputMode="decimal" className="kcq-input qs-big-input"
                      placeholder="0.00" value={cash} disabled={tripLocked} onChange={(e) => update({ cash: e.target.value })} />
                    <button type="button" className="btn btn-outline" disabled={tripLocked || !rows.length}
                      onClick={() => update({ cash: total.toFixed(2) })}>Exact</button>
                  </div>
                </div>
                <div className="kcq-field qs-change">
                  <span className="kcq-field-label">Change</span>
                  <span className={`qs-change-value${hasCash && change < 0 ? ' is-short' : ''}`} aria-live="polite">
                    {!hasCash ? '—' : change >= 0 ? peso(change) : `Short ${peso(-change)}`}
                  </span>
                </div>
              </>
            ) : (
              <div className="kcq-field qs-reference">
                <label htmlFor="qs-reference" className="kcq-field-label">{METHOD_LABEL[method]} reference no.</label>
                <input id="qs-reference" type="text" className="kcq-input qs-big-input" placeholder="13-digit reference"
                  value={reference} disabled={tripLocked} onChange={(e) => update({ reference: e.target.value })} />
              </div>
            )}

            <div className="qs-total">
              <span className="qs-sub">{baggageTotal ? 'Total with baggage' : 'Total'}</span>
              <span className="qs-total-value" data-testid="sale-total">{peso(total)}</span>
            </div>

            <div className="qs-pay-action">
              <button type="button" className="btn btn-primary btn-lg qs-pay" disabled={Boolean(blocker) || busy}
                onClick={paySale} aria-describedby="qs-pay-reason" title="F9">
                {busy ? <LuLoader2 size={18} className="kcq-spinner" aria-hidden="true" /> : <LuPrinter size={18} strokeWidth={1.75} aria-hidden="true" />}
                {busy ? 'Issuing tickets…' : issuedCount > 0 ? `Issue ${plural(pending.length, 'remaining ticket')}` : 'Pay and print'}
              </button>
              <span id="qs-pay-reason" className={`qs-pay-reason${blocker ? ' is-blocked' : ''}`}>
                {blocker || `Prints ${plural(pending.length, 'ticket')}`}
              </span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default IssueTicket;
