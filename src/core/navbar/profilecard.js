import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../config';
import '../../css/navbar/profilecard.css';
import axios from 'axios';
import { LuAlertCircle } from 'react-icons/lu';
import Skeleton from '../../components/ui/Skeleton';
import { initials } from '../../utils/format';
import { roleLabel } from '../../utils/role';

function ProfileCard() {
  const [userData, setUserData] = useState({
    username: 'N/A',
    first_name: 'N/A',
    last_name: 'N/A',
    email: 'N/A',
    mobile_number: 'N/A',
    profile_image: null
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);

  const apiUrl = API_BASE_URL;

  useEffect(() => {
    const fetchUserData = async () => {
      setLoading(true);
      const token = localStorage.getItem('accessToken');
      try {
        const response = await axios.get(`${apiUrl}/api/accounts/my-account/`, {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Token ${token}`,
          },
        });

        const data = response.data;
        setUserData({
          username: data.username || 'N/A',
          first_name: data.first_name || 'N/A',
          last_name: data.last_name || 'N/A',
          email: data.email || 'N/A',
          mobile_number: data.mobile_number || 'N/A',
          profile_image: data.profile_image ? `${apiUrl}${data.profile_image}` : null,
          role: data.role,
        });

        setLoading(false);
      } catch (error) {
        console.error('Error fetching user data:', error);
        setError('Failed to fetch user data');
        setLoading(false);
      }
    };

    fetchUserData();
  }, [apiUrl]);

  const fullName = userData.first_name !== 'N/A' && userData.last_name !== 'N/A'
    ? `${userData.first_name} ${userData.last_name}`
    : userData.username;

  return (
    <div className="prof-page">
      <section className="kcq-card prof-card" aria-labelledby="prof-title">
        <div className="prof-card-head">
          <h3 className="kcq-card-title" id="prof-title">Account details</h3>
          <p className="kcq-card-sub">Your employee account. Edit these details in Settings.</p>
        </div>

        {loading ? (
          <div className="prof-body" aria-busy="true">
            <div className="prof-identity">
              <Skeleton className="prof-avatar" />
              <div className="prof-identity-text">
                <Skeleton width={160} height={16} />
                <Skeleton width={70} />
              </div>
            </div>
            <div className="prof-skel-rows">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="prof-skel-row">
                  <Skeleton width={80} />
                  <Skeleton width={i % 2 ? '45%' : '60%'} />
                </div>
              ))}
            </div>
          </div>
        ) : error ? (
          <div className="kcq-alert tone-bad" role="alert">
            <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{error}</span>
          </div>
        ) : (
          <div className="prof-body">
            <div className="prof-identity">
              <span className="prof-avatar" aria-hidden="true">
                {userData.profile_image && !imageFailed ? (
                  <img src={userData.profile_image} alt="" onError={() => setImageFailed(true)} />
                ) : (
                  initials(fullName)
                )}
              </span>
              <div className="prof-identity-text">
                <span className="prof-name">{fullName}</span>
                <span className="kcq-muted">{roleLabel(userData.role)}</span>
              </div>
            </div>

            <dl className="kcq-dl prof-dl">
              <dt>Name</dt>
              <dd>{fullName}</dd>
              <dt>Username</dt>
              <dd>{userData.username}</dd>
              <dt>Email</dt>
              <dd>{userData.email}</dd>
              <dt>Mobile</dt>
              <dd className="kcq-tnum">{userData.mobile_number}</dd>
            </dl>
          </div>
        )}
      </section>
    </div>
  );
}

export default ProfileCard;
