import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../../css/settings/changepassword.css';
import axios from 'axios';
import { LuAlertCircle, LuCheckCircle2, LuKeyRound, LuLogOut } from 'react-icons/lu';
import { API_BASE_URL } from '../../config';
import { recordLogout } from '../../utils/session';

function ChangePassword() {
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleLogout = () => {
    const confirmLogout = window.confirm('Are you sure you want to log out?');
    if (confirmLogout) {
      recordLogout(axios, API_BASE_URL);
      localStorage.clear();
      alert('Logged out!');
      navigate('/login');
    } else {
      alert('Logout canceled.');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmNewPassword) {
      setError('New password and confirm new password do not match');
      return;
    }

    const token = localStorage.getItem('accessToken');
    try {
      const response = await axios.post(`${API_BASE_URL}/api/accounts/update-password/`, {
        old_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmNewPassword,
      }, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Token ${token}`,
        },
      });

      setSuccess('Password changed successfully');
      setError('');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (error) {
      console.error('Error changing password:', error);
      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        console.error('Response data:', error.response.data);
        console.error('Response status:', error.response.status);
        console.error('Response headers:', error.response.headers);
        setError(error.response.data.detail || JSON.stringify(error.response.data) || 'Failed to change password');
      } else if (error.request) {
        // The request was made but no response was received
        console.error('Request data:', error.request);
        setError('Failed to change password: No response from server');
      } else {
        // Something happened in setting up the request that triggered an Error
        console.error('Error message:', error.message);
        setError(`Failed to change password: ${error.message}`);
      }
      setSuccess('');
    }
  };

  return (
    <section className="kcq-card set-card" aria-labelledby="set-password-title">
      <div className="set-card-head">
        <h3 className="kcq-card-title" id="set-password-title">Change password</h3>
        <p className="kcq-card-sub">You’ll stay logged in on this device.</p>
      </div>

      <form className="set-password-form" onSubmit={handleChangePassword}>
        <div className="kcq-field">
          <label htmlFor="current-password" className="kcq-field-label">Current password</label>
          <input
            type="password"
            id="current-password"
            className="kcq-input"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </div>

        <div className="kcq-field">
          <label htmlFor="new-password" className="kcq-field-label">New password</label>
          <input
            type="password"
            id="new-password"
            className="kcq-input"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
        </div>

        <div className="kcq-field">
          <label htmlFor="confirm-new-password" className="kcq-field-label">Confirm new password</label>
          <input
            type="password"
            id="confirm-new-password"
            className="kcq-input"
            autoComplete="new-password"
            value={confirmNewPassword}
            onChange={(e) => setConfirmNewPassword(e.target.value)}
            required
          />
        </div>

        {error && (
          <div className="kcq-alert tone-bad" role="alert">
            <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="set-alert-text">{error}</span>
          </div>
        )}
        {success && (
          <div className="kcq-alert tone-ok" role="status">
            <LuCheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{success}</span>
          </div>
        )}

        <div className="set-card-foot is-split">
          <button type="button" onClick={handleLogout} className="btn btn-outline-danger">
            <LuLogOut size={16} strokeWidth={1.75} aria-hidden="true" />
            Log out
          </button>
          <button type="submit" className="btn btn-outline">
            <LuKeyRound size={16} strokeWidth={1.75} aria-hidden="true" />
            Update password
          </button>
        </div>
      </form>
    </section>
  );
}

export default ChangePassword;
