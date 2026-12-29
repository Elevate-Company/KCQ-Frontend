import React from 'react';
import { Navigate } from 'react-router-dom';

// The login page, but someone already logged in goes straight to the Dashboard.
// Checked each time the page opens, so it is right again after logging out.
function GuestRoute({ children }) {
    if (localStorage.getItem('accessToken')) {
        return <Navigate to="/dashboard" replace />;
    }
    return children;
}

export default GuestRoute;
