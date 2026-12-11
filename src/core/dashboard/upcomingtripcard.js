import React, { useState, useEffect } from 'react';
import '../../css/dashboard/upcomingtripcard.css';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { LuShip, LuAlertCircle } from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import EmptyState from '../../components/ui/EmptyState';
import { SkeletonRows } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../utils/format';

function UpcomingTripCard() {
  const [trips, setTrips] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchTrips = async () => {
      const token = localStorage.getItem('accessToken');
      console.log('Token:', token);
      try {
        const response = await axios.get(`${API_BASE_URL}/api/trips/`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        });

        const data = response.data;
        console.log('Response data:', data);

        const filteredTrips = data.filter((trip) => {
          const departureDate = new Date(trip.departure_time);
          return departureDate > new Date();
        });

        setTrips(filteredTrips);
      } catch (error) {
        console.error('Error fetching trips:', error);
        setError('Failed to fetch trips');
      }
      setLoading(false);
    };

    fetchTrips();
  }, []);

  const handleViewDetails = (id) => {
    navigate(`/trip-details/${id}`);
  };

  // Display order only: soonest departure first.
  const sortedTrips = [...trips].sort(
    (a, b) => new Date(a.departure_time) - new Date(b.departure_time)
  );
  const isEmpty = !loading && !error && trips.length === 0;

  return (
    <section className="kcq-card" aria-labelledby="dash-trips-title">
      <div className="kcq-card-head">
        <div className="kcq-card-head-text">
          <h3 className="kcq-card-title" id="dash-trips-title">Upcoming trips</h3>
          <p className="kcq-card-sub">Scheduled departures, soonest first</p>
        </div>
      </div>

      {error && (
        <div className="dash-trips-alert">
          <div className="kcq-alert tone-bad" role="alert">
            <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{error}</span>
          </div>
        </div>
      )}

      {!error && (
        <div className="kcq-table-wrap">
          <table className="kcq-table dash-trips-table">
            <thead>
              <tr>
                <th scope="col">From</th>
                <th scope="col">Destination</th>
                <th scope="col">Departure</th>
                <th scope="col">Boat</th>
                <th scope="col" className="dash-trips-action">
                  <span className="kcq-sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={5} cols={5} />
              ) : (
                sortedTrips.map((trip) => (
                  <tr key={trip.id}>
                    <td className="kcq-cell-strong">{trip.origin}</td>
                    <td>{trip.destination}</td>
                    <td className="kcq-tnum">{formatDateTime(trip.departure_time)}</td>
                    <td>{trip.ferry_boat.slug}</td>
                    <td className="dash-trips-action">
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => handleViewDetails(trip.id)}
                      >
                        View details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {isEmpty && (
        <EmptyState
          icon={LuShip}
          title="No upcoming trips"
          text="New trips appear here once they’re added in Manage Trips."
        />
      )}
    </section>
  );
}

export default UpcomingTripCard;
