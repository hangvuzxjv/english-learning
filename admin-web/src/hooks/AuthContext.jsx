import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from '../services/api';
import { getTokenExpiry } from '../utils/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem('accessToken'));
  const [checkingSession, setCheckingSession] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('adminUser');
    setAccessToken(null);
    setUser(null);
  }, []);

  const saveSession = useCallback((token, nextUser) => {
    localStorage.setItem('accessToken', token);
    localStorage.setItem('adminUser', JSON.stringify(nextUser));
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(() => {});
  }, [logout]);

  useEffect(() => {
    let active = true;
    async function validateSession() {
      const token = localStorage.getItem('accessToken');
      if (!token || getTokenExpiry(token) <= Date.now()) {
        logout();
        if (active) setCheckingSession(false);
        return;
      }

      try {
        const { data } = await api.get('/api/auth/me');
        const currentUser = data.data?.user;
        if (!currentUser || currentUser.role !== 'admin') {
          logout();
        } else if (active) {
          setUser(currentUser);
          setAccessToken(token);
          localStorage.setItem('adminUser', JSON.stringify(currentUser));
        }
      } catch {
        logout();
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    validateSession();
    return () => { active = false; };
  }, [logout]);

  useEffect(() => {
    if (!accessToken) return undefined;
    const expiresAt = getTokenExpiry(accessToken);
    const timeout = window.setTimeout(logout, Math.max(0, expiresAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [accessToken, logout]);

  const value = useMemo(() => ({
    user,
    accessToken,
    checkingSession,
    logout,
    saveSession,
  }), [user, accessToken, checkingSession, logout, saveSession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
