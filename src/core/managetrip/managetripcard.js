import React, { useState } from 'react';
import '../../css/managetrip/managetripcard.css';
import { Modal } from 'react-bootstrap';
import { LuAlertCircle, LuArrowRight, LuLoader2, LuTrash2 } from 'react-icons/lu';
import { toast } from 'react-toastify';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';
import StatusBadge from '../../components/ui/StatusBadge';
import { formatDate, formatTime, formatDateTime, formatDuration } from '../../utils/format';
import { API_BASE_URL } from '../../config';

/*
 * One row of the Manage Trips table (rendered inside <tbody>), plus its
 * delete-with-reason dialog. The dialog is portalled to <body> by react-bootstrap.
 */
function ManageTripCard({ trip, tripStatus, onDeleted }) {
  const [showModal, setShowModal] = useState(false);
  const [reason, setReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const navigate = useNavigate();
  const apiUrl = API_BASE_URL;

  if (!trip) return null;

  const {
    id,
    origin,
    destination,
    departure_time,
    arrival_time,
    available_seats,
    ferry_boat
  } = trip;

  const boatType = typeof ferry_boat === 'object'
    ? (ferry_boat.name || ferry_boat.slug || 'N/A')
    : (ferry_boat || 'N/A');

  const openDelete = () => {
    setDeleteError('');
    setShowModal(true);
  };

  const closeDelete = () => {
    if (!deleting) setShowModal(false);
  };

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const token = localStorage.getItem('accessToken');
      await axios.delete(`${apiUrl}/api/trips/${id}/`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Token ${token}`,
        },
        data: {
          reason,
        },
      });
      setShowModal(false);
      toast.success(`Trip #${id} deleted`);
      onDeleted?.(id);
    } catch (error) {
      // e.g. the trip already has tickets or online bookings
      setDeleteError(error.response?.data?.detail || "Couldn't delete the trip. Try again.");
    } finally {
      setDeleting(false);
    }
  };

  const detailsPath = `/trip-details/${id}`;
  const handleRowClick = (event) => {
    if (!event.target.closest('a, button')) navigate(detailsPath);
  };

  const route = (
    <>
      {origin}
      <LuArrowRight className="trips-route-arrow" size={14} strokeWidth={1.75} aria-hidden="true" />
      <span className="kcq-sr-only">to</span>
      {destination}
    </>
  );

  return (
    <>
      <tr className="is-clickable" onClick={handleRowClick}>
        <td>
          <div className="trips-stack">
            <Link className="trips-route" to={detailsPath}>{route}</Link>
            <span className="trips-sub">
              Trip #{id}
              <span className="trips-inline-boat"> · {boatType}</span>
            </span>
          </div>
        </td>
        <td>
          <StatusBadge status={tripStatus} />
        </td>
        <td>
          <div className="trips-stack">
            <span className="trips-time">{formatTime(departure_time)}</span>
            <span className="trips-sub">{formatDate(departure_time)}</span>
          </div>
        </td>
        <td className="kcq-tnum">{formatDuration(departure_time, arrival_time)}</td>
        <td>
          <div className="trips-stack">
            <span className="trips-time">{arrival_time ? formatTime(arrival_time) : 'Not set'}</span>
            <span className="trips-sub">{arrival_time ? formatDate(arrival_time) : '—'}</span>
          </div>
        </td>
        <td className="trips-boat">{boatType}</td>
        <td className="kcq-num trips-seats">
          {available_seats}
        </td>
        <td>
          <div className="trips-actions">
            <button
              type="button"
              className="btn btn-ghost btn-icon btn-sm trips-delete"
              onClick={openDelete}
              title="Delete trip"
              aria-label={`Delete trip #${id}, ${origin} to ${destination}`}
            >
              <LuTrash2 size={16} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        </td>
      </tr>

      <Modal
        show={showModal}
        onHide={closeDelete}
        centered
        aria-labelledby={`trip-delete-title-${id}`}
      >
        <Modal.Body className="trips-dialog">
          <div className="kcq-dialog-head">
            <span className="kcq-icon-tile is-lg tone-bad" aria-hidden="true">
              <LuTrash2 size={18} strokeWidth={1.75} />
            </span>
            <div>
              <h2 id={`trip-delete-title-${id}`}>Delete trip?</h2>
              <p>
                <span className="kcq-strong">{route}</span>
                {' · '}Trip #{id} · {formatDateTime(departure_time)}
              </p>
            </div>
          </div>
          {deleteError && (
            <div className="kcq-alert tone-bad" role="alert">
              <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{deleteError}</span>
            </div>
          )}
          <div className="kcq-field">
            <label className="kcq-field-label" htmlFor={`trip-delete-reason-${id}`}>
              Reason for deletion
            </label>
            <textarea
              id={`trip-delete-reason-${id}`}
              className="kcq-input trips-reason"
              rows={3}
              placeholder="Enter reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={deleting}
              autoFocus
            />
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline" onClick={closeDelete} disabled={deleting}>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={handleDelete} disabled={deleting}>
            {deleting
              ? <LuLoader2 size={16} strokeWidth={1.75} className="kcq-spinner" aria-hidden="true" />
              : <LuTrash2 size={16} strokeWidth={1.75} aria-hidden="true" />}
            {deleting ? 'Deleting…' : 'Delete trip'}
          </button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

export default ManageTripCard;
