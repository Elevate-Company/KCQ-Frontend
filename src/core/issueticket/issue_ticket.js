import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LuArrowRight,
  LuCheck,
  LuHash,
  LuInfo,
  LuPlus,
  LuShip,
  LuTicket,
  LuTrash2,
  LuAlertCircle,
} from 'react-icons/lu';
import '../../css/issueticket/issueticket.css';
import SelectTrip from './selectrip';
import axios from 'axios';
import { toast } from 'react-toastify';
import { API_BASE_URL, BASE_FARE } from '../../config';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { peso, formatDateTime, formatTime, formatDuration } from '../../utils/format';

// Display-only metadata for the passenger type cards (values match the API age_group).
const PASSENGER_TYPES = [
  { value: 'adult', label: 'Adult', sub: 'Full fare', discount: 'No discount' },
  { value: 'child', label: 'Child', sub: '4–10 yrs · 50% off', discount: '50% off' },
  { value: 'senior', label: 'Senior', sub: '65+ · 20% off', discount: '20% off' },
  { value: 'student', label: 'Student', sub: '20% off', discount: '20% off' },
  { value: 'infant', label: 'Infant', sub: '1–3 yrs · free', discount: 'Free' },
];

const STEPS = ['Select trip', 'Ticket details', 'Review'];
const ANYWHERE_SEAT = 'anywhere';

const capitalize = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : '');

function generateTicketNumber() {
  const bytes = window.crypto.getRandomValues(new Uint8Array(10));
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `KCQ-${suffix}`;
}

