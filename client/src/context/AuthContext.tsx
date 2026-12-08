import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiRequest } from '@/lib/api';
import type { AuthUser } from '@/types/portfolio';

declare global {
  interface Window {
    catalyst?: {
      auth?: {
        signIn: (containerId: string, config?: Record<string, unknown>) => void;
        signOut: (redirectUrl?: string) => void;
      };
    };
  }
}

interface AuthContextValue {
  authenticated: boolean;
  isAdmin: boolean;
  user: AuthUser | null;
  loading: boolean;
  checked: boolean;
  refreshAuth: () => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(false);

  const refreshAuth = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<{
        authenticated: boolean;
        isAdmin: boolean;
        user: AuthUser | null;
      }>('/auth/me');
      setAuthenticated(data.authenticated);
      setIsAdmin(data.isAdmin);
      setUser(data.user);
    } catch {
      setAuthenticated(false);
      setIsAdmin(false);
      setUser(null);
    } finally {
      setLoading(false);
      setChecked(true);
    }
  }, []);

  const signOut = useCallback(() => {
    const isPinSession = user?.user_id === 'admin-local';
    void apiRequest('/auth/logout', { method: 'POST' })
      .catch(() => {})
      .finally(() => {
        setAuthenticated(false);
        setIsAdmin(false);
        setUser(null);
        const redirect = `${window.location.origin}${window.location.pathname}#/admin/login`;
        const isLocalHost =
          window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
        if (!isPinSession && !isLocalHost && window.catalyst?.auth?.signOut) {
          try {
            window.catalyst.auth.signOut(redirect);
            return;
          } catch {
            // Fall through to hash redirect
          }
        }
        window.location.hash = '#/admin/login';
      });
  }, [user?.user_id]);

  return (
    <AuthContext.Provider
      value={{ authenticated, isAdmin, user, loading, checked, refreshAuth, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
