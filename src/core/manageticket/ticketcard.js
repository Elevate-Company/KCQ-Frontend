import React, { useState, useId } from 'react';
import '../../css/manageticket/ticketcard.css';
import { Modal, Button, Form } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
  LuArrowRight,
  LuArmchair,
  LuChevronDown,
  LuLoader2,
  LuLock,
  LuTrash2,
} from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import StatusBadge, { statusLabel, statusTone } from '../../components/ui/StatusBadge';
import { formatDate, formatTime } from '../../utils/format';

const ICON = { size: 16, strokeWidth: 1.75, 'aria-hidden': true };

/**
 * One row of the Manage Tickets table (renders a <tr>), plus its delete and
 * "Update boarding status" dialogs.
 */
function TicketCard({ ticket }) {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [currentStatus, setCurrentStatus] = useState(ticket?.boarding_status || 'NOT_BOARDED');
  const [selectedStatus, setSelectedStatus] = useState('');
  const navigate = useNavigate();
  const uid = useId();
  const apiUrl = API_BASE_URL;

  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setReason('');
    setDeleteError('');
  };

  // The server does not delete tickets (they are sales records): it logs the
  // request with the reason, and an administrator deletes it from Django admin.
  const handleDelete = async (e) => {
    if (e) e.preventDefault();
    if (deleting) return;
    if (!reason.trim()) {
      setDeleteError('Enter a reason for deleting this ticket.');
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      const token = localStorage.getItem('accessToken');
      const response = await axios.delete(`${apiUrl}/api/tickets/${encodeURIComponent(ticket.ticket_number)}/`, {
        data: { reason: reason.trim() },
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Token ${token}`,
        },
      });
      toast.info(response.data?.detail || 'Delete request has been logged for admin review');
      closeDeleteModal();
    } catch (error) {
      console.error('Error requesting ticket deletion:', error);
      setDeleteError(error.response?.data?.detail || 'Could not send the delete request. Try again.');
    } finally {
      setDeleting(false);
    }
  };

  // Format departure time for display (Asia/Manila)
  const formatDateTime = (dateTimeStr) => {
    if (!dateTimeStr) return { date: 'N/A', time: 'N/A' };
    return { date: formatDate(dateTimeStr), time: formatTime(dateTimeStr) };
  };

  // Open the status modal and set the initially selected status
  const openStatusModal = () => {
    setSelectedStatus(currentStatus);
    setShowStatusModal(true);
  };

  // Update the boarding status with the ticket number to ensure only this ticket's status is updated
  const updateBoardingStatus = async () => {
    if (!ticket?.passenger?.id || selectedStatus === currentStatus) {
      setShowStatusModal(false);
      return;
    }

    // Don't allow changing from BOARDED to any other status
    if (currentStatus === 'BOARDED' && selectedStatus !== 'BOARDED') {
      toast.error('Cannot change status once BOARDED');
      setShowStatusModal(false);
      return;
    }

    // BOARDED is only ever set by scanning the ticket, from any starting status
    // (the server enforces this too).
    if (selectedStatus === 'BOARDED') {
      toast.error('Boarding must be done via ticket scan only');
      setShowStatusModal(false);
      return;
    }

    setLoading(true);
    const token = localStorage.getItem('accessToken');

    try {
      await axios.patch(`${apiUrl}/api/passengers/${ticket.passenger.id}/update-ticket-boarding-status/`,
        {
          boarding_status: selectedStatus,
          ticket_number: ticket.ticket_number
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`,
          },
        }
      );

      setCurrentStatus(selectedStatus);
      setShowStatusModal(false);
      toast.success('Boarding status updated successfully');
    } catch (error) {
      console.error('Error updating boarding status:', error);
      toast.error(error.response?.data?.detail || 'Failed to update boarding status');
    } finally {
      setLoading(false);
    }
  };

  if (!ticket) return null;

  const {
    ticket_number,
    trip,
    passenger,
    seat_number,
  } = ticket;
  const detailsPath = `/ticket-details/${encodeURIComponent(ticket_number)}`;
  const handleRowClick = (event) => {
    if (!event.target.closest('a, button')) navigate(detailsPath);
  };

  const destination = trip?.destination || 'N/A';
  const origin = trip?.origin || 'N/A';
  const customer = passenger?.name || 'N/A';
  const capacity = trip?.available_seats || 'N/A';
  const ferryBoat = trip?.ferry_boat || 'N/A';
  const typeBoat = typeof ferryBoat === 'object' ? (ferryBoat.name || ferryBoat.slug || 'N/A') : ferryBoat;

  // Format trip time
  const departureInfo = trip?.departure_time ? formatDateTime(trip.departure_time) : { date: 'N/A', time: 'N/A' };
  const arrivalInfo = trip?.arrival_time ? formatDateTime(trip.arrival_time) : { date: 'N/A', time: 'N/A' };

  const isLocked = currentStatus === 'BOARDED';
  const currentLabel = statusLabel(currentStatus);

  // BOARDED is only set by the scanner, so it is never selectable here, and
  // nothing can change once a ticket is BOARDED.
  const statusOptions = [
    {
      value: 'NOT_BOARDED',
      id: `${uid}-status-not-boarded`,
      note: 'Passenger has not boarded yet.',
      disabled: currentStatus === 'BOARDED',
    },
    {
      value: 'BOARDED',
      id: `${uid}-status-boarded`,
      note: 'Set only by scanning the ticket at the gate.',
      disabled: true,
    },
    {
      value: 'CANCELLED',
      id: `${uid}-status-cancelled`,
      note: 'The ticket can no longer be used for boarding.',
      disabled: currentStatus === 'BOARDED',
    },
  ];

  return (
    <>
      <tr className="tickets-row is-clickable" onClick={handleRowClick}>
        <td className="kcq-cell-strong">
          <Link className="tickets-no" to={detailsPath}>{ticket_number}</Link>
        </td>

        <td>
          <div className="tickets-stack">
            <span className="kcq-strong">{customer}</span>
            <span className="tickets-meta">
              <LuArmchair size={14} strokeWidth={1.75} aria-hidden="true" />
              Seat {seat_number || 'N/A'}
            </span>
          </div>
        </td>

        <td>
          <div className="tickets-stack">
            <span className="tickets-route">
              <span>{origin}</span>
              <LuArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              <span className="kcq-sr-only">to</span>
              <span>{destination}</span>
            </span>
            <span className="tickets-meta">{departureInfo.date} · {departureInfo.time}</span>
            {trip?.arrival_time && (
              <span className="tickets-meta">Arrives {arrivalInfo.time} ({arrivalInfo.date})</span>
            )}
          </div>
        </td>

        <td>
          <div className="tickets-stack">
            <span className="tickets-boat">{typeBoat}</span>
            <span className="tickets-meta">{capacity} seats</span>
          </div>
        </td>

        <td>
          <button
            type="button"
            className={`kcq-badge tone-${statusTone(currentStatus)} tickets-status`}
            onClick={openStatusModal}
            disabled={loading}
            aria-haspopup="dialog"
            aria-label={`${currentLabel}. Update boarding status`}
            title={isLocked ? 'Boarding status is locked once boarded' : 'Update boarding status'}
          >
            <span className="kcq-badge-dot" aria-hidden="true" />
            {currentLabel}
            {isLocked ? (
              <LuLock size={12} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <LuChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        </td>

        <td className="tickets-actions-cell">
          <div className="tickets-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm btn-icon tickets-delete"
              onClick={() => {
                setShowDeleteModal(true);
              }}
              aria-label={`Delete ticket ${ticket_number}`}
              title="Delete ticket"
            >
              <LuTrash2 {...ICON} />
            </button>
          </div>
        </td>
      </tr>

      {/* Delete Modal */}
      <Modal
        show={showDeleteModal}
        onHide={closeDeleteModal}
        centered
        aria-labelledby={`${uid}-delete-title`}
      >
        <Modal.Header closeButton>
          <div className="kcq-dialog-head">
            <span className="kcq-icon-tile tone-bad" aria-hidden="true">
              <LuTrash2 size={18} strokeWidth={1.75} />
            </span>
            <div>
              <Modal.Title as="h2" id={`${uid}-delete-title`}>Request ticket deletion?</Modal.Title>
              <p>Ticket <span className="kcq-strong">{ticket_number}</span></p>
            </div>
          </div>
        </Modal.Header>
        <Modal.Body>
          <p className="kcq-help">
            An administrator reviews the request before the ticket is deleted. To stop the
            ticket being used now, set its status to Cancelled.
          </p>
          <Form id={`${uid}-delete-form`} onSubmit={handleDelete} noValidate>
            <Form.Group controlId={`${uid}-reason`}>
              <Form.Label>Reason for deletion</Form.Label>
              <Form.Control
                type="text"
                placeholder="e.g. Wrong passenger selected"
                value={reason}
                onChange={(e) => { setReason(e.target.value); if (deleteError) setDeleteError(''); }}
                isInvalid={Boolean(deleteError)}
                aria-describedby={deleteError ? `${uid}-reason-error` : undefined}
                autoFocus
              />
              <Form.Control.Feedback type="invalid" id={`${uid}-reason-error`} role="alert">
                {deleteError}
              </Form.Control.Feedback>
            </Form.Group>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="outline" onClick={closeDeleteModal} disabled={deleting}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" form={`${uid}-delete-form`} disabled={deleting}>
            {deleting && <LuLoader2 className="kcq-spinner" {...ICON} />}
            {deleting ? 'Sending…' : 'Send delete request'}
          </Button>
        </Modal.Footer>
      </Modal>

      {/* Status Update Modal */}
      <Modal
        show={showStatusModal}
        onHide={() => setShowStatusModal(false)}
        centered
        aria-labelledby={`${uid}-status-title`}
      >
        <Modal.Header closeButton>
          <div className="kcq-dialog-head">
            <div>
              <Modal.Title as="h2" id={`${uid}-status-title`}>Update boarding status</Modal.Title>
              <p>
                <span className="kcq-strong">{ticket_number}</span> · {customer} · {origin} → {destination}
              </p>
            </div>
          </div>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={(e) => e.preventDefault()}>
            <fieldset className="tkb-options">
              <legend className="kcq-sr-only">Select new status</legend>
              {statusOptions.map((option) => {
                const checked = selectedStatus === option.value;
                const optionClass = [
                  'tkb-option',
                  checked ? 'is-selected' : '',
                  option.disabled ? 'is-disabled' : '',
                ].filter(Boolean).join(' ');
                return (
                  <label key={option.value} htmlFor={option.id} className={optionClass}>
                    <input
                      type="radio"
                      id={option.id}
                      name="boardingStatus"
                      className="tkb-radio"
                      checked={checked}
                      onChange={() => setSelectedStatus(option.value)}
                      disabled={option.disabled}
                    />
                    <span className="tkb-option-text">
                      <StatusBadge status={option.value} />
                      <span className="tkb-option-note">{option.note}</span>
                    </span>
                    {option.disabled && (
                      <LuLock size={16} strokeWidth={1.75} className="tkb-lock" aria-hidden="true" />
                    )}
                  </label>
                );
              })}
            </fieldset>
          </Form>
        </Modal.Body>
        <Modal.Footer>
          <Button
            variant="outline"
            onClick={() => setShowStatusModal(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={updateBoardingStatus}
            disabled={loading || currentStatus === selectedStatus}
          >
            {loading ? (
              <>
                <LuLoader2 size={16} strokeWidth={1.75} className="kcq-spinner" aria-hidden="true" />
                Updating...
              </>
            ) : (
              'Update status'
            )}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

export default TicketCard;
