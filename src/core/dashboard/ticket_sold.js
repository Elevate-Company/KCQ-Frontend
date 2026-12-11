import React, { useState, useEffect } from 'react';
import '../../css/dashboard/ticket_sold.css';
import axios from 'axios';
import { LuTicket } from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import { SkeletonStatTiles } from '../../components/ui/Skeleton';
import { formatNumber } from '../../utils/format';

function TicketSold() {
  const [ticketsSold, setTicketsSold] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTicketsSold = async () => {
      const token = localStorage.getItem('accessToken');
      try {
        const response = await axios.get(`${API_BASE_URL}/api/tickets/`, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`,
          },
        });
        console.log('Response status:', response.status);
        console.log('Response headers:', response.headers);
        setTicketsSold(response.data.length);
      } catch (error) {
        console.error('Error fetching tickets:', error);
        setError('Failed to fetch tickets');
      }
      setLoading(false);
    };

    fetchTicketsSold();
  }, []);

  if (loading) return <SkeletonStatTiles count={1} />;

  const value = error ? '—' : formatNumber(ticketsSold);

  return (
    <div className="kcq-stat-tile">
      <div className="kcq-stat-head">
        <span className="kcq-stat-label">Tickets sold</span>
        <span className="kcq-icon-tile" aria-hidden="true">
          <LuTicket size={18} strokeWidth={1.75} />
        </span>
      </div>
      <div className="kcq-stat-body">
        <span className="kcq-stat-value" title={value}>{value}</span>
        {error ? (
          <span className="kcq-error" role="alert">{error}</span>
        ) : (
          <span className="kcq-stat-period">All time</span>
        )}
      </div>
    </div>
  );
}

export default TicketSold;
