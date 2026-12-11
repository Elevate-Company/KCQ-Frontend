import React, { useState } from 'react';
import { API_BASE_URL } from '../../config';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { LuAlertCircle } from 'react-icons/lu';
import '../../css/auth/login.css';
import logo from '../../assets/Logo1.png';

function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');

        try {
            const apiUrl = API_BASE_URL;
            const response = await fetch(`${apiUrl}/api/auth/login/`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ username, password }),
            });

            const data = await response.json();

            if (!response.ok) {
                console.error('Login failed:', data);
                throw new Error(data.error || 'Login failed');
            }

            localStorage.setItem('accessToken', data.token);
            localStorage.setItem('firstName', data.first_name);
            localStorage.setItem('lastName', data.last_name);
            localStorage.setItem('username', data.username);
            localStorage.setItem('employeeNumber', data.employee_number);
            toast.success('Login successful!');
            navigate('/dashboard', { replace: true });

        } catch (error) {
            console.error('Error during login:', error);
            setError(error.message || 'Login failed. Please check your credentials and try again.');
            toast.error(error.message || 'Login failed. Please check your credentials and try again.');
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

                    <button type="submit" className="btn btn-primary auth-submit">Log in</button>
                </form>
            </div>
        </div>
    );
}

export default Login;
