import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL } from '../../config';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
  LuScanLine,
  LuCheckCircle2,
  LuXCircle,
  LuLoader2,
  LuEye,
  LuKeyboard,
  LuAlertCircle,
} from 'react-icons/lu';
import { createScannerDetector } from '../../utils/scannerDetector';
import StatusBadge from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDateTime, formatTime } from '../../utils/format';
import '../../css/scanner/scanner.css';
import { useNavigate } from 'react-router-dom';

const ICON = { strokeWidth: 1.75, 'aria-hidden': true };

function Scanner() {
  const [ticketNumber, setTicketNumber] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [validationResult, setValidationResult] = useState(null);
  const [error, setError] = useState(null);
  const [lastScanned, setLastScanned] = useState(null);
  const [recentScans, setRecentScans] = useState([]);
  const [isScanning, setIsScanning] = useState(false);

  const navigate = useNavigate();
  const inputRef = useRef(null);
  const scannerRef = useRef(null);
  const apiUrl = API_BASE_URL;

  // Initialize scanner detector
  useEffect(() => {
    // Initialize scanner detector
    scannerRef.current = createScannerDetector(
      // On successful scan completion
      (scannedCode) => {
        console.log('QR code scanned:', scannedCode);
        // Show code in the UI for debugging purposes
        setTicketNumber(scannedCode);
        validateTicket(scannedCode);
        setIsScanning(false);
      },
      // On scan start
      () => {
        setIsScanning(true);
        setError(null);
      },
      // On scan error
      (errorMsg) => {
        console.error('Scan error:', errorMsg);
        setError(`Scanner error: ${errorMsg}`);
        setIsScanning(false);
      }
    );

    // Start the scanner detector
    scannerRef.current.init();

    // Clean up on unmount
    return () => {
      if (scannerRef.current) {
        scannerRef.current.destroy();
      }
    };
  }, []);

  // Keep input field focused
  useEffect(() => {
    const focusInput = () => {
      if (inputRef.current) {
        inputRef.current.focus();
      }
    };

    focusInput();
    document.addEventListener('click', focusInput);

    return () => {
      document.removeEventListener('click', focusInput);
    };
  }, []);

  // Handle manual input changes
  const handleInputChange = (e) => {
    setTicketNumber(e.target.value);
  };

  // Handle form submission for manual input
  const handleSubmit = (e) => {
    e.preventDefault();

    if (!ticketNumber.trim()) {
      setError('Please enter a ticket number');
      return;
    }

    validateTicket(ticketNumber.trim());
  };

  // Make the API call to validate the ticket
  const validateTicket = async (code) => {
    setIsLoading(true);
    setError(null);
    setValidationResult(null);

    try {
      const token = localStorage.getItem('accessToken');
      const response = await axios.post(
        `${apiUrl}/api/tickets/validate-scan/`,
        { ticket_number: code },
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`,
          },
        }
      );

      // Log the structure to debug
      console.log('Ticket validation response:', response.data);

      // Update last scanned ticket and add to recent scans
      setLastScanned({
        timestamp: new Date(),
        ...response.data
      });

      // Keep only the last 5 scans
      if (response.data.ticket) {
        setRecentScans(prev => {
          const newScans = [{
            timestamp: new Date(),
            ...response.data
          }, ...prev];

          return newScans.slice(0, 5);
        });
      }

      setValidationResult(response.data);

      // Show toast notification
      if (response.data.valid) {
        toast.success('Ticket validated successfully');
      } else {
        toast.error(response.data.message);
      }

    } catch (err) {
      console.error('Error validating ticket:', err);
      // Never leave the previous passenger's result on screen
      if (err.response?.status === 404) {
        const message = 'Ticket number not found';
        setLastScanned({ timestamp: new Date(), valid: false, message, code });
        toast.error(message);
      } else {
        setLastScanned(null);
        setError(err.response?.data?.message || 'Failed to validate ticket. Check the connection and scan again.');
        toast.error('Error validating ticket');
      }
    } finally {
      setIsLoading(false);
      setTicketNumber(''); // Clear input after submission
    }
  };

  const handleViewTicket = (ticketNumber) => {
    navigate(`/ticket-details/${ticketNumber}`);
  };

  // Boarding status badge (one status → colour mapping, see StatusBadge)
  const renderBoardingStatus = (ticket, size) => {
    const status = ticket?.boarding_status;
    if (!status) {
      return <span className="kcq-badge tone-neu">N/A</span>;
    }
    return <StatusBadge status={status} size={size} />;
  };

  const tripRoute = (trip) => (trip ? `${trip.origin} → ${trip.destination}` : 'N/A');

  const renderResult = () => {
    if (isLoading) {
      return (
        <section className="kcq-card scan-result is-loading" aria-busy="true" aria-label="Validating ticket">
          <div className="scan-result-head">
            <Skeleton className="scan-skel-icon" />
            <div className="scan-result-heading scan-skel-heading">
              <Skeleton width="55%" height={22} />
              <Skeleton width="75%" height={12} />
            </div>
          </div>
          <div className="scan-result-body">
            {[0, 1, 2, 3, 4].map((k) => (
              <div className="scan-field" key={k}>
                <Skeleton width={60} height={10} />
                <Skeleton width="80%" height={18} />
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (!lastScanned) {
      return (
        <section className="kcq-card scan-result is-idle">
          <EmptyState
            icon={LuScanLine}
            title="Waiting for a scan"
            text="The result appears here as soon as a ticket is scanned or entered."
          />
        </section>
      );
    }

    const isValid = !!lastScanned.valid;
    const ticket = lastScanned.ticket;
    const trip = ticket?.trip;
    const ResultIcon = isValid ? LuCheckCircle2 : LuXCircle;

    return (
      <section className={`kcq-card scan-result ${isValid ? 'is-valid' : 'is-invalid'}`}>
        <div className="scan-result-head">
          <ResultIcon size={48} strokeWidth={2} aria-hidden="true" className="scan-result-icon" />
          <div className="scan-result-heading">
            <span className="scan-result-title">{isValid ? 'Valid ticket' : 'Invalid ticket'}</span>
            {lastScanned.message && <span className="scan-result-msg">{lastScanned.message}</span>}
          </div>
          {(ticket?.ticket_number || lastScanned.code) && (
            <span className="scan-result-no">{ticket?.ticket_number || lastScanned.code}</span>
          )}
        </div>

        <dl className="scan-result-body">
          {ticket && (
            <>
              <div className="scan-field is-wide">
                <dt>Passenger</dt>
                <dd className="scan-value-xl">{ticket.passenger?.name || 'N/A'}</dd>
              </div>
              <div className="scan-field">
                <dt>Seat</dt>
                <dd className="scan-value-xl">{ticket.seat_number || 'N/A'}</dd>
              </div>
              <div className="scan-field is-wide">
                <dt>Trip</dt>
                <dd>
                  <span className="scan-value-lg">{tripRoute(trip)}</span>
                  {trip?.id && (
                    <span className="scan-trip-meta">
                      Trip #{trip.id} · {formatDateTime(trip.departure_time)}
                    </span>
                  )}
                </dd>
              </div>
              <div className="scan-field">
                <dt>Status</dt>
                <dd>{renderBoardingStatus(ticket, 'lg')}</dd>
              </div>
              <div className="scan-field">
                <dt>Issued</dt>
                <dd className="scan-value-md">{formatDateTime(ticket.issue_date)}</dd>
              </div>
            </>
          )}
          <div className="scan-field">
            <dt>Scanned at</dt>
            <dd className="scan-value-md">{formatDateTime(lastScanned.timestamp)}</dd>
          </div>
          {ticket && (
            <div className="scan-field is-action">
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => handleViewTicket(ticket.ticket_number)}
              >
                <LuEye size={16} {...ICON} />
                View ticket
              </button>
            </div>
          )}
        </dl>
      </section>
    );
  };

  return (
    <div className="scan-layout">
      <div className="scan-col">
        <form
          onSubmit={handleSubmit}
          className={`kcq-card scan-card${isScanning ? ' is-scanning' : ''}`}
        >
          <div className="scan-card-head">
            <label htmlFor="scan-input" className="scan-card-title">
              Scan or type ticket number
            </label>
            {isScanning ? (
              <span className="kcq-badge is-lg tone-warn scan-state" role="status">
                <LuLoader2 size={16} {...ICON} className="kcq-spinner" />
                Reading…
              </span>
            ) : (
              <span className="kcq-badge is-lg tone-ok scan-state">
                <span className="kcq-badge-dot" aria-hidden="true" />
                Scanner ready
              </span>
            )}
          </div>

          <div className="scan-entry">
            <span className="scan-input-wrap">
              <LuScanLine size={26} {...ICON} />
              <input
                id="scan-input"
                type="text"
                placeholder="Scan or enter ticket number"
                value={ticketNumber}
                onChange={handleInputChange}
                ref={inputRef}
                autoFocus
                autoComplete="off"
                spellCheck={false}
                readOnly={isLoading || isScanning}
                className="kcq-input scan-input"
              />
            </span>
            <button
              type="submit"
              className="btn btn-primary scan-submit"
              disabled={isLoading || !ticketNumber.trim() || isScanning}
            >
              {isLoading ? (
                <>
                  <LuLoader2 size={20} {...ICON} className="kcq-spinner" />
                  Validating…
                </>
              ) : (
                <>
                  <LuCheckCircle2 size={20} {...ICON} />
                  Validate
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="kcq-alert tone-bad scan-error" role="alert">
              <LuAlertCircle size={16} {...ICON} />
              <span>{error}</span>
            </div>
          )}

          <p className="kcq-help scan-help">
            The field stays focused. Scan the QR code on the ticket stub, or type the number and press Enter.
          </p>
        </form>

        <div className="scan-result-region" aria-live="polite">
          {renderResult()}
        </div>
      </div>

      <div className="scan-col">
        <section className="kcq-card">
          <div className="kcq-card-head">
            <h2 className="kcq-card-title">Recent scans</h2>
            <span className="kcq-card-sub">Last 5</span>
          </div>
          {recentScans.length === 0 ? (
            <EmptyState
              icon={LuScanLine}
              title="No scans yet"
              text="Scanned tickets from this session appear here."
            />
          ) : (
            <div className="kcq-table-wrap">
              <table className="kcq-table scan-table">
                <thead>
                  <tr>
                    <th scope="col">Time</th>
                    <th scope="col">Ticket · Passenger</th>
                    <th scope="col">Status</th>
                    <th scope="col">Result</th>
                    <th scope="col"><span className="kcq-sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {recentScans.map((scan, index) => (
                    <tr key={index}>
                      <td className="scan-col-time">{formatTime(scan.timestamp)}</td>
                      <td>
                        <span className="scan-cell-ticket">
                          <span className="kcq-cell-strong">{scan.ticket?.ticket_number || 'N/A'}</span>
                          <span className="scan-cell-pax">{scan.ticket?.passenger?.name || 'N/A'}</span>
                        </span>
                      </td>
                      <td>{renderBoardingStatus(scan.ticket)}</td>
                      <td>
                        <StatusBadge status={scan.valid ? 'valid' : 'invalid'} />
                      </td>
                      <td className="scan-col-action">
                        {scan.ticket && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm btn-icon"
                            onClick={() => handleViewTicket(scan.ticket.ticket_number)}
                            aria-label={`View ticket ${scan.ticket.ticket_number}`}
                            title="View ticket"
                          >
                            <LuEye size={16} {...ICON} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="kcq-card scan-tips">
          <h2 className="scan-tips-title">Scanning tips</h2>
          <div className="scan-tips-grid">
            <div className="scan-tip">
              <span className="scan-tip-head">
                <LuScanLine size={16} {...ICON} />
                Handheld scanner
              </span>
              <ol>
                <li>Keep this page open; the field refocuses itself</li>
                <li>Scan the QR code on the ticket stub</li>
                <li>The scanner submits automatically</li>
              </ol>
            </div>
            <div className="scan-tip">
              <span className="scan-tip-head">
                <LuKeyboard size={16} {...ICON} />
                Manual entry
              </span>
              <ol>
                <li>Type the ticket number in the field</li>
                <li>Press Enter or Validate</li>
                <li>Check the name matches the passenger</li>
              </ol>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Scanner;
