import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Clock,
  KeyRound,
  LogOut,
  RefreshCw,
  Shield,
  ShieldAlert,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

function formatCountdown(seconds) {
  if (seconds == null) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString();
}

export default function DashboardPage() {
  const { user, session, permissions, logout, refreshSession } = useAuth();
  const navigate = useNavigate();

  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const [adminResult, setAdminResult] = useState(null);
  const [adminError, setAdminError] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      try {
        const data = await apiRequest('/dashboard');
        if (active) {
          setDashboardData(data);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Failed to load protected dashboard.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  const expiresAt = dashboardData?.session?.expiresAt || session?.expiresAt;

  useEffect(() => {
    if (!expiresAt) return undefined;
    const update = () => {
      const secs = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
      setRemainingSeconds(secs);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  async function handleRefreshSession() {
    setRefreshing(true);
    setError('');
    try {
      const updated = await refreshSession();
      setDashboardData((prev) => ({
        ...prev,
        session: {
          issuedAt: updated.issuedAt,
          expiresAt: updated.expiresAt,
        },
      }));
    } catch (err) {
      setError(err.message || 'Unable to refresh session.');
    } finally {
      setRefreshing(false);
    }
  }

  async function handleCheckAdminAccess() {
    setAdminLoading(true);
    setAdminError('');
    setAdminResult(null);
    try {
      const data = await apiRequest('/admin/users');
      setAdminResult(data);
    } catch (err) {
      setAdminError(`${err.status ? `${err.status} ` : ''}${err.message}`);
    } finally {
      setAdminLoading(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  if (loading) {
    return (
      <div className="center-loader">
        <div className="spinner" aria-label="Loading dashboard" />
      </div>
    );
  }

  const profile = dashboardData?.user || user;
  const activePermissions = dashboardData?.authorization?.permissions || permissions;
  const isExpiringSoon = remainingSeconds !== null && remainingSeconds <= 30;

  return (
    <main className="dashboard-page">
      <section className="hero-banner">
        <div>
          <h1>Welcome, {profile?.name}</h1>
          <p>
            Protected dashboard verified via JWT middleware. Your session and role permissions are
            enforced on the Express backend.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleRefreshSession}
            disabled={refreshing}
          >
            <RefreshCw size={16} />
            {refreshing ? 'Refreshing...' : 'Refresh JWT'}
          </button>
          <button type="button" className="btn btn-danger" onClick={handleLogout}>
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </section>

      {error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="grid-2">
        <article className="card">
          <div className="card-header">
            <h2 className="card-title">
              <UserIcon size={18} /> User Information
            </h2>
            <span className={`badge ${profile?.role === 'admin' ? 'badge-admin' : 'badge-user'}`}>
              {profile?.role}
            </span>
          </div>
          <div className="info-list">
            <div className="info-row">
              <span className="info-label">Full Name</span>
              <span className="info-value">{profile?.name}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Email</span>
              <span className="info-value">{profile?.email}</span>
            </div>
            <div className="info-row">
              <span className="info-label">User ID</span>
              <span className="info-value mono">{profile?.id}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Account Created</span>
              <span className="info-value">{formatDate(profile?.createdAt)}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Last Login</span>
              <span className="info-value">{formatDate(profile?.lastLoginAt)}</span>
            </div>
          </div>
        </article>

        <article className="card">
          <div className="card-header">
            <h2 className="card-title">
              <Clock size={18} /> JWT Token &amp; Expiration
            </h2>
            <span className={`badge ${isExpiringSoon ? 'badge-expiring' : 'badge-live'}`}>
              {isExpiringSoon ? 'Expiring Soon' : 'Active'}
            </span>
          </div>
          <div className="info-list">
            <div className="info-row">
              <span className="info-label">Time Remaining</span>
              <span className="info-value mono" style={{ fontSize: '1.1rem' }}>
                {formatCountdown(remainingSeconds)}
              </span>
            </div>
            <div className="info-row">
              <span className="info-label">Issued At</span>
              <span className="info-value">
                {formatDate(dashboardData?.session?.issuedAt || session?.issuedAt)}
              </span>
            </div>
            <div className="info-row">
              <span className="info-label">Expires At</span>
              <span className="info-value">{formatDate(expiresAt)}</span>
            </div>
            <div className="info-row">
              <span className="info-label">Granted Permissions</span>
              <div className="pill-list" style={{ justifyContent: 'flex-end', marginTop: 0 }}>
                {activePermissions.map((perm) => (
                  <span key={perm} className="pill mono">
                    {perm}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </article>
      </div>

      <article className="card">
        <div className="card-header">
          <h2 className="card-title">
            <KeyRound size={18} /> Role-Based Authorization (RBAC)
          </h2>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleCheckAdminAccess}
            disabled={adminLoading}
          >
            <Users size={15} />
            {adminLoading ? 'Checking...' : 'Test /api/admin/users'}
          </button>
        </div>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          This endpoint is guarded by both JWT verification (<code className="mono">protect</code>)
          and role authorization (<code className="mono">authorize(&apos;admin&apos;)</code>).
          Standard users receive <code className="mono">403 Forbidden</code>; admins receive the
          registered user directory.
        </p>

        {adminError && (
          <div className="alert alert-error" style={{ marginTop: '1rem', marginBottom: 0 }}>
            <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{adminError}</span>
          </div>
        )}

        {adminResult && (
          <div style={{ marginTop: '1rem' }}>
            <div className="alert alert-success">
              <Shield size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                {adminResult.message} Showing {adminResult.totalUsers} registered account(s).
              </span>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {adminResult.users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td className="mono">{u.email}</td>
                      <td>
                        <span className={`badge ${u.role === 'admin' ? 'badge-admin' : 'badge-user'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>{formatDate(u.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </article>
    </main>
  );
}