function IssueTicket() {
  const [trips, setTrips] = useState([]);
  // UI only: lets the trip picker tell "still loading" apart from "no trips".
  const [tripsLoading, setTripsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [passengerName, setPassengerName] = useState('');
  const [passengerEmail, setPassengerEmail] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [ticketNumber, setTicketNumber] = useState(generateTicketNumber);
  const [seatNumber, setSeatNumber] = useState(ANYWHERE_SEAT);
  const [passengerType, setPassengerType] = useState('adult');
  const [selectedPassengerId, setSelectedPassengerId] = useState('');
  const [tickets, setTickets] = useState(() => {
    const savedTickets = localStorage.getItem('tickets');
    return savedTickets ? JSON.parse(savedTickets) : [];
  });
  const [price, setPrice] = useState(BASE_FARE);
  const [passengers, setPassengers] = useState([]);
  const [username, setUsername] = useState('');
  const [availablePassengers, setAvailablePassengers] = useState([]);
  const [availableSeats, setAvailableSeats] = useState([]);
  const navigate = useNavigate();
  const apiUrl = API_BASE_URL;

  useEffect(() => {
    const fetchTrips = async () => {
      const token = localStorage.getItem('accessToken');
      try {
        const response = await axios.get(`${apiUrl}/api/trips/`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        });

        const data = response.data;
        const filteredTrips = data.filter(trip => {
          const departureDate = new Date(trip.departure_time);
          const currentDate = new Date();
          return departureDate >= currentDate;
        });

        setTrips(filteredTrips);
      } catch (error) {
        console.error('Error fetching trips:', error);
        setError('Failed to fetch trips');
      } finally {
        setTripsLoading(false);
      }
    };

    const fetchPassengers = async () => {
      const token = localStorage.getItem('accessToken');
      try {
        const response = await axios.get(`${apiUrl}/api/passengers/`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        });

        const passengersData = response.data.passengers;
        
        // For each passenger, get their tickets
        const passengersWithTickets = await Promise.all(
          passengersData.map(async (passenger) => {
            try {
              // Get tickets issued to this passenger
              const ticketsResponse = await axios.get(
                `${apiUrl}/api/tickets/by-passenger/${passenger.id}/`,
                {
                  headers: {
                    Authorization: `Token ${token}`,
                  },
                }
              );
              
              // Count the tickets
              const ticketCount = ticketsResponse.data.length || 0;
              
              // Return passenger with ticket count and tickets data
              return {
                ...passenger,
                total_checked_tickets: ticketCount,
                tickets: ticketsResponse.data
              };
            } catch (error) {
              console.error(`Error fetching tickets for passenger ${passenger.id}:`, error);
              return {
                ...passenger,
                total_checked_tickets: 0,
                tickets: []
              };
            }
          })
        );

        setPassengers(passengersWithTickets);
      } catch (error) {
        console.error('Error fetching passengers:', error);
        setError('Failed to fetch passengers');
      }
    };

    const usernameID = localStorage.getItem('username');
    setUsername(usernameID);

    fetchTrips();
    fetchPassengers();
  }, []);

  useEffect(() => {
    localStorage.setItem('tickets', JSON.stringify(tickets));
  }, [tickets]);

  useEffect(() => {
    if (selectedTrip) {
      generateAvailableSeats();
      filterAvailablePassengers();
    } else {
      setAvailablePassengers([]);
      // Clear passenger selection if trip is deselected
      setSelectedPassengerId('');
      setPassengerName('');
      setPassengerEmail('');
      setPassengerPhone('');
      localStorage.removeItem('selectedPassenger');
    }
  }, [selectedTrip, passengers]);

  const generateAvailableSeats = () => {
    if (!selectedTrip) return;
    
    // Get the total number of seats from the selected trip
    const totalSeats = selectedTrip.available_seats || 0;
    
    // Generate an array of seat numbers (1 to totalSeats)
    const seatNumbers = Array.from({ length: totalSeats }, (_, i) => String(i + 1));
    
    // Get already booked seats for this trip to exclude them
    fetchBookedSeats(selectedTrip.id)
      .then(bookedSeats => {
        // Filter out already booked seats
        const availableSeats = seatNumbers.filter(seat => !bookedSeats.includes(seat));
        setAvailableSeats(availableSeats);
        
        // Clear selected seat number
        setSeatNumber(ANYWHERE_SEAT);
      })
      .catch(error => {
        console.error('Error fetching booked seats:', error);
        setAvailableSeats(seatNumbers); // Fallback to all seats
      });
  };

  const fetchBookedSeats = async (tripId) => {
    if (!tripId) return [];
    
    try {
      const token = localStorage.getItem('accessToken');
      const response = await axios.get(`${apiUrl}/api/trips/${tripId}/booked-seats/`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${token}`,
        },
      });
      
      return response.data.booked_seats || [];
    } catch (error) {
      console.error('Error fetching booked seats:', error);
      return [];
    }
  };

  const filterAvailablePassengers = () => {
    if (!selectedTrip) {
      setAvailablePassengers([]);
      return;
    }

    const currentTripDepartureTime = new Date(selectedTrip.departure_time);
    const currentTripArrivalTime = new Date(selectedTrip.arrival_time || currentTripDepartureTime.getTime() + 3 * 60 * 60 * 1000); // Default 3 hours if arrival_time not set

    const filteredPassengers = passengers.filter(passenger => {
      // Check if passenger already has a ticket for this trip
      const hasTicketForTrip = passenger.tickets?.some(ticket => 
        ticket.trip && ticket.trip.id === selectedTrip.id
      );

      if (hasTicketForTrip) {
        return false; // Passenger already has a ticket for this trip
      }

      // Check for time conflicts with other trips
      const hasTimeConflict = passenger.tickets?.some(ticket => {
        if (!ticket.trip || !ticket.trip.departure_time) return false;
        
        const ticketDepartureTime = new Date(ticket.trip.departure_time);
        const ticketArrivalTime = new Date(ticket.trip.arrival_time || ticketDepartureTime.getTime() + 3 * 60 * 60 * 1000);

        // Check if the trips overlap
        return (
          (currentTripDepartureTime >= ticketDepartureTime && currentTripDepartureTime <= ticketArrivalTime) ||
          (currentTripArrivalTime >= ticketDepartureTime && currentTripArrivalTime <= ticketArrivalTime) ||
          (ticketDepartureTime >= currentTripDepartureTime && ticketDepartureTime <= currentTripArrivalTime)
        );
      });

      return !hasTimeConflict;
    });

    setAvailablePassengers(filteredPassengers);
  };

  const calculateAmount = (type) => {
    switch (type) {
      case 'student':
      case 'senior':
        return BASE_FARE * 0.8;
      case 'child':
        return BASE_FARE * 0.5;
      case 'infant':
        return 0;
      default:
        return BASE_FARE;
    }
  };

  const getAgeGroup = (type) => {
    switch (type.toLowerCase()) {
      case 'adult':
        return 'adult';
      case 'child':
        return 'child';
      case 'senior':
        return 'senior';
      case 'student':
        return 'student';
      case 'infant':
        return 'infant';
      default:
        return 'adult';
    }
  };

  const handlePassengerTypeChange = (e) => {
    const selectedType = e.target.value;
    setPassengerType(selectedType);
    setPrice(calculateAmount(selectedType));
  };

  const handleTripSelect = (trip) => {
    setSelectedTrip(trip);
    localStorage.setItem('selectedTrip', JSON.stringify(trip));

    // Reset passenger selection when trip changes
    setSelectedPassengerId('');
    setPassengerName('');
    setPassengerEmail('');
    setPassengerPhone('');
    localStorage.removeItem('selectedPassenger');
    setSeatNumber(ANYWHERE_SEAT);
  };

  const handlePassengerSelect = (e) => {
    const selectedPassengerId = e.target.value;
    setSelectedPassengerId(selectedPassengerId);
    if (!selectedPassengerId) {
      setPassengerName('');
      setPassengerEmail('');
      setPassengerPhone('');
      localStorage.removeItem('selectedPassenger');
      return;
    }
    
    const selectedPassenger = passengers.find(p => p.id === parseInt(selectedPassengerId));
    if (selectedPassenger) {
      setPassengerName(selectedPassenger.name);
      setPassengerEmail(selectedPassenger.email);
      setPassengerPhone(selectedPassenger.phone);

      const passengerData = {
        id: selectedPassenger.id,
        name: selectedPassenger.name,
        email: selectedPassenger.email,
        phone: selectedPassenger.phone,
        total_bookings: selectedPassenger.total_checked_tickets || 'N/A',
        created_by: username || 'Unknown',
      };

      localStorage.setItem('selectedPassenger', JSON.stringify(passengerData));
    }
  };

  const handleAddTicket = () => {
    if (!selectedTrip) {
      toast.error('Please select a trip first.');
      return;
    }
    
    const storedPassenger = JSON.parse(localStorage.getItem('selectedPassenger'));
    if (!storedPassenger) {
      toast.error('Please select a passenger.');
      return;
    }

    if (!storedPassenger.id) {
      toast.error('Invalid passenger data. Please select a passenger again.');
      return;
    }

    const storedTrip = JSON.parse(localStorage.getItem('selectedTrip'));
    if (!storedTrip || !storedTrip.id) {
      toast.error('Please select a trip before adding a ticket.');
      return;
    }

    // Verify that the trip has the necessary data
    if (!storedTrip.origin || !storedTrip.destination || !storedTrip.departure_time) {
      toast.error('Selected trip has incomplete information. Please select another trip.');
      return;
    }
    
    // Every ticket in review belongs to one trip and is checked out together.
    const reviewTrip = tickets[0]?.trip;
    if (reviewTrip && reviewTrip.id !== storedTrip.id) {
      toast.error(`The tickets in review are for ${reviewTrip.origin} → ${reviewTrip.destination}. Check them out or remove them before adding a ticket for another trip.`);
      return;
    }
    if (tickets.some(t => t.passenger?.id === storedPassenger.id)) {
      toast.error(`${storedPassenger.name} already has a ticket in review for this trip.`);
      return;
    }
    const autoAssignSeat = seatNumber === ANYWHERE_SEAT;
    if (!autoAssignSeat && tickets.some(t => String(t.seat_number) === seatNumber)) {
      toast.error(`Seat ${seatNumber} is already taken by a ticket in review.`);
      return;
    }
    if (tickets.some(t => t.ticket_number === ticketNumber)) {
      setTicketNumber(generateTicketNumber());
      toast.info('A new ticket number is ready. Add the ticket again.');
      return;
    }

    // Check if the trip still has available seats (using the actualAvailableSeats if available),
    // counting the tickets already waiting in review.
    const availableSeats = (storedTrip.actualAvailableSeats !== undefined ?
      storedTrip.actualAvailableSeats : storedTrip.available_seats) - tickets.length;

    if (availableSeats <= 0) {
      toast.error('This trip has no available seats left. Please select another trip.');
      return;
    }

    const newTicket = {
      passenger: {
        ...storedPassenger,
        type: passengerType,
      },
      ticket_number: ticketNumber,
      seat_number: autoAssignSeat ? '' : seatNumber,
      auto_assign_seat: autoAssignSeat,
      age_group: passengerType.toLowerCase(),
      price: price,
      trip: {
        ...storedTrip,
        // Update available seats to reflect this new booking
        actual_available_seats: availableSeats - 1
      },
      amount: calculateAmount(passengerType),
      baggage_ticket: false,
      boarding_status: 'NOT_BOARDED',
    };

    // Verify the passenger ID is present in the ticket data
    console.log('Creating ticket with passenger ID:', storedPassenger.id);
    setTickets(prev => [...prev, newTicket]);
    toast.success(tickets.length === 0 ? 'Ticket added.' : `Ticket added. ${tickets.length + 1} tickets in review.`);

    // Clear the form for the next passenger (the dropdown is controlled by selectedPassengerId).
    setSelectedPassengerId('');
    localStorage.removeItem('selectedPassenger');
    setPassengerName('');
    setPassengerEmail('');
    setPassengerPhone('');
    setTicketNumber(generateTicketNumber());
    setSeatNumber(ANYWHERE_SEAT);
    setPassengerType('adult');
    setPrice(BASE_FARE);
  };

  const handleBaggageTicketChange = (index) => {
    setTickets(prev => prev.map((t, i) => (i === index ? { ...t, baggage_ticket: !t.baggage_ticket } : t)));
  };

  const handleRemoveTicket = (index) => {
    setTickets(prev => prev.filter((_, i) => i !== index));
  };

  const calculateTotalAmount = () => {
    return tickets.reduce((total, ticket) => total + ticket.amount, 0);
  };

  const handleProceedToCheckout = () => {
    localStorage.setItem('tickets', JSON.stringify(tickets));
    localStorage.setItem('totalAmount', calculateTotalAmount());
    navigate('/checkout');
  };

  const handleAddPassenger = () => {
    navigate('/add-passenger');
  };

  // ---- Display helpers (presentation only) ----
  // Visual step derived from existing state: no trip → 1, trip but no ticket → 2, ticket added → 3.
  const currentStep = tickets.length > 0 ? 3 : selectedTrip ? 2 : 1;
  // Seats and passengers already used by tickets in review for this trip aren't offered again.
  const reviewForTrip = selectedTrip ? tickets.filter(t => t.trip?.id === selectedTrip.id) : [];
  const reviewSeats = new Set(reviewForTrip.map(t => String(t.seat_number)));
  const reviewPassengerIds = new Set(reviewForTrip.map(t => t.passenger?.id));
  const seatOptions = availableSeats.filter(seat => !reviewSeats.has(String(seat)));
  const passengerOptions = availablePassengers.filter(p => !reviewPassengerIds.has(p.id));
  const selectedType = PASSENGER_TYPES.find((t) => t.value === passengerType) || PASSENGER_TYPES[0];
  const tripSeats = selectedTrip
    ? (selectedTrip.actualAvailableSeats !== undefined ? selectedTrip.actualAvailableSeats : selectedTrip.available_seats)
    : null;

  return (
    <div className="issue-layout">
      <div className="issue-main">
        <ol className="kcq-card issue-stepper" aria-label="Issue ticket steps">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const done = n < currentStep;
            const current = n === currentStep;
            return (
              <li
                key={label}
                className={`issue-step${done ? ' is-done' : ''}${current ? ' is-current' : ''}`}
                aria-current={current ? 'step' : undefined}
              >
                <span className="issue-step-dot" aria-hidden="true">
                  {done ? <LuCheck size={16} strokeWidth={2.25} /> : n}
                </span>
                <span className="issue-step-text">
                  <span className="issue-step-num">Step {n}</span>
                  <span className="issue-step-label">
                    {label}
                    {done && <span className="kcq-sr-only"> (completed)</span>}
                  </span>
                </span>
                {n < STEPS.length && <span className="issue-step-line" aria-hidden="true" />}
              </li>
            );
          })}
        </ol>

        <section className="kcq-card kcq-card-pad issue-card" aria-labelledby="issue-trip-title">
          <div className="issue-card-intro">
            <h2 id="issue-trip-title" className="kcq-card-title">Select a trip</h2>
            <p className="kcq-card-sub">Upcoming departures with open seats. Base fare {peso(BASE_FARE)} per passenger.</p>
          </div>
          <SelectTrip trips={trips} onSelect={handleTripSelect} error={error} tripsLoading={tripsLoading} />
        </section>

        <section className="kcq-card kcq-card-pad issue-card" aria-labelledby="issue-details-title">
          <div className="issue-card-intro">
            <h2 id="issue-details-title" className="kcq-card-title">Ticket details</h2>
            <p className="kcq-card-sub">Choose the passenger, seat and passenger type, then add the ticket.</p>
          </div>

          {!selectedTrip && (
            <div className="kcq-alert tone-up" role="note">
              <LuInfo size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Select a trip first. Passenger and seat unlock once a trip is chosen.</span>
            </div>
          )}

          <form className="issue-form">
            <div className="kcq-field">
              <div className="issue-field-head">
                <label htmlFor="issue-passenger" className="kcq-field-label">Passenger</label>
                <button type="button" className="btn btn-link issue-add-passenger" onClick={handleAddPassenger}>
                  <LuPlus size={14} strokeWidth={2} aria-hidden="true" />
                  Add passenger
                </button>
              </div>
              <select
                id="issue-passenger"
                className="form-select"
                value={selectedPassengerId}
                onChange={handlePassengerSelect}
                disabled={!selectedTrip}
              >
                <option value="">Select a passenger</option>
                {passengerOptions.length > 0 ? (
                  passengerOptions.map(passenger => (
                    <option key={passenger.id} value={passenger.id}>
                      {passenger.name}
                    </option>
                  ))
                ) : (
                  <option value="" disabled>
                    {selectedTrip
                      ? "No available passengers for this trip"
                      : "Please select a trip first"}
                  </option>
                )}
              </select>
            </div>

            <div className="issue-grid-3">
              <div className="kcq-field">
                <label htmlFor="issue-pax-name" className="kcq-field-label issue-label-soft">Name</label>
                <input id="issue-pax-name" type="text" className="kcq-input" placeholder="—" value={passengerName || ''} readOnly />
              </div>
              <div className="kcq-field">
                <label htmlFor="issue-pax-email" className="kcq-field-label issue-label-soft">Email</label>
                <input id="issue-pax-email" type="text" className="kcq-input" placeholder="—" value={passengerEmail || ''} readOnly />
              </div>
              <div className="kcq-field">
                <label htmlFor="issue-pax-phone" className="kcq-field-label issue-label-soft">Phone</label>
                <input id="issue-pax-phone" type="text" className="kcq-input" placeholder="—" value={passengerPhone || ''} readOnly />
              </div>
            </div>

            <div className="issue-grid-2">
              <div className="kcq-field">
                <label htmlFor="issue-ticket-number" className="kcq-field-label">Ticket number</label>
                <div className="kcq-input-group">
                  <LuHash size={16} strokeWidth={1.75} aria-hidden="true" />
                  <input
                    id="issue-ticket-number"
                    type="text"
                    className="kcq-input"
                    value={ticketNumber}
                    readOnly
                  />
                </div>
              </div>
              <div className="kcq-field">
                <label htmlFor="issue-seat" className="kcq-field-label">Seat</label>
                <select
                  id="issue-seat"
                  className="form-select"
                  value={seatNumber}
                  onChange={(e) => setSeatNumber(e.target.value)}
                  disabled={!selectedTrip}
                >
                  <option value={ANYWHERE_SEAT}>Anywhere (auto-assign)</option>
                  {seatOptions.map(seat => (
                    <option key={seat} value={seat}>
                      Seat {seat}
                    </option>
                  ))}
                </select>
                {!selectedTrip && (
                  <p className="kcq-help">Select a trip to see available seats.</p>
                )}
                {selectedTrip && seatOptions.length === 0 && (
                  <p className="kcq-error">No available seats for this trip.</p>
                )}
              </div>
            </div>

            <fieldset className="issue-types">
              <legend className="kcq-field-label">Passenger type</legend>
              <div className="issue-type-grid">
                {PASSENGER_TYPES.map((type) => {
                  const selected = passengerType === type.value;
                  const amount = calculateAmount(type.value);
                  return (
                    <label key={type.value} className={`issue-type${selected ? ' is-selected' : ''}`}>
                      <input
                        type="radio"
                        name="issue-passenger-type"
                        className="issue-type-radio"
                        value={type.value}
                        checked={selected}
                        onChange={handlePassengerTypeChange}
                      />
                      <span className="issue-type-label">{type.label}</span>
                      <span className="issue-type-sub">{type.sub}</span>
                      <span className="issue-type-price">{amount ? peso(amount) : 'Free'}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="issue-form-foot">
              <div className="issue-live-price">
                <span className="issue-live-caption">Price · {selectedType.label} · {selectedType.discount}</span>
                <span className="issue-live-value" aria-live="polite">{peso(price)}</span>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleAddTicket}
              >
                <LuPlus size={16} strokeWidth={1.75} aria-hidden="true" />
                Add ticket
              </button>
            </div>
            {tickets.length > 0 && (
              <p className="kcq-help issue-replace-hint">Add more passengers on this trip, then check them out together.</p>
            )}
            {error && (
              <div className="kcq-alert tone-bad" role="alert">
                <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
          </form>
        </section>

        <section className="kcq-card issue-review" aria-labelledby="issue-review-title">
          <div className="kcq-card-head">
            <div className="kcq-card-head-text">
              <h2 id="issue-review-title" className="kcq-card-title">Review tickets</h2>
              <p className="kcq-card-sub">Check the details before checkout. Baggage weight is entered at checkout.</p>
            </div>
          </div>
          {tickets.length > 0 ? (
            <div className="kcq-table-wrap">
              <table className="kcq-table issue-review-table">
                <thead>
                  <tr>
                    <th scope="col">Passenger</th>
                    <th scope="col">Ticket</th>
                    <th scope="col">Seat</th>
                    <th scope="col">Type</th>
                    <th scope="col">Boarding</th>
                    <th scope="col">Baggage</th>
                    <th scope="col" className="kcq-num">Price</th>
                    <th scope="col"><span className="kcq-sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket, index) => {
                    const contact = [ticket.passenger.email, ticket.passenger.phone].filter(Boolean).join(' · ');
                    return (
                      <tr key={ticket.ticket_number}>
                        <td>
                          <div className="issue-cell-stack">
                            <span className="kcq-strong">{ticket.passenger.name}</span>
                            <span className="issue-cell-sub">{contact || 'No email or phone'}</span>
                            <span className="issue-cell-sub">
                              Bookings: {ticket.passenger.total_bookings} · Created by {ticket.passenger.created_by || 'N/A'}
                            </span>
                          </div>
                        </td>
                        <td>
                          <div className="issue-cell-stack">
                            <span className="kcq-strong kcq-tnum">{ticket.ticket_number}</span>
                            <span className="issue-cell-sub">
                              {ticket.trip ? `${ticket.trip.origin} → ${ticket.trip.destination}` : 'N/A'}
                            </span>
                          </div>
                        </td>
                        <td className="kcq-tnum">{ticket.auto_assign_seat ? 'Anywhere' : ticket.seat_number}</td>
                        <td>
                          <span className="kcq-badge kcq-badge-outline">{capitalize(ticket.age_group)}</span>
                        </td>
                        <td>
                          <StatusBadge status={ticket.boarding_status || 'NOT_BOARDED'} />
                        </td>
                        <td>
                          <span className="issue-bag">
                            <label className="kcq-switch">
                              <input
                                type="checkbox"
                                role="switch"
                                checked={ticket.baggage_ticket || false}
                                onChange={() => handleBaggageTicketChange(index)}
                                id={`baggageSwitch-${index}`}
                                aria-label={`Baggage ticket for ${ticket.passenger.name}`}
                              />
                              <span aria-hidden="true" />
                            </label>
                            <span className="issue-bag-text">{ticket.baggage_ticket ? 'Yes' : 'No'}</span>
                          </span>
                        </td>
                        <td className="kcq-num kcq-cell-strong">{peso(ticket.price)}</td>
                        <td className="issue-action-cell">
                          <button
                            type="button"
                            className="btn btn-ghost btn-icon btn-sm issue-remove"
                            aria-label={`Remove ticket ${ticket.ticket_number}`}
                            title="Remove ticket"
                            onClick={() => handleRemoveTicket(index)}
                          >
                            <LuTrash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={LuTicket}
              title="No ticket added yet"
              text="Pick a trip and a passenger above, then add the ticket to review it here."
            />
          )}
        </section>
      </div>

      <aside className="issue-aside" aria-label="Order summary">
        <section className="kcq-card" aria-labelledby="issue-summary-title">
          <div className="kcq-card-head">
            <h2 id="issue-summary-title" className="kcq-card-title">Selected trip</h2>
          </div>
          {selectedTrip ? (
            <div className="issue-summary">
              <div className="issue-summary-route">
                <span className="issue-summary-title">
                  {selectedTrip.origin} → {selectedTrip.destination}
                </span>
                <span className="issue-summary-when">{formatDateTime(selectedTrip.departure_time)}</span>
              </div>
              <dl className="issue-summary-dl">
                <dt>Arrival</dt>
                <dd>{formatTime(selectedTrip.arrival_time)}</dd>
                <dt>Duration</dt>
                <dd>{formatDuration(selectedTrip.departure_time, selectedTrip.arrival_time)}</dd>
                <dt>Trip ID</dt>
                <dd>#{selectedTrip.id}</dd>
                <dt>Boat</dt>
                <dd>{selectedTrip.ferry_boat?.slug || '—'}</dd>
                <dt>Seats</dt>
                <dd>{tripSeats} available</dd>
              </dl>
            </div>
          ) : (
            <EmptyState
              icon={LuShip}
              title="No trip selected"
              text="Pick a departure to start issuing tickets."
              className="issue-summary-empty"
            />
          )}
          <div className="issue-summary-foot">
            <div className="issue-summary-row">
              <span>Tickets</span>
              <span className="kcq-strong">{tickets.length}</span>
            </div>
            <div className="issue-summary-row">
              <span>Subtotal</span>
              <span className="issue-summary-total">{peso(calculateTotalAmount())}</span>
            </div>
            <button
              type="button"
              className="btn btn-primary issue-cta"
              onClick={handleProceedToCheckout}
              disabled={tickets.length === 0}
            >
              Proceed to checkout
              <LuArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
            {tickets.length === 0 && <p className="kcq-help issue-cta-hint">Add a ticket to continue.</p>}
          </div>
        </section>
      </aside>
    </div>
  );
}

export default IssueTicket;
