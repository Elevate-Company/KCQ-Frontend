import React from 'react';

/*
 * One status → colour mapping for the whole app (see css/theme.css .tone-*).
 *   Trip:   Upcoming = up · Ongoing = warn (pulsing dot) · Completed = ok · Cancelled = bad
 *   Ticket: Not boarded / Not checked in = neu · Checked in = up · Boarded = ok · Missed = warn · Cancelled = bad
 *   Scan:   Valid = ok · Invalid = bad
 *   Logs:   Create = ok · Update = warn · Delete = bad · Login / Logout = neu
 * Accepts backend values in any casing or with underscores (e.g. "NOT_BOARDED", "checked in").
 */
const TONE_OF = {
  upcoming: 'up',
  scheduled: 'up',
  ongoing: 'warn',
  completed: 'ok',
  cancelled: 'bad',
  canceled: 'bad',
  'not boarded': 'neu',
  'not checked in': 'neu',
  'checked in': 'up',
  boarded: 'ok',
  missed: 'warn',
  valid: 'ok',
  invalid: 'bad',
  create: 'ok',
  created: 'ok',
  update: 'warn',
  updated: 'warn',
  delete: 'bad',
  deleted: 'bad',
  login: 'neu',
  logout: 'neu',
  paid: 'ok',
  pending: 'warn',
};

export function normalizeStatus(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase();
}

/** "NOT_BOARDED" → "Not boarded" */
export function statusLabel(value) {
  const s = normalizeStatus(value);
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '—';
}

export function statusTone(value) {
  return TONE_OF[normalizeStatus(value)] || 'neu';
}

/**
 * <StatusBadge status="ongoing" />
 * Props: status (required), label (optional override text), size ("lg" for headers),
 * dot (default true), onClick (renders a <button> badge), className, title.
 */
function StatusBadge({ status, label, size, dot = true, onClick, className = '', title }) {
  const tone = statusTone(status);
  const pulse = normalizeStatus(status) === 'ongoing';
  const classes = [
    'kcq-badge',
    `tone-${tone}`,
    pulse ? 'is-pulse' : '',
    size === 'lg' ? 'is-lg' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      {dot && <span className="kcq-badge-dot" aria-hidden="true" />}
      {label || statusLabel(status)}
    </>
  );
  if (onClick) {
    return (
      <button type="button" className={classes} onClick={onClick} title={title}>
        {content}
      </button>
    );
  }
  return (
    <span className={classes} title={title}>
      {content}
    </span>
  );
}

export default StatusBadge;
