import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole } from '../types';
import { setToken, setUnauthorizedHandler, API } from '../services/api';
import { saveSession, loadSession, clearSession } from '../services/storage';

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (token: string, user: any) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

function normalizeRole(rawRole?: string): UserRole {
  const upper = String(rawRole || 'STUDENT').toUpperCase();
  if (upper === 'TUTOR') return 'TUTOR';
  if (upper === 'TEACHER') return 'TEACHER';
  if (upper === 'ADMIN') return 'ADMIN';
  return 'STUDENT';
}

function normalizeUser(raw: any): User {
  const role = normalizeRole(raw?.role);
  return {
    ...raw,
    full_name: raw?.full_name || raw?.name || 'CetBuddy User',
    role
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [token, setAuthTokenState] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const logout = useCallback(async () => {
    try {
      if (token) {
        await API.logout().catch(() => {});
      }
    } finally {
      setToken(null);
      setAuthTokenState(null);
      setUser(null);
      setRole(null);
      await clearSession();
    }
  }, [token]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  // Restore saved authenticated session only if a real JWT token exists
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { token: storedToken, user: storedUser } = await loadSession();
        if (storedToken) {
          setToken(storedToken);
          try {
            const me = await API.getMe();
            if (active && me.success && me.user) {
              const normalized = normalizeUser(me.user);
              setAuthTokenState(storedToken);
              setUser(normalized);
              setRole(normalized.role);
              await saveSession(storedToken, normalized);
            } else if (active) {
              await clearSession();
              setToken(null);
            }
          } catch (err: any) {
            // If token is invalid/expired (401/403), clear session; if network unreachable, restore cached user
            if (err?.status === 401 || err?.status === 403) {
              await clearSession();
              setToken(null);
            } else if (active && storedUser) {
              const normalized = normalizeUser(storedUser);
              setAuthTokenState(storedToken);
              setUser(normalized);
              setRole(normalized.role);
            }
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const login = async (newToken: string, rawUser: any) => {
    const normalized = normalizeUser(rawUser);
    setToken(newToken);
    setAuthTokenState(newToken);
    setUser(normalized);
    setRole(normalized.role);
    await saveSession(newToken, normalized);
  };

  const refreshUser = async () => {
    try {
      const data = await API.getMe();
      if (data.success && data.user && token) {
        const normalized = normalizeUser(data.user);
        setUser(normalized);
        setRole(normalized.role);
        await saveSession(token, normalized);
      }
    } catch {
      // ignore transient error
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        token,
        isAuthenticated: Boolean(token && user),
        loading,
        login,
        logout,
        refreshUser
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
