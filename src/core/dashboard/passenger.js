import React, { useState, useEffect } from 'react';
import '../../css/dashboard/passenger.css';
import axios from 'axios';
import { LuUsers } from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import { SkeletonStatTiles } from '../../components/ui/Skeleton';
import { formatNumber } from '../../utils/format';

function Passenger() {
  const [totalPassengers, setTotalPassengers] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTotalPassengers = async () => {
      const token = localStorage.getItem('accessToken');
      try {
        const response = await axios.get(`${API_BASE_URL}/api/passengers/`, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`,
          },
        });
        const data = response.data;
        console.log('API response data:', data); // Log the response data to inspect its structure
        if (data && typeof data.total_passengers === 'number') {
          setTotalPassengers(data.total_passengers); // Set the total number of passengers
        } else {
          throw new Error('Unexpected response format');
        }
      } catch (error) {
        console.error('Error fetching total passengers:', error);
        setError('Failed to fetch total passengers');
      }
      setLoading(false);
    };

    fetchTotalPassengers();
  }, []);

  if (loading) return <SkeletonStatTiles count={1} />;

  const value = error ? '—' : formatNumber(totalPassengers);

  return (
    <div className="kcq-stat-tile">
      <div className="kcq-stat-head">
        <span className="kcq-stat-label">Passengers</span>
        <span className="kcq-icon-tile" aria-hidden="true">
          <LuUsers size={18} strokeWidth={1.75} />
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

export default Passenger;
