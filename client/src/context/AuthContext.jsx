import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setUnauthorizedHandler } from '../api/client';

const AuthContext = createContext(null);

const TOKEN_KEY = 'auth_token';

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));
  const [authNotice, setAuthNotice] = useState('');

  const clearSession = useCallback((notice = '') => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setPermissions([]);
    setSession(null);
    if (notice) {
      setAuthNotice(notice);
    }
  }, []);

  const applyAuthData = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setPermissions(data.permissions || []);
    setSession({
      issuedAt: data.issuedAt,
      expiresAt: data.expiresAt,
      expiresIn: data.expiresIn,
    });
    setAuthNotice('');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((errData) => {
      const message =
        errData?.code === 'TOKEN_EXPIRED'
          ? 'Your session has expired. Please log in again.'
          : errData?.message || 'Session ended. Please log in again.';
      clearSession(message);
    });
  }, [clearSession]);

  // Verify existing token on app mount
  useEffect(() => {
    let active = true;
    async function hydrate() {
      const stored = localStorage.getItem(TOKEN_KEY);
      if (!stored) {
        if (active) setLoading(false);
        return;
      }
      try {
        const data = await apiRequest('/auth/me', { token: stored });
        if (!active) return;
        setToken(stored);
        setUser(data.user);
        setPermissions(data.permissions || []);
        setSession(data.session || null);
      } catch {
        if (active) {
          clearSession();
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [clearSession]);

  // Automatic client-side expiration check aligned with JWT exp
  useEffect(() => {
    if (!token || !session?.expiresAt) return undefined;

    const msRemaining = session.expiresAt - Date.now();
    if (msRemaining <= 0) {
      clearSession('Your session has expired. Please log in again.');
      return undefined;
    }

    const timer = setTimeout(() => {
      clearSession('Your session has expired. Please log in again.');
    }, msRemaining + 250);

    return () => clearTimeout(timer);
  }, [token, session?.expiresAt, clearSession]);

  const register = useCallback(
    async ({ name, email, password }) => {
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: { name, email, password },
        skipUnauthorizedHandler: true,
      });
      applyAuthData(data);
      return data;
    },
    [applyAuthData]
  );

  const login = useCallback(
    async ({ email, password, expiresIn }) => {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email, password, expiresIn },
        skipUnauthorizedHandler: true,
      });
      applyAuthData(data);
      return data;
    },
    [applyAuthData]
  );

  const refreshSession = useCallback(async () => {
    const data = await apiRequest('/auth/refresh', {
      method: 'POST',
    });
    applyAuthData(data);
    return data;
  }, [applyAuthData]);

  const logout = useCallback(async () => {
    try {
      if (localStorage.getItem(TOKEN_KEY)) {
        await apiRequest('/auth/logout', {
          method: 'POST',
          skipUnauthorizedHandler: true,
        });
      }
    } catch {
      // Clear client state regardless of server error
    } finally {
      clearSession('');
    }
  }, [clearSession]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        permissions,
        session,
        loading,
        isAuthenticated: Boolean(token && user),
        authNotice,
        clearAuthNotice: () => setAuthNotice(''),
        register,
        login,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
