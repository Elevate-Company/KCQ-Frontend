import React from 'react';
import EditCard from './editcard';
import ChangePassword from './changepassword';
import '../../css/settings/settings.css';

function Settings() {
  return (
    <div className="set-page">
      <EditCard />
      <ChangePassword />
    </div>
  );
}

export default Settings;
