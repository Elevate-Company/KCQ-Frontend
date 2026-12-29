import React, { useEffect, useState } from 'react';
import { API_BASE_URL } from '../../config';
import { clearSessionEnded, sessionEndedMessage } from '../../utils/session';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { LuAlertCircle, LuCheckCircle2, LuLoader2 } from 'react-icons/lu';
import '../../css/auth/login.css';
import logo from '../../assets/Logo1.png';

// After this long without an answer, say the server is waking up (Render's free plan sleeps).
const SLOW_MS = 5000;

function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [slow, setSlow] = useState(false);
    // Sent here because the saved login stopped working (see utils/session.js).
    const [notice] = useState(sessionEndedMessage);
    const navigate = useNavigate();
    // Sent here after setting a new password (see resetpassword.js).
    const done = useLocation().state?.notice || '';

    useEffect(() => { clearSessionEnded(); }, []);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (loading) return;
        setError('');
        setLoading(true);
        setSlow(false);
        const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);

        try {
            let response;
            try {
                response = await fetch(`${API_BASE_URL}/api/auth/login/`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password }),
                });
            } catch {
                throw new Error("Can't reach the server. Check the internet connection and try again.");
            }
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                throw new Error(data.error || data.detail
                    || (response.status >= 500 ? 'The server had a problem. Try again in a moment.' : 'Login failed. Check your username and password.'));
            }

            localStorage.setItem('accessToken', data.token);
            localStorage.setItem('firstName', data.first_name);
            localStorage.setItem('lastName', data.last_name);
            localStorage.setItem('username', data.username);
            localStorage.setItem('employeeNumber', data.employee_number);
            toast.success('Login successful!');
            navigate('/dashboard', { replace: true });
        } catch (err) {
            setError(err.message);
            toast.error(err.message);
            setLoading(false);
        } finally {
            clearTimeout(slowTimer);
            setSlow(false);
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <img src={logo} alt="KCQ Express" className="auth-logo" />
                <div className="auth-intro">
                    <h1 className="auth-title">Welcome to KCQ Express</h1>
                    <p className="auth-sub">Sign in with your username and password.</p>
                </div>
                {done && !error && (
                    <div className="kcq-alert tone-ok" role="status">
                        <LuCheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{done}</span>
                    </div>
                )}
                {notice && !done && !error && (
                    <div className="kcq-alert tone-warn" role="status">
                        <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{notice}</span>
                    </div>
                )}
                {error && (
                    <div className="kcq-alert tone-bad" role="alert">
                        <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{error}</span>
                    </div>
                )}
                <form className="auth-form" onSubmit={handleSubmit}>
                    <div className="kcq-field">
                        <label htmlFor="username" className="kcq-field-label">Username</label>
                        <input
                            type="text"
                            id="username"
                            name="username"
                            className="kcq-input"
                            placeholder="Enter your username"
                            autoComplete="username"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            disabled={loading}
                            required
                        />
                    </div>
                    <div className="kcq-field">
                        <label htmlFor="password" className="kcq-field-label">Password</label>
                        <input
                            type="password"
                            id="password"
                            name="password"
                            className="kcq-input"
                            placeholder="Enter your password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            disabled={loading}
                            required
                        />
                    </div>

                    <div className="auth-row">
                        <label className="auth-check" htmlFor="rememberMe">
                            <input type="checkbox" id="rememberMe" />
                            Remember me
                        </label>
                        <button
                            type="button"
                            className="btn btn-link"
                            onClick={() => navigate('/forgot-password')}
                        >
                            Forgot password?
                        </button>
                    </div>

                    <button type="submit" className="btn btn-primary auth-submit" disabled={loading} aria-busy={loading}>
                        {loading && <LuLoader2 size={16} className="kcq-spinner" aria-hidden="true" />}
                        {loading ? 'Signing in…' : 'Log in'}
                    </button>
                    {slow && (
                        <p className="auth-wait" role="status">
                            The server is waking up. This can take up to a minute.
                        </p>
                    )}
                </form>
            </div>
        </div>
    );
}

export default Login;
