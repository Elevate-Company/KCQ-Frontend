import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LuAlertCircle, LuArrowLeft, LuLoader2 } from 'react-icons/lu';
// Shared auth layout (.auth-*) lives in login.css.
import '../../css/auth/login.css';
import logo from '../../assets/Logo1.png';
import { checkResetLink, setNewPassword, PASSWORD_CHANGED_NOTICE } from '../../utils/passwordReset';

// Opened from the forgot-password email: /reset-password?uid=…&token=…
function ResetPassword() {
    const [params] = useSearchParams();
    const uid = params.get('uid');
    const token = params.get('token');
    const navigate = useNavigate();

    const [link, setLink] = useState({ state: 'checking', username: '', message: '' });
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        let active = true;
        checkResetLink(uid, token).then((result) => {
            if (!active) return;
            setLink(result.ok
                ? { state: 'ok', username: result.data.username, message: '' }
                : { state: 'bad', username: '', message: result.message });
        });
        return () => { active = false; };
    }, [uid, token]);

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (saving) return;
        if (password !== confirm) {
            setErrors({ confirm_password: 'Passwords do not match.' });
            return;
        }
        setSaving(true);
        setErrors({});
        const result = await setNewPassword(uid, token, password, confirm);
        setSaving(false);
        if (result.ok) {
            navigate('/login', { replace: true, state: { notice: PASSWORD_CHANGED_NOTICE } });
            return;
        }
        const first = (key) => (Array.isArray(result.data[key]) ? result.data[key][0] : '');
        if (first('new_password') || first('confirm_password')) {
            setErrors({ new_password: first('new_password'), confirm_password: first('confirm_password') });
        } else if (result.data.error) {
            setLink({ state: 'bad', username: '', message: result.data.error });
        } else {
            setErrors({ form: result.message });
        }
    };

    return (
        <div className="auth-page">
            <div className="auth-card">
                <img src={logo} alt="KCQ Express" className="auth-logo" />
                <div className="auth-intro">
                    <h1 className="auth-title">Set a new password</h1>
                    <p className="auth-sub">
                        {link.state === 'ok'
                            ? <>Choose a new password for <strong>{link.username}</strong>.</>
                            : 'Choose a new password for your staff account.'}
                    </p>
                </div>

                {link.state === 'checking' && (
                    <p className="auth-wait" role="status">
                        <LuLoader2 size={16} className="kcq-spinner" aria-hidden="true" /> Checking your reset link…
                    </p>
                )}

                {link.state === 'bad' && (
                    <>
                        <div className="kcq-alert tone-bad" role="alert">
                            <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                            <span>{link.message}</span>
                        </div>
                        <button type="button" className="btn btn-primary" onClick={() => navigate('/forgot-password')}>
                            Get a new link
                        </button>
                    </>
                )}

                {link.state === 'ok' && (
                    <form className="auth-form" onSubmit={handleSubmit} noValidate>
                        {errors.form && (
                            <div className="kcq-alert tone-bad" role="alert">
                                <LuAlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
                                <span>{errors.form}</span>
                            </div>
                        )}
                        <div className="kcq-field">
                            <label htmlFor="new-password" className="kcq-field-label">New password</label>
                            <input
                                type="password"
                                id="new-password"
                                className="kcq-input"
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                disabled={saving}
                                aria-invalid={Boolean(errors.new_password)}
                                aria-describedby="new-password-help"
                                required
                            />
                            <span id="new-password-help" className={errors.new_password ? 'kcq-error' : 'kcq-help'}>
                                {errors.new_password || 'At least 8 characters, not only numbers.'}
                            </span>
                        </div>
                        <div className="kcq-field">
                            <label htmlFor="confirm-password" className="kcq-field-label">Confirm new password</label>
                            <input
                                type="password"
                                id="confirm-password"
                                className="kcq-input"
                                autoComplete="new-password"
                                value={confirm}
                                onChange={(e) => setConfirm(e.target.value)}
                                disabled={saving}
                                aria-invalid={Boolean(errors.confirm_password)}
                                aria-describedby={errors.confirm_password ? 'confirm-password-error' : undefined}
                                required
                            />
                            {errors.confirm_password && (
                                <span id="confirm-password-error" className="kcq-error">{errors.confirm_password}</span>
                            )}
                        </div>
                        <button type="submit" className="btn btn-primary" disabled={saving || !password || !confirm} aria-busy={saving}>
                            {saving && <LuLoader2 size={16} className="kcq-spinner" aria-hidden="true" />}
                            {saving ? 'Saving…' : 'Save new password'}
                        </button>
                    </form>
                )}

                <button type="button" className="btn btn-ghost" onClick={() => navigate('/login')}>
                    <LuArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
                    Back to login
                </button>
            </div>
        </div>
    );
}

export default ResetPassword;
