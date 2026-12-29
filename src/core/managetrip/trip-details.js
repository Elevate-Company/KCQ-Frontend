import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Modal } from 'react-bootstrap';
import axios from 'axios';
import {
  LuArrowLeft,
  LuArrowRight,
  LuCalendarClock,
  LuLock,
  LuAnchor,
  LuMapPin,
  LuShip,
  LuUsers,
  LuEye,
  LuClock,
  LuAlertCircle,
  LuCheckCircle2,
  LuLoader2,
} from 'react-icons/lu';
import '../../css/managetrip/tripdetails.css';
import { API_BASE_URL } from '../../config';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton, SkeletonRows } from '../../components/ui/Skeleton';
import { formatDate, formatTime, formatDateTime, formatDuration, manilaInputToISO } from '../../utils/format';
import { apiErrorMessage } from '../../utils/apiError';

const ICON = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };

// The schedule inputs hold Manila wall-clock time ("YYYY-MM-DDTHH:mm", see
// formatDateTimeForInput). Read them as +08:00 so the preview shows exactly what was typed.
const fromManilaInput = (value) => {
  if (!value) return null;
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  const date = new Date(`${withSeconds}+08:00`);
  return Number.isNaN(date.getTime()) ? null : date;
};

function RouteText({ origin, destination }) {
  return (
    <>
      {origin}
      <LuArrowRight className="tripd-route-arrow" strokeWidth={1.75} aria-hidden="true" />
      <span className="kcq-sr-only">to</span>
      {destination}
    </>
  );
}

// Placeholder while the trip loads (replaces the old "Trip not found" flash).
function TripDetailsSkeleton() {
  return (
    <>
      <div className="tripd-head" aria-busy="true">
        <div className="tripd-head-text">
          <Skeleton width={280} height={24} />
          <Skeleton width={160} />
        </div>
      </div>
      <div className="tripd-grid">
        {[0, 1].map((i) => (
          <section key={i} className="kcq-card kcq-card-pad tripd-card" aria-busy="true">
            <Skeleton width={90} height={16} />
            <Skeleton width="100%" height={84} />
            <Skeleton width="60%" />
          </section>
        ))}
      </div>
      <section className="kcq-card" aria-busy="true">
        <div className="kcq-card-head">
          <Skeleton width={110} height={16} />
        </div>
        <table className="kcq-table">
          <tbody>
            <SkeletonRows rows={3} cols={6} />
          </tbody>
        </table>
      </section>
    </>
  );
}

