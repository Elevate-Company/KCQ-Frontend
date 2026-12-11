import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { LuArmchair, LuCheckCircle2, LuCircle, LuShip, LuAlertCircle } from 'react-icons/lu';
import '../../css/issueticket/selectrip.css';
import { API_BASE_URL, BASE_FARE } from '../../config';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { peso, formatDateTime } from '../../utils/format';

function TripSkeletons() {
  return (
    <div className="issue-trip-grid" aria-busy="true" aria-label="Loading trips">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="issue-trip is-skeleton">
          <Skeleton width="62%" height={14} />
          <Skeleton width="48%" />
          <Skeleton width="36%" height={10} />
          <span className="issue-trip-foot">
            <Skeleton width={130} />
            <Skeleton width={64} height={16} />
          </span>
        </div>
      ))}
    </div>
  );
}

function SelectTrip({ trips, onSelect, error, tripsLoading = false }) {
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [tripsWithAvailability, setTripsWithAvailability] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (trips && trips.length > 0) {
      loadAvailableSeats();
    }
  }, [trips]);

  const loadAvailableSeats = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('accessToken');
      const apiUrl = API_BASE_URL;

      const bookedSeatCounts = {};

      // Count held and sold seats across all routes on each sailing.
      for (const trip of trips) {
        try {
          const response = await axios.get(`${apiUrl}/api/trips/${trip.id}/booked-seats/`, {
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Token ${token}`,
            },
          });

          bookedSeatCounts[trip.id] = response.data.booked_seats.length;
        } catch (error) {
          console.error(`Error fetching booked seats for trip ${trip.id}:`, error);
          bookedSeatCounts[trip.id] = 0;
        }
      }

      const tripsWithCounts = trips.map(trip => {
        const actualAvailableSeats = Math.max(0, trip.available_seats - bookedSeatCounts[trip.id]);

        return {
          ...trip,
          actualAvailableSeats
        };
      });

      setTripsWithAvailability(tripsWithCounts);
      setLoading(false);
    } catch (error) {
      console.error('Error loading trip availability:', error);
      // If error, just use the original trips
      setTripsWithAvailability(trips.map(trip => ({
        ...trip,
        passengerCount: 0,
        actualAvailableSeats: trip.available_seats
      })));
      setLoading(false);
    }
  };

  if (error) {
    return (
      <div className="kcq-alert tone-bad" role="alert">
        <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
        <span>{error}</span>
      </div>
    );
  }

  if (tripsLoading || (trips && trips.length > 0 && loading)) {
    return <TripSkeletons />;
  }

  if (!trips || trips.length === 0) {
    return (
      <EmptyState
        icon={LuShip}
        title="No upcoming trips"
        text="New departures appear here once they're added in Manage Trips."
      />
    );
  }

  const handleSelect = (trip) => {
    setSelectedTripId(trip.id);
    onSelect(trip);
    localStorage.setItem('selectedTrip', JSON.stringify(trip));
  };

  // Filter out trips with no available seats
  const availableTrips = tripsWithAvailability.filter(trip => trip.actualAvailableSeats > 0);

  if (availableTrips.length === 0) {
    return (
      <EmptyState
        icon={LuShip}
        title="No trips with available seats"
        text="Every upcoming departure is fully booked."
      />
    );
  }

  return (
    <div className="issue-trip-grid" role="radiogroup" aria-label="Trips">
      {availableTrips.map((trip) => {
        const selected = selectedTripId === trip.id;
        const StateIcon = selected ? LuCheckCircle2 : LuCircle;

        return (
          <label key={trip.id} className={`issue-trip${selected ? ' is-selected' : ''}`}>
            <input
              type="radio"
              name="issue-trip"
              className="issue-trip-radio"
              checked={selected}
              onChange={() => handleSelect(trip)}
            />
            <span className="issue-trip-top">
              <span className="issue-trip-text">
                <span className="issue-trip-route">
                  {trip.origin} <span aria-hidden="true">→</span>
                  <span className="kcq-sr-only"> to </span> {trip.destination}
                </span>
                <span className="issue-trip-when">{formatDateTime(trip.departure_time)}</span>
              </span>
              <StateIcon size={20} strokeWidth={1.75} className="issue-trip-check" aria-hidden="true" />
            </span>
            <span className="issue-trip-meta">
              <span>Trip #{trip.id}</span>
              {trip.ferry_boat?.slug && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{trip.ferry_boat.slug}</span>
                </>
              )}
            </span>
            <span className="issue-trip-foot">
              <span className="issue-trip-seats">
                <LuArmchair size={16} strokeWidth={1.75} aria-hidden="true" />
                {trip.actualAvailableSeats} seats available
              </span>
              <span className="issue-trip-price">{peso(BASE_FARE)}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

export default SelectTrip;
