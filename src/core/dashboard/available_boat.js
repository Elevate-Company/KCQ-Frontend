import React, { useState, useEffect } from 'react';
import '../../css/dashboard/available_boat.css';
import axios from 'axios';
import { LuShip } from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import { SkeletonStatTiles } from '../../components/ui/Skeleton';
import { formatNumber } from '../../utils/format';

function AvailableBoat() {
  const [boatCount, setBoatCount] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBoatCount = async () => {
      const token = localStorage.getItem('accessToken');
      console.log('Token:', token);
      try {
        const response = await axios.get(`${API_BASE_URL}/api/ferry-boats/`, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`,
          },
        });

        const data = response.data;
        console.log('Response data:', data);
        setBoatCount(data.length);
      } catch (error) {
        console.error('Error fetching boat count:', error);
        setError('Failed to fetch boat count');
      }
      setLoading(false);
    };

    fetchBoatCount();
  }, []);

  if (loading) return <SkeletonStatTiles count={1} />;

  const value = error ? '—' : formatNumber(boatCount);

  return (
    <div className="kcq-stat-tile">
      <div className="kcq-stat-head">
        <span className="kcq-stat-label">Available boats</span>
        <span className="kcq-icon-tile" aria-hidden="true">
          <LuShip size={18} strokeWidth={1.75} />
        </span>
      </div>
      <div className="kcq-stat-body">
        <span className="kcq-stat-value" title={value}>{value}</span>
        {error ? (
          <span className="kcq-error" role="alert">{error}</span>
        ) : (
          <span className="kcq-stat-period">Current fleet</span>
        )}
      </div>
    </div>
  );
}

export default AvailableBoat;
