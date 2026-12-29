import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LuAlertCircle, LuArrowLeft, LuCheckCircle2, LuLoader2 } from 'react-icons/lu';
// Shared auth layout (.auth-*) lives in login.css.
import '../../css/auth/login.css';
import '../../css/auth/forgotpassword.css';
import logo from '../../assets/Logo1.png';
import { requestResetLink } from '../../utils/passwordReset';

function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (sending) return;
        setSending(true);
        setError('');
        setSent('');
        const result = await requestResetLink(email.trim());
        setSending(false);
        if (result.ok) setSent(result.data.message);
        else setError(result.message);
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
                {sent && (
                    <div className="kcq-alert tone-ok" role="status">
                        <LuCheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                        <span>{sent}</span>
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
                            disabled={sending}
                            required
                        />
                        <span className="kcq-help">
                            No email on your account, or nothing arrived? Ask your admin to reset your password.
                        </span>
                    </div>
                    <button type="submit" className="btn btn-primary" disabled={sending} aria-busy={sending}>
                        {sending && <LuLoader2 size={16} className="kcq-spinner" aria-hidden="true" />}
                        {sending ? 'Sending…' : sent ? 'Send again' : 'Send reset link'}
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
