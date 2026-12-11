import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL } from '../../config';
import '../../css/settings/editcard.css';
import { toast } from 'react-toastify';
import axios from 'axios';
import { LuAlertCircle, LuImage, LuUpload, LuUser } from 'react-icons/lu';
import Skeleton from '../../components/ui/Skeleton';
import { initials } from '../../utils/format';

function EditCard() {
  const [username, setUsername] = useState('N/A');
  const [phone, setPhone] = useState('N/A');
  const [email, setEmail] = useState('N/A');
  const [firstName, setFirstName] = useState('N/A');
  const [lastName, setLastName] = useState('N/A');
  const [profileImage, setProfileImage] = useState(null);
  const [profileImageUrl, setProfileImageUrl] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const fileInputRef = useRef(null);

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
        setUsername(data.username || 'N/A');
        setPhone(data.mobile_number || 'N/A');
        setEmail(data.email || 'N/A');
        setFirstName(data.first_name || 'N/A');
        setLastName(data.last_name || 'N/A');

        if (data.profile_image) {
          setProfileImageUrl(`${apiUrl}${data.profile_image}`);
        }

        setLoading(false);
      } catch (error) {
        console.error('Error fetching user data:', error);
        setError('Failed to fetch user data');
        toast.error('Failed to fetch user data');
        setLoading(false);
      }
    };

    fetchUserData();
  }, [apiUrl]);

  const handleProfileImageChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setProfileImage(file);

      // Preview the image
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfileImageUrl(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageUpload = async () => {
    if (!profileImage) {
      toast.warning('Please select an image to upload');
      return;
    }

    setUpdating(true);
    const token = localStorage.getItem('accessToken');

    try {
      const formData = new FormData();
      formData.append('profile_image', profileImage);

      await axios.post(`${apiUrl}/api/accounts/upload-profile-image/`, formData, {
        headers: {
          'Authorization': `Token ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      toast.success('Profile image updated successfully');
      setUpdating(false);
    } catch (error) {
      console.error('Error uploading profile image:', error);
      setError('Failed to upload profile image');
      toast.error('Failed to upload profile image');
      setUpdating(false);
    }
  };

  const handleUpdateProfile = async () => {
    setUpdating(true);
    const token = localStorage.getItem('accessToken');

    try {
      await axios.put(`${apiUrl}/api/accounts/update-profile/`,
        {
          username,
          mobile_number: phone,
          email,
          first_name: firstName,
          last_name: lastName
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token}`
          }
        }
      );

      toast.success('Profile updated successfully');
      setUpdating(false);
    } catch (error) {
      console.error('Error updating profile:', error);
      setError('Failed to update profile');
      toast.error('Failed to update profile');
      setUpdating(false);
    }
  };

  const openFilePicker = () => fileInputRef.current.click();

  const realName = [firstName, lastName].filter((v) => v && v !== 'N/A').join(' ');

  return (
    <section className="kcq-card set-card" aria-labelledby="set-profile-title">
      <div className="set-card-head">
        <h3 className="kcq-card-title" id="set-profile-title">Edit profile</h3>
        <p className="kcq-card-sub">Shown in the top bar and on activity logs.</p>
      </div>

      {error && (
        <div className="kcq-alert tone-bad" role="alert">
          <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="set-profile-skeleton" aria-busy="true">
          <div className="set-photo-row">
            <Skeleton className="set-avatar" />
            <div className="set-photo-actions">
              <Skeleton variant="btn" width={120} />
              <Skeleton width={160} />
            </div>
          </div>
          <div className="set-fields">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className={`kcq-field${i === 4 ? ' set-field-wide' : ''}`}>
                <Skeleton width={90} />
                <Skeleton height={36} style={{ borderRadius: 'var(--r-control)' }} />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="set-photo-row">
            <button
              type="button"
              className="set-avatar"
              onClick={openFilePicker}
              aria-label="Choose a profile photo"
            >
              {profileImageUrl ? (
                <img src={profileImageUrl} alt="" />
              ) : realName ? (
                initials(realName)
              ) : (
                <LuUser size={28} strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
            <input
              type="file"
              ref={fileInputRef}
              className="kcq-sr-only"
              tabIndex={-1}
              aria-hidden="true"
              accept="image/*"
              onChange={handleProfileImageChange}
            />
            <div className="set-photo-actions">
              <div className="set-photo-buttons">
                <button type="button" className="btn btn-outline btn-sm" onClick={openFilePicker}>
                  <LuImage size={14} strokeWidth={1.75} aria-hidden="true" />
                  Choose photo
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleImageUpload}
                  disabled={!profileImage || updating}
                >
                  <LuUpload size={14} strokeWidth={1.75} aria-hidden="true" />
                  {updating ? 'Uploading...' : 'Upload photo'}
                </button>
              </div>
              <span className="kcq-help">
                {profileImage
                  ? `${profileImage.name} selected. Click Upload photo to save it.`
                  : 'JPG or PNG, square works best.'}
              </span>
            </div>
          </div>

          <div className="set-fields">
            <div className="kcq-field">
              <label htmlFor="firstName" className="kcq-field-label">First name</label>
              <input
                type="text"
                id="firstName"
                className="kcq-input"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>
            <div className="kcq-field">
              <label htmlFor="lastName" className="kcq-field-label">Last name</label>
              <input
                type="text"
                id="lastName"
                className="kcq-input"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
            <div className="kcq-field">
              <label htmlFor="username" className="kcq-field-label">Username</label>
              <input
                type="text"
                id="username"
                className="kcq-input"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="kcq-field">
              <label htmlFor="phone" className="kcq-field-label">Phone number</label>
              <input
                type="tel"
                id="phone"
                className="kcq-input"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="kcq-field set-field-wide">
              <label htmlFor="email" className="kcq-field-label">Email</label>
              <input
                type="email"
                id="email"
                className="kcq-input"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="set-card-foot">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleUpdateProfile}
              disabled={updating}
            >
              {updating ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

export default EditCard;
