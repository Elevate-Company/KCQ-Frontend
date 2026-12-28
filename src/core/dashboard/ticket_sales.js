import React, { useState, useEffect } from 'react';
import '../../css/dashboard/ticket_sales.css';
import axios from 'axios';
import { LuBanknote } from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import { SkeletonStatTiles } from '../../components/ui/Skeleton';
import { peso } from '../../utils/format';
import { soldTickets } from '../../utils/tickets';

function TicketSales() {
  const [totalSales, setTotalSales] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTotalSales = async () => {
      const token = localStorage.getItem('accessToken');
      try {
        const response = await axios.get(`${API_BASE_URL}/api/tickets/`, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`,
          },
        });
        const total = soldTickets(response.data).reduce((sum, ticket) => sum + parseFloat(ticket.price), 0);
        setTotalSales(total);
      } catch (error) {
        console.error('Error fetching ticket sales:', error);
        setError('Failed to fetch ticket sales');
      }
      setLoading(false);
    };

    fetchTotalSales();
  }, []);

  if (loading) return <SkeletonStatTiles count={1} />;

  const value = error ? '—' : peso(totalSales);

  return (
    <div className="kcq-stat-tile">
      <div className="kcq-stat-head">
        <span className="kcq-stat-label">Ticket sales</span>
        <span className="kcq-icon-tile" aria-hidden="true">
          <LuBanknote size={18} strokeWidth={1.75} />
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

export default TicketSales;
