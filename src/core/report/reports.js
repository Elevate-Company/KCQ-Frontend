import React, { useState, useEffect } from "react";
import axios from 'axios';
import moment from 'moment';
import { API_BASE_URL } from '../../config';
import {
  LuTicket,
  LuBanknote,
  LuLuggage,
  LuWallet,
  LuUsers,
  LuShip,
  LuCalendarDays,
  LuAlertCircle,
} from 'react-icons/lu';
import EmptyState from '../../components/ui/EmptyState';
import { peso, formatNumber } from '../../utils/format';
import { soldTickets } from '../../utils/tickets';
import '../../css/report/reports.css';

const ICON = { strokeWidth: 1.75, 'aria-hidden': true };

// Report periods (values match the existing `filter` state)
const PERIODS = [
  { value: 'daily', label: 'Daily' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

function Reports() {
  const [filter, setFilter] = useState('daily'); 
  const [totalTicketsSold, setTotalTicketsSold] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalBaggageFees, setTotalBaggageFees] = useState(0);
  const [totalPassengers, setTotalPassengers] = useState(0);
  const [totalTripsCompleted, setTotalTripsCompleted] = useState(0);
  const [passengerStats, setPassengerStats] = useState({
    adults: 0,
    children: 0,
    students: 0,
    seniors: 0,
    infants: 0,
  });
  const [routeStats, setRouteStats] = useState([]);
  const [error, setError] = useState('');

  const handleFilterChange = (e) => {
    setFilter(e.target.value);
  };

  useEffect(() => {
    const fetchTotalTicketsAndRevenue = async () => {
      const token = localStorage.getItem('accessToken');
      const today = moment().format('YYYY-MM-DD');
      let startDate, endDate;

      if (filter === 'daily') {
        startDate = today;
        endDate = today;
      } else if (filter === 'monthly') {
        startDate = moment().startOf('month').format('YYYY-MM-DD');
        endDate = moment().endOf('month').format('YYYY-MM-DD');
      } else if (filter === 'yearly') {
        startDate = moment().startOf('year').format('YYYY-MM-DD');
        endDate = moment().endOf('year').format('YYYY-MM-DD');
      }

      try {
        const response = await axios.get(`${API_BASE_URL}/api/tickets/`, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`,
          },
          params: {
            start_date: startDate,
            end_date: endDate,
          },
        });
        
        const tickets = soldTickets(response.data);
        
        setTotalTicketsSold(tickets.length);
        let revenue = 0;
        let baggageFees = 0;
        
        const stats = {
          adults: 0,
          children: 0,
          students: 0,
          seniors: 0,
          infants: 0,
        };
        
        const routeStats = {};
        
        tickets.forEach(ticket => {
          revenue += parseFloat(ticket.price);
          
          // Add baggage fees to total baggage revenue if available
          if (ticket.baggage_ticket && ticket.baggage && ticket.baggage.total_fee) {
            baggageFees += parseFloat(ticket.baggage.total_fee);
          }
          
          // Update passenger stats
          const ageGroup = ticket.age_group?.toLowerCase();
          if (ageGroup === 'adult') stats.adults++;
          else if (ageGroup === 'child') stats.children++;
          else if (ageGroup === 'student') stats.students++;
          else if (ageGroup === 'senior') stats.seniors++;
          else if (ageGroup === 'infant') stats.infants++;
          
          // Update route stats
          const route = `${ticket.trip.origin} to ${ticket.trip.destination}`;
          if (!routeStats[route]) {
            routeStats[route] = {
              ticketsSold: 0,
              revenue: 0,
              baggageFees: 0,
              availableSeats: ticket.trip.available_seats,
            };
          }
          routeStats[route].ticketsSold++;
          routeStats[route].revenue += parseFloat(ticket.price);
          
          // Add baggage fees to route stats
          if (ticket.baggage_ticket && ticket.baggage && ticket.baggage.total_fee) {
            routeStats[route].baggageFees += parseFloat(ticket.baggage.total_fee);
          }
        });
        
        setTotalRevenue(revenue);
        setTotalBaggageFees(baggageFees);
        setPassengerStats(stats);
        setTotalPassengers(stats.adults + stats.children + stats.students + stats.seniors + stats.infants);

        // Convert routeStats to an array and find the top 3 picked routes
        const routeStatsArray = Object.keys(routeStats).map(route => ({
          route,
          ticketsSold: routeStats[route].ticketsSold,
          revenue: routeStats[route].revenue,
          baggageFees: routeStats[route].baggageFees,
          totalRevenue: routeStats[route].revenue + routeStats[route].baggageFees,
          occupancy: ((routeStats[route].ticketsSold / routeStats[route].availableSeats) * 100).toFixed(1),
        }));
        routeStatsArray.sort((a, b) => b.ticketsSold - a.ticketsSold);
        setRouteStats(routeStatsArray.slice(0, 3));
      } catch (error) {
        console.error('Error fetching total tickets and revenue:', error);
        setError('Failed to fetch total tickets and revenue');
      }
    };

    const fetchTotalTripsCompleted = async () => {
      const token = localStorage.getItem('accessToken');
      const today = moment().format('YYYY-MM-DD');
      let startDate, endDate;

      if (filter === 'daily') {
        startDate = today;
        endDate = today;
      } else if (filter === 'monthly') {
        startDate = moment().startOf('month').format('YYYY-MM-DD');
        endDate = moment().endOf('month').format('YYYY-MM-DD');
      } else if (filter === 'yearly') {
        startDate = moment().startOf('year').format('YYYY-MM-DD');
        endDate = moment().endOf('year').format('YYYY-MM-DD');
      }

      try {
        const response = await axios.get(`${API_BASE_URL}/api/trips/`, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`,
          },
          params: {
            start_date: startDate,
            end_date: endDate,
          },
        });
        const data = response.data;
        console.log('Trips data:', data); // Log the trips data for debugging
        const completedTrips = data.filter(trip => trip.status === 'completed').length;
        setTotalTripsCompleted(completedTrips);
      } catch (error) {
        console.error('Error fetching total trips completed:', error);
        setError('Failed to fetch total trips completed');
      }
    };

    fetchTotalTicketsAndRevenue();
    fetchTotalTripsCompleted();
  }, [filter]);

  // Format decimal values consistently to two decimal places
  const formatDecimal = (value) => {
    return parseFloat(value || 0).toFixed(2);
  };

  const calculatePercentage = (count) => {
    return formatDecimal((count / totalPassengers) * 100);
  };

  const periodLabel =
    filter === 'daily'
      ? moment().format('MMM D, YYYY')
      : filter === 'monthly'
        ? moment().format('MMMM YYYY')
        : moment().format('YYYY');

  const kpis = [
    { label: 'Tickets sold', value: formatNumber(totalTicketsSold), icon: LuTicket },
    { label: 'Ticket revenue', value: peso(totalRevenue), icon: LuBanknote },
    { label: 'Baggage revenue', value: peso(totalBaggageFees), icon: LuLuggage },
    { label: 'Total revenue', value: peso(totalRevenue + totalBaggageFees), icon: LuWallet },
    { label: 'Passengers', value: formatNumber(totalPassengers), icon: LuUsers },
    { label: 'Trips completed', value: formatNumber(totalTripsCompleted), icon: LuShip },
  ];

  const financialRows = [
    { label: 'Ticket revenue', value: totalRevenue },
    { label: 'Baggage revenue', value: totalBaggageFees },
    { label: 'Total revenue', value: totalRevenue + totalBaggageFees, strong: true },
    { label: 'Average ticket price', value: totalTicketsSold > 0 ? totalRevenue / totalTicketsSold : 0 },
    {
      label: 'Average total revenue per passenger',
      value: totalTicketsSold > 0 ? (totalRevenue + totalBaggageFees) / totalTicketsSold : 0,
    },
  ];

  const passengerTypes = [
    { label: 'Adults', count: passengerStats.adults },
    { label: 'Children', count: passengerStats.children },
    { label: 'Students', count: passengerStats.students },
    { label: 'Seniors', count: passengerStats.seniors },
    { label: 'Infants', count: passengerStats.infants },
  ];

  // Bar width for a percentage string; clamps to 0-100 and ignores NaN/Infinity.
  const barWidth = (pct) => {
    const n = parseFloat(pct);
    return `${Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0}%`;
  };

  return (
    <>
      <div className="kcq-toolbar">
        <div className="kcq-segmented" role="group" aria-label="Report period">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              value={p.value}
              aria-pressed={filter === p.value}
              onClick={handleFilterChange}
            >
              {p.label}
            </button>
          ))}
        </div>
        <span className="rep-period">
          <LuCalendarDays size={16} {...ICON} />
          {periodLabel}
        </span>
      </div>

      {error && (
        <div className="kcq-alert tone-bad" role="alert">
          <LuAlertCircle size={16} {...ICON} />
          <span>{error}</span>
        </div>
      )}

      <div className="rep-kpis">
        {kpis.map(({ label, value, icon: Icon }) => (
          <div className="kcq-stat-tile rep-kpi" key={label}>
            <div className="rep-kpi-text">
              <span className="kcq-stat-label">{label}</span>
              <span className="kcq-stat-value" title={value}>{value}</span>
            </div>
            <span className="kcq-icon-tile rep-kpi-icon" aria-hidden="true">
              <Icon size={18} strokeWidth={1.75} />
            </span>
          </div>
        ))}
      </div>

      <div className="rep-grid">
        <section className="kcq-card">
          <div className="kcq-card-head">
            <div className="kcq-card-head-text">
              <h2 className="kcq-card-title">Financial summary</h2>
              <p className="kcq-card-sub">{periodLabel}</p>
            </div>
          </div>
          <table className="kcq-table rep-fin">
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col" className="kcq-num">Amount</th>
              </tr>
            </thead>
            <tbody>
              {financialRows.map((row) => (
                <tr key={row.label} className={row.strong ? 'rep-row-strong' : undefined}>
                  <td>{row.label}</td>
                  <td className="kcq-num">{peso(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="kcq-card">
          <div className="kcq-card-head">
            <div className="kcq-card-head-text">
              <h2 className="kcq-card-title">Passenger types</h2>
              <p className="kcq-card-sub">Share of tickets sold</p>
            </div>
          </div>
          <ul className="rep-mix">
            {passengerTypes.map(({ label, count }) => {
              const pct = calculatePercentage(count);
              return (
                <li key={label} className="rep-mix-item">
                  <div className="rep-mix-row">
                    <span className="rep-mix-label">{label}</span>
                    <span className="rep-mix-value">
                      <span className="rep-mix-count">{formatNumber(count)}</span> · {pct}%
                    </span>
                  </div>
                  <span className="rep-bar" aria-hidden="true">
                    <span className="rep-bar-fill" style={{ width: barWidth(pct) }} />
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="kcq-card">
        <div className="kcq-card-head">
          <div className="kcq-card-head-text">
            <h2 className="kcq-card-title">Top routes</h2>
            <p className="kcq-card-sub">Top 3 by tickets sold</p>
          </div>
        </div>
        {routeStats.length === 0 ? (
          <EmptyState
            icon={LuShip}
            title="No routes to show"
            text="Routes appear here once tickets are sold in this period."
          />
        ) : (
          <div className="kcq-table-wrap">
            <table className="kcq-table rep-routes">
              <thead>
                <tr>
                  <th scope="col">Route</th>
                  <th scope="col" className="kcq-num">Tickets sold</th>
                  <th scope="col" className="kcq-num">Ticket revenue</th>
                  <th scope="col" className="kcq-num">Baggage revenue</th>
                  <th scope="col" className="kcq-num">Total revenue</th>
                  <th scope="col">Average occupancy</th>
                </tr>
              </thead>
              <tbody>
                {routeStats.map((routeStat, index) => (
                  <tr key={index}>
                    <td className="kcq-cell-strong">{routeStat.route}</td>
                    <td className="kcq-num rep-cell-ink">{formatNumber(routeStat.ticketsSold)}</td>
                    <td className="kcq-num">{peso(routeStat.revenue)}</td>
                    <td className="kcq-num">{peso(routeStat.baggageFees)}</td>
                    <td className="kcq-num kcq-cell-strong">{peso(routeStat.totalRevenue)}</td>
                    <td>
                      <span className="rep-occ">
                        <span className="rep-bar is-thin" aria-hidden="true">
                          <span className="rep-bar-fill" style={{ width: barWidth(routeStat.occupancy) }} />
                        </span>
                        <span className="rep-occ-value">{routeStat.occupancy}%</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

export default Reports;