function TripDetails() {
  const { id } = useParams();
  const [trip, setTrip] = useState(null);
  const [passengers, setPassengers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [departureTime, setDepartureTime] = useState('');
  const [arrivalTime, setArrivalTime] = useState('');
  const [updateLoading, setUpdateLoading] = useState(false);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchTripDetails = async () => {
      const token = localStorage.getItem('accessToken');
      try {
        const response = await axios.get(`${API_BASE_URL}/api/trips/${id}/`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        });
        setTrip(response.data);
        
        // Fetch tickets for this trip to get passenger information
        try {
          // Try the by-trip endpoint first
          try {
            const ticketsResponse = await axios.get(`${API_BASE_URL}/api/tickets/by-trip/${id}/`, {
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Token ${token}`,
              },
            });
            
            // Process ticket data to get passenger information
            const ticketsWithPassengers = await Promise.all(
              ticketsResponse.data.map(async (ticket) => {
                // If passenger is already included, use it
                if (ticket.passenger && typeof ticket.passenger === 'object') {
                  return { ...ticket };
                }
                
                // If only passenger ID is available, fetch passenger details
                if (ticket.passenger && typeof ticket.passenger === 'number') {
                  try {
                    const passengerResponse = await axios.get(
                      `${API_BASE_URL}/api/passengers/${ticket.passenger}/`,
                      {
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Token ${token}`,
                        },
                      }
                    );
                    return { ...ticket, passenger: passengerResponse.data };
                  } catch (err) {
                    console.error(`Error fetching passenger ${ticket.passenger}:`, err);
                    return { ...ticket, passenger: { id: ticket.passenger, name: 'Unknown' } };
                  }
                }
                
                return ticket;
              })
            );
            
            setPassengers(ticketsWithPassengers);
          } catch (byTripError) {
            // If the by-trip endpoint fails, fall back to fetching all tickets and filtering
            console.warn('By-trip endpoint failed, fetching all tickets as fallback:', byTripError);
            
            // Fetch all tickets and filter by trip ID
            const allTicketsResponse = await axios.get(`${API_BASE_URL}/api/tickets/`, {
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Token ${token}`,
              },
            });
            
            // Filter tickets for this trip
            const tripTickets = allTicketsResponse.data.filter(ticket => {
              return (ticket.trip === parseInt(id) || 
                      (ticket.trip && ticket.trip.id === parseInt(id)));
            });
            
            // Process ticket data to get passenger information
            const ticketsWithPassengers = await Promise.all(
              tripTickets.map(async (ticket) => {
                // If passenger is already included, use it
                if (ticket.passenger && typeof ticket.passenger === 'object') {
                  return { ...ticket };
                }
                
                // If only passenger ID is available, fetch passenger details
                if (ticket.passenger && typeof ticket.passenger === 'number') {
                  try {
                    const passengerResponse = await axios.get(
                      `${API_BASE_URL}/api/passengers/${ticket.passenger}/`,
                      {
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Token ${token}`,
                        },
                      }
                    );
                    return { ...ticket, passenger: passengerResponse.data };
                  } catch (err) {
                    console.error(`Error fetching passenger ${ticket.passenger}:`, err);
                    return { ...ticket, passenger: { id: ticket.passenger, name: 'Unknown' } };
                  }
                }
                
                return ticket;
              })
            );
            
            setPassengers(ticketsWithPassengers);
          }
        } catch (err) {
          console.error('Error fetching tickets for trip:', err);
          setPassengers([]);
        }
        
        setLoading(false);
      } catch (error) {
        console.error('Error fetching trip details:', error);
        setError('Failed to fetch trip details');
        setLoading(false);
      }
    };

    fetchTripDetails();
  }, [id]);

  const formatDateTimeForInput = (dateString) => {
    if (!dateString) return '';
    
    // Create a date object with the given string
    const date = new Date(dateString);
    
    // Convert to Manila time (UTC+8)
    const manilaDate = new Date(date.getTime() + (date.getTimezoneOffset() * 60000) + (8 * 60 * 60 * 1000));
    
    // Format to YYYY-MM-DDThh:mm (required format for datetime-local inputs)
    const year = manilaDate.getFullYear();
    const month = String(manilaDate.getMonth() + 1).padStart(2, '0');
    const day = String(manilaDate.getDate()).padStart(2, '0');
    const hours = String(manilaDate.getHours()).padStart(2, '0');
    const minutes = String(manilaDate.getMinutes()).padStart(2, '0');
    
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  };

  const handleOpenScheduleModal = () => {
    if (trip) {
      // Check if trip is completed or ongoing
      const currentDate = new Date();
      const departureDateTime = new Date(trip.departure_time);
      const arrivalDateTime = trip.arrival_time ? new Date(trip.arrival_time) : null;
      
      // Don't allow editing if trip is completed or ongoing
      if ((arrivalDateTime && currentDate > arrivalDateTime) || // completed
          (currentDate > departureDateTime)) { // ongoing
        return;
      }
      
      setDepartureTime(formatDateTimeForInput(trip.departure_time));
      setArrivalTime(formatDateTimeForInput(trip.arrival_time));
      setShowScheduleModal(true);
      setUpdateError('');
      setUpdateSuccess(false);
    }
  };

  const handleCloseScheduleModal = () => {
    setShowScheduleModal(false);
    setUpdateError('');
  };

  const validateScheduleForm = () => {
    if (!departureTime) return 'Departure time is required';
    if (!arrivalTime) return 'Arrival time is required';
    
    const departureDate = new Date(departureTime);
    const arrivalDate = new Date(arrivalTime);
    
    if (arrivalDate <= departureDate) {
      return 'Arrival time must be after departure time';
    }
    // Only a new departure time has to be in the future: a trip that already left can still get a new arrival.
    const newDeparture = new Date(manilaInputToISO(departureTime));
    if (newDeparture.getTime() !== new Date(trip.departure_time).getTime() && newDeparture <= new Date()) {
      return 'Departure time must be in the future';
    }
    
    return null;
  };

  const handleUpdateSchedule = async () => {
    const validationError = validateScheduleForm();
    if (validationError) {
      setUpdateError(validationError);
      return;
    }
    
    setUpdateLoading(true);
    setUpdateError('');
    
    try {
      const token = localStorage.getItem('accessToken');
      
      // Convert local datetimes to Manila timezone (UTC+8) for the API
      // Typed values are Philippine time; send them as-is with +08:00.
      const formatDateForAPI = manilaInputToISO;
      
      // We need to keep the rest of the trip data unchanged
      const updatedTripData = {
        ...trip,
        departure_time: formatDateForAPI(departureTime),
        arrival_time: formatDateForAPI(arrivalTime)
      };
      
      const response = await axios.put(
        `${API_BASE_URL}/api/trips/${id}/`,
        updatedTripData,
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        }
      );
      
      console.log('Trip schedule updated:', response.data);
      setTrip(response.data);
      setUpdateSuccess(true);
      
      // Dispatch a custom event for the notification system
      const tripUpdateEvent = new CustomEvent('tripScheduleUpdated', {
        detail: {
          trip: {
            ...response.data,
            // Ensure these properties are always included
            id: response.data.id,
            origin: response.data.origin || trip.origin || 'Origin',
            destination: response.data.destination || trip.destination || 'Destination'
          },
          previousDeparture: trip.departure_time,
          previousArrival: trip.arrival_time,
          newDeparture: formatDateForAPI(departureTime),
          newArrival: formatDateForAPI(arrivalTime)
        }
      });
      window.dispatchEvent(tripUpdateEvent);
      
      // Close the modal after a short delay
      setTimeout(() => {
        setShowScheduleModal(false);
        // Wait a bit more before resetting success state to avoid flashing
        setTimeout(() => {
          setUpdateSuccess(false);
        }, 200);
      }, 1500);
    } catch (error) {
      console.error('Error updating trip schedule:', error);
      setUpdateError(apiErrorMessage(error, 'Failed to update schedule. Please check your inputs and try again.'));
    } finally {
      setUpdateLoading(false);
    }
  };

  const getTripStatusBadge = (tripData) => {
    if (!tripData) return null;

    const currentDate = new Date();
    const departureDateTime = new Date(tripData.departure_time);
    const arrivalDateTime = tripData.arrival_time ? new Date(tripData.arrival_time) : null;

    let status = 'scheduled';

    if (tripData.status === 'cancelled') {
      status = 'cancelled';
    } else if (arrivalDateTime && currentDate > arrivalDateTime) {
      status = 'completed';
    } else if (currentDate > departureDateTime) {
      status = 'ongoing';
    } else {
      status = 'upcoming';
    }

    // Upcoming = primary · Ongoing = warning (pulsing) · Completed = success · Cancelled = danger
    return <StatusBadge status={status} size="lg" />;
  };

  const getBoardingStatusBadge = (status) => {
    // Same mapping as before: anything other than BOARDED / CANCELLED shows "Not boarded".
    let value = 'NOT_BOARDED';

    if (status === 'BOARDED') {
      value = 'BOARDED';
    } else if (status === 'CANCELLED') {
      value = 'CANCELLED';
    }

    return <StatusBadge status={value} />;
  };

  // Copy for the locked-schedule note, worded by the trip's actual status.
  const getTripStatusText = (tripData) => {
    if (!tripData) return '';

    const currentDate = new Date();
    const departureDateTime = new Date(tripData.departure_time);
    const arrivalDateTime = tripData.arrival_time ? new Date(tripData.arrival_time) : null;

    if (tripData.status === 'cancelled') {
      return 'Schedule is locked: this trip is cancelled.';
    } else if (arrivalDateTime && currentDate > arrivalDateTime) {
      return 'Schedule is locked: this trip is completed.';
    } else if (currentDate > departureDateTime) {
      return 'Schedule is locked: this trip is ongoing.';
    }

    return '';
  };

  const isTripEditable = (tripData) => {
    if (!tripData) return false;
    
    const currentDate = new Date();
    const departureDateTime = new Date(tripData.departure_time);
    const arrivalDateTime = tripData.arrival_time ? new Date(tripData.arrival_time) : null;

    // Allow editing only if the trip is upcoming (not ongoing or completed)
    if (tripData.status === 'cancelled' || 
        (arrivalDateTime && currentDate > arrivalDateTime) || // completed
        (currentDate > departureDateTime)) { // ongoing
      return false;
    }
    
    return true; // upcoming
  };

  if (error) {
    return (
      <div className="kcq-alert tone-bad" role="alert">
        <LuAlertCircle {...ICON} />
        <span>{error}</span>
      </div>
    );
  }

  if (!trip && loading) {
    return <TripDetailsSkeleton />;
  }

  if (!trip) {
    return (
      <div className="kcq-alert tone-warn" role="alert">
        <LuAlertCircle {...ICON} />
        <span>Trip not found</span>
      </div>
    );
  }

  const editable = isTripEditable(trip);
  const boatType = typeof trip.ferry_boat === 'object'
    ? trip.ferry_boat.name || trip.ferry_boat.slug
    : trip.ferry_boat || 'N/A';

  // Edit-schedule preview (display only; Save still runs validateScheduleForm).
  const previewDeparture = fromManilaInput(departureTime);
  const previewArrival = fromManilaInput(arrivalTime);
  const previewOk = new Date(arrivalTime) > new Date(departureTime);

  return (
    <>
      <div className="tripd-head">
        <div className="tripd-head-text">
          <div className="tripd-title-row">
            <h2 className="tripd-route">
              <RouteText origin={trip.origin} destination={trip.destination} />
            </h2>
            {getTripStatusBadge(trip)}
          </div>
          <p className="tripd-meta">
            <span className="kcq-tnum">Trip #{trip.id}</span> · {boatType}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => navigate('/manage-trips')}
        >
          <LuArrowLeft {...ICON} />
          All trips
        </button>
      </div>

      <div className="tripd-grid">
        <section className="kcq-card kcq-card-pad tripd-card" aria-labelledby="tripd-schedule-title">
          <div className="tripd-card-head">
            <h3 id="tripd-schedule-title" className="kcq-card-title">Schedule</h3>
            {editable && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={handleOpenScheduleModal}
              >
                <LuCalendarClock size={14} strokeWidth={1.75} aria-hidden="true" />
                Edit schedule
              </button>
            )}
          </div>

          <div className="tripd-timeline">
            <div className="tripd-tile">
              <span className="tripd-tile-label">
                <LuAnchor size={14} strokeWidth={1.75} aria-hidden="true" />
                Departure
              </span>
              <span className="tripd-tile-time">{formatTime(trip.departure_time)}</span>
              <span className="tripd-tile-date">{formatDate(trip.departure_time)}</span>
            </div>

            <div className="tripd-duration">
              <span className="tripd-duration-label">Duration</span>
              <span className="tripd-duration-line" aria-hidden="true">
                <span />
                <LuShip size={16} strokeWidth={1.75} />
                <span />
              </span>
              <span className="tripd-duration-value">
                {trip.arrival_time ? formatDuration(trip.departure_time, trip.arrival_time) : 'Not specified'}
              </span>
            </div>

            <div className="tripd-tile">
              <span className="tripd-tile-label">
                <LuMapPin size={14} strokeWidth={1.75} aria-hidden="true" />
                Arrival
              </span>
              <span className="tripd-tile-time">{trip.arrival_time ? formatTime(trip.arrival_time) : '—'}</span>
              <span className="tripd-tile-date">{trip.arrival_time ? formatDate(trip.arrival_time) : 'Not specified'}</span>
            </div>
          </div>

          {!editable && (
            <div role="note" className="tripd-locked">
              <LuLock {...ICON} />
              <span>{getTripStatusText(trip)}</span>
            </div>
          )}
        </section>

        <section className="kcq-card kcq-card-pad tripd-card" aria-labelledby="tripd-boat-title">
          <div className="tripd-card-head">
            <h3 id="tripd-boat-title" className="kcq-card-title">Boat</h3>
          </div>
          <dl className="tripd-facts">
            <div>
              <dt>Boat type</dt>
              <dd>{boatType}</dd>
            </div>
            <div>
              <dt>Available seats</dt>
              <dd className="kcq-tnum">{trip.available_seats || 'N/A'}</dd>
            </div>
            <div>
              <dt>Created by</dt>
              <dd>{trip.created_by || 'N/A'}</dd>
            </div>
            <div>
              <dt>Created on</dt>
              <dd className="kcq-tnum">{formatDateTime(trip.created_at)}</dd>
            </div>
          </dl>
        </section>
      </div>

      {trip.notes && (
        <section className="kcq-card kcq-card-pad tripd-card" aria-labelledby="tripd-notes-title">
          <h3 id="tripd-notes-title" className="kcq-card-title">Notes</h3>
          <p className="tripd-notes">{trip.notes}</p>
        </section>
      )}

      {/* Passenger List Section */}
      <section className="kcq-card" aria-labelledby="tripd-pax-title" aria-busy={loading}>
        <div className="kcq-card-head">
          <div className="tripd-pax-title">
            <h3 id="tripd-pax-title" className="kcq-card-title">Passengers</h3>
            {!loading && (
              <span className="kcq-badge tone-neu kcq-tnum">
                {passengers.length}
                <span className="kcq-sr-only"> passengers</span>
              </span>
            )}
          </div>
        </div>

        <div className="kcq-table-wrap">
          <table className="kcq-table tripd-pax-table">
            <thead>
              <tr>
                <th scope="col">Ticket #</th>
                <th scope="col">Passenger</th>
                <th scope="col">Seat</th>
                <th scope="col">Type</th>
                <th scope="col">Boarding status</th>
                <th scope="col"><span className="kcq-sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <SkeletonRows rows={3} cols={6} />
              ) : (
                passengers.map((ticket) => (
                  <tr key={ticket.id}>
                    <td className="kcq-tnum">{ticket.ticket_number}</td>
                    <td className="kcq-cell-strong">
                      {ticket.passenger?.name || 'Unknown'}
                    </td>
                    <td className="kcq-tnum">{ticket.seat_number || 'N/A'}</td>
                    <td>
                      <span className="kcq-badge kcq-badge-outline tripd-type">
                        {ticket.age_group || 'Regular'}
                      </span>
                    </td>
                    <td>{getBoardingStatusBadge(ticket.boarding_status)}</td>
                    <td className="tripd-pax-action">
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon btn-sm"
                        onClick={() => navigate(`/passenger-info/${ticket.passenger?.id}`)}
                        title="View passenger"
                        aria-label={`View passenger ${ticket.passenger?.name || ''}`.trim()}
                      >
                        <LuEye {...ICON} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {!loading && passengers.length === 0 && (
          <EmptyState
            icon={LuUsers}
            title="No passengers on this trip yet"
            text="Tickets issued for this trip will list their passengers here."
          />
        )}
      </section>

      {/* Edit Schedule Modal */}
      <Modal
        show={showScheduleModal}
        onHide={handleCloseScheduleModal}
        centered
        className="tripd-modal"
        aria-labelledby="tripd-edit-title"
      >
        <Modal.Header closeButton>
          <div className="tripd-modal-head">
            <Modal.Title as="h2" id="tripd-edit-title">Edit trip schedule</Modal.Title>
            <p className="tripd-modal-sub">
              <RouteText origin={trip.origin} destination={trip.destination} /> · Trip #{trip.id}
            </p>
          </div>
        </Modal.Header>
        <Modal.Body>
          <div className="tripd-modal-body">
            {updateError && (
              <div className="kcq-alert tone-bad" role="alert">
                <LuAlertCircle {...ICON} />
                <span>{updateError}</span>
              </div>
            )}

            {updateSuccess && (
              <div className="kcq-alert tone-ok" role="status">
                <LuCheckCircle2 {...ICON} />
                <span>Schedule updated successfully!</span>
              </div>
            )}

            <div className="tripd-form-grid">
              <div className="kcq-field">
                <label className="kcq-field-label" htmlFor="formDeparture">
                  Departure time <span className="tripd-req" aria-hidden="true">*</span>
                </label>
                <input
                  id="formDeparture"
                  type="datetime-local"
                  className="kcq-input"
                  value={departureTime}
                  onChange={(e) => setDepartureTime(e.target.value)}
                  required
                  aria-describedby="formDepartureHelp"
                />
                <p id="formDepartureHelp" className="kcq-help">
                  When the trip will depart from the origin.
                </p>
              </div>

              <div className="kcq-field">
                <label className="kcq-field-label" htmlFor="formArrival">
                  Arrival time <span className="tripd-req" aria-hidden="true">*</span>
                </label>
                <input
                  id="formArrival"
                  type="datetime-local"
                  className="kcq-input"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  required
                  aria-describedby="formArrivalHelp"
                />
                <p id="formArrivalHelp" className="kcq-help">
                  Estimated time of arrival at the destination.
                </p>
              </div>
            </div>

            {/* Duration preview */}
            {departureTime && arrivalTime && (
              <div className={`tripd-preview${previewOk ? '' : ' is-error'}`} aria-live="polite">
                <span className="tripd-preview-icon" aria-hidden="true">
                  <LuClock size={18} strokeWidth={1.75} />
                </span>
                <div className="tripd-preview-text">
                  <span className="tripd-preview-label">Duration preview</span>
                  {previewOk ? (
                    <span className="tripd-preview-range">
                      {formatDateTime(previewDeparture)} → {formatDateTime(previewArrival)}
                    </span>
                  ) : (
                    <span className="tripd-preview-error">Arrival must be after departure.</span>
                  )}
                </div>
                <span className="tripd-preview-value">
                  {previewOk ? formatDuration(previewDeparture, previewArrival) : '—'}
                </span>
              </div>
            )}
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleCloseScheduleModal}
            disabled={updateLoading}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleUpdateSchedule}
            disabled={updateLoading}
          >
            {updateLoading ? (
              <>
                <LuLoader2 className="kcq-spinner" {...ICON} />
                Updating...
              </>
            ) : (
              'Save changes'
            )}
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

export default TripDetails;