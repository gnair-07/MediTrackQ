import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  Radio,
  RefreshCw,
  Users,
} from 'lucide-react';
import { api, CLINIC_SLUG } from '../services/api';
import type { TokenStatusResponse } from '../types/queue';

const STATUS_BADGE: Record<string, { label: string; highlight?: boolean }> = {
  BOOKED: { label: 'Booked • Remote Waiting' },
  ARRIVED_WAITING: { label: 'Checked In at Clinic' },
  CALLED_TO_CHAMBER: { label: 'Your Turn • Proceed to Chamber', highlight: true },
  IN_CONSULTATION: { label: 'Verified • In Consultation', highlight: true },
  COMPLETED: { label: 'Consultation Completed' },
  BUMPED_DELAYED: { label: 'Delayed • Re-queued' },
  FORFEITED_NO_SHOW: { label: 'Marked No-Show' },
  CANCELLED: { label: 'Token Cancelled' },
};

export const PatientTrackerPage: React.FC = () => {
  const { tokenId } = useParams<{ tokenId: string }>();
  const [token, setToken] = useState<TokenStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);

  const [qrInput, setQrInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const fetchLatest = useCallback(async () => {
    if (!tokenId) return;
    try {
      const data = await api.getTokenStatus(tokenId);
      setToken(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load token');
    } finally {
      setLoading(false);
    }
  }, [tokenId]);

  useEffect(() => {
    fetchLatest();
  }, [fetchLatest]);

  useEffect(() => {
    const slug = token?.clinic_slug || CLINIC_SLUG;
    const source = new EventSource(`/api/public/clinics/${slug}/live-stream`);

    source.onopen = () => setSseConnected(true);
    source.onmessage = () => fetchLatest();
    source.onerror = () => setSseConnected(false);

    return () => source.close();
  }, [token?.clinic_slug, fetchLatest]);

  const handleVerifyQR = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenId || !token) return;

    const trimmed = qrInput.trim();
    const parts = trimmed.split(':');
    const code = parts.length === 3 ? parts[2] : trimmed;

    setVerifyFeedback(null);
    setVerifying(true);
    try {
      await api.verifyPatientQR(tokenId, token.session_id, code);
      setVerifyFeedback({
        ok: true,
        msg: 'Chamber QR verified! Your consultation is now active.',
      });
      setQrInput('');
      await fetchLatest();
    } catch (err: any) {
      setVerifyFeedback({
        ok: false,
        msg: err.message || 'Invalid or expired chamber QR code',
      });
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center text-sm font-bold text-[#BFCBCF]">
        Loading live queue pass...
      </div>
    );
  }

  if (error || !token) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-base font-bold text-white">{error || 'Token not found'}</p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#8A5CF5] px-5 py-2.5 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Book a New Token
        </Link>
      </div>
    );
  }

  const badge = STATUS_BADGE[token.current_status] || { label: token.current_status };
  const canCheckIn =
    token.current_status === 'CALLED_TO_CHAMBER' ||
    token.current_status === 'ARRIVED_WAITING' ||
    token.current_status === 'BOOKED';

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      {/* Top Bar */}
      <div className="mb-5 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#BFCBCF] hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-[#8A5CF5]" />
          New Booking
        </Link>

        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#BFCBCF]">
            <Radio
              className={`h-3.5 w-3.5 ${
                sseConnected ? 'animate-pulse text-[#8A5CF5]' : 'opacity-40'
              }`}
            />
            {sseConnected ? 'SSE Live Stream' : 'Syncing'}
          </span>
          <button
            type="button"
            onClick={fetchLatest}
            title="Refresh Now"
            className="rounded-xl border border-[#BFCBCF]/20 bg-[#4D1D80]/40 p-2 text-[#BFCBCF] hover:border-[#8A5CF5] hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Holographic Digital Boarding-Pass Card */}
      <div className="uv-card animate-reveal-up overflow-hidden rounded-3xl border border-[#8A5CF5]/45">
        <div className="bg-gradient-to-br from-[#4D1D80] via-[#340E60] to-[#1A0335] px-6 py-7 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#BFCBCF]/75">
            {token.clinic_name}
          </p>
          <div className="font-mono mt-2 text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
            {token.display_code}
          </div>
          <div
            className={`mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold ${
              badge.highlight
                ? 'bg-[#8A5CF5] text-white shadow-lg shadow-[#8A5CF5]/40'
                : 'border border-[#BFCBCF]/25 bg-[#1A0335]/70 text-[#BFCBCF]'
            }`}
          >
            {badge.highlight && <CheckCircle2 className="h-3.5 w-3.5" />}
            {badge.label}
          </div>
        </div>

        {/* Perforated Divider */}
        <div className="relative flex items-center justify-between px-4">
          <div className="-ml-7 h-6 w-6 rounded-full border-r border-[#8A5CF5]/40 bg-[#1A0335]" />
          <div className="w-full border-t border-dashed border-[#BFCBCF]/20" />
          <div className="-mr-7 h-6 w-6 rounded-full border-l border-[#8A5CF5]/40 bg-[#1A0335]" />
        </div>

        {/* Live Telemetry Grid */}
        <div className="grid grid-cols-3 divide-x divide-[#BFCBCF]/12 px-4 py-5 text-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#BFCBCF]/60">
              Now Serving
            </p>
            <p className="mt-1 font-mono text-xl font-extrabold text-white">
              {token.current_serving_token > 0
                ? `T-${String(token.current_serving_token).padStart(3, '0')}`
                : '—'}
            </p>
          </div>
          <div>
            <p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#BFCBCF]/60">
              <Users className="h-3 w-3 text-[#8A5CF5]" />
              Ahead
            </p>
            <p className="mt-1 font-mono text-xl font-extrabold text-white">
              {token.patients_ahead}
            </p>
          </div>
          <div>
            <p className="flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#BFCBCF]/60">
              <Clock className="h-3 w-3 text-[#8A5CF5]" />
              Est. Wait
            </p>
            <p className="mt-1 font-mono text-xl font-extrabold text-[#8A5CF5]">
              {token.estimated_wait_mins}m
            </p>
          </div>
        </div>

        {/* Metadata */}
        <div className="space-y-2.5 border-t border-[#BFCBCF]/12 bg-[#1A0335]/50 px-6 py-5 text-sm">
          <div className="flex justify-between">
            <span className="text-[#BFCBCF]/65">Patient</span>
            <span className="font-bold text-white">{token.patient_full_name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#BFCBCF]/65">Specialist</span>
            <span className="font-bold text-white">{token.doctor_name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#BFCBCF]/65">Chamber</span>
            <span className="inline-flex items-center gap-1 font-bold text-[#8A5CF5]">
              <MapPin className="h-3.5 w-3.5" />
              {token.room_number || 'OPD Desk'}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#BFCBCF]/65">Visit Type</span>
            <span className="font-medium text-[#BFCBCF]">{token.appointment_type}</span>
          </div>
        </div>
      </div>

      {/* Chamber Door TOTP QR Verification */}
      {canCheckIn && (
        <form onSubmit={handleVerifyQR} className="uv-card mt-6 rounded-3xl p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#8A5CF5] text-white shadow-lg shadow-[#8A5CF5]/30">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white">
                Chamber Door QR Verification
              </h2>
              <p className="text-xs text-[#BFCBCF]/75">
                Enter the rotating 6-digit PIN from {token.room_number || "the doctor's"} QR screen
              </p>
            </div>
          </div>

          {verifyFeedback && (
            <div
              className={`mt-4 rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                verifyFeedback.ok
                  ? 'border border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
                  : 'border border-rose-500/40 bg-rose-950/50 text-rose-200'
              }`}
            >
              {verifyFeedback.msg}
            </div>
          )}

          <div className="mt-4 flex gap-2.5">
            <input
              type="text"
              required
              placeholder="6-digit PIN or CITYCARE:..."
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              className="flex-1 rounded-2xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 px-4 py-3 font-mono text-sm font-bold tracking-widest text-white placeholder:font-sans placeholder:tracking-normal placeholder:text-[#BFCBCF]/40 focus:border-[#8A5CF5] focus:outline-none"
            />
            <button
              type="submit"
              disabled={verifying || !qrInput.trim()}
              className="rounded-2xl bg-[#8A5CF5] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-white shadow-lg shadow-[#8A5CF5]/30 transition hover:bg-[#7A48EE] disabled:opacity-50"
            >
              {verifying ? 'Verifying...' : 'Verify'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
