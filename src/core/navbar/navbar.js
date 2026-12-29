import React, { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Modal } from 'react-bootstrap';
import { toast } from 'react-toastify';
import {
  LuPanelLeftClose,
  LuPanelLeftOpen,
  LuChevronRight,
  LuChevronDown,
  LuBell,
  LuBellOff,
  LuCalendarClock,
  LuTicket,
  LuUser,
  LuSettings,
  LuLogOut,
} from 'react-icons/lu';
import '../../css/navbar/navbar.css';
import { API_BASE_URL } from '../../config';
import { initials } from '../../utils/format';
import { recordLogout } from '../../utils/session';
import { roleLabel } from '../../utils/role';
import useBookingNotifications from './useBookingNotifications';

/*
 * Top bar of the app shell (rendered once by core/components.js, not by each page).
 * Shows breadcrumb + page title for the current route, the notifications bell and the
 * account menu. The bell combines local schedule updates and confirmed online bookings.
 */

// pathname prefix → [breadcrumb, page title]
const ROUTE_META = [
  ['/dashboard', ['Operations'], 'Dashboard'],
  ['/issue-ticket', ['Operations'], 'Issue Ticket'],
  ['/ticket-details', ['Trips & Tickets', 'Manage Tickets'], 'Ticket details'],
  ['/ticket', ['Operations', 'Issue Ticket'], 'Print ticket'],
  ['/scanner', ['Operations'], 'Ticket Scanner'],
  ['/manage-trips', ['Trips & Tickets'], 'Manage Trips'],
  ['/trip-details', ['Trips & Tickets', 'Manage Trips'], 'Trip details'],
  ['/addtrip', ['Trips & Tickets', 'Manage Trips'], 'Add trip'],
  ['/manage-tickets', ['Trips & Tickets'], 'Manage Tickets'],
  ['/passenger-info', ['People', 'Passengers'], 'Passenger profile'],
  ['/add-passenger', ['People', 'Passengers'], 'Add passenger'],
  ['/passenger', ['People'], 'Passengers'],
  ['/reports', ['Insights'], 'Reports'],
  ['/logs', ['Insights'], 'Activity Logs'],
  ['/settings', ['Account'], 'Settings'],
  ['/profile', ['Account'], 'My Profile'],
  ['/need-help', ['Support'], 'Need Help'],
];

const CRUMB_LINKS = {
  'Issue Ticket': '/issue-ticket',
  'Manage Trips': '/manage-trips',
  'Manage Tickets': '/manage-tickets',
  Passengers: '/passenger',
};

function routeMeta(pathname) {
  const hit = ROUTE_META.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return hit ? { crumbs: hit[1], title: hit[2] } : { crumbs: [], title: 'KCQ Express' };
}

function formatNotificationTime(timestamp) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
  return date.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' });
}

