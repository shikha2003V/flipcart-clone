import React, { createContext, useCallback, useContext, useState } from 'react';
import { apiRequest, setAuthToken } from '../lib/api';
import type { User } from '../types/store';

interface AuthContextValue {
  user: User | null;
  authModalMode: 'login' | 'register' | null;
  openAuthModal: (mode: 'login' | 'register') => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (payload: { fullName: string; phone: string; gender: string }) => Promise<User>;
  setAuthenticatedSession: (token: string, user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);

  const setAuthenticatedSession = useCallback((token: string, nextUser: User) => {
    setAuthToken(token);
    setUser(nextUser);
  }, []);

  const openAuthModal = useCallback((mode: 'login' | 'register') => {
    setAuthModalMode(mode);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalMode(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: User }>('/api/accounts/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setUser(res.user);
    setAuthModalMode(null);
    return res.user;
  }, []);

  const register = useCallback(
    async (payload: { email: string; password: string; fullName: string; phone?: string }) => {
      const res = await apiRequest<{ token: string; user: User }>('/api/accounts/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthToken(res.token);
      setUser(res.user);
      setAuthModalMode(null);
      return res.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/accounts/logout', { method: 'POST' });
    } catch {
      // Clear local session regardless
    }
    setAuthToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: User }>('/api/accounts/me');
      setUser(res.user);
    } catch {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(
    async (payload: { fullName: string; phone: string; gender: string }) => {
      const res = await apiRequest<{ user: User }>('/api/accounts/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setUser(res.user);
      return res.user;
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        logout,
        refreshUser,
        updateProfile,
        setAuthenticatedSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
