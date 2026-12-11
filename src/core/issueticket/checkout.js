import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  LuAlertCircle,
  LuAlertTriangle,
  LuArrowLeft,
  LuBanknote,
  LuCheckCircle2,
  LuCircle,
  LuLoader2,
  LuLuggage,
  LuPrinter,
  LuTicket,
} from 'react-icons/lu';
import '../../css/issueticket/checkout.css';
import axios from 'axios';
import { API_BASE_URL, BASE_FARE } from '../../config';
import EmptyState from '../../components/ui/EmptyState';
import { peso, formatDateTime } from '../../utils/format';
import gcashLogo from '../../assets/gcash-logo.png';
import mayaLogo from '../../assets/maya-logo.png';

const apiUrl = API_BASE_URL;

// Display-only metadata for the payment method cards (values match the API payment_method).
const PAYMENT_METHODS = [
  { value: 'CASH', id: 'cashOption', label: 'Cash', sub: 'Pay at the counter' },
  { value: 'GCASH', id: 'gcashOption', label: 'GCash', sub: 'Reference no. required', logo: gcashLogo },
  { value: 'MAYA', id: 'mayaOption', label: 'Maya', sub: 'Reference no. required', logo: mayaLogo },
];

const capitalize = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : '');

// Validation helper function
const validateTicketData = (ticket) => {
  if (!ticket.trip) throw new Error('Trip ID is required');
  if (!ticket.passenger) throw new Error('Passenger ID is required');
  if (!ticket.age_group) throw new Error('Age group is required');
  if (!ticket.price) throw new Error('Price is required');
  
  return true;
};