function loadNotifications() {
  try {
    const saved = JSON.parse(localStorage.getItem('tripNotifications') || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch (e) {
    return [];
  }
}

function saveNotifications(list) {
  localStorage.setItem('tripNotifications', JSON.stringify(list));
}

function Navbar({ onToggleSidebar, sidebarCollapsed }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState(null); // 'notifications' | 'account' | null
  const [scheduleNotifications, setNotifications] = useState(loadNotifications);
  const [userProfileImage, setUserProfileImage] = useState(null);
  const [role, setRole] = useState(() => localStorage.getItem('role') || '');
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const firstName = localStorage.getItem('firstName') || '';
  const lastName = localStorage.getItem('lastName') || '';
  const username = localStorage.getItem('username') || '';
  const displayName = `${firstName} ${lastName}`.trim() || username || 'Employee';

  const token = localStorage.getItem('accessToken');
  const { bookingNotifications, markBookingRead, dismissBookings } = useBookingNotifications(token);
  const notifications = [...scheduleNotifications, ...bookingNotifications]
    .sort((a, b) => Date.parse(b.timestamp || b.time) - Date.parse(a.timestamp || a.time));
  const { crumbs, title } = routeMeta(pathname);
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const fetchUserProfileImage = async () => {
      const token = localStorage.getItem('accessToken');
      if (!token) return;
      try {
        const response = await axios.get(`${API_BASE_URL}/api/accounts/my-account/`, {
          headers: { Authorization: `Token ${token}` },
        });
        if (response.data && response.data.role) {
          localStorage.setItem('role', response.data.role);
          setRole(response.data.role);
        }
        if (response.data && response.data.profile_image) {
          setUserProfileImage(`${API_BASE_URL}${response.data.profile_image}`);
        }
      } catch (error) {
        console.error('Error fetching user profile image:', error);
      }
    };
    fetchUserProfileImage();
  }, []);

  // New notification whenever a trip schedule is edited (dispatched by trip-details.js).
  useEffect(() => {
    const handleTripUpdate = (event) => {
      const { trip } = event.detail || {};
      if (!trip) return;
      const newNotification = {
        id: Date.now(),
        type: 'trip_update',
        tripId: trip.id,
        tripName: trip.name || `Trip #${trip.id}`,
        message: `Trip schedule updated for ${trip.origin} to ${trip.destination}`,
        timestamp: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => {
        const updated = [newNotification, ...prev];
        saveNotifications(updated);
        return updated;
      });
      toast.info(`Trip schedule updated for ${trip.origin} to ${trip.destination}`);
    };
    window.addEventListener('tripScheduleUpdated', handleTripUpdate);
    return () => window.removeEventListener('tripScheduleUpdated', handleTripUpdate);
  }, []);

  // Close menus on route change and on Escape.
  useEffect(() => {
    setOpenMenu(null);
  }, [pathname]);

  useEffect(() => {
    if (!openMenu) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openMenu]);

  const toggleMenu = useCallback((name) => {
    setOpenMenu((current) => (current === name ? null : name));
  }, []);

  const handleNotificationClick = (notification) => {
    setOpenMenu(null);
    if (notification.type === 'website_booking') {
      markBookingRead(notification.reference);
      navigate(`/manage-tickets?${new URLSearchParams({ search: notification.reference })}`);
      return;
    }

    setNotifications((prev) => {
      const updated = prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n));
      saveNotifications(updated);
      return updated;
    });
    if (notification.type === 'trip_update' && notification.tripId) {
      navigate(`/trip-details/${notification.tripId}`);
    }
  };

  const clearAllNotifications = () => {
    dismissBookings();
    setNotifications([]);
    saveNotifications([]);
  };

  const askLogout = () => {
    setOpenMenu(null);
    setShowLogoutModal(true);
  };

  const confirmLogout = () => {
    recordLogout(axios, API_BASE_URL);
    localStorage.clear();
    toast.success('Logged out successfully!');
    setShowLogoutModal(false);
    navigate('/login');
  };

  const cancelLogout = () => setShowLogoutModal(false);

  const goTo = (path) => {
    setOpenMenu(null);
    navigate(path);
  };

  const avatar = (large) => (
    <span className={`kcq-avatar${large ? ' is-lg' : ''}`} aria-hidden="true">
      {userProfileImage ? (
        <img src={userProfileImage} alt="" onError={() => setUserProfileImage(null)} />
      ) : (
        initials(displayName)
      )}
    </span>
  );

  const ToggleIcon = sidebarCollapsed ? LuPanelLeftOpen : LuPanelLeftClose;

  return (
    <header className="kcq-topbar">
      <button
        type="button"
        className="btn btn-ghost btn-icon btn-sm"
        onClick={onToggleSidebar}
        aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <ToggleIcon size={18} strokeWidth={1.75} />
      </button>
      <div className="kcq-topbar-divider" />

      <div className="kcq-topbar-heading">
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="kcq-crumbs">
            {crumbs.map((label, i) => (
              <React.Fragment key={label}>
                {CRUMB_LINKS[label] ? <Link to={CRUMB_LINKS[label]}>{label}</Link> : <span>{label}</span>}
                {i < crumbs.length - 1 && <LuChevronRight size={12} aria-hidden="true" />}
              </React.Fragment>
            ))}
          </nav>
        )}
        <h1 className="kcq-page-title">{title}</h1>
      </div>

      <div className="kcq-topbar-spacer" />

      {openMenu && <div className="kcq-click-catcher" onClick={() => setOpenMenu(null)} aria-hidden="true" />}

      <div className="kcq-topbar-actions">
        <div className="kcq-bell" style={{ position: 'relative' }}>
          <button
            type="button"
            className="btn btn-outline btn-icon"
            onClick={() => toggleMenu('notifications')}
            aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            aria-expanded={openMenu === 'notifications'}
            style={openMenu === 'notifications' ? { background: 'var(--wash)' } : undefined}
          >
            <LuBell size={18} strokeWidth={1.75} />
          </button>
          {unreadCount > 0 && <span className="kcq-bell-count">{unreadCount}</span>}

          {openMenu === 'notifications' && (
            <div className="kcq-popover" role="dialog" aria-label="Notifications" style={{ width: 380, overflow: 'hidden' }}>
              <div className="kcq-popover-head">
                <span>Notifications</span>
                {notifications.length > 0 && (
                  <button type="button" className="btn btn-link" onClick={clearAllNotifications} style={{ fontSize: 'var(--fs-sm)' }}>
                    Clear all
                  </button>
                )}
              </div>
              {notifications.length > 0 ? (
                <div className="kcq-notif-list">
                  {notifications.map((n) => (
                    <button
                      type="button"
                      key={n.id}
                      className={`kcq-notif${n.read ? '' : ' is-unread'}`}
                      onClick={() => handleNotificationClick(n)}
                    >
                      <span className="kcq-icon-tile is-sm" aria-hidden="true">
                        {n.type === 'website_booking'
                          ? <LuTicket size={16} strokeWidth={1.75} />
                          : <LuCalendarClock size={16} strokeWidth={1.75} />}
                      </span>
                      <span className="kcq-notif-body">
                        <span className="kcq-notif-msg">{n.message}</span>
                        <span className="kcq-notif-time">{formatNotificationTime(n.timestamp || n.time)}</span>
                      </span>
                      <span className="kcq-notif-dot" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              ) : (
                <div className="kcq-empty" style={{ padding: '32px 20px' }}>
                  <span className="kcq-empty-icon" style={{ width: 40, height: 40 }}>
                    <LuBellOff size={18} strokeWidth={1.75} />
                  </span>
                  <p className="kcq-empty-title">No new notifications</p>
                  <p className="kcq-empty-text">Online bookings and trip schedule changes will appear here.</p>
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="kcq-account"
            onClick={() => toggleMenu('account')}
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={openMenu === 'account'}
          >
            {avatar(false)}
            <span className="kcq-account-text">
              <span className="kcq-account-name">{displayName}</span>
              <span className="kcq-account-role">{roleLabel(role)}</span>
            </span>
            <LuChevronDown size={16} strokeWidth={1.75} style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
          </button>

          {openMenu === 'account' && (
            <div className="kcq-popover kcq-menu" role="menu">
              <div className="kcq-menu-head">
                {avatar(true)}
                <span style={{ display: 'flex', flexDirection: 'column', lineHeight: '18px', minWidth: 0 }}>
                  <span style={{ fontWeight: 600 }}>{displayName}</span>
                  <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--ink-muted)' }}>{roleLabel(role)}</span>
                </span>
              </div>
              <button type="button" role="menuitem" className="kcq-menu-item" onClick={() => goTo('/profile')}>
                <LuUser size={16} strokeWidth={1.75} /> My Profile
              </button>
              <button type="button" role="menuitem" className="kcq-menu-item" onClick={() => goTo('/settings')}>
                <LuSettings size={16} strokeWidth={1.75} /> Settings
              </button>
              <div className="kcq-menu-sep" />
              <button type="button" role="menuitem" className="kcq-menu-item is-danger" onClick={askLogout}>
                <LuLogOut size={16} strokeWidth={1.75} /> Log out
              </button>
            </div>
          )}
        </div>
      </div>

      <Modal show={showLogoutModal} onHide={cancelLogout} centered aria-labelledby="logout-title">
        <Modal.Body style={{ padding: 20 }}>
          <div className="kcq-dialog-head">
            <span className="kcq-icon-tile is-lg" style={{ width: 40, height: 40 }} aria-hidden="true">
              <LuLogOut size={18} strokeWidth={1.75} />
            </span>
            <div>
              <h2 id="logout-title">Log out?</h2>
              <p>Are you sure you want to log out?</p>
            </div>
          </div>
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn btn-outline" onClick={cancelLogout}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={confirmLogout}>
            Log out
          </button>
        </Modal.Footer>
      </Modal>
    </header>
  );
}

export default Navbar;
