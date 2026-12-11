import React, { useRef, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import axios from 'axios';
import QRCode from 'qrcode.react';
import { LuBanknote, LuPrinter, LuScissors, LuTicket } from 'react-icons/lu';
import '../../css/issueticket/ticket.css';
import { API_BASE_URL } from '../../config';
import EmptyState from '../../components/ui/EmptyState';
import { peso, formatDate, formatTime } from '../../utils/format';
import gcashLogo from '../../assets/gcash-logo.png';
import mayaLogo from '../../assets/maya-logo.png';

// Payment chips for the on-screen print job panel (never printed).
const PAYMENT_CHIPS = {
  CASH: { label: 'Cash' },
  GCASH: { label: 'GCash', logo: gcashLogo },
  MAYA: { label: 'Maya', logo: mayaLogo },
};

const capitalize = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : '');

const Ticket = () => {
  const location = useLocation();
  const tickets = location.state?.tickets || [];
  const [ticketsToPrint, setTicketsToPrint] = useState([]);
  const ticketRef = useRef(null);

  useEffect(() => {
    // Update the tickets state when component mounts or tickets change
    setTicketsToPrint(tickets);
  }, [tickets]);

  if (!ticketsToPrint.length) {
    return (
      <section className="kcq-card">
        <EmptyState
          icon={LuTicket}
          title="No ticket data available"
          text="Generate tickets from Checkout to print them here."
          action={
            <Link to="/issue-ticket" className="btn btn-outline btn-sm">
              Go to Issue Ticket
            </Link>
          }
        />
      </section>
    );
  }

  const getPassengerName = (ticket) => {
    // First try to get from nested passenger object
    if (ticket.passenger && typeof ticket.passenger === 'object') {
      return ticket.passenger.name;
    }
    // If passenger is just an ID, return placeholder
    return 'N/A';
  };

  const getTripDetails = async (ticket) => {
    if (!ticket.trip || typeof ticket.trip === 'number') {
      const token = localStorage.getItem('accessToken');
      try {
        const response = await axios.get(`${API_BASE_URL}/api/trips/${ticket.trip}/`, {
          headers: {
            Authorization: `Token ${token}`,
          },
        });
        return response.data;
      } catch (error) {
        console.error('Error fetching trip details:', error);
        return null;
      }
    }
    return ticket.trip;
  };

  // Helper function to format decimal values to 2 places
  const formatDecimal = (value) => {
    return parseFloat(value || 0).toFixed(2);
  };

  // Function to handle printing ticket
  const handlePrint = () => {
    // Set a slight delay to ensure all styles are applied
    setTimeout(() => {
      // Save the current document title
      const originalTitle = document.title;

      // Change title for the print job
      document.title = `KCQ Express Ticket - ${ticketsToPrint[0]?.ticket_number || 'Ticket'}`;

      // Print the document
      window.print();

      // Restore the original title
      setTimeout(() => {
        document.title = originalTitle;
      }, 100);
    }, 300);
  };

  // ---- Display values for the on-screen print job panel ----
  const ticketWord = ticketsToPrint.length === 1 ? 'ticket' : 'tickets';
  const firstTicket = ticketsToPrint[0];
  const payment = PAYMENT_CHIPS[firstTicket?.payment_method];

  return (
    <div className="print-layout">
      <section className="kcq-card print-preview" aria-labelledby="print-preview-title">
        <div className="kcq-card-head print-preview-head">
          <div className="kcq-card-head-text">
            <h2 id="print-preview-title" className="kcq-card-title">Print preview</h2>
            <p className="kcq-card-sub">Thermal receipt · black on white</p>
          </div>
        </div>

        <div className="print-stage">
          <div className="print-sheet">
            {ticketsToPrint.map((ticket, index) => {
              // Format the departure and arrival times (Asia/Manila)
              const departureTime = ticket.trip?.departure_time ?
                formatTime(ticket.trip.departure_time) : 'N/A';
              const arrivalTime = ticket.trip?.arrival_time ?
                formatTime(ticket.trip.arrival_time) : 'N/A';
              const date = ticket.trip?.departure_time ?
                formatDate(ticket.trip.departure_time) : 'N/A';

              return (
                <article
                  key={index}
                  className="print-ticket"
                  ref={ticketRef}
                  aria-label={`Ticket ${ticket.ticket_number}`}
                >
                  {/* Passenger part */}
                  <header className="print-head">
                    <span className="print-brand">KCQ EXPRESS</span>
                    <span className="print-kicker">Passenger ticket</span>
                  </header>

                  <div className="print-passenger">
                    <span className="print-label">Passenger</span>
                    <span className="print-name">{getPassengerName(ticket).toUpperCase()}</span>
                  </div>

                  <div className="print-grid">
                    <div className="print-cell">
                      <span className="print-label">Departure</span>
                      <span className="print-value is-lg">{departureTime}</span>
                    </div>
                    <div className="print-cell">
                      <span className="print-label">Arrival</span>
                      <span className="print-value is-lg">{arrivalTime}</span>
                    </div>
                    <div className="print-cell">
                      <span className="print-label">Date</span>
                      <span className="print-value">{date}</span>
                    </div>
                    <div className="print-cell">
                      <span className="print-label">Ticket ID</span>
                      <span className="print-value">{ticket.ticket_number}</span>
                    </div>
                    <div className="print-cell">
                      <span className="print-label">From</span>
                      <span className="print-value">{ticket.trip?.origin}</span>
                    </div>
                    <div className="print-cell">
                      <span className="print-label">To</span>
                      <span className="print-value">{ticket.trip?.destination}</span>
                    </div>
                    <div className="print-cell">
                      <span className="print-label">Type</span>
                      <span className="print-value print-cap">{ticket.age_group}</span>
                    </div>
                    <div className="print-cell">
                      <span className="print-label">Seat</span>
                      <span className="print-value">{ticket.seat_number}</span>
                    </div>

                    {ticket.baggage_ticket && (
                      <>
                        <div className="print-cell">
                          <span className="print-label">Baggage</span>
                          <span className="print-value is-sm">
                            {ticket.baggage ?
                              `${formatDecimal(ticket.baggage.weight)}kg ${parseFloat(ticket.baggage.excess_weight) > 0 ?
                                `(Excess: ${formatDecimal(ticket.baggage.excess_weight)}kg)` :
                                '(Within free allowance)'}` :
                              'Yes'}
                          </span>
                        </div>
                        <div className="print-cell">
                          <span className="print-label">Vessel</span>
                          <span className="print-value is-sm">KCQ Express</span>
                        </div>
                      </>
                    )}

                    {!ticket.baggage_ticket && (
                      <div className="print-cell is-full">
                        <span className="print-label">Vessel</span>
                        <span className="print-value is-sm">KCQ Express</span>
                      </div>
                    )}
                  </div>

                  {/* Separation line for cutting */}
                  <div className="print-tear" aria-hidden="true">
                    <LuScissors size={14} strokeWidth={1.75} />
                    <span className="print-tear-line" />
                    <span className="print-tear-text">Tear here</span>
                    <span className="print-tear-line" />
                  </div>

                  {/* Staff stub */}
                  <div className="print-stub">
                    <div className="print-stub-head">
                      <span className="print-stub-brand">KCQ EXPRESS</span>
                      <span className="print-stub-no">{ticket.ticket_number}</span>
                    </div>
                    <div className="print-stub-body">
                      <dl className="print-stub-dl">
                        <dt>Passenger</dt>
                        <dd>{getPassengerName(ticket)}</dd>
                        <dt>Trip</dt>
                        <dd>{ticket.trip?.origin} to {ticket.trip?.destination}</dd>
                        <dt>Date</dt>
                        <dd>{date}</dd>
                        <dt>Time</dt>
                        <dd>{departureTime}</dd>
                        <dt>Seat</dt>
                        <dd>{ticket.seat_number}</dd>
                        <dt>Type</dt>
                        <dd className="print-cap">{ticket.age_group}</dd>
                        {ticket.baggage_ticket && (
                          <>
                            <dt>Baggage</dt>
                            <dd>
                              {ticket.baggage ?
                                `${formatDecimal(ticket.baggage.weight)}kg ${parseFloat(ticket.baggage.excess_weight) > 0 ?
                                  `(Excess: ${formatDecimal(ticket.baggage.excess_weight)}kg)` :
                                  ''}` :
                                'Yes'}
                            </dd>
                          </>
                        )}
                      </dl>
                      <div className="print-qr">
                        <QRCode
                          value={ticket.ticket_number || `T-${Date.now()}`}
                          size={88}
                          level="M"
                          includeMargin={false}
                          bgColor="#fff"
                          fgColor="#000000"
                          renderAs="svg"
                        />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Print job panel: on screen only, hidden when printing */}
      <aside className="print-aside" aria-label="Print job">
        <section className="kcq-card" aria-labelledby="print-job-title">
          <div className="kcq-card-head">
            <h2 id="print-job-title" className="kcq-card-title">Print job</h2>
            <span className="print-job-count">{ticketsToPrint.length} {ticketWord}</span>
          </div>

          <ul className="print-job-list">
            {ticketsToPrint.map((ticket, index) => (
              <li key={index} className="print-job-item">
                <span className="kcq-icon-tile is-sm" aria-hidden="true">
                  <LuTicket size={16} strokeWidth={1.75} />
                </span>
                <span className="print-job-text">
                  <span className="kcq-strong">{getPassengerName(ticket)}</span>
                  <span className="print-job-meta">
                    {ticket.ticket_number} · Seat {ticket.seat_number} · {capitalize(ticket.age_group)}
                  </span>
                </span>
                {ticket.price !== undefined && ticket.price !== null && (
                  <span className="print-job-price">{peso(ticket.price)}</span>
                )}
              </li>
            ))}
          </ul>

          {payment && (
            <dl className="print-job-payment">
              <dt>Payment</dt>
              <dd>
                <span className="kcq-chip">
                  {payment.logo ? (
                    <img src={payment.logo} alt="" className="print-job-chip-logo" />
                  ) : (
                    <LuBanknote size={14} strokeWidth={1.75} aria-hidden="true" />
                  )}
                  {payment.label}
                </span>
              </dd>
              {firstTicket.payment_method === 'CASH' && firstTicket.cash_amount != null && (
                <>
                  <dt>Cash received</dt>
                  <dd>{peso(firstTicket.cash_amount)}</dd>
                </>
              )}
              {firstTicket.payment_method !== 'CASH' && firstTicket.payment_reference && (
                <>
                  <dt>Reference no.</dt>
                  <dd>{firstTicket.payment_reference}</dd>
                </>
              )}
            </dl>
          )}

          <div className="print-job-foot">
            <span className="print-job-printer">
              <LuPrinter size={16} strokeWidth={1.75} aria-hidden="true" />
              Thermal receipt printer
            </span>
            <button type="button" className="btn btn-primary print-job-button" onClick={handlePrint}>
              <LuPrinter size={16} strokeWidth={1.75} aria-hidden="true" />
              Print {ticketWord}
            </button>
          </div>
        </section>
      </aside>
    </div>
  );
};

export default Ticket;
