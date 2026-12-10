import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  Stethoscope,
  User,
} from 'lucide-react';
import { api } from '../services/api';
import type { BookingOptionsResponse } from '../types/queue';

export const PatientBookingPage: React.FC = () => {
  const navigate = useNavigate();
  const [options, setOptions] = useState<BookingOptionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [doctorId, setDoctorId] = useState('');
  const [appointmentTypeId, setAppointmentTypeId] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');

  useEffect(() => {
    let active = true;
    api
      .getBookingOptions()
      .then((data) => {
        if (!active) return;
        setOptions(data);
        if (data.doctors.length > 0) setDoctorId(data.doctors[0].id);
        if (data.appointment_types.length > 0)
          setAppointmentTypeId(data.appointment_types[0].id);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const booked = await api.bookToken({
        doctor_id: doctorId,
        appointment_type_id: appointmentTypeId,
        patient_name: patientName,
        patient_phone: patientPhone,
      });

      localStorage.setItem(`sqcare_token_${booked.token_id}`, booked.patient_access_token);
      localStorage.setItem('sqcare_last_token_id', booked.token_id);
      navigate(`/track/${booked.token_id}`);
    } catch (err: any) {
      setError(err.message || 'Unable to reserve token');
    } finally {
      setSubmitting(false);
    }
  };

  const lastTokenId = localStorage.getItem('sqcare_last_token_id');

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      {/* Editorial Hero Header */}
      <div className="animate-reveal-up mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#8A5CF5]/40 bg-[#4D1D80]/50 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#BFCBCF]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#8A5CF5]" />
            Real-Time Clinical Queue Architecture
          </span>
          <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            {options?.clinic.name || 'City Care'}{' '}
            <span className="font-editorial font-normal italic text-[#8A5CF5]">
              Outpatient
            </span>
          </h1>
          <p className="mt-2 max-w-xl text-sm text-[#BFCBCF]/80">
            Reserve an atomic queue token from anywhere, track live chamber velocity, and check in seamlessly at the door.
          </p>
        </div>

        {lastTokenId && (
          <button
            type="button"
            onClick={() => navigate(`/track/${lastTokenId}`)}
            className="inline-flex items-center gap-2 rounded-full border border-[#8A5CF5]/60 bg-[#4D1D80]/60 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-[#8A5CF5]"
          >
            Resume Active Pass
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="uv-card rounded-3xl p-12 text-center text-sm font-semibold text-[#BFCBCF]">
          Synchronizing specialists & live consultation tiers...
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="uv-card animate-reveal-up space-y-8 rounded-3xl p-6 sm:p-9"
        >
          {error && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm font-semibold text-rose-200">
              {error}
            </div>
          )}

          {/* Step 1: Consulting Specialist */}
          <div>
            <label className="mb-3 block text-xs font-bold uppercase tracking-[0.18em] text-[#8A5CF5]">
              01 / Select Consulting Specialist
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              {options?.doctors.map((doc) => {
                const selected = doc.id === doctorId;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setDoctorId(doc.id)}
                    className={`uv-card-interactive flex flex-col items-start rounded-2xl border p-5 text-left ${
                      selected
                        ? 'border-[#8A5CF5] bg-[#4D1D80]/75 text-white shadow-lg shadow-[#8A5CF5]/20'
                        : 'border-[#BFCBCF]/15 bg-[#1A0335]/65 text-[#BFCBCF]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-[#8A5CF5]">
                        {doc.department}
                      </span>
                      <Stethoscope
                        className={`h-4 w-4 ${selected ? 'text-white' : 'text-[#8A5CF5]'}`}
                      />
                    </div>
                    <span className="font-display mt-2 text-lg font-bold text-white">
                      {doc.full_name}
                    </span>
                    {doc.room_number && (
                      <span className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#BFCBCF]/80">
                        <MapPin className="h-3.5 w-3.5 text-[#8A5CF5]" />
                        {doc.room_number}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Visit Category */}
          <div>
            <label className="mb-3 block text-xs font-bold uppercase tracking-[0.18em] text-[#8A5CF5]">
              02 / Consultation Category
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              {options?.appointment_types.map((at) => {
                const selected = at.id === appointmentTypeId;
                return (
                  <button
                    key={at.id}
                    type="button"
                    onClick={() => setAppointmentTypeId(at.id)}
                    className={`uv-card-interactive flex items-center justify-between rounded-2xl border px-5 py-4 text-left ${
                      selected
                        ? 'border-[#8A5CF5] bg-[#4D1D80]/75 text-white shadow-lg shadow-[#8A5CF5]/20'
                        : 'border-[#BFCBCF]/15 bg-[#1A0335]/65 text-[#BFCBCF]'
                    }`}
                  >
                    <span className="text-sm font-bold text-white">{at.name}</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#1A0335]/80 px-2.5 py-1 font-mono text-xs font-bold text-[#8A5CF5]">
                      <Clock className="h-3 w-3" />
                      ~{at.baseline_duration_minutes}m
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 3: Patient Details */}
          <div>
            <label className="mb-3 block text-xs font-bold uppercase tracking-[0.18em] text-[#8A5CF5]">
              03 / Patient Identification
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="relative">
                <User className="pointer-events-none absolute top-3.5 left-4 h-4 w-4 text-[#8A5CF5]" />
                <input
                  type="text"
                  required
                  minLength={2}
                  placeholder="Patient Full Name"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  className="w-full rounded-2xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 py-3.5 pr-4 pl-11 text-sm font-medium text-white placeholder:text-[#BFCBCF]/45 focus:border-[#8A5CF5] focus:outline-none"
                />
              </div>

              <div className="relative">
                <Phone className="pointer-events-none absolute top-3.5 left-4 h-4 w-4 text-[#8A5CF5]" />
                <input
                  type="tel"
                  required
                  placeholder="10-Digit Mobile (PGP Encrypted)"
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  className="w-full rounded-2xl border border-[#BFCBCF]/20 bg-[#1A0335]/85 py-3.5 pr-4 pl-11 font-mono text-sm font-medium text-white placeholder:font-sans placeholder:text-[#BFCBCF]/45 focus:border-[#8A5CF5] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !doctorId || !appointmentTypeId}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[#8A5CF5] px-6 py-4 text-xs font-extrabold uppercase tracking-[0.18em] text-white shadow-xl shadow-[#8A5CF5]/30 transition hover:bg-[#7A48EE] disabled:opacity-50"
          >
            {submitting ? 'Minting Atomic Token...' : 'Issue Digital Queue Pass'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      )}
    </div>
  );
};
