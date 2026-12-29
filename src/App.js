import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Login from './core/auth/login';
import ForgotPassword from './core/auth/forgotpassword';
import ResetPassword from './core/auth/resetpassword';
import Dashboard from './core/components';
import DashboardScreen from './core/dashboard/dashboard';
import IssueTicket from './core/issueticket/issue_ticket';
import ManageTrips from './core/managetrip/manage_trips';
import ManageTickets from './core/manageticket/manage_tickets';
import Passenger from './core/passenger/passenger';
import PassengerInfo from './core/passenger/passenger-info';
import Reports from './core/report/reports';
import Settings from './core/settings/settings';
import ProfileCard from './core/navbar/profilecard';
import ProtectedRoute from './components/protectedroute';
import GuestRoute from './components/guestroute';
import AddTrip from './core/managetrip/addtrip';
import TripDetails from './core/managetrip/trip-details';
import TicketDetails from './core/manageticket/ticket-details';
import Logs from './core/logs/logs'; 
import NeedHelp from './core/help/needhelp'; 
import AddPassenger from './core/addpassenger';
import Ticket from './core/issueticket/ticket';
import Scanner from './core/scanner/scanner';
import NotFound from './core/notfound';
// Design system tokens + Bootstrap overrides. Must stay AFTER bootstrap.min.css.
import './css/theme.css';

function App() {
    return (
        <Router>
            <ToastContainer 
                position="top-right" 
                autoClose={3000} 
                hideProgressBar={false}
                newestOnTop
                closeOnClick
                rtl={false}
                pauseOnFocusLoss={false}
                draggable
                pauseOnHover
                theme="light"
                closeButton={CloseButton}
                toastClassName="custom-toast"
                progressClassName="custom-progress-bar"
            />
            <Routes>
                <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                {/* Opened from the forgot-password email; works logged in or out. */}
                <Route path="/reset-password" element={<ResetPassword />} />

                <Route
                    path="/"
                    element={
                        <ProtectedRoute>
                            <Dashboard />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<Navigate to="dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardScreen />} />
                    <Route path="issue-ticket" element={<IssueTicket />} />
                    <Route path="manage-trips" element={<ManageTrips />} />
                    <Route path="manage-tickets" element={<ManageTickets />} />
                    <Route path="passenger" element={<Passenger />} />
                    <Route path="passenger-info/:id" element={<PassengerInfo />} />
                    <Route path="reports" element={<Reports />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="profile" element={<ProfileCard />} />
                    <Route path="checkout" element={<Navigate to="/issue-ticket" replace />} />
                    <Route path="addtrip" element={<AddTrip />} />
                    <Route path="trip-details/:id" element={<TripDetails />} />
                    <Route path="ticket-details/:ticketNumber" element={<TicketDetails />} />
                    <Route path="logs" element={<Logs />} /> 
                    <Route path="need-help" element={<NeedHelp />} /> 
                    <Route path="add-passenger" element={<AddPassenger />} /> 
                    <Route path="ticket" element={<Ticket />} />
                    <Route path="scanner" element={<Scanner />} />
                    <Route path="*" element={<NotFound />} />
                </Route>
            </Routes>
        </Router>
    );
}

// Custom close button for toast
const CloseButton = ({ closeToast }) => (
    <button 
        className="custom-toast-close-button" 
        onClick={closeToast}
        aria-label="Close"
    >
        <span aria-hidden="true">×</span>
    </button>
);

export default App;
