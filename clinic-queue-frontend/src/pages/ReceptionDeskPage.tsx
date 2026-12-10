import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Phone,
  RefreshCw,
  UserX,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, CLINIC_SLUG } from '../services/api';
import type { DeskTokenItem } from '../types/queue';

export const ReceptionDeskPage: React.FC = () => {
  const { session } = useAuth();
  const [tokens, setTokens] = useState<DeskTokenItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    if (!session) return;
    try {
      const res = await api.getDeskQueue(session.accessToken);
      setTokens(res.tokens);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load front-desk queue');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    const source = new EventSource(`/api/public/clinics/${CLINIC_SLUG}/live-stream`);
    source.onmessage = () => loadQueue();
    return () => source.close();
  }, [loadQueue]);

  if (!session) {
    return <Navigate to="/staff/login" replace />;
  }

  const handleAction = async (
    tokenId: string,
    targetStatus: string,
    priorityWeight?: number,
    reason?: string
  ) => {
    setBusyId(tokenId);
    setError(null);
    try {
      await api.transitionDeskToken(session.accessToken, tokenId, {
        target_status: targetStatus,
        priority_weight: priorityWeight,
        reason,
      });
      await loadQueue();
    } catch (err: any) {
      setError(err.message || 'Transition failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="rounded-full border border-[#8A5CF5]/40 bg-[#4D1D80]/50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#BFCBCF]">
            Front-Desk Triage & Exception Control
          </span>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white">
            Receptionist Queue Desk
          </h1>
        </div>

        <button
          type="button"
          onClick={loadQueue}
          className="inline-flex items-center gap-2 rounded-full border border-[#8A5CF5]/50 bg-[#4D1D80]/50 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#8A5CF5]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Board
        </button>
      </div>

      {error && (
        <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm font-bold text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm font-bold text-[#BFCBCF]">
          Loading today&apos;s OPD roster...
        </div>
      ) : (
        <div className="uv-card overflow-x-auto rounded-3xl">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#BFCBCF]/15 bg-[#4D1D80]/70 text-xs font-bold uppercase tracking-wider text-white">
              <tr>
                <th className="px-5 py-4">Token</th>
                <th className="px-5 py-4">Patient & Contact</th>
                <th className="px-5 py-4">Doctor</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Desk Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#BFCBCF]/10">
              {tokens.map((t) => {
                const isTerminal =
                  t.current_status === 'COMPLETED' ||
                  t.current_status === 'FORFEITED_NO_SHOW' ||
                  t.current_status === 'CANCELLED';

                return (
                  <tr key={t.token_id} className="transition hover:bg-[#4D1D80]/25">
                    <td className="px-5 py-4 font-mono font-extrabold text-white">
                      {t.display_code}
                      {t.priority_weight > 0 && (
                        <span className="ml-2 rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] text-rose-200">
                          P{t.priority_weight}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-bold text-white">{t.patient_full_name}</div>
                      <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs text-[#BFCBCF]/75">
                        <Phone className="h-3 w-3 text-[#8A5CF5]" />
                        {t.patient_phone}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-white">{t.doctor_name}</div>
                      <div className="text-xs text-[#BFCBCF]/65">{t.appointment_type}</div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full border border-[#8A5CF5]/40 bg-[#4D1D80]/60 px-3 py-1 text-xs font-bold text-white">
                        {t.current_status}
                      </span>
                      {t.bump_count > 0 && (
                        <div className="mt-1 text-[11px] font-semibold text-[#8A5CF5]">
                          Bumped {t.bump_count}x
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {!isTerminal ? (
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === t.token_id}
                            onClick={() =>
                              handleAction(t.token_id, 'ARRIVED_WAITING', undefined, 'Front-desk check-in')
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#8A5CF5] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#7A48EE]"
                          >
                            <CheckCircle className="h-3.5 w-3.5" />
                            Arrived
                          </button>

                          <button
                            type="button"
                            disabled={busyId === t.token_id}
                            onClick={() =>
                              handleAction(t.token_id, 'ARRIVED_WAITING', 10, 'Emergency priority escalation')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#8A5CF5]/60 bg-[#4D1D80]/50 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#8A5CF5]"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            Urgent
                          </button>

                          <button
                            type="button"
                            disabled={busyId === t.token_id}
                            onClick={() =>
                              handleAction(t.token_id, 'BUMPED_DELAYED', undefined, 'Patient delayed')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-[#BFCBCF]/25 px-2.5 py-1.5 text-xs font-bold text-[#BFCBCF] hover:border-[#8A5CF5] hover:text-white"
                          >
                            <Clock className="h-3.5 w-3.5" />
                            Bump
                          </button>

                          <button
                            type="button"
                            disabled={busyId === t.token_id}
                            onClick={() =>
                              handleAction(t.token_id, 'FORFEITED_NO_SHOW', undefined, 'Marked no-show')
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-950/60"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            No-Show
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-[#BFCBCF]/45">Closed</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
