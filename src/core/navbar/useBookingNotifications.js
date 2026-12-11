import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { API_BASE_URL } from '../../config';

const POLL_INTERVAL = 10000;
const STORAGE_KEY = 'bookingNotificationStatuses';

function loadStatuses() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function saveStatuses(statuses) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(statuses));
}

function bookingMessage({ reference, origin, destination, ticket_count: count }) {
  return `Online booking ${reference} confirmed · ${origin} to ${destination} · ${count} ${count === 1 ? 'ticket' : 'tickets'}`;
}

export default function useBookingNotifications(token) {
  const [bookings, setBookings] = useState([]);
  const [statuses, setStatuses] = useState(loadStatuses);

  useEffect(() => {
    if (!token) return undefined;

    const controller = new AbortController();
    let checking = false;

    async function checkBookings() {
      if (checking || document.hidden) return;
      checking = true;

      try {
        const { data } = await axios.get(`${API_BASE_URL}/api/booking-notifications/`, {
          headers: { Authorization: `Token ${token}` },
          signal: controller.signal,
          timeout: POLL_INTERVAL,
        });
        if (controller.signal.aborted || localStorage.getItem('accessToken') !== token || !Array.isArray(data)) return;

        const saved = loadStatuses();
        const newBookings = saved ? data.filter(({ reference }) => !saved[reference]) : [];
        const nextStatuses = Object.fromEntries(data.map(({ reference }) => [
          reference, saved?.[reference] ?? (saved ? 'unread' : 'read'),
        ]));
        saveStatuses(nextStatuses);
        setStatuses(nextStatuses);
        setBookings(data);

        if (newBookings.length === 1) {
          toast.success(bookingMessage(newBookings[0]));
        } else if (newBookings.length > 1) {
          toast.success(`${newBookings.length} new online bookings confirmed`);
        }
      } catch {
        // A later poll retries without clearing or replaying notifications.
      } finally {
        checking = false;
      }
    }

    function syncStatuses(event) {
      if (event.key === STORAGE_KEY) setStatuses(loadStatuses());
    }

    checkBookings();
    const timer = window.setInterval(checkBookings, POLL_INTERVAL);
    document.addEventListener('visibilitychange', checkBookings);
    window.addEventListener('storage', syncStatuses);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', checkBookings);
      window.removeEventListener('storage', syncStatuses);
    };
  }, [token]);

  function markBookingRead(reference) {
    const saved = loadStatuses();
    if (saved?.[reference] !== 'unread') return;
    const updated = { ...saved, [reference]: 'read' };
    saveStatuses(updated);
    setStatuses(updated);
  }

  function dismissBookings() {
    const saved = loadStatuses();
    if (!saved) return;
    const updated = Object.fromEntries(Object.keys(saved).map((reference) => [reference, 'dismissed']));
    saveStatuses(updated);
    setStatuses(updated);
  }

  const bookingNotifications = bookings.filter(({ reference }) => statuses?.[reference] !== 'dismissed')
    .map((booking) => ({
      id: `booking-${booking.reference}`,
      type: 'website_booking',
      reference: booking.reference,
      message: bookingMessage(booking),
      timestamp: booking.paid_at,
      read: statuses?.[booking.reference] !== 'unread',
    }));

  return { bookingNotifications, markBookingRead, dismissBookings };
}
