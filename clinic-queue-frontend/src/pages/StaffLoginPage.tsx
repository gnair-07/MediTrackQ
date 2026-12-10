import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ClipboardList, KeyRound, Lock, Mail, ShieldCheck, Stethoscope, UserCog } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { StaffRole } from '../types/queue';

function routeForRole(role: StaffRole): string {
  switch (role) {
    case 'DOCTOR':
      return '/doctor/chamber';
    case 'RECEPTIONIST':
      return '/desk';
    case 'CLINIC_ADMIN':
      return '/admin';
  }
}

export const StaffLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { saveSession } = useAuth();
  const [email, setEmail] = useState('ananya.rao@citycare.in');
  const [password, setPassword] = useState('ClinicPass@2026');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await api.loginStaff(email, password);
      saveSession(res);
      navigate(routeForRole(res.user?.role ?? (res as any).role));
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 sm:px-6">
      <div className="uv-card animate-reveal-up rounded-3xl p-7 sm:p-9">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#8A5CF5] text-white shadow-lg shadow-[#8A5CF5]/30">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-bold text-white">Clinical Staff Portal</h1>
            <p className="text-xs text-[#BFCBCF]/75">Role-Based JWT Access • City Care OPD</p>
          </div>
        </div>

        {/* All 3 Staff Role Presets */}
        <div className="mt-6 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setEmail('ananya.rao@citycare.in');
              setPassword('ClinicPass@2026');
            }}
            className={`flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2.5 text-[11px] font-bold transition ${
              email === 'ananya.rao@citycare.in'
                ? 'border-[#8A5CF5] bg-[#8A5CF5] text-white'
                : 'border-[#BFCBCF]/20 bg-[#1A0335]/60 text-[#BFCBCF] hover:border-[#8A5CF5]/50'
            }`}
          >
            <Stethoscope className="h-3.5 w-3.5" />
            Doctor
          </button>

          <button
            type="button"
            onClick={() => {
              setEmail('reception@citycare.in');
              setPassword('ClinicPass@2026');
            }}
            className={`flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2.5 text-[11px] font-bold transition ${
              email === 'reception@citycare.in'
                ? 'border-[#8A5CF5] bg-[#8A5CF5] text-white'
                : 'border-[#BFCBCF]/20 bg-[#1A0335]/60 text-[#BFCBCF] hover:border-[#8A5CF5]/50'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            Reception
          </button>

          <button
            type="button"
            onClick={() => {
              setEmail('admin@citycare.in');
              setPassword('ClinicPass@2026');
            }}
            className={`flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2.5 text-[11px] font-bold transition ${
              email === 'admin@citycare.in'
                ? 'border-[#8A5CF5] bg-[#8A5CF5] text-white'
                : 'border-[#BFCBCF]/20 bg-[#1A0335]/60 text-[#BFCBCF] hover:border-[#8A5CF5]/50'
            }`}
          >
            <UserCog className="h-3.5 w-3.5" />
            Admin
          </button>
        </div>

        <form onSubmit={handleLogin} className="mt-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-bold text-rose-200">
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#BFCBCF]/80">
              Staff Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[#8A5CF5]" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-2xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 py-3 pr-4 pl-10 text-sm font-medium text-white focus:border-[#8A5CF5] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[#BFCBCF]/80">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-[#8A5CF5]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-2xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 py-3 pr-4 pl-10 text-sm font-medium text-white focus:border-[#8A5CF5] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8A5CF5] px-5 py-3.5 text-xs font-extrabold uppercase tracking-[0.16em] text-white shadow-lg shadow-[#8A5CF5]/30 transition hover:bg-[#7A48EE] disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" />
            {submitting ? 'Authenticating...' : 'Enter Workspace'}
          </button>
        </form>
      </div>
    </div>
  );
};
