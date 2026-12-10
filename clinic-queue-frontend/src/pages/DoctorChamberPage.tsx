import React, { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  MapPin,
  QrCode,
  RefreshCw,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, CLINIC_SLUG } from '../services/api';
import type { ChamberStateResponse } from '../types/queue';

export const DoctorChamberPage: React.FC = () => {
  const { session } = useAuth();
  const [chamber, setChamber] = useState<ChamberStateResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(30);
  const [loading, setLoading] = useState(true);
  const [callingNext, setCallingNext] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadChamber = useCallback(async () => {
    if (!session) return;
    try {
      const data = await api.getChamberState(session.accessToken);
      setChamber(data);
      setSecondsLeft(data.chamber_qr.expires_in_seconds);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load chamber state');
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => {
    loadChamber();
  }, [loadChamber]);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          loadChamber();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [loadChamber]);

  useEffect(() => {
    const slug = chamber?.clinic_slug || CLINIC_SLUG;
    const source = new EventSource(`/api/public/clinics/${slug}/live-stream`);
    source.onmessage = () => loadChamber();
    return () => source.close();
  }, [chamber?.clinic_slug, loadChamber]);

  if (!session) {
    return <Navigate to="/staff/login" replace />;
  }

  const handleCallNext = async () => {
    setCallingNext(true);
    setError(null);
    try {
      await api.callNextPatient(session.accessToken);
      await loadChamber();
    } catch (err: any) {
      setError(err.message || 'Unable to call next patient');
    } finally {
      setCallingNext(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm font-bold text-[#BFCBCF]">
        Initializing Doctor Chamber Console...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8A5CF5]/40 bg-[#4D1D80]/50 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#BFCBCF]">
            <MapPin className="h-3.5 w-3.5 text-[#8A5CF5]" />
            {chamber?.room_number || 'Chamber Console'} • {chamber?.session_status}
          </span>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-white">
            {chamber?.doctor_name || session.user.full_name}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadChamber}
            className="rounded-xl border border-[#BFCBCF]/20 bg-[#4D1D80]/40 p-3 text-[#BFCBCF] hover:border-[#8A5CF5] hover:text-white"
            title="Sync Chamber"
          >
            <RefreshCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleCallNext}
            disabled={callingNext}
            className="inline-flex items-center gap-2 rounded-full bg-[#8A5CF5] px-6 py-3.5 text-xs font-extrabold uppercase tracking-wider text-white shadow-xl shadow-[#8A5CF5]/30 transition hover:bg-[#7A48EE] disabled:opacity-50"
          >
            <BellRing className="h-4 w-4" />
            {callingNext ? 'Calling Next...' : 'Call Next Patient'}
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm font-bold text-rose-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left 7 Cols */}
        <div className="space-y-6 lg:col-span-7">
          <div className="uv-card rounded-3xl border border-[#8A5CF5]/50 p-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#BFCBCF]/70">
                Active Chamber Slot
              </span>
              {chamber?.active_token && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#8A5CF5] px-3.5 py-1 text-xs font-bold text-white">
                  {chamber.active_token.current_status === 'IN_CONSULTATION' ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      QR Verified • In Consultation
                    </>
                  ) : (
                    <>
                      <BellRing className="h-3.5 w-3.5" />
                      Called • Awaiting Door QR Scan
                    </>
                  )}
                </span>
              )}
            </div>

            {chamber?.active_token ? (
              <div className="mt-4">
                <div className="font-mono text-4xl font-extrabold text-white">
                  {chamber.active_token.display_code}
                </div>
                <div className="mt-1 text-xl font-bold text-white">
                  {chamber.active_token.patient_full_name}
                </div>
                <div className="mt-1 text-xs font-medium text-[#BFCBCF]/75">
                  {chamber.active_token.appointment_type} • Est.{' '}
                  {chamber.active_token.duration_mins} mins
                </div>
              </div>
            ) : (
              <div className="py-8 text-center text-sm font-medium text-[#BFCBCF]/70">
                Chamber is idle. Click <strong className="text-white">Call Next Patient</strong> to summon the next token.
              </div>
            )}
          </div>

          <div className="uv-card rounded-3xl p-6">
            <h2 className="mb-4 flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.18em] text-[#8A5CF5]">
              <Users className="h-4 w-4" />
              Waiting Queue ({chamber?.waiting_queue.length || 0})
            </h2>

            {chamber?.waiting_queue && chamber.waiting_queue.length > 0 ? (
              <div className="space-y-3">
                {chamber.waiting_queue.map((item) => (
                  <div
                    key={item.token_id}
                    className="flex items-center justify-between rounded-2xl border border-[#BFCBCF]/15 bg-[#1A0335]/70 px-4 py-3.5"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="rounded-xl bg-[#4D1D80] px-3 py-1.5 font-mono text-sm font-extrabold text-white">
                        {item.display_code}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white">{item.patient_full_name}</div>
                        <div className="text-xs text-[#BFCBCF]/70">
                          {item.appointment_type} • {item.current_status}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.priority_weight > 0 && (
                        <span className="rounded-lg bg-rose-500/20 px-2 py-1 text-[10px] font-extrabold uppercase text-rose-200">
                          Priority {item.priority_weight}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-[#8A5CF5]">
                        <Clock className="h-3.5 w-3.5" />
                        {item.duration_mins}m
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs font-medium text-[#BFCBCF]/60">
                No waiting tokens remaining in today&apos;s session.
              </p>
            )}
          </div>
        </div>

        {/* Right 5 Cols: 30-Second Rotating QR Display */}
        <div className="lg:col-span-5">
          <div className="rounded-3xl border border-[#8A5CF5]/50 bg-gradient-to-b from-[#4D1D80] to-[#1A0335] p-6 text-center shadow-2xl sm:p-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#1A0335]/70 px-3.5 py-1 text-[11px] font-bold uppercase tracking-widest text-[#8A5CF5]">
              <QrCode className="h-3.5 w-3.5" />
              30-Second Rotating Chamber QR
            </div>
            <h2 className="font-display mt-3 text-xl font-bold text-white">
              Door Presence Check-In
            </h2>
            <p className="mt-1 text-xs text-[#BFCBCF]/80">
              Patients enter this rotating 6-digit PIN on their mobile tracker to verify chamber arrival.
            </p>

            {/* High-Contrast Scannable QR Code */}
            <div className="mx-auto mt-6 inline-flex rounded-3xl bg-[#BFCBCF] p-5 shadow-2xl">
              {chamber?.chamber_qr.qr_payload && (
                <QRCodeSVG
                  value={chamber.chamber_qr.qr_payload}
                  size={184}
                  bgColor="#BFCBCF"
                  fgColor="#1A0335"
                  level="M"
                />
              )}
            </div>

            <div className="mt-5">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#BFCBCF]/70">
                Active Verification PIN
              </p>
              <div className="font-mono mt-1 text-4xl font-extrabold tracking-[0.24em] text-white">
                {chamber?.chamber_qr.totp_code || '------'}
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-1.5 flex justify-between text-[11px] font-bold text-[#BFCBCF]/85">
                <span className="inline-flex items-center gap-1">
                  <UserCheck className="h-3.5 w-3.5 text-[#8A5CF5]" />
                  HMAC-SHA1 TOTP
                </span>
                <span className="font-mono text-[#8A5CF5]">Rotates in {secondsLeft}s</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#1A0335]">
                <div
                  style={{ width: `${(secondsLeft / 30) * 100}%` }}
                  className="h-full rounded-full bg-[#8A5CF5] transition-all duration-1000 linear"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
