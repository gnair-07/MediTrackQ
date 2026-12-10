import React, { createContext, useContext, useState } from 'react';
import type { StaffLoginResponse, StaffRole } from '../types/queue';

interface StaffSession {
  accessToken: string;
  user: {
    id: string;
    clinic_id: string;
    doctor_id: string | null;
    email: string;
    full_name: string;
    role: StaffRole;
  };
}

interface AuthContextValue {
  session: StaffSession | null;
  saveSession: (loginRes: StaffLoginResponse) => void;
  logout: () => void;
}

const STORAGE_KEY = 'sqcare_staff_session';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<StaffSession | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as StaffSession;
      if (!parsed?.accessToken || !parsed?.user?.role) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
  });

  const saveSession = (loginRes: StaffLoginResponse) => {
    const rawAny = loginRes as unknown as Record<string, any>;
    const u = loginRes.user ?? rawAny;
    const next: StaffSession = {
      accessToken: loginRes.access_token,
      user: {
        id: u.id ?? u.user_id ?? '',
        clinic_id: u.clinic_id ?? '',
        doctor_id: u.doctor_id ?? null,
        email: u.email ?? '',
        full_name: u.full_name ?? 'Staff Member',
        role: (u.role as StaffRole) ?? 'DOCTOR',
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setSession(next);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ session, saveSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
