import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Clock, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, authNotice, clearAuthNotice } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [expiresIn, setExpiresIn] = useState('15m');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    clearAuthNotice();
    setSubmitting(true);

    try {
      await login({ email, password, expiresIn });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to log in.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoAdmin() {
    setEmail('admin@authflow.dev');
    setPassword('Admin@1234');
    setError('');
    clearAuthNotice();
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-header">
          <h1>Welcome back</h1>
          <p>Sign in with your email and password to access your dashboard.</p>
        </div>

        {authNotice && (
          <div className="alert alert-warning" role="status">
            <Clock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{authNotice}</span>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          <div className="field">
            <label htmlFor="login-email">Email address</label>
            <div className="input-wrap">
              <Mail size={16} className="input-icon" />
              <input
                id="login-email"
                type="email"
                className="input has-icon"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <div className="input-wrap">
              <Lock size={16} className="input-icon" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                className="input has-icon has-toggle"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
              />
              <button
                type="button"
                className="toggle-password"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="field">
            <label htmlFor="token-ttl">JWT Expiration Window</label>
            <select
              id="token-ttl"
              className="select"
              value={expiresIn}
              onChange={(e) => setExpiresIn(e.target.value)}
            >
              <option value="15m">15 minutes (Standard)</option>
              <option value="1h">1 hour</option>
              <option value="1m">1 minute (Quick expiry test)</option>
              <option value="10s">10 seconds (Instant expiry demo)</option>
            </select>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="demo-box">
          <div className="demo-box-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={14} /> Demo Admin Credentials
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={fillDemoAdmin}>
              Autofill
            </button>
          </div>
          <div className="mono">admin@authflow.dev / Admin@1234</div>
        </div>

        <p className="auth-footer">
          Don&apos;t have an account? <Link to="/register">Create one</Link>
        </p>
      </section>
    </main>
  );
}
