import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Activity, FileCheck2, Plus, RefreshCw, ShieldAlert, Stethoscope, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { AdminOverviewResponse, AuditEventItem } from '../types/queue';

const DEFAULT_DEPT_ID = '072dbe65-8daf-45dc-83b4-a02fe348b578';

export const AdminDashboardPage: React.FC = () => {
  const { session } = useAuth();
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Onboard Doctor Form State
  const [showAddDoc, setShowAddDoc] = useState(false);
  const [docName, setDocName] = useState('');
  const [docRoom, setDocRoom] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docPass, setDocPass] = useState('ClinicPass@2026');
  const [creatingDoc, setCreatingDoc] = useState(false);

  const loadAdminData = useCallback(async () => {
    if (!session) return;
    try {
      const [ov, logs] = await Promise.all([
        api.getAdminOverview(session.accessToken),
        api.getAuditLogs(session.accessToken),
      ]);
      setOverview(ov);
      setAuditLogs(logs.events);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load admin overview');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!session) {
    return <Navigate to="/staff/login" replace />;
  }

  const handleToggleDoctor = async (doctorId: string) => {
    try {
      await api.toggleDoctorAvailability(session.accessToken, doctorId);
      await loadAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to update doctor availability');
    }
  };

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingDoc(true);
    setError(null);
    try {
      await api.createDoctorWithAccount(session.accessToken, {
        department_id: DEFAULT_DEPT_ID,
        full_name: docName,
        room_number: docRoom,
        email: docEmail,
        password: docPass,
      });
      setDocName('');
      setDocRoom('');
      setDocEmail('');
      setShowAddDoc(false);
      await loadAdminData();
    } catch (err: any) {
      setError(err.message || 'Failed to onboard doctor');
    } finally {
      setCreatingDoc(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="rounded-full border border-[#8A5CF5]/40 bg-[#4D1D80]/50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#BFCBCF]">
            Clinic Operations & Compliance Ledger
          </span>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white">
            Clinic Admin Command Center
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowAddDoc((v) => !v)}
            className="inline-flex items-center gap-2 rounded-full bg-[#8A5CF5] px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg shadow-[#8A5CF5]/30 hover:bg-[#7A48EE]"
          >
            <UserPlus className="h-3.5 w-3.5" />
            {showAddDoc ? 'Close Form' : 'Onboard Doctor'}
          </button>

          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center gap-2 rounded-full border border-[#8A5CF5]/50 bg-[#4D1D80]/50 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#8A5CF5]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm font-bold text-rose-200">
          <ShieldAlert className="h-4 w-4" />
          {error}
        </div>
      )}

      {/* Atomic Doctor Onboarding Drawer */}
      {showAddDoc && (
        <form
          onSubmit={handleCreateDoctor}
          className="uv-card animate-reveal-up mb-8 grid gap-4 rounded-3xl border border-[#8A5CF5]/50 p-6 sm:grid-cols-5"
        >
          <input
            type="text"
            required
            placeholder="Dr. Full Name"
            value={docName}
            onChange={(e) => setDocName(e.target.value)}
            className="rounded-xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#BFCBCF]/45 focus:border-[#8A5CF5] focus:outline-none"
          />
          <input
            type="text"
            placeholder="Chamber (e.g. Chamber 104)"
            value={docRoom}
            onChange={(e) => setDocRoom(e.target.value)}
            className="rounded-xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#BFCBCF]/45 focus:border-[#8A5CF5] focus:outline-none"
          />
          <input
            type="email"
            required
            placeholder="doctor@citycare.in"
            value={docEmail}
            onChange={(e) => setDocEmail(e.target.value)}
            className="rounded-xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 px-3.5 py-2.5 text-sm text-white placeholder:text-[#BFCBCF]/45 focus:border-[#8A5CF5] focus:outline-none"
          />
          <input
            type="text"
            required
            minLength={8}
            placeholder="Initial Password"
            value={docPass}
            onChange={(e) => setDocPass(e.target.value)}
            className="rounded-xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 px-3.5 py-2.5 font-mono text-sm text-white focus:border-[#8A5CF5] focus:outline-none"
          />
          <button
            type="submit"
            disabled={creatingDoc}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#8A5CF5] px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-white hover:bg-[#7A48EE] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {creatingDoc ? 'Saving...' : 'Create Account'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm font-bold text-[#BFCBCF]">
          Loading clinic metrics & audit trail...
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          {overview && (
            <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-5">
              {[
                { label: 'Total Today', val: overview.metrics.total_today },
                { label: 'Waiting', val: overview.metrics.waiting },
                { label: 'In Consult', val: overview.metrics.in_consultation },
                { label: 'Completed', val: overview.metrics.completed },
                { label: 'No-Shows', val: overview.metrics.no_shows },
              ].map((kpi) => (
                <div key={kpi.label} className="uv-card rounded-2xl p-5 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#BFCBCF]/65">
                    {kpi.label}
                  </p>
                  <p className="font-mono mt-1.5 text-3xl font-extrabold text-white">
                    {kpi.val}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Doctors Roster */}
          <div className="uv-card mb-8 rounded-3xl p-6">
            <h2 className="mb-4 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#8A5CF5]">
              <Stethoscope className="h-4 w-4" />
              Active Specialists & Chamber Sessions
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {overview?.doctors.map((doc) => (
                <div
                  key={doc.doctor_id}
                  className="flex items-center justify-between rounded-2xl border border-[#BFCBCF]/15 bg-[#1A0335]/70 p-4"
                >
                  <div>
                    <div className="text-base font-bold text-white">{doc.full_name}</div>
                    <div className="text-xs text-[#BFCBCF]/75">
                      {doc.department} • {doc.room_number || 'OPD'} • Session: {doc.session_status}
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-[#8A5CF5]">
                      Serving:{' '}
                      {doc.current_serving_token > 0
                        ? `T-${String(doc.current_serving_token).padStart(3, '0')}`
                        : '—'}{' '}
                      • Waiting: {doc.waiting_count}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleToggleDoctor(doc.doctor_id)}
                    className={`rounded-full border px-4 py-2 text-xs font-bold uppercase tracking-wider transition ${
                      doc.is_available
                        ? 'border-[#8A5CF5] bg-[#8A5CF5] text-white'
                        : 'border-[#BFCBCF]/30 bg-transparent text-[#BFCBCF]'
                    }`}
                  >
                    {doc.is_available ? 'Available' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Immutable Audit Ledger */}
          <div className="uv-card rounded-3xl p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#8A5CF5]">
                <FileCheck2 className="h-4 w-4" />
                Immutable Queue Audit Ledger (Append-Only)
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#BFCBCF]/70">
                <Activity className="h-3.5 w-3.5 text-[#8A5CF5]" />
                Latest {auditLogs.length} transitions
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#BFCBCF]/15 font-bold uppercase tracking-wider text-[#BFCBCF]/65">
                  <tr>
                    <th className="py-2.5 pr-4">Event #</th>
                    <th className="py-2.5 pr-4">Token</th>
                    <th className="py-2.5 pr-4">State Transition</th>
                    <th className="py-2.5 pr-4">Source Actor</th>
                    <th className="py-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#BFCBCF]/10">
                  {auditLogs.map((ev) => (
                    <tr key={ev.id} className="hover:bg-[#4D1D80]/20">
                      <td className="py-3 pr-4 font-mono font-bold text-[#8A5CF5]">#{ev.id}</td>
                      <td className="py-3 pr-4 font-bold text-white">
                        T-{String(ev.token_display_number).padStart(3, '0')} ({ev.patient_full_name})
                      </td>
                      <td className="py-3 pr-4 font-mono font-bold text-[#BFCBCF]">
                        {ev.previous_state || 'INIT'} → {ev.subsequent_state}
                      </td>
                      <td className="py-3 pr-4 font-mono text-[#BFCBCF]/80">{ev.source_actor}</td>
                      <td className="py-3 font-mono text-[#BFCBCF]/65">
                        {new Date(ev.event_timestamp).toLocaleTimeString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
