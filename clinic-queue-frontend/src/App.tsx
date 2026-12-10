import React, { useCallback, useState } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { LogOut, Sparkles } from 'lucide-react';
import { Preloader, SQCareLogo } from './components/Preloader';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { DoctorChamberPage } from './pages/DoctorChamberPage';
import { PatientBookingPage } from './pages/PatientBookingPage';
import { PatientTrackerPage } from './pages/PatientTrackerPage';
import { ReceptionDeskPage } from './pages/ReceptionDeskPage';
import { StaffLoginPage } from './pages/StaffLoginPage';

const AppShell: React.FC = () => {
  const [preloaderDone, setPreloaderDone] = useState(false);
  const handleComplete = useCallback(() => setPreloaderDone(true), []);
  const { session, logout } = useAuth();
  const role = session?.user?.role;

  return (
    <div className="bg-uv-grid min-h-screen text-[#BFCBCF]">
      {!preloaderDone && <Preloader onComplete={handleComplete} />}

      {/* Editorial Glass Header */}
      <header className="sticky top-0 z-30 border-b border-[#BFCBCF]/12 bg-[#1A0335]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link to="/" className="group flex items-center gap-3">
            <SQCareLogo className="h-9 w-9 transition-transform duration-300 group-hover:scale-105" />
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-xl font-extrabold tracking-tight text-white">
                SQ
              </span>
              <span className="font-editorial text-2xl italic text-[#8A5CF5]">care</span>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-4 text-xs font-bold uppercase tracking-[0.14em]">
            <Link
              to="/"
              className="px-2 py-1 text-[#BFCBCF] transition hover:text-white"
            >
              Book Token
            </Link>

            {session && role ? (
              <>
                {(role === 'DOCTOR' || role === 'CLINIC_ADMIN') && (
                  <Link
                    to="/doctor/chamber"
                    className="px-2 py-1 text-[#BFCBCF] transition hover:text-white"
                  >
                    Doctor Chamber
                  </Link>
                )}
                {(role === 'RECEPTIONIST' || role === 'CLINIC_ADMIN') && (
                  <Link
                    to="/desk"
                    className="px-2 py-1 text-[#BFCBCF] transition hover:text-white"
                  >
                    Front Desk
                  </Link>
                )}
                {role === 'CLINIC_ADMIN' && (
                  <Link
                    to="/admin"
                    className="px-2 py-1 text-[#BFCBCF] transition hover:text-white"
                  >
                    Admin Ledger
                  </Link>
                )}

                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#8A5CF5]/50 bg-[#4D1D80]/50 px-4 py-1.5 text-white transition hover:bg-[#8A5CF5]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out ({role === 'CLINIC_ADMIN' ? 'Admin' : role === 'RECEPTIONIST' ? 'Desk' : 'Doctor'})
                </button>
              </>
            ) : (
              <Link
                to="/staff/login"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#8A5CF5] px-4 py-2 text-white shadow-lg shadow-[#8A5CF5]/30 transition hover:bg-[#7A48EE]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Staff Portal
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Route Views */}
      <Routes>
        <Route path="/" element={<PatientBookingPage />} />
        <Route path="/track/:tokenId" element={<PatientTrackerPage />} />
        <Route path="/staff/login" element={<StaffLoginPage />} />
        <Route path="/doctor/chamber" element={<DoctorChamberPage />} />
        <Route path="/desk" element={<ReceptionDeskPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
      </Routes>
    </div>
  );
};

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
