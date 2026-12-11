import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../config';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { Modal, Button } from 'react-bootstrap';
import { LuUserPlus, LuSearch, LuTrash2, LuUsers, LuLoader2, LuAlertCircle } from 'react-icons/lu';
import EmptyState from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDate, formatNumber, initials } from '../../utils/format';
import '../../css/passenger/passenger.css';

const ICON = { strokeWidth: 1.75, 'aria-hidden': true };

function PassengerList() {
  const [passengers, setPassengers] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [passengerToDelete, setPassengerToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();
  const apiUrl = API_BASE_URL;

  useEffect(() => {
    const fetchPassengers = async () => {
      setLoading(true);
      const token = localStorage.getItem('accessToken');

      if (!token) {
        setError('Authentication required');
        setLoading(false);
        return;
      }

      try {
        // Get the passenger list with their bookings info included
        const response = await axios.get(`${apiUrl}/api/passengers/`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        });

        const passengersData = response.data.passengers;

        // For each passenger, get their tickets
        const passengersWithTickets = await Promise.all(
          passengersData.map(async (passenger) => {
            try {
              // Get tickets issued to this passenger
              const ticketsResponse = await axios.get(
                `${apiUrl}/api/tickets/by-passenger/${passenger.id}/`,
                {
                  headers: {
                    Authorization: `Token ${token}`,
                  },
                }
              );

              // Count the tickets
              const ticketCount = ticketsResponse.data.length || 0;

              // Return passenger with ticket count
              return {
                ...passenger,
                total_checked_tickets: ticketCount
              };
            } catch (error) {
              console.error(`Error fetching tickets for passenger ${passenger.id}:`, error);
              return {
                ...passenger,
                total_checked_tickets: 0
              };
            }
          })
        );

        setPassengers(passengersWithTickets);
      } catch (error) {
        console.error('Error fetching passengers:', error);
        setError('Failed to fetch passengers');
      } finally {
        setLoading(false);
      }
    };

    fetchPassengers();
  }, [apiUrl]);

  const openDeleteModal = (passenger) => {
    setPassengerToDelete(passenger);
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setPassengerToDelete(null);
  };

  const handleDelete = async () => {
    if (!passengerToDelete) return;

    setIsDeleting(true);
    const token = localStorage.getItem('accessToken');

    try {
      const response = await axios.delete(`${apiUrl}/api/passengers/${passengerToDelete.id}/`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Token ${token}`,
        },
      });

      toast.info(response.data.detail || "Delete request has been logged for admin review");
      closeDeleteModal();
    } catch (error) {
      console.error('Error processing passenger delete request:', error);
      toast.error(error.response?.data?.detail || "Failed to process delete request");
      setError('Failed to process delete request');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleView = async (id) => {
    navigate(`/passenger-info/${id}`);
  };

  const handleAddPassenger = () => {
    navigate('/add-passenger');
  };

  // Filter passengers based on search term
  const filteredPassengers = passengers.filter(passenger =>
    passenger.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    passenger.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    passenger.phone?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const renderBody = () => {
    if (loading) {
      return (
        <tbody>
          {[0, 1, 2, 3, 4].map((k) => (
            <tr key={k} aria-busy="true">
              <td>
                <span className="pax-name">
                  <Skeleton className="pax-skel-avatar" />
                  <Skeleton width="60%" />
                </span>
              </td>
              <td><Skeleton width="70%" /></td>
              <td><Skeleton width={100} /></td>
              <td className="kcq-num"><Skeleton width={24} style={{ marginLeft: 'auto' }} /></td>
              <td><Skeleton width={90} /></td>
              <td />
            </tr>
          ))}
        </tbody>
      );
    }

    if (filteredPassengers.length === 0) {
      let empty;
      if (searchTerm) {
        empty = (
          <EmptyState
            icon={LuSearch}
            title="No passengers match your search"
            text="Check the spelling, or search by email or phone instead."
            action={
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setSearchTerm('')}>
                Clear search
              </button>
            }
          />
        );
      } else if (error && passengers.length === 0) {
        empty = <EmptyState icon={LuAlertCircle} title="Couldn't load passengers" text={error} />;
      } else {
        empty = (
          <EmptyState
            icon={LuUsers}
            title="No passengers found"
            text="Passengers you add appear here."
          />
        );
      }
      return (
        <tbody>
          <tr className="pax-empty-row">
            <td colSpan="6">{empty}</td>
          </tr>
        </tbody>
      );
    }

    return (
      <tbody>
        {filteredPassengers.map((passenger) => (
          <tr key={passenger.id}>
            <td>
              <span className="pax-name">
                <span className="kcq-avatar pax-avatar" aria-hidden="true">{initials(passenger.name)}</span>
                <span className="pax-name-text">{passenger.name}</span>
              </span>
            </td>
            <td className="pax-col-email">{passenger.email || 'N/A'}</td>
            <td className="pax-col-phone">{passenger.phone || passenger.contact || 'N/A'}</td>
            <td className="kcq-num pax-col-bookings">{formatNumber(passenger.total_checked_tickets || 0)}</td>
            <td className="pax-col-date">{formatDate(passenger.updated_at)}</td>
            <td>
              <div className="pax-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => handleView(passenger.id)}
                >
                  View
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-icon pax-delete"
                  onClick={() => openDeleteModal(passenger)}
                  aria-label={`Delete ${passenger.name}`}
                  title="Delete"
                >
                  <LuTrash2 size={16} {...ICON} />
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    );
  };

  return (
    <>
      <div className="kcq-toolbar">
        <span className="kcq-input-group pax-search">
          <LuSearch size={16} {...ICON} />
          <input
            type="search"
            className="kcq-input"
            placeholder="Search name, email or phone"
            aria-label="Search passengers"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </span>
        <div className="kcq-toolbar-spacer" />
        <button type="button" className="btn btn-primary" onClick={handleAddPassenger}>
          <LuUserPlus size={16} {...ICON} />
          Add passenger
        </button>
      </div>

      <section className="kcq-card">
        <div className="kcq-table-wrap">
          <table className="kcq-table pax-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Phone</th>
                <th scope="col" className="kcq-num">Bookings</th>
                <th scope="col">Last updated</th>
                <th scope="col"><span className="kcq-sr-only">Actions</span></th>
              </tr>
            </thead>
            {renderBody()}
          </table>
        </div>
        {!loading && passengers.length > 0 && (
          <div className="kcq-table-foot">
            <span>
              {searchTerm
                ? `Showing ${formatNumber(filteredPassengers.length)} of ${formatNumber(passengers.length)} passengers`
                : `${formatNumber(passengers.length)} passengers`}
            </span>
          </div>
        )}
      </section>

      {/* Delete Confirmation Modal */}
      <Modal show={showDeleteModal} onHide={closeDeleteModal} centered aria-labelledby="pax-delete-title">
        <Modal.Header closeButton>
          <div className="kcq-dialog-head">
            <span className="kcq-icon-tile tone-bad" aria-hidden="true">
              <LuTrash2 size={18} strokeWidth={1.75} />
            </span>
            <div>
              <Modal.Title as="h2" id="pax-delete-title">Delete Passenger</Modal.Title>
              <p>
                Are you sure you want to request deletion of passenger:
                <strong className="pax-delete-name"> {passengerToDelete?.name}</strong>?
              </p>
            </div>
          </div>
        </Modal.Header>
        <Modal.Body>
          <div className="kcq-alert tone-neu">
            <LuAlertCircle size={16} {...ICON} />
            <span>Note: This will be reviewed by an administrator before permanent deletion.</span>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="ghost" onClick={closeDeleteModal}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleDelete}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <>
                <LuLoader2 size={16} {...ICON} className="kcq-spinner" />
                Processing...
              </>
            ) : "Delete"}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}

export default PassengerList;
