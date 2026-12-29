import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { LuPlus, LuArrowRight, LuShip, LuAlertCircle, LuCheckCircle2, LuLoader2 } from 'react-icons/lu';
import '../../css/managetrip/addtrip.css';
import { API_BASE_URL } from '../../config';
import { formatDuration, manilaInputToISO } from '../../utils/format';
import { apiErrorMessage } from '../../utils/apiError';

const ICON = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };

function AddTrip() {
  const [boat, setBoat] = useState('');
  const [boats, setBoats] = useState([]);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [departure, setDeparture] = useState('');
  const [arrival, setArrival] = useState('');
  const [availableSeats, setAvailableSeats] = useState('');
  const [createdBy, setCreatedBy] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  
  const navigate = useNavigate();

  useEffect(() => {
    const fetchBoats = async () => {
      try {
        const token = localStorage.getItem('accessToken');
        const response = await axios.get(`${API_BASE_URL}/api/ferry-boats/`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        });
        setBoats(response.data);
      } catch (error) {
        console.error('Error fetching boats:', error);
        setError('Failed to fetch boats. Please try again.');
      }
    };

    const usernameID = localStorage.getItem('username');
    setCreatedBy(usernameID);

    fetchBoats();
  }, []);

  const validateForm = () => {
    if (!boat) return 'Please select a boat';
    if (!origin) return 'Origin is required';
    if (!destination) return 'Destination is required';
    if (!departure) return 'Departure time is required';
    if (!arrival) return 'Arrival time is required';
    if (!availableSeats) return 'Available seats is required';
    
    const departureDate = new Date(departure);
    const arrivalDate = new Date(arrival);
    
    if (arrivalDate <= departureDate) {
      return 'Arrival time must be after departure time';
    }
    if (new Date(manilaInputToISO(departure)) <= new Date()) {
      return 'Departure time must be in the future';
    }
    
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    
    setLoading(true);
    setError('');
    
    try {
      const token = localStorage.getItem('accessToken');

      // Convert to Manila time (UTC+8) before sending to API
      // Typed values are Philippine time; send them as-is with +08:00.
      const formatDateForAPI = manilaInputToISO;
      
      const response = await axios.post(
        `${API_BASE_URL}/api/trips/`,
        {
          ferry_boat: { slug: boat },
          origin,
          destination,
          departure_time: formatDateForAPI(departure),
          arrival_time: formatDateForAPI(arrival),
          available_seats: parseInt(availableSeats, 10),
          created_by: createdBy,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        }
      );
      console.log('Trip created:', response.data);
      setSuccess(true);
      setTimeout(() => {
        navigate('/manage-trips');
      }, 1500);
    } catch (error) {
      console.error('Error creating trip:', error);
      setError(apiErrorMessage(error, 'Failed to create trip. Please check your inputs and try again.'));
    } finally {
      setLoading(false);
    }
  };

  // Display-only duration (validateForm still decides on submit).
  const hasTimes = Boolean(departure && arrival);
  const timesOk = hasTimes && new Date(arrival) > new Date(departure);

  return (
    <form className="addtrip" onSubmit={handleSubmit}>
      {error && (
        <div className="kcq-alert tone-bad" role="alert">
          <LuAlertCircle {...ICON} />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="kcq-alert tone-ok" role="status">
          <LuCheckCircle2 {...ICON} />
          <span>Trip created successfully! Redirecting to trips list...</span>
        </div>
      )}

      <section className="kcq-card kcq-card-pad addtrip-section" aria-labelledby="addtrip-route-title">
        <div className="addtrip-section-head">
          <h2 id="addtrip-route-title" className="kcq-card-title">Route</h2>
          <p className="kcq-card-sub">Where the trip leaves from and where it arrives.</p>
        </div>
        <div className="addtrip-grid is-2">
          <div className="kcq-field">
            <label className="kcq-field-label" htmlFor="formOrigin">
              Origin <span className="addtrip-req" aria-hidden="true">*</span>
            </label>
            <input
              id="formOrigin"
              type="text"
              className="kcq-input"
              placeholder="Enter origin"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              required
            />
          </div>
          <div className="kcq-field">
            <label className="kcq-field-label" htmlFor="formDestination">
              Destination <span className="addtrip-req" aria-hidden="true">*</span>
            </label>
            <input
              id="formDestination"
              type="text"
              className="kcq-input"
              placeholder="Enter destination"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="addtrip-preview">
          <LuShip className="addtrip-preview-icon" size={18} strokeWidth={1.75} aria-hidden="true" />
          <span className="addtrip-preview-label">Preview</span>
          <span className="addtrip-preview-route">
            <span className="kcq-sr-only">From </span>
            {origin || 'Origin'}
            <LuArrowRight className="addtrip-preview-arrow" size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="kcq-sr-only"> to </span>
            {destination || 'Destination'}
          </span>
        </div>
      </section>

      <section className="kcq-card kcq-card-pad addtrip-section" aria-labelledby="addtrip-schedule-title">
        <div className="addtrip-section-head">
          <h2 id="addtrip-schedule-title" className="kcq-card-title">Schedule</h2>
          <p className="kcq-card-sub">Times are in Philippine time (UTC+8).</p>
        </div>
        <div className="addtrip-grid is-schedule">
          <div className="kcq-field">
            <label className="kcq-field-label" htmlFor="formDeparture">
              Departure time <span className="addtrip-req" aria-hidden="true">*</span>
            </label>
            <input
              id="formDeparture"
              type="datetime-local"
              className="kcq-input"
              value={departure}
              onChange={(e) => setDeparture(e.target.value)}
              required
            />
          </div>
          <div className="kcq-field">
            <label className="kcq-field-label" htmlFor="formArrival">
              Arrival time <span className="addtrip-req" aria-hidden="true">*</span>
            </label>
            <input
              id="formArrival"
              type="datetime-local"
              className="kcq-input"
              value={arrival}
              onChange={(e) => setArrival(e.target.value)}
              required
            />
          </div>
          <div className={`addtrip-duration${hasTimes && !timesOk ? ' is-error' : ''}`} aria-live="polite">
            <span className="addtrip-duration-label">Duration</span>
            {hasTimes && !timesOk ? (
              <span className="addtrip-duration-error">Check times</span>
            ) : (
              <span className="addtrip-duration-value">
                {timesOk ? formatDuration(new Date(departure), new Date(arrival)) : '—'}
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="kcq-card kcq-card-pad addtrip-section" aria-labelledby="addtrip-boat-title">
        <div className="addtrip-section-head">
          <h2 id="addtrip-boat-title" className="kcq-card-title">Boat</h2>
          <p className="kcq-card-sub">Vessel and seats open for sale.</p>
        </div>
        <div className="addtrip-grid is-3">
          <div className="kcq-field">
            <label className="kcq-field-label" htmlFor="formBoat">
              Boat <span className="addtrip-req" aria-hidden="true">*</span>
            </label>
            <select
              id="formBoat"
              className="form-select"
              value={boat}
              onChange={(e) => setBoat(e.target.value)}
              required
            >
              <option value="">Select Boat</option>
              {boats.map((boat) => (
                <option key={boat.id} value={boat.slug}>{boat.name}</option>
              ))}
            </select>
          </div>
          <div className="kcq-field">
            <label className="kcq-field-label" htmlFor="formAvailableSeats">
              Available seats <span className="addtrip-req" aria-hidden="true">*</span>
            </label>
            <input
              id="formAvailableSeats"
              type="number"
              className="kcq-input kcq-tnum"
              placeholder="Enter available seats"
              value={availableSeats}
              onChange={(e) => setAvailableSeats(e.target.value)}
              min="1"
              required
            />
          </div>
          <div className="kcq-field">
            <label className="kcq-field-label addtrip-label-soft" htmlFor="formCreatedBy">
              Created by
            </label>
            <input
              id="formCreatedBy"
              type="text"
              className="kcq-input"
              value={createdBy}
              readOnly
              disabled
            />
          </div>
        </div>
      </section>

      <div className="addtrip-actions">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => navigate('/manage-trips')}
          disabled={loading}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={loading}
        >
          {loading ? (
            <>
              <LuLoader2 className="kcq-spinner" {...ICON} />
              Creating...
            </>
          ) : (
            <>
              <LuPlus {...ICON} />
              Create trip
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export default AddTrip;