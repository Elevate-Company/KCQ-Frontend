import React, { useState, useEffect } from 'react';
import '../../css/dashboard/dashcard.css';
import TicketSales from './ticket_sales';
import TicketSold from './ticket_sold';
import AvailableBoat from './available_boat';
import Passenger from './passenger';
import UpcomingTripCard from './upcomingtripcard';
import { formatDateTime } from '../../utils/format';

const DashCard = () => {
  const [username, setUsername] = useState('');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const usernameID = localStorage.getItem('username');
    setUsername(usernameID);
  }, []);

  // Keep the date/time under the greeting current (display only).
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="dash-page">
      <div className="kcq-page-intro">
        <h2 className="kcq-section-title">Welcome, {username}</h2>
        <p>{formatDateTime(now)}</p>
      </div>

      <div className="kcq-grid-stats">
        <TicketSales />
        <TicketSold />
        <AvailableBoat />
        <Passenger />
      </div>

      <UpcomingTripCard />
    </div>
  );
};

export default DashCard;
