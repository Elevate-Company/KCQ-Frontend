import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../config';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  LuArrowLeft,
  LuAlertCircle,
  LuUserX,
  LuMail,
  LuPhone,
  LuTicket,
  LuCheckCircle2,
  LuCalendarClock,
} from 'react-icons/lu';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton, SkeletonRows, SkeletonStatTiles } from '../../components/ui/Skeleton';
import { formatDateTime, formatNumber, initials } from '../../utils/format';
import '../../css/passenger/passenger.css';

const ICON = { strokeWidth: 1.75, 'aria-hidden': true };

function PassengerInfo() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [passenger, setPassenger] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [tripCounts, setTripCounts] = useState({
    completed: 0,
    upcoming: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const apiUrl = API_BASE_URL;

  useEffect(() => {
    const fetchPassengerData = async () => {
      setLoading(true);
      const token = localStorage.getItem('accessToken');
      
      if (!token) {
        setError('Authentication required');
        setLoading(false);
        return;
      }
      
      try {
        // Fetch passenger details
        const passengerResponse = await axios.get(`${apiUrl}/api/passengers/${id}/`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        });

        setPassenger(passengerResponse.data);

        // Fetch tickets for this passenger
        try {
          const ticketsResponse = await axios.get(`${apiUrl}/api/tickets/by-passenger/${id}/`, {
            headers: {
              Authorization: `Token ${token}`,
            },
          });
          
          const ticketsData = ticketsResponse.data || [];
          
          // Process tickets to get trip details if not already included
          const ticketsWithTrips = await Promise.all(
            ticketsData.map(async (ticket) => {
              // If trip is already an object, use it
              if (ticket.trip && typeof ticket.trip === 'object') {
                return ticket;
              }
              
              // If trip is just an ID, fetch the trip details
              if (ticket.trip && typeof ticket.trip === 'number') {
                try {
                  const tripResponse = await axios.get(`${apiUrl}/api/trips/${ticket.trip}/`, {
                    headers: {
                      Authorization: `Token ${token}`,
                    },
                  });
                  return { ...ticket, trip: tripResponse.data };
                } catch (err) {
                  console.error(`Error fetching trip ${ticket.trip}:`, err);
                  return ticket;
                }
              }
              
              return ticket;
            })
          );
          
          // Set tickets first
          setTickets(ticketsWithTrips);
          
          // Count completed and upcoming trips
          const now = new Date();
          let completedCount = 0;
          let upcomingCount = 0;
          
          ticketsWithTrips.forEach(ticket => {
            if (!ticket.trip) return;
            
            const tripData = ticket.trip;
            const departureTime = tripData.departure_time ? new Date(tripData.departure_time) : null;
            const arrivalTime = tripData.arrival_time ? new Date(tripData.arrival_time) : null;
            
            // First check explicit trip status if available
            if (tripData.status) {
              const status = tripData.status.toUpperCase();
              if (status === 'COMPLETED' || status === 'FINISHED') {
                completedCount++;
                return;
              }
              
              if (['SCHEDULED', 'ACTIVE', 'UPCOMING', 'ONGOING'].includes(status)) {
                upcomingCount++;
                return;
              }
              
              // If status is 'CANCELLED', don't count it
              if (status === 'CANCELLED') {
                return;
              }
            }
            
            // If no status, check boarding status
            if (ticket.boarding_status) {
              if (ticket.boarding_status.toUpperCase() === 'BOARDED') {
                // If boarded and trip should be completed (arrival time in past)
                if (arrivalTime && now > arrivalTime) {
                  completedCount++;
                  return;
                }
                
                // If boarded but trip still ongoing
                if (departureTime && now > departureTime) {
                  upcomingCount++;
                  return;
                }
              }
            }
            
            // If no helpful status, determine based on dates
            if (departureTime && arrivalTime) {
              if (now > arrivalTime) {
                // Trip has completed
                completedCount++;
              } else if (now < departureTime) {
                // Trip is upcoming
                upcomingCount++;
              } else if (now >= departureTime && now <= arrivalTime) {
                // Trip is active (also count as upcoming)
                upcomingCount++;
              }
            } else if (departureTime) {
              // If only departure time is available
              if (now < departureTime) {
                // Trip is upcoming
                upcomingCount++;
              } else {
                // Trip has likely started or completed
                // Assume completed if departure time was more than 4 hours ago
                const fourHoursInMs = 4 * 60 * 60 * 1000;
                if (now - departureTime > fourHoursInMs) {
                  completedCount++;
                } else {
                  upcomingCount++;
                }
              }
            }
          });
          
          console.log('Trip counts:', { completed: completedCount, upcoming: upcomingCount });
          
          setTripCounts({
            completed: completedCount,
            upcoming: upcomingCount
          });
          
        } catch (ticketError) {
          console.error('Error fetching passenger tickets:', ticketError);
          setTickets([]);
        }
      } catch (error) {
        console.error('Error fetching passenger:', error);
        setError('Failed to fetch passenger information');
      } finally {
        setLoading(false);
      }
    };

    fetchPassengerData();
  }, [id, apiUrl]);

  const calculateDuration = (departureTime, arrivalTime) => {
    if (!departureTime || !arrivalTime) return 'N/A';
    
    const departureDate = new Date(departureTime);
    const arrivalDate = new Date(arrivalTime);
    
    // Calculate the difference in minutes
    const duration = (arrivalDate - departureDate) / (1000 * 60);
    
    if (isNaN(duration) || duration < 0) return 'N/A';
    
    const hours = Math.floor(duration / 60);
    const minutes = Math.floor(duration % 60);
    
    return `${hours}h ${minutes}m`;
  };

  const backButton = (
    <button type="button" className="btn btn-outline" onClick={() => navigate('/passenger')}>
      <LuArrowLeft size={16} {...ICON} />
      Back to List
    </button>
  );

  if (error) {
    return (
      <section className="kcq-card">
        <EmptyState
          icon={LuAlertCircle}
          title={error}
          text="Unable to load passenger information"
          action={backButton}
        />
      </section>
    );
  }

  if (loading) {
    return (
      <>
        <section className="kcq-card pax-profile" aria-busy="true">
          <Skeleton className="pax-skel-avatar-lg" />
          <div className="pax-profile-id pax-skel-id">
            <Skeleton width={220} height={20} />
            <Skeleton width={280} />
          </div>
        </section>
        <div className="pax-stats">
          <SkeletonStatTiles count={3} />
        </div>
        <section className="kcq-card">
          <div className="kcq-card-head">
            <h2 className="kcq-card-title">Ticket history</h2>
          </div>
          <div className="kcq-table-wrap">
            <table className="kcq-table">
              <tbody>
                <SkeletonRows rows={3} cols={6} />
              </tbody>
            </table>
          </div>
        </section>
      </>
    );
  }

  if (!passenger) {
    return (
      <section className="kcq-card">
        <EmptyState icon={LuUserX} title="No passenger information found" action={backButton} />
      </section>
    );
  }

  const stats = [
    { label: 'Total tickets', value: tickets.length || 0, icon: LuTicket, tone: '' },
    { label: 'Completed trips', value: tripCounts.completed || 0, icon: LuCheckCircle2, tone: 'tone-ok' },
    { label: 'Upcoming trips', value: tripCounts.upcoming || 0, icon: LuCalendarClock, tone: '' },
  ];

  return (
    <>
      {/* Passenger header */}
      <section className="kcq-card pax-profile">
        <span className="kcq-avatar pax-profile-avatar" aria-hidden="true">{initials(passenger.name)}</span>
        <div className="pax-profile-id">
          <h2 className="pax-profile-name">{passenger.name}</h2>
          <div className="pax-profile-contact">
            <span>
              <LuMail size={14} {...ICON} />
              <span className="kcq-sr-only">Email: </span>
              {passenger.email || 'Not provided'}
            </span>
            <span>
              <LuPhone size={14} {...ICON} />
              <span className="kcq-sr-only">Phone: </span>
              {passenger.phone || passenger.contact || 'Not provided'}
            </span>
          </div>
        </div>
        <div className="pax-profile-spacer" />
        <dl className="pax-profile-meta">
          <div>
            <dt>Created on</dt>
            <dd>{formatDateTime(passenger.created_at)}</dd>
          </div>
          <div>
            <dt>Last updated</dt>
            <dd>{formatDateTime(passenger.updated_at)}</dd>
          </div>
        </dl>
        {backButton}
      </section>

      {/* Booking stats */}
      <div className="pax-stats">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div className="kcq-stat-tile pax-stat" key={label}>
            <div className="pax-stat-text">
              <span className="kcq-stat-label">{label}</span>
              <span className="kcq-stat-value">{formatNumber(value)}</span>
            </div>
            <span className={`kcq-icon-tile pax-stat-icon ${tone}`.trim()} aria-hidden="true">
              <Icon size={18} strokeWidth={1.75} />
            </span>
          </div>
        ))}
      </div>

      {/* Ticket history */}
      <section className="kcq-card">
        <div className="kcq-card-head">
          <h2 className="kcq-card-title">Ticket history</h2>
          {tickets.length > 0 && (
            <span className="kcq-card-sub">
              {formatNumber(tickets.length)} {tickets.length === 1 ? 'ticket' : 'tickets'}
            </span>
          )}
        </div>
        {tickets.length === 0 ? (
          <EmptyState
            icon={LuTicket}
            title="No tickets found for this passenger"
            text="Tickets issued to this passenger will be listed here."
          />
        ) : (
          <div className="kcq-table-wrap">
            <table className="kcq-table pax-history">
              <thead>
                <tr>
                  <th scope="col">Ticket number</th>
                  <th scope="col">Trip</th>
                  <th scope="col">Date</th>
                  <th scope="col">Duration</th>
                  <th scope="col">Status</th>
                  <th scope="col">Class</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket, index) => (
                  <tr key={index}>
                    <td className="kcq-cell-strong pax-tnum">{ticket.ticket_number}</td>
                    <td className="pax-cell-ink">
                      {ticket.trip?.origin} → {ticket.trip?.destination}
                    </td>
                    <td className="pax-tnum">{formatDateTime(ticket.trip?.departure_time)}</td>
                    <td className="pax-tnum">
                      {calculateDuration(ticket.trip?.departure_time, ticket.trip?.arrival_time)}
                    </td>
                    <td>
                      <StatusBadge status={ticket.boarding_status || 'NOT_BOARDED'} />
                    </td>
                    <td>
                      <span className="kcq-badge kcq-badge-outline">{ticket.ticket_class || 'Standard'}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export default PassengerInfo;
