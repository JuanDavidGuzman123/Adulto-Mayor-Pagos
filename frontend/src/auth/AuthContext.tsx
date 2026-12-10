import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, clearToken, getToken, setToken } from '../api/client';
import type { User } from '../types';

type AuthCtx = {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<User>;
  register: (data: { fullName: string; document: string; username: string; password: string; confirmPassword: string }) => Promise<User>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  applySession: (payload: { user: User; accessToken: string }) => void;
};

const Ctx = createContext<AuthCtx>(null as any);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = async () => {
    if (!getToken()) { setUser(null); setLoading(false); return; }
    try {
      const me = await api<User>('/api/auth/me');
      setUser(me);
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { refreshMe(); }, []);

  const applySession = (payload: { user: User; accessToken: string }) => {
    setToken(payload.accessToken);
    setUser(payload.user);
  };

  const login = async (username: string, password: string) => {
    const res = await api<{ user: User; accessToken: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    applySession(res);
    return res.user;
  };

  const register = async (data: { fullName: string; document: string; username: string; password: string; confirmPassword: string }) => {
    const res = await api<{ user: User; accessToken: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    applySession(res);
    return res.user;
  };

  const logout = () => { clearToken(); setUser(null); };

  return <Ctx.Provider value={{ user, loading, login, register, logout, refreshMe, applySession }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  return useContext(Ctx);
}