function Checkout() {
  const [tickets, setTickets] = useState([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [baggageTickets, setBaggageTickets] = useState([]);
  const [baggageWeights, setBaggageWeights] = useState([]);
  const [baggageFees, setBaggageFees] = useState([]);
  const [username, setUsername] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const navigate = useNavigate();

  // Baggage settings
  const FREE_BAGGAGE_LIMIT = 7.0;  // 7kg free limit
  const EXCESS_FEE_PER_KG = 50.0;  // PHP 50 per excess kg

  useEffect(() => {
    const savedTickets = localStorage.getItem('tickets');
    const savedTotalAmount = localStorage.getItem('totalAmount');
    const usernameID = localStorage.getItem('username');
    setUsername(usernameID);

    if (savedTickets) {
      const parsedTickets = JSON.parse(savedTickets);
      console.log('Raw tickets from localStorage:', parsedTickets);
      
      const validatedTickets = parsedTickets.map((ticket) => {
        console.log('Processing ticket:', ticket);
        if (!ticket.trip?.id || !ticket.passenger?.id) {
          console.error('Missing required IDs:', ticket);
        }
        return {
          ...ticket,
          passenger: {
            ...ticket.passenger,
            total_bookings: ticket.passenger?.total_bookings || 0,
            boarding_status: ticket.passenger?.boarding_status || 'NOT_CHECKED_IN',
            created_by: usernameID || 'Unknown',
          },
        };
      });
      
      setTickets(validatedTickets);
      setBaggageTickets(validatedTickets.map((ticket) => ticket.baggage_ticket || false));
      setBaggageWeights(validatedTickets.map(() => FREE_BAGGAGE_LIMIT));
      setBaggageFees(validatedTickets.map(() => 0));
      console.log('Processed tickets:', validatedTickets);
    }
    if (savedTotalAmount) {
      setTotalAmount(parseFloat(savedTotalAmount));
      // Initialize cash amount with total
      setCashAmount(savedTotalAmount);
    }
  }, []);

  // Calculate baggage fee based on weight
  const calculateBaggageFee = (weight) => {
    if (weight <= FREE_BAGGAGE_LIMIT) {
      return 0;
    }
    // Calculate excess weight, round to 2 decimal places to avoid precision issues
    const excessWeight = Number((weight - FREE_BAGGAGE_LIMIT).toFixed(2));
    // Calculate fee, round to 2 decimal places
    return Number((excessWeight * EXCESS_FEE_PER_KG).toFixed(2));
  };

  // Update total amount whenever tickets or baggage fees change
  useEffect(() => {
    if (tickets.length > 0) {
      const ticketTotal = Number(tickets.reduce((sum, ticket) => sum + parseFloat(ticket.price || 0), 0).toFixed(2));
      const baggageTotal = Number(baggageFees.reduce((sum, fee) => sum + fee, 0).toFixed(2));
      setTotalAmount(Number((ticketTotal + baggageTotal).toFixed(2)));
      setCashAmount((ticketTotal + baggageTotal).toFixed(2));
    }
  }, [tickets, baggageFees]);

  const handleBaggageTicketChange = (index) => {
    const updatedBaggageTickets = [...baggageTickets];
    updatedBaggageTickets[index] = !updatedBaggageTickets[index];
    setBaggageTickets(updatedBaggageTickets);

    const updatedTickets = [...tickets];
    updatedTickets[index].baggage_ticket = updatedBaggageTickets[index];
    setTickets(updatedTickets);
    
    // Update baggage fees
    const updatedBaggageFees = [...baggageFees];
    updatedBaggageFees[index] = updatedBaggageTickets[index] ? calculateBaggageFee(baggageWeights[index]) : 0;
    setBaggageFees(updatedBaggageFees);
  };

  const handleBaggageWeightChange = (index, weight) => {
    // Ensure weight is valid and formatted with 2 decimal places
    const validWeight = Math.max(0, Number(parseFloat(weight || 0).toFixed(2)));
    
    const updatedBaggageWeights = [...baggageWeights];
    updatedBaggageWeights[index] = validWeight;
    setBaggageWeights(updatedBaggageWeights);
    
    // Update baggage fees if baggage is enabled
    if (baggageTickets[index]) {
      const updatedBaggageFees = [...baggageFees];
      updatedBaggageFees[index] = calculateBaggageFee(validWeight);
      setBaggageFees(updatedBaggageFees);
    }
  };

  const calculateDiscount = (price) => {
    return BASE_FARE - price;
  };

  const normalizeAgeGroup = (ageGroup) => {
    const validGroups = ['adult', 'child', 'student', 'senior', 'infant'];
    const group = ageGroup.toLowerCase();
    return validGroups.includes(group) ? group : 'adult';
  };

  const validatePaymentDetails = () => {
    if (paymentMethod === 'CASH' && (!cashAmount || parseFloat(cashAmount) < totalAmount)) {
      toast.error('Cash amount must be at least equal to the total amount');
      return false;
    }
    
    if ((paymentMethod === 'GCASH' || paymentMethod === 'MAYA') && !referenceNumber) {
      toast.error('Reference number is required for online payments');
      return false;
    }
    
    return true;
  };

  const handleGenerateTicket = async () => {
    try {
      // Validate payment details first
      if (!validatePaymentDetails()) {
        return;
      }

      const token = localStorage.getItem('accessToken');
      if (!token) {
        toast.error('No access token found. Please log in.');
        return;
      }

      // Prevent duplicate submissions
      if (isGenerating) {
        return;
      }

      setIsGenerating(true);
      setError(null);

      const issuedByIndex = [];
      const processedTicketNumbers = new Set(); // Track processed ticket numbers

      // Issue specific seats first so automatic assignments cannot take them.
      const issuanceOrder = tickets.map((ticket, index) => ({ ticket, index }));
      issuanceOrder.sort((a, b) => Number(Boolean(a.ticket.auto_assign_seat)) - Number(Boolean(b.ticket.auto_assign_seat)));
      for (const { ticket, index: i } of issuanceOrder) {

        // Skip if we've already processed this ticket number
        if (processedTicketNumbers.has(ticket.ticket_number)) {
          console.log('Skipping duplicate ticket:', ticket.ticket_number);
          continue;
        }

        // Early validation of required fields
        if (!ticket.trip?.id) {
          throw new Error(`Missing trip ID for ticket ${i + 1}`);
        }
        if (!ticket.passenger?.id) {
          throw new Error(`Missing passenger ID for ${ticket.passenger?.name || 'unknown passenger'}`);
        }

        const transformedTicket = {
          trip_id: parseInt(ticket.trip.id),
          passenger_id: parseInt(ticket.passenger.id),
          ticket_number: ticket.ticket_number || `TICKET-${Date.now()}-${i}`,
          seat_number: ticket.seat_number || '',
          auto_assign_seat: Boolean(ticket.auto_assign_seat),
          age_group: normalizeAgeGroup(ticket.age_group || 'adult'),
          // A zero fare for infants must survive the fallback.
          // (The server now sets the fare from age_group anyway.)
          price: parseFloat(ticket.price ?? BASE_FARE),
          discount: parseFloat(calculateDiscount(ticket.price ?? BASE_FARE).toFixed(2)),
          baggage_ticket: Boolean(baggageTickets[i]),
          payment_method: paymentMethod,
          payment_reference: paymentMethod !== 'CASH' ? referenceNumber : null,
          cash_amount: paymentMethod === 'CASH' ? parseFloat(cashAmount) : null
        };
        if (transformedTicket.baggage_ticket) {
          transformedTicket.baggage_weight = parseFloat(baggageWeights[i].toFixed(2));
        }

        try {
          console.log('Sending ticket data:', transformedTicket);  // Add this debug line
          const response = await axios.post(`${apiUrl}/api/tickets/`, transformedTicket, {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Token ${token}`,
            },
          });
          console.log('Ticket Posted Successfully:', response.data);
          issuedByIndex[i] = response.data;
          processedTicketNumbers.add(ticket.ticket_number); // Mark as processed
        } catch (err) {
          // If it's a duplicate error, skip this ticket
          if (err.response?.data?.error?.includes('UNIQUE constraint failed')) {
            console.log('Ticket already exists:', ticket.ticket_number);
            continue;
          }
          console.error('Full error response:', err.response);
          const errorDetails = err.response?.data || {};
          const errorMessage = Object.entries(errorDetails)
            .map(([key, value]) => `${key}: ${value}`)
            .join(', ') || err.message;
          throw new Error(`Failed to post ticket for ${ticket.passenger?.name || 'passenger'}: ${errorMessage}`);
        }
      }

      const generatedTickets = issuedByIndex.filter(Boolean);
      if (generatedTickets.length > 0) {
        // Clear tickets from localStorage only after successful generation
        localStorage.removeItem('tickets');
        localStorage.removeItem('totalAmount');
        localStorage.setItem('generatedTickets', JSON.stringify(generatedTickets));
        toast.success('Tickets generated successfully!');
        navigate('/ticket', { state: { tickets: generatedTickets } });
      } else {
        setError('No new tickets were generated. They may already exist.');
        toast.warning('No new tickets were generated. They may already exist.');
      }
    } catch (error) {
      console.error('Ticket generation failed:', error);
      setError(error.message || 'Failed to generate tickets');
      toast.error(error.message || 'Failed to generate tickets');
    } finally {
      setIsGenerating(false);
    }
  };

  const isGenerateButtonDisabled = () => {
    return isGenerating || tickets.length === 0;
  };

  // ---- Display values (presentation only; totals logic above is unchanged) ----
  const ticketTotal = tickets.reduce((sum, ticket) => sum + parseFloat(ticket.price || 0), 0);
  const baggageTotal = baggageFees.reduce((sum, fee) => sum + fee, 0);
  const trip = tickets[0]?.trip;
  const methodLabel = paymentMethod === 'GCASH' ? 'GCash' : 'Maya';
  const cashValue = parseFloat(cashAmount);
  const hasCash = cashAmount !== '' && !Number.isNaN(cashValue);
  const change = hasCash ? cashValue - totalAmount : 0;
  const changeTone = !hasCash ? '' : change >= 0 ? ' is-ok' : ' is-bad';
  const ticketWord = tickets.length === 1 ? 'ticket' : 'tickets';

  return (
    <div className="checkout-layout">
      <div className="checkout-main">
        {error && (
          <div className="kcq-alert tone-bad" role="alert">
            <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <section className="kcq-card" aria-labelledby="checkout-summary-title">
          <div className="kcq-card-head">
            <div className="kcq-card-head-text">
              <h2 id="checkout-summary-title" className="kcq-card-title">
                Ticket summary{trip ? ` · ${trip.origin} → ${trip.destination}` : ''}
              </h2>
              <p className="kcq-card-sub">
                {trip
                  ? `Trip #${trip.id} · ${formatDateTime(trip.departure_time)}${trip.ferry_boat?.slug ? ` · ${trip.ferry_boat.slug}` : ''}`
                  : 'Check fares and baggage before taking payment.'}
              </p>
            </div>
            <Link to="/issue-ticket" className="btn btn-ghost btn-sm">
              <LuArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
              Back to review
            </Link>
          </div>

          {tickets.length > 0 ? (
            <div className="kcq-table-wrap">
              <table className="kcq-table checkout-table">
                <thead>
                  <tr>
                    <th scope="col">Passenger</th>
                    <th scope="col">Trip</th>
                    <th scope="col">Seat</th>
                    <th scope="col">Type</th>
                    <th scope="col">Baggage</th>
                    <th scope="col" className="kcq-num">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((ticket, index) => {
                    const price = ticket.price ?? BASE_FARE;
                    const discount = calculateDiscount(price);
                    const name = ticket.passenger?.name || 'N/A';
                    const weight = baggageWeights[index];
                    const excess = Number((weight - FREE_BAGGAGE_LIMIT).toFixed(2));
                    return (
                      <tr key={index}>
                        <td>
                          <div className="checkout-cell-stack">
                            <span className="kcq-strong">{name}</span>
                            <span className="checkout-cell-sub">{ticket.passenger?.email || 'N/A'}</span>
                          </div>
                        </td>
                        <td>
                          <div className="checkout-cell-stack">
                            <span className="checkout-route">
                              {ticket.trip?.origin || 'N/A'} → {ticket.trip?.destination || 'N/A'}
                            </span>
                            <span className="checkout-cell-sub">
                              Ticket {ticket.ticket_number || `TICKET-${index}`}
                            </span>
                          </div>
                        </td>
                          <td className="kcq-tnum">{ticket.auto_assign_seat ? 'Anywhere' : ticket.seat_number || 'N/A'}</td>
                        <td>
                          <span className="kcq-badge kcq-badge-outline">{capitalize(ticket.passenger?.type || 'adult')}</span>
                        </td>
                        <td>
                          <div className="checkout-bag">
                            <label className="checkout-bag-toggle">
                              <span className="kcq-switch">
                                <input
                                  type="checkbox"
                                  role="switch"
                                  checked={baggageTickets[index] || false}
                                  onChange={() => handleBaggageTicketChange(index)}
                                  aria-label={`Baggage ticket for ${name}`}
                                />
                                <span aria-hidden="true" />
                              </span>
                              <LuLuggage
                                size={16}
                                strokeWidth={1.75}
                                className={`checkout-bag-icon${baggageTickets[index] ? ' is-on' : ''}`}
                                aria-hidden="true"
                              />
                              <span className="checkout-bag-text">{baggageTickets[index] ? 'Baggage' : 'No baggage'}</span>
                            </label>
                            {baggageTickets[index] && (
                              <div className="checkout-bag-detail">
                                <div className="checkout-kg">
                                  <input
                                    type="number"
                                    className="kcq-input"
                                    placeholder="0.0"
                                    value={baggageWeights[index]}
                                    onChange={(e) => handleBaggageWeightChange(index, e.target.value)}
                                    min="0"
                                    step="0.1"
                                    inputMode="decimal"
                                    aria-label={`Baggage weight in kg for ${name}`}
                                  />
                                  <span className="checkout-kg-unit" aria-hidden="true">kg</span>
                                </div>
                                {weight <= FREE_BAGGAGE_LIMIT ? (
                                  <span className="checkout-bag-hint is-ok">
                                    <LuCheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
                                    Within {FREE_BAGGAGE_LIMIT} kg free allowance
                                  </span>
                                ) : (
                                  <span className="checkout-bag-hint is-warn">
                                    <LuAlertTriangle size={14} strokeWidth={1.75} aria-hidden="true" />
                                    Excess {excess} kg · {peso(baggageFees[index])}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="kcq-num">
                          <div className="checkout-amount">
                            <span className="kcq-strong">{peso(price)}</span>
                            <span className={`checkout-cell-sub${discount > 0 ? ' is-discount' : ''}`}>
                              {discount > 0 ? `Discount ${peso(discount)}` : 'No discount'}
                            </span>
                          </div>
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
              title="No tickets to check out"
              text="Add a ticket in Issue Ticket, then proceed to checkout."
              action={
                <Link to="/issue-ticket" className="btn btn-outline btn-sm">
                  Go to Issue Ticket
                </Link>
              }
            />
          )}
        </section>

        <section className="kcq-card kcq-card-pad checkout-card" aria-labelledby="checkout-payment-title">
          <div className="checkout-card-intro">
            <h2 id="checkout-payment-title" className="kcq-card-title">Payment method</h2>
            <p className="kcq-card-sub">Choose how the passenger is paying.</p>
          </div>

          <div className="checkout-methods" role="radiogroup" aria-labelledby="checkout-payment-title">
            {PAYMENT_METHODS.map((method) => {
              const selected = paymentMethod === method.value;
              const StateIcon = selected ? LuCheckCircle2 : LuCircle;
              return (
                <label key={method.value} htmlFor={method.id} className={`checkout-method${selected ? ' is-selected' : ''}`}>
                  <input
                    className="checkout-method-radio"
                    type="radio"
                    name="paymentMethod"
                    id={method.id}
                    value={method.value}
                    checked={selected}
                    onChange={() => setPaymentMethod(method.value)}
                  />
                  <span className="checkout-method-logo" aria-hidden="true">
                    {method.logo ? (
                      <img src={method.logo} alt="" />
                    ) : (
                      <LuBanknote size={20} strokeWidth={1.75} />
                    )}
                  </span>
                  <span className="checkout-method-text">
                    <span className="checkout-method-label">{method.label}</span>
                    <span className="checkout-method-sub">{method.sub}</span>
                  </span>
                  <StateIcon size={18} strokeWidth={1.75} className="checkout-method-check" aria-hidden="true" />
                </label>
              );
            })}
          </div>

          {paymentMethod === 'CASH' ? (
            <div className="checkout-cash">
              <div className="kcq-field">
                <label htmlFor="cashAmount" className="kcq-field-label">Amount received</label>
                <div className="checkout-peso">
                  <span className="checkout-peso-sign" aria-hidden="true">₱</span>
                  <input
                    type="number"
                    className="kcq-input"
                    id="cashAmount"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    min={totalAmount}
                    inputMode="decimal"
                    required
                  />
                </div>
              </div>
              <div className={`checkout-change${changeTone}`} aria-live="polite">
                <span className="checkout-change-caption">{hasCash && change < 0 ? 'Short by' : 'Change'}</span>
                <span className="checkout-change-value">{hasCash ? peso(Math.abs(change)) : '—'}</span>
              </div>
            </div>
          ) : (
            <div className="kcq-field">
              <label htmlFor="referenceNumber" className="kcq-field-label">
                {methodLabel} reference number <span className="checkout-required" aria-hidden="true">*</span>
              </label>
              <input
                type="text"
                className="kcq-input"
                id="referenceNumber"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="Enter reference number"
                required
              />
              <p className="kcq-help">
                Enter the reference number from the {methodLabel} payment receipt.
              </p>
            </div>
          )}
        </section>
      </div>

      <aside className="checkout-aside" aria-label="Totals">
        <section className="kcq-card" aria-labelledby="checkout-totals-title">
          <div className="kcq-card-head">
            <h2 id="checkout-totals-title" className="kcq-card-title">Totals</h2>
            <span className="checkout-count">{tickets.length} {ticketWord}</span>
          </div>
          <dl className="checkout-totals">
            <div className="checkout-totals-row">
              <dt>Ticket total</dt>
              <dd>{peso(ticketTotal)}</dd>
            </div>
            <div className="checkout-totals-row">
              <dt>Baggage fees</dt>
              <dd>{peso(baggageTotal)}</dd>
            </div>
            <div className="checkout-totals-row is-grand">
              <dt>Grand total</dt>
              <dd>{peso(totalAmount)}</dd>
            </div>
          </dl>
          <div className="checkout-totals-foot">
            <button
              type="button"
              className="btn btn-primary checkout-generate"
              onClick={handleGenerateTicket}
              disabled={isGenerateButtonDisabled()}
              aria-busy={isGenerating}
            >
              {isGenerating ? (
                <>
                  <LuLoader2 size={16} strokeWidth={1.75} className="kcq-spinner" aria-hidden="true" />
                  Generating {ticketWord}…
                </>
              ) : (
                <>
                  <LuPrinter size={16} strokeWidth={1.75} aria-hidden="true" />
                  Generate {ticketWord}
                </>
              )}
            </button>
            <p className="kcq-help checkout-print-note">Tickets print on the receipt printer.</p>
          </div>
        </section>
      </aside>
    </div>
  );
}

export default Checkout;
