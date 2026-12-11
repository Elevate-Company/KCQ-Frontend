import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import StatusBadge from '../../components/ui/StatusBadge';
import { formatDate, formatTime } from '../../utils/format';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MANILA_DATE = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
});
const MONTH_LABEL = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', year: 'numeric', month: 'long',
});

function manilaDateKey(timestamp) {
  const parts = Object.fromEntries(MANILA_DATE.formatToParts(timestamp).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function monthWeeks(year, month) {
  const firstWeekday = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  return Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) }, (_, week) =>
    WEEKDAYS.map((_, weekday) => {
      const day = week * 7 + weekday - firstWeekday + 1;
      return day >= 1 && day <= daysInMonth ? new Date(Date.UTC(year, month, day)) : null;
    }),
  );
}

function TripCalendar({ trips, loading }) {
  const today = manilaDateKey(Date.now());
  const [selectedDate, setSelectedDate] = useState(today);
  const selectedDay = new Date(selectedDate);
  const year = selectedDay.getUTCFullYear();
  const month = selectedDay.getUTCMonth();
  const weeks = monthWeeks(year, month);
  const monthLabel = MONTH_LABEL.format(selectedDay);
  const departuresByDay = new Map();

  trips.forEach((entry) => {
    if (!Number.isFinite(entry.departure)) return;
    const date = manilaDateKey(entry.departure);
    if (!departuresByDay.has(date)) departuresByDay.set(date, []);
    departuresByDay.get(date).push(entry);
  });

  const dayTrips = (departuresByDay.get(selectedDate) || []).sort((a, b) => a.departure - b.departure);

  function changeMonth(offset) {
    const firstDay = new Date(Date.UTC(year, month + offset, 1)).toISOString().slice(0, 10);
    setSelectedDate(firstDay);
  }

  return (
    <div className="trips-calendar-layout" aria-busy={loading}>
      <section className="kcq-card" aria-label="Trip calendar">
        <div className="kcq-card-head trips-calendar-head">
          <h2 className="kcq-card-title" aria-live="polite">{monthLabel}</h2>
          <div className="trips-calendar-nav">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setSelectedDate(today)}>Today</button>
            <button type="button" className="btn btn-outline btn-icon btn-sm" aria-label="Previous month" onClick={() => changeMonth(-1)}>
              <LuChevronLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-outline btn-icon btn-sm" aria-label="Next month" onClick={() => changeMonth(1)}>
              <LuChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <table className="trips-calendar-grid" aria-label={`${monthLabel} departures`}>
          <thead>
            <tr>{WEEKDAYS.map((weekday) => <th key={weekday} scope="col">{weekday}</th>)}</tr>
          </thead>
          <tbody>
            {weeks.map((week, index) => (
              <tr key={index}>
                {week.map((day, weekday) => {
                  if (!day) return <td key={WEEKDAYS[weekday]} />;
                  const date = day.toISOString().slice(0, 10);
                  const count = departuresByDay.get(date)?.length ?? 0;
                  return (
                    <td key={WEEKDAYS[weekday]}>
                      <button
                        type="button"
                        className="trips-calendar-day"
                        aria-label={`${formatDate(day)}, ${count} ${count === 1 ? 'trip' : 'trips'}`}
                        aria-pressed={date === selectedDate}
                        aria-current={date === today ? 'date' : undefined}
                        onClick={() => setSelectedDate(date)}
                      >
                        <span className="trips-calendar-day-number">{day.getUTCDate()}</span>
                        {count > 0 && <span className="trips-calendar-count">{count}</span>}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="kcq-card" aria-labelledby="trip-calendar-date">
        <div className="kcq-card-head">
          <div className="kcq-card-head-text">
            <h2 className="kcq-card-title" id="trip-calendar-date" aria-live="polite">{formatDate(selectedDay)}</h2>
            <p className="kcq-card-sub">Departures · Philippine time</p>
          </div>
        </div>
        {dayTrips.length > 0 ? (
          <ul className="trips-calendar-agenda">
            {dayTrips.map(({ trip, status }) => (
              <li key={trip.id}>
                <Link to={`/trip-details/${trip.id}`} className="trips-calendar-trip">
                  <span className="trips-calendar-route">{trip.origin} to {trip.destination}</span>
                  <span className="trips-calendar-trip-meta">
                    <time dateTime={trip.departure_time}>{formatTime(trip.departure_time)}</time>
                    <StatusBadge status={status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="trips-calendar-empty">{loading ? 'Loading trips…' : 'No trips to show on this date.'}</p>
        )}
      </section>
    </div>
  );
}

export default TripCalendar;
