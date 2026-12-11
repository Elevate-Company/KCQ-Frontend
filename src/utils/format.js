/*
 * Display formatters shared across screens. All dates/times show in Asia/Manila.
 *   peso(1250)              → "₱1,250.00"
 *   formatNumber(33214)     → "33,214"
 *   formatDate(iso)         → "Dec 12, 2026"
 *   formatTime(iso)         → "8:30 AM"
 *   formatDateTime(iso)     → "Dec 12, 2026 · 8:30 AM"
 *   formatDuration(a, b)    → "2h 30m"
 *   initials("Maricel Dela Cruz") → "MD"
 *   manilaInputToISO("2026-12-12T08:30") → "2026-12-12T08:30:00+08:00"
 */
const TZ = 'Asia/Manila';

export function peso(value) {
  const n = Number(value || 0);
  return '₱' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-US');
}

function toDate(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDate(value) {
  const d = toDate(value);
  return d ? d.toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric', year: 'numeric' }) : '—';
}

export function formatTime(value) {
  const d = toDate(value);
  return d ? d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }) : '—';
}

export function formatDateTime(value) {
  const d = toDate(value);
  return d ? `${formatDate(d)} · ${formatTime(d)}` : '—';
}

export function formatDuration(start, end) {
  const a = toDate(start);
  const b = toDate(end);
  if (!a || !b) return '—';
  const mins = Math.round((b - a) / 60000);
  if (!(mins > 0)) return '—';
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

/**
 * A <input type="datetime-local"> value is a wall-clock time with no zone. Staff
 * always type Philippine time, so attach +08:00 as-is. Do NOT pass it through
 * new Date(): that reads it in the browser's zone and shifts the time on any
 * computer not set to Manila.
 */
export function manilaInputToISO(value) {
  if (!value) return value;
  const withSeconds = value.length === 16 ? `${value}:00` : value;
  return `${withSeconds}+08:00`;
}

export function initials(name) {
  return String(name || '')
    .replace(/^Ma\.\s+/, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'KC';
}
