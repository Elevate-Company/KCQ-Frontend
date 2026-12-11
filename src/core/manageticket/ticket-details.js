import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import QRCode from 'qrcode.react';
import {
  LuAlertCircle,
  LuArmchair,
  LuArrowLeft,
  LuArrowRight,
  LuCalendar,
  LuClock,
  LuMapPin,
  LuPrinter,
} from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import StatusBadge from '../../components/ui/StatusBadge';
import { Skeleton } from '../../components/ui/Skeleton';
import { peso, formatDate, formatTime, formatDateTime, formatDuration } from '../../utils/format';
import '../../css/manageticket/ticket-details.css';

const ICON = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };

// "adult" → "Adult"
const capitalize = (value) => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

function DetailsSkeleton() {
  return (
    <>
      <section className="kcq-card tkd-summary" aria-busy="true" aria-label="Loading ticket">
        <Skeleton width={142} height={160} className="tkd-skel-qr" />
        <div className="tkd-summary-body">
          <Skeleton width={220} height={20} />
          <Skeleton width="45%" />
          <Skeleton width="35%" />
        </div>
      </section>
      <div className="tkd-grid" aria-hidden="true">
        {['tkd-card-ticket', '', ''].map((extra, i) => (
          <section key={i} className={`kcq-card tkd-card ${extra}`.trim()}>
            <Skeleton width={160} height={16} />
            <div className="kcq-dl">
              {Array.from({ length: i === 0 ? 7 : 4 }).map((_, r) => (
                <React.Fragment key={r}>
                  <Skeleton width="70%" />
                  <Skeleton width={r % 2 ? '50%' : '65%'} />
                </React.Fragment>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

function TicketDetails() {
  const { ticketNumber } = useParams();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const apiUrl = API_BASE_URL;

  useEffect(() => {
    fetchTicketDetails();
  }, [ticketNumber]);

  const fetchTicketDetails = async () => {
    setLoading(true);
    const token = localStorage.getItem('accessToken');

    try {
      const response = await axios.get(`${apiUrl}/api/tickets/${ticketNumber}/`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${token}`,
        },
      });

      setTicket(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching ticket details:', error);
      setError('Failed to fetch ticket details');
      setLoading(false);
    }
  };

  // Helper function to format numbers to 2 decimal places
  const formatNumber = (value) => {
    return parseFloat(value || 0).toFixed(2);
  };

  const toolbar = (
    <div className="kcq-toolbar tkd-no-print">
      <button type="button" className="btn btn-outline" onClick={() => navigate('/manage-tickets')}>
        <LuArrowLeft {...ICON} />
        Back to tickets
      </button>
      <div className="kcq-toolbar-spacer" />
      {ticket && !loading && (
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <LuPrinter {...ICON} />
          Print
        </button>
      )}
    </div>
  );

  if (error) {
    return (
      <>
        {toolbar}
        <div className="kcq-alert tone-bad" role="alert">
          <LuAlertCircle {...ICON} />
          <span>{error}</span>
        </div>
      </>
    );
  }

  if (loading) {
    return (
      <>
        {toolbar}
        <DetailsSkeleton />
      </>
    );
  }

  if (!ticket) {
    return (
      <>
        {toolbar}
        <div className="kcq-alert tone-warn" role="alert">
          <LuAlertCircle {...ICON} />
          <span>Ticket not found</span>
        </div>
      </>
    );
  }

  const trip = ticket.trip;
  const departure = trip?.departure_time;
  const arrival = trip?.arrival_time;
  const boatType = typeof trip?.ferry_boat === 'object'
    ? (trip.ferry_boat.slug || 'N/A')
    : (trip?.ferry_boat || 'N/A');
  const ticketType = ticket.age_group ? capitalize(ticket.age_group) : 'Standard';
  const hasBaggageDetails = ticket.baggage_ticket && ticket.baggage;

  return (
    <>
      {toolbar}

      {/* Summary header */}
      <section className="kcq-card tkd-summary" aria-labelledby="tkd-passenger-name">
        <div className="tkd-qr">
          <QRCode
            value={ticket.ticket_number}
            size={120}
            level="M"
            includeMargin={true}
            bgColor="#fff"
            fgColor="#000000"
            renderAs="svg"
          />
          <span className="tkd-qr-no">{ticket.ticket_number}</span>
        </div>

        <div className="tkd-summary-body">
          <div className="tkd-summary-title">
            <h2 id="tkd-passenger-name" className="kcq-section-title">{ticket.passenger?.name || 'N/A'}</h2>
            <StatusBadge status={ticket.boarding_status || 'NOT_BOARDED'} size="lg" />
          </div>
          <p className="tkd-route">
            <LuMapPin {...ICON} />
            <span>{trip?.origin || 'N/A'}</span>
            <LuArrowRight {...ICON} />
            <span className="kcq-sr-only">to</span>
            <span>{trip?.destination || 'N/A'}</span>
          </p>
          <ul className="tkd-facts" aria-label="Departure and seat">
            <li>
              <LuCalendar {...ICON} />
              {departure ? formatDate(departure) : 'N/A'}
            </li>
            <li>
              <LuClock {...ICON} />
              {departure ? formatTime(departure) : 'N/A'}
            </li>
            <li>
              <LuArmchair {...ICON} />
              Seat {ticket.seat_number || 'N/A'}
            </li>
          </ul>
        </div>
      </section>

      <div className="tkd-grid">
        {/* Ticket information */}
        <section className="kcq-card tkd-card tkd-card-ticket" aria-labelledby="tkd-ticket-info">
          <h3 id="tkd-ticket-info" className="kcq-card-title">Ticket information</h3>
          <dl className="kcq-dl">
            <dt>Ticket number</dt>
            <dd className="kcq-tnum">{ticket.ticket_number}</dd>

            <dt>Seat number</dt>
            <dd>{ticket.seat_number || 'N/A'}</dd>

            <dt>Price</dt>
            <dd className="kcq-tnum">{peso(ticket.price)}</dd>

            <dt>Ticket type</dt>
            <dd><span className="kcq-badge kcq-badge-outline">{ticketType}</span></dd>

            <dt>Baggage included</dt>
            <dd>{ticket.baggage_ticket ? 'Yes' : 'No'}</dd>

            {hasBaggageDetails && (
              <>
                <dt>Baggage weight</dt>
                <dd className="kcq-tnum">{formatNumber(ticket.baggage.weight)} kg</dd>

                <dt>Excess weight</dt>
                {parseFloat(ticket.baggage.excess_weight) > 0 ? (
                  <dd className="kcq-tnum">{formatNumber(ticket.baggage.excess_weight)} kg</dd>
                ) : (
                  <dd className="tkd-ok">Within free allowance</dd>
                )}
              </>
            )}

            <dt>Boarding status</dt>
            <dd><StatusBadge status={ticket.boarding_status || 'NOT_BOARDED'} /></dd>
          </dl>
        </section>

        {/* Passenger information */}
        <section className="kcq-card tkd-card" aria-labelledby="tkd-passenger-info">
          <h3 id="tkd-passenger-info" className="kcq-card-title">Passenger information</h3>
          <dl className="kcq-dl">
            <dt>Name</dt>
            <dd>{ticket.passenger?.name || 'N/A'}</dd>

            <dt>Phone</dt>
            <dd className="kcq-tnum">{ticket.passenger?.phone || 'N/A'}</dd>

            <dt>Email</dt>
            <dd>{ticket.passenger?.email || 'N/A'}</dd>

            <dt>Passenger ID</dt>
            <dd className="kcq-tnum">{ticket.passenger?.id || 'N/A'}</dd>
          </dl>
        </section>

        {/* Trip information */}
        <section className="kcq-card tkd-card" aria-labelledby="tkd-trip-info">
          <h3 id="tkd-trip-info" className="kcq-card-title">Trip information</h3>
          <dl className="kcq-dl">
            <dt>Route</dt>
            <dd>{trip?.origin || 'N/A'} → {trip?.destination || 'N/A'}</dd>

            <dt>Boat type</dt>
            <dd>{boatType}</dd>

            <dt>Available seats</dt>
            <dd className="kcq-tnum">{trip?.available_seats || 'N/A'}</dd>

            <dt>Departure</dt>
            <dd className="kcq-tnum">{departure ? formatDateTime(departure) : 'N/A'}</dd>

            <dt>Arrival</dt>
            <dd className="kcq-tnum">{arrival ? formatDateTime(arrival) : 'N/A'}</dd>

            {departure && arrival && (
              <>
                <dt>Duration</dt>
                <dd className="kcq-tnum">{formatDuration(departure, arrival)}</dd>
              </>
            )}
          </dl>
        </section>
      </div>
    </>
  );
}

export default TicketDetails;
