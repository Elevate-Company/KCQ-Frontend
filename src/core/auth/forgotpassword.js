import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LuArrowLeft } from 'react-icons/lu';
// Shared auth layout (.auth-*) lives in login.css.
import '../../css/auth/login.css';
import '../../css/auth/forgotpassword.css';
import logo from '../../assets/Logo1.png';

function ForgotPassword() {
    const [email, setEmail] = useState('');
    const navigate = useNavigate();

    const handleSubmit = (event) => {
        event.preventDefault();
        alert("Reset link sent to: " + email);
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <img src={logo} alt="KCQ Express" className="auth-logo" />
                <div className="auth-intro">
                    <h1 className="auth-title">Forgot password</h1>
                    <p className="auth-sub">
                        Enter the email on your employee account and we’ll send you a link to reset your password.
                    </p>
                </div>
                <form className="auth-form" onSubmit={handleSubmit}>
                    <div className="kcq-field">
                        <label htmlFor="email" className="kcq-field-label">
                            Email
                        </label>
                        <input
                            type="email"
                            className="kcq-input"
                            id="email"
                            placeholder="Enter your email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>
                    <button type="submit" className="btn btn-primary">
                        Send reset link
                    </button>
                    <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => navigate('/login')}
                    >
                        <LuArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                        Back to login
                    </button>
                </form>
            </div>
        </div>
    );
}

export default ForgotPassword;
