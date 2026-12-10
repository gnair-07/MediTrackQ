import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

interface PreloaderProps {
  onComplete: () => void;
}

type Phase = 'ready' | 'mint' | 'morph' | 'exit';

const STEPS = ['Tap', 'Mint', 'Enter'] as const;

const TICKER_ITEMS = [
  'General medicine',
  'Paediatrics',
  'Orthopaedics',
  'Dermatology',
  'Cardiology',
  'Live chamber sync',
  'Zero waiting-room queues',
];

const QR_CELLS = [
  1, 1, 1, 0, 1, 1, 1,
  1, 0, 1, 0, 0, 0, 1,
  1, 1, 1, 0, 1, 1, 1,
  0, 0, 0, 1, 0, 0, 1,
  1, 1, 0, 1, 1, 0, 1,
  1, 0, 1, 0, 0, 1, 0,
  1, 1, 1, 0, 1, 0, 1,
];

const formatClock = () =>
  new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

/**
 * Bespoke SQ Care Optical Emblem:
 * Unbroken S-to-Q architectural Mobius ribbon in #BFCBCF & #8A5CF5,
 * framing a live clinical ECG pulse wave and rotating astrolabe viewfinder.
 */
export const SQCareLogo: React.FC<{ className?: string; animated?: boolean }> = ({
  className = 'h-28 w-28',
  animated = false,
}) => {
  const gradientId = `sqRibbon${useId().replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="SQ Care Logo"
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="30"
          y1="24"
          x2="112"
          y2="118"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#BFCBCF" />
          <stop offset="55%" stopColor="#8A5CF5" />
          <stop offset="100%" stopColor="#BFCBCF" />
        </linearGradient>
      </defs>

      {/* Rotating Precision Astrolabe Ring */}
      <circle
        cx="70"
        cy="70"
        r="56"
        stroke="#8A5CF5"
        strokeOpacity="0.35"
        strokeWidth="1.2"
        strokeDasharray="3 7"
        className={animated ? 'animate-spin-slow' : ''}
      />

      {/* QR Corner Viewfinder Brackets */}
      <path
        d="M22 38V26C22 23.8 23.8 22 26 22H38M102 22H114C116.2 22 118 23.8 118 26V38M118 102V114C118 116.2 116.2 118 114 118H102M38 118H26C23.8 118 22 116.2 22 114V102"
        stroke="#BFCBCF"
        strokeOpacity="0.38"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Continuous S-to-Q Mobius Ribbon */}
      <path
        d="M90 38C84 28 71 24 58 27C44 30 37 40 40 51C43 62 57 63 71 66C87 69 98 76 96 91C94 105 80 113 64 112C48 111 38 100 39 86C40 72 52 62 68 62C84 62 96 73 96 87"
        stroke={`url(#${gradientId})`}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? 'animate-draw-monogram' : ''}
      />

      {/* Precision Q Vector Tail */}
      <path
        d="M81 96L107 116M107 116H95M107 116V104"
        stroke="#8A5CF5"
        strokeWidth="6.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? 'animate-draw-monogram' : ''}
      />

      {/* Glowing Clinical ECG Pulse inside the Q Lens */}
      <path
        d="M49 87H58L62 76L68 98L73 83L77 87H86"
        stroke="#BFCBCF"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={animated ? 'animate-ecg-flow' : ''}
      />
    </svg>
  );
};

const QrMatrix: React.FC<{ className?: string }> = ({ className = 'h-14 w-14' }) => (
  <svg viewBox="0 0 28 28" className={className} fill="none" aria-hidden="true">
    <rect
      x="0.75"
      y="0.75"
      width="26.5"
      height="26.5"
      rx="2"
      stroke="#BFCBCF"
      strokeOpacity="0.3"
      strokeWidth="0.75"
    />
    {QR_CELLS.map((cell, index) =>
      cell ? (
        <rect
          key={index}
          x={(index % 7) * 3.6 + 2}
          y={Math.floor(index / 7) * 3.6 + 2}
          width="2.6"
          height="2.6"
          rx="0.5"
          fill={index % 11 === 0 ? '#8A5CF5' : '#BFCBCF'}
        />
      ) : null
    )}
  </svg>
);

const TokenCard: React.FC<{ clock: string }> = ({ clock }) => (
  <div className="relative w-[16.5rem] overflow-hidden rounded-2xl border border-[#8A5CF5]/60 bg-[linear-gradient(155deg,#4D1D80_0%,#2B0B50_52%,#1A0335_100%)] p-4 shadow-[0_30px_80px_-22px_rgba(138,92,245,0.7)] sm:w-[18.5rem]">
    <span className="animate-card-scan pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-transparent via-[#8A5CF5]/25 to-transparent" />

    <div className="flex items-center justify-between">
      <span className="font-mono text-[8px] uppercase tracking-[0.26em] text-[#BFCBCF]/80">
        City Care OPD
      </span>
      <span className="flex items-center gap-1 rounded-full border border-[#8A5CF5]/40 bg-[#1A0335]/50 px-2 py-0.5 font-mono text-[7px] font-bold uppercase tracking-[0.18em] text-[#8A5CF5]">
        <span className="h-1 w-1 animate-pulse rounded-full bg-[#8A5CF5]" />
        Live
      </span>
    </div>

    <div className="mt-3 flex items-center gap-3.5">
      <span className="rounded-xl border border-[#BFCBCF]/15 bg-[#1A0335]/70 p-2">
        <QrMatrix />
      </span>
      <div className="min-w-0">
        <p className="font-mono text-[7px] uppercase tracking-[0.3em] text-[#8A5CF5]">Queue token</p>
        <p className="font-mono text-[2rem] font-bold leading-none tracking-tight text-white">T-01</p>
        <p className="mt-1.5 truncate font-mono text-[7px] uppercase tracking-[0.16em] text-[#BFCBCF]/65">
          Gen. med · Dr. Ananya Rao
        </p>
      </div>
    </div>

    <div className="mt-3.5 flex items-center justify-between border-t border-dashed border-[#BFCBCF]/25 pt-2.5 font-mono text-[7px] uppercase tracking-[0.16em]">
      <span className="text-[#BFCBCF]/60">Est. 12 min</span>
      <span className="text-[#8A5CF5]">Reserved · {clock}</span>
    </div>
  </div>
);

interface PhoneProps {
  phase: Phase;
  clock: string;
  ripple: { id: number; x: number; y: number } | null;
  onTap: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onHoverChange: (hovering: boolean) => void;
}

/**
 * The booking interaction: a real, focusable button shaped like the patient's
 * handset. Pointer position tilts it, the tap mints T-01, and the screen flips
 * from CTA to reserved state.
 */
const Phone: React.FC<PhoneProps> = ({ phase, clock, ripple, onTap, onHoverChange }) => {
  const handleMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const hx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const hy = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    event.currentTarget.style.setProperty('--hx', hx.toFixed(3));
    event.currentTarget.style.setProperty('--hy', hy.toFixed(3));
  };

  const resetTilt = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.style.setProperty('--hx', '0');
    event.currentTarget.style.setProperty('--hy', '0');
    onHoverChange(false);
  };

  const ready = phase === 'ready';

  return (
    <button
      type="button"
      onClick={onTap}
      onPointerMove={handleMove}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') onHoverChange(true);
      }}
      onPointerLeave={resetTilt}
      aria-label="Mint token T-01 and book your OPD place"
      aria-disabled={!ready}
      className="phone-btn group absolute left-[61%] top-[36%] z-20 h-[57%] w-[30%] rounded-[clamp(16px,3.4vw,24px)] border border-[#BFCBCF]/25 bg-[linear-gradient(160deg,#2E0B55,#150230)] p-[5%] text-left shadow-[0_30px_70px_-20px_rgba(138,92,245,0.65)] outline-none focus-visible:ring-2 focus-visible:ring-[#8A5CF5] focus-visible:ring-offset-4 focus-visible:ring-offset-[#1A0335]"
    >
      {ready && (
        <span className="animate-phone-pulse pointer-events-none absolute -inset-1.5 rounded-[inherit] border border-[#8A5CF5]/45" />
      )}

      {/* Hardware buttons */}
      <span className="absolute -left-[2px] top-[24%] h-[10%] w-[2px] rounded-full bg-[#8A5CF5]/70" />
      <span className="absolute -right-[2px] top-[17%] h-[14%] w-[2px] rounded-full bg-[#8A5CF5]/70" />

      {/* Screen */}
      <span className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-[clamp(11px,2.4vw,17px)] bg-[#120126] px-[7%] py-[10%] text-center ring-1 ring-white/5">
        <span className="absolute left-1/2 top-[2.5%] h-[3%] w-[36%] -translate-x-1/2 rounded-full bg-[#0B0118]" />
        <span className="animate-screen-scan pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-transparent via-[#8A5CF5]/15 to-transparent" />
        <span
          className={`pointer-events-none absolute inset-0 bg-[#8A5CF5] transition-opacity duration-500 ${
            ready ? 'opacity-0' : 'opacity-15'
          }`}
        />

        <span className="relative flex w-full items-center justify-between font-mono text-[6px] uppercase tracking-[0.12em] text-[#BFCBCF]/45">
          <span>City Care</span>
          <span className="tabular-nums">{clock}</span>
        </span>

        <span className="relative flex flex-col items-center gap-[6%]">
          {ready ? (
            <>
              <span className="font-mono text-[6px] uppercase tracking-[0.3em] text-[#8A5CF5]">
                OPD token
              </span>
              <span className="font-mono text-[clamp(15px,4.4vw,22px)] font-bold leading-none text-white">
                T-01
              </span>
              <span className="animate-cta-breathe mt-[3%] whitespace-nowrap rounded-full bg-[#8A5CF5] px-[6%] py-[3%] font-mono text-[7px] font-bold uppercase tracking-[0.08em] text-white shadow-[0_0_18px_rgba(138,92,245,0.55)]">
                Tap to mint
              </span>
            </>
          ) : (
            <>
              <span className="rounded-md border border-[#BFCBCF]/20 bg-[#BFCBCF]/10 p-1">
                <QrMatrix className="h-7 w-7" />
              </span>
              <span className="font-mono text-[clamp(14px,4vw,20px)] font-bold leading-none text-white">
                T-01
              </span>
              <span className="flex items-center gap-1 font-mono text-[6px] font-bold uppercase tracking-[0.18em] text-emerald-300">
                <svg viewBox="0 0 12 12" className="h-2 w-2" fill="none" aria-hidden="true">
                  <path
                    d="M2.2 6.4L4.7 8.9L9.8 3.2"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Reserved
              </span>
            </>
          )}
        </span>

        <span className="relative flex h-[7%] w-[64%] items-end justify-center gap-[2px]" aria-hidden="true">
          {[3, 7, 4, 9, 5, 8, 3, 6, 9, 4, 7, 5].map((height, index) => (
            <span
              key={index}
              className="flex-1 rounded-[1px] bg-[#BFCBCF]/30"
              style={{ height: `${28 + height * 7}%` }}
            />
          ))}
        </span>

        {ripple && (
          <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
            <span
              key={ripple.id}
              style={{ left: `${ripple.x}%`, top: `${ripple.y}%` }}
              className="animate-tap-ripple absolute h-10 w-10 rounded-full border border-white/80 bg-white/20"
            />
          </span>
        )}
      </span>
    </button>
  );
};

const BookingScene: React.FC<{ phase: Phase; ripple: PhoneProps['ripple']; onTap: PhoneProps['onTap']; onHoverChange: (hovering: boolean) => void; clock: string }> = ({
  phase,
  ripple,
  onTap,
  onHoverChange,
  clock,
}) => (
  <div className="preloader-stage-box relative aspect-square">
    {/* Architectural orbit guides */}
    <div className="absolute inset-[4%] rounded-full border border-[#BFCBCF]/10" />
    <div className="absolute inset-[13%] rounded-full border border-[#8A5CF5]/15" />
    <div className="animate-spin-slow absolute inset-[19%] rounded-full border border-dashed border-[#8A5CF5]/25" />
    <div className="absolute inset-[26%] rounded-full bg-[#8A5CF5]/10 blur-3xl" />
    <span className="absolute left-[12%] top-[21%] h-1.5 w-1.5 rounded-full bg-[#8A5CF5]" />
    <span className="absolute bottom-[17%] right-[9%] h-1 w-1 rounded-full bg-[#BFCBCF]/60" />

    {/* Oversized editorial index */}
    <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none font-display text-[11rem] font-extrabold leading-none text-[#BFCBCF]/[0.035]">
      01
    </span>

    {/* Patient silhouette */}
    <div className="pl-tilt absolute inset-0">
      <svg
        viewBox="0 0 360 360"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pl-drift-1 absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="plCoatGrad" x1="70" y1="238" x2="198" y2="360" gradientUnits="userSpaceOnUse">
            <stop stopColor="#4D1D80" />
            <stop offset="1" stopColor="#250847" />
          </linearGradient>
          <linearGradient id="plHairGrad" x1="96" y1="124" x2="158" y2="196" gradientUnits="userSpaceOnUse">
            <stop stopColor="#8A5CF5" />
            <stop offset="1" stopColor="#4D1D80" />
          </linearGradient>
        </defs>

        <circle cx="126" cy="160" r="60" stroke="#8A5CF5" strokeOpacity="0.18" strokeDasharray="2 7" />

        {/* Coat */}
        <path
          d="M58 360C60 300 79 252 112 238C123 233 132 231 141 234C173 244 198 292 204 360Z"
          fill="url(#plCoatGrad)"
          stroke="#BFCBCF"
          strokeOpacity="0.22"
          strokeWidth="1.4"
        />
        <path d="M112 238L126 264L141 236" stroke="#BFCBCF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M110 244L94 306" stroke="#BFCBCF" strokeOpacity="0.32" strokeWidth="1.4" strokeLinecap="round" />
        <path d="M151 244L172 306" stroke="#BFCBCF" strokeOpacity="0.32" strokeWidth="1.4" strokeLinecap="round" />

        {/* Arms */}
        <path d="M174 254C194 262 210 280 224 300" stroke="#BFCBCF" strokeOpacity="0.55" strokeWidth="8" strokeLinecap="round" />
        <path d="M80 258C68 288 66 316 72 340" stroke="#BFCBCF" strokeOpacity="0.45" strokeWidth="8" strokeLinecap="round" />

        {/* Neck + head */}
        <path d="M119 194V226M139 194V226" stroke="#BFCBCF" strokeOpacity="0.45" strokeWidth="7" strokeLinecap="round" />
        <circle cx="126" cy="160" r="31" fill="#1A0335" stroke="#BFCBCF" strokeWidth="2.6" />

        {/* Hair */}
        <path
          d="M96 156C92 130 106 118 126 118C147 118 160 131 157 154C150 140 139 133 126 133C111 133 101 143 96 156Z"
          fill="url(#plHairGrad)"
        />
        <path d="M98 158C93 178 95 195 104 206" stroke="#8A5CF5" strokeWidth="5" strokeLinecap="round" />
        <path d="M155 156C160 176 158 193 150 204" stroke="#8A5CF5" strokeWidth="5" strokeLinecap="round" />

        {/* Minimal face */}
        <circle cx="116" cy="161" r="1.6" fill="#BFCBCF" />
        <circle cx="136" cy="161" r="1.6" fill="#BFCBCF" />
        <path d="M118 173C122 177 130 177 134 173" stroke="#BFCBCF" strokeOpacity="0.75" strokeWidth="1.6" strokeLinecap="round" />

        {/* Clinical pulse badge on the coat */}
        <path
          d="M82 286H94L98 278L103 298L107 286H120"
          stroke="#8A5CF5"
          strokeOpacity="0.7"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>

    <Phone phase={phase} clock={clock} ripple={ripple} onTap={onTap} onHoverChange={onHoverChange} />

    {/* Mint shockwave from the handset */}
    {phase !== 'ready' && (
      <div className="pointer-events-none absolute left-[76%] top-[64%]">
        <span className="animate-mint-wave absolute h-24 w-24 rounded-full border border-[#8A5CF5]/70" />
        <span
          className="animate-mint-wave absolute h-24 w-24 rounded-full border border-[#BFCBCF]/50"
          style={{ animationDelay: '180ms' }}
        />
      </div>
    )}

    {/* Live HUD chips */}
    <div className="pl-drift-2 absolute left-0 top-[1%] z-10 rounded-xl border border-[#BFCBCF]/15 bg-[#1A0335]/75 px-3 py-2 backdrop-blur-md">
      <p className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.2em] text-[#BFCBCF]/55">
        <span className="h-1 w-1 animate-pulse rounded-full bg-emerald-400" />
        Live queue
      </p>
      <p className="mt-1 font-display text-lg font-bold leading-none text-white">
        04 <span className="font-mono text-[7px] font-normal tracking-[0.16em] text-[#BFCBCF]/45">waiting</span>
      </p>
    </div>
    <div className="pl-drift-3 absolute right-0 top-[4%] z-10 rounded-xl border border-[#BFCBCF]/15 bg-[#1A0335]/75 px-3 py-2 backdrop-blur-md">
      <p className="font-mono text-[7px] uppercase tracking-[0.2em] text-[#BFCBCF]/55">Avg. wait</p>
      <p className="mt-1 font-display text-lg font-bold leading-none text-white">
        12 <span className="font-mono text-[7px] font-normal tracking-[0.16em] text-[#BFCBCF]/45">min</span>
      </p>
    </div>
  </div>
);

export const Preloader: React.FC<PreloaderProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<Phase>('ready');
  const [progress, setProgress] = useState(8);
  const [caption, setCaption] = useState('Tap the device · Mint token T-01');
  const [clock, setClock] = useState(formatClock);
  const [ledgerOnline, setLedgerOnline] = useState<boolean | null>(null);
  const [ripple, setRipple] = useState<PhoneProps['ripple']>(null);
  const [hoverDevice, setHoverDevice] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const timersRef = useRef<number[]>([]);
  const ledgerRef = useRef<boolean | null>(null);
  const doneRef = useRef(false);
  const skipRef = useRef(false);

  const complete = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
    onComplete();
  }, [onComplete]);

  const skip = useCallback(() => {
    if (doneRef.current || skipRef.current) return;
    skipRef.current = true;
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current = [];
    setPhase('exit');
    setProgress(100);
    setCaption('Entering City Care OPD');
    const timer = window.setTimeout(complete, 420);
    timersRef.current.push(timer);
  }, [complete]);

  const handleTap = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (phase !== 'ready' || doneRef.current || skipRef.current) return;

      const rect = event.currentTarget.getBoundingClientRect();
      const keyboardActivation = event.detail === 0;
      setRipple({
        id: Date.now(),
        x: keyboardActivation ? 50 : ((event.clientX - rect.left) / rect.width) * 100,
        y: keyboardActivation ? 50 : ((event.clientY - rect.top) / rect.height) * 100,
      });

      try {
        navigator.vibrate?.(14);
      } catch {
        /* haptics are a progressive enhancement */
      }

      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      setPhase('mint');
      setProgress(36);
      setCaption('Locking queue row · Minting token T-01');

      timersRef.current.push(
        window.setTimeout(() => {
          setPhase('morph');
          setProgress(74);
          setCaption(ledgerRef.current === true ? 'Token T-01 confirmed · Chamber ledger synced' : 'Token T-01 confirmed · Intelligent queue ready');
        }, reduced ? 160 : 900)
      );

      timersRef.current.push(
        window.setTimeout(() => {
          setProgress(93);
          setCaption('T-01 is yours · Opening the front desk');
        }, reduced ? 420 : 1700)
      );

      timersRef.current.push(
        window.setTimeout(() => {
          setPhase('exit');
          setProgress(100);
          setCaption('Entering City Care OPD');
        }, reduced ? 720 : 2500)
      );

      timersRef.current.push(window.setTimeout(complete, reduced ? 1050 : 3150));
    },
    [phase, complete]
  );

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const root = rootRef.current;
    if (!root) return;
    const nx = (event.clientX / window.innerWidth - 0.5) * 2;
    const ny = (event.clientY / window.innerHeight - 0.5) * 2;
    root.style.setProperty('--px', nx.toFixed(3));
    root.style.setProperty('--py', ny.toFixed(3));
    root.style.setProperty('--mx', `${event.clientX}px`);
    root.style.setProperty('--my', `${event.clientY}px`);
    root.classList.add('is-pointer');
  }, []);

  const handlePointerLeave = useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    root.classList.remove('is-pointer');
    root.style.setProperty('--px', '0');
    root.style.setProperty('--py', '0');
    root.style.setProperty('--mx', '50%');
    root.style.setProperty('--my', '50%');
    setHoverDevice(false);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(formatClock()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/health', { signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;
        ledgerRef.current = response.ok;
        setLedgerOnline(response.ok);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        ledgerRef.current = false;
        setLedgerOnline(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') skip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [skip]);

  useEffect(
    () => () => {
      timersRef.current.forEach((timer) => window.clearTimeout(timer));
      timersRef.current = [];
    },
    []
  );

  const stepIndex = phase === 'ready' ? 0 : phase === 'mint' ? 1 : 2;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="SQ Care booking intro"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`preloader-root fixed inset-0 z-50 flex h-[100dvh] flex-col overflow-hidden bg-uv-grid transition-[opacity,transform] duration-500 ease-out ${
        phase === 'exit' ? 'pointer-events-none scale-[1.02] opacity-0' : 'opacity-100'
      }`}
    >
      {/* Ambient Kinetic Field */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="pl-drift-2 absolute -right-24 -top-28 h-[30rem] w-[30rem] rounded-full bg-[#8A5CF5]/15 blur-[120px]" />
        <div className="pl-drift-3 absolute -bottom-36 -left-28 h-[28rem] w-[28rem] rounded-full bg-[#4D1D80]/45 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_32%,rgba(8,1,18,0.55)_100%)]" />
        <div className="preloader-aura" />
      </div>

      {/* Cursor-following phosphor ring */}
      <div
        aria-hidden="true"
        className={`preloader-cursor pointer-events-none absolute z-[60] grid place-items-center rounded-full border border-[#8A5CF5]/70 ${
          hoverDevice ? 'is-tap' : 'h-7 w-7'
        }`}
      >
        {hoverDevice ? (
          <span className="font-mono text-[8px] font-bold uppercase tracking-[0.2em] text-white">Tap</span>
        ) : (
          <span className="h-1 w-1 rounded-full bg-[#8A5CF5]" />
        )}
      </div>

      {/* Editorial Chrome */}
      <header className="relative z-30 flex shrink-0 items-center justify-between gap-3 border-b border-[#BFCBCF]/12 px-5 py-3 sm:gap-4 sm:px-8">
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <SQCareLogo className="h-7 w-7" />
          <div className="leading-none">
            <p className="whitespace-nowrap font-display text-sm font-bold tracking-tight text-white">
              SQ <span className="font-editorial text-base italic text-[#8A5CF5]">care</span>
            </p>
            <p className="mt-1 whitespace-nowrap font-mono text-[7px] uppercase tracking-[0.2em] text-[#BFCBCF]/50 sm:tracking-[0.24em]">
              City Care OPD
            </p>
          </div>
        </div>

        <p className="hidden font-mono text-[8px] uppercase tracking-[0.3em] text-[#BFCBCF]/45 md:block">
          Intelligent queue OS · Pre-arrival
        </p>

        <div className="flex items-center gap-3 sm:gap-4">
          <span className="hidden items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.18em] text-[#BFCBCF]/60 sm:flex">
            <span
              className={`h-1.5 w-1.5 animate-pulse rounded-full ${
                ledgerOnline === false ? 'bg-amber-400' : 'bg-emerald-400'
              }`}
            />
            {ledgerOnline === null ? 'Linking' : ledgerOnline ? 'Ledger live' : 'Queue OS'}
          </span>
          <span className="font-mono text-[10px] tabular-nums tracking-[0.16em] text-[#BFCBCF]/80">
            {clock} <span className="text-[#8A5CF5]">IST</span>
          </span>
          <button
            type="button"
            onClick={skip}
            className="group inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#BFCBCF]/20 px-3 py-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.16em] text-[#BFCBCF]/70 transition-colors hover:border-[#8A5CF5]/60 hover:text-white"
          >
            Skip<span className="hidden sm:inline">&nbsp;intro</span>
            <span className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5">
              <span aria-hidden="true">↗</span>
            </span>
          </button>
        </div>
      </header>

      <main className="relative z-10 flex min-h-0 flex-1 flex-col justify-center overflow-hidden px-5 py-4 sm:px-8">
        <div
          className={`preloader-grid relative mx-auto grid w-full max-w-6xl items-center gap-4 transition-all duration-700 ease-out sm:gap-6 lg:grid-cols-[1.04fr_0.96fr] lg:gap-10 ${
            phase === 'ready' ? 'opacity-100' : 'pointer-events-none scale-[0.985] opacity-20 blur-[2px]'
          }`}
        >
          <section className="preloader-copy relative z-10 mx-auto max-w-xl text-left lg:mx-0">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[9px] uppercase tracking-[0.26em] text-[#8A5CF5]">
                01 — Pre-arrival
              </span>
              <span className="h-px flex-1 bg-gradient-to-r from-[#8A5CF5]/50 to-transparent" />
            </div>

            <h1 className="mt-3 font-display text-[clamp(2rem,7.6vw,4.6rem)] font-extrabold uppercase leading-[0.9] tracking-[-0.035em] text-white sm:mt-4">
              Skip the
              <br />
              waiting
              <br />
              <span className="font-editorial text-[1.06em] font-normal normal-case italic tracking-normal text-[#8A5CF5]">
                room.
              </span>
            </h1>

            <p className="mt-4 hidden max-w-sm text-sm leading-relaxed text-[#BFCBCF]/70 sm:block">
              One tap mints your OPD token, locks your place in the live queue and syncs the doctor&apos;s
              chamber before you sit down.
            </p>

            <div className="mt-5 hidden items-center gap-6 sm:flex">
              {[
                { label: 'Avg. wait', value: '12 min' },
                { label: 'In queue', value: '04' },
                { label: 'Chambers', value: '05' },
              ].map((stat) => (
                <div key={stat.label} className="border-l border-[#BFCBCF]/15 pl-3">
                  <p className="font-mono text-[7px] uppercase tracking-[0.2em] text-[#BFCBCF]/45">
                    {stat.label}
                  </p>
                  <p className="mt-1 font-display text-sm font-bold text-white">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 hidden items-center gap-2.5 rounded-full border border-[#8A5CF5]/35 bg-[#4D1D80]/25 px-4 py-2 backdrop-blur sm:inline-flex">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#8A5CF5] opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#8A5CF5]" />
              </span>
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.2em] text-[#BFCBCF]">
                {phase === 'ready' ? 'Tap the device to mint T-01' : 'Token T-01 in motion'}
              </span>
            </div>
          </section>

          <section className="relative flex w-full items-center justify-center">
            <BookingScene
              phase={phase}
              clock={clock}
              ripple={ripple}
              onTap={handleTap}
              onHoverChange={setHoverDevice}
            />
          </section>
        </div>

        {/* Token-to-emblem morph stage */}
        <div
          aria-hidden={phase === 'ready'}
          className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-300 ${
            phase === 'ready' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          {phase === 'morph' && (
            <div className="animate-morph-flash absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(138,92,245,0.5),transparent_62%)]" />
          )}

          {(phase === 'mint' || phase === 'morph') && (
            <div className="absolute inset-0 flex items-center justify-center px-6">
              <div className="animate-token-in">
                <div
                  className={`transition-all duration-500 ease-out ${
                    phase === 'morph' ? '-translate-y-3 scale-105 opacity-0' : 'opacity-100'
                  }`}
                >
                  <TokenCard clock={clock} />
                </div>
              </div>
            </div>
          )}

          {(phase === 'morph' || phase === 'exit') && (
            <div className="absolute inset-0 flex items-center justify-center px-6">
              <div className="animate-reveal-up flex flex-col items-center text-center">
                <div className="relative">
                  <span className="animate-spin-slow absolute -inset-5 rounded-full border border-dashed border-[#8A5CF5]/25" />
                  <span className="absolute inset-2 rounded-full bg-[#8A5CF5]/20 blur-2xl" />
                  <SQCareLogo className="relative h-36 w-36 sm:h-44 sm:w-44" animated />
                </div>

                <div className="relative mt-5 flex items-baseline gap-2">
                  <span className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
                    SQ
                  </span>
                  <span className="font-editorial text-5xl italic tracking-normal text-[#8A5CF5] sm:text-6xl">
                    care
                  </span>
                </div>

                <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.32em] text-[#BFCBCF]/60">
                  Token T-01 · Chamber synced
                </p>
              </div>
            </div>
          )}
        </div>

      </main>

      <footer className="relative z-30 shrink-0 border-t border-[#BFCBCF]/12 px-5 py-3 sm:px-8 sm:py-3.5">
        <div className="flex items-center justify-between gap-4">
          <p
            aria-live="polite"
            className="truncate font-mono text-[8px] uppercase tracking-[0.2em] text-[#BFCBCF]/65 sm:text-[9px]"
          >
            {caption}
          </p>
          <p className="hidden shrink-0 items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.2em] text-[#8A5CF5] sm:flex">
            <span className="h-1 w-1 rounded-full bg-[#8A5CF5]" />
            Bengaluru · IST
          </p>
        </div>

        <div className="mt-2.5 flex items-center gap-5">
          <div className="preloader-footer-steps hidden items-center gap-3 font-mono text-[8px] uppercase tracking-[0.16em] md:flex">
            {STEPS.map((step, index) => {
              const active = stepIndex === index;
              const done = stepIndex > index;
              return (
                <React.Fragment key={step}>
                  {index > 0 && <span className="h-px w-4 bg-[#BFCBCF]/20" />}
                  <span
                    className={`flex items-center gap-1.5 ${
                      active ? 'text-white' : done ? 'text-[#8A5CF5]' : 'text-[#BFCBCF]/35'
                    }`}
                  >
                    <span
                      className={`grid h-4 w-4 place-items-center rounded-full border text-[7px] ${
                        active
                          ? 'border-[#8A5CF5] bg-[#8A5CF5]/20'
                          : done
                            ? 'border-[#8A5CF5]/60 text-[#8A5CF5]'
                            : 'border-[#BFCBCF]/20'
                      }`}
                    >
                      {done ? '✓' : `0${index + 1}`}
                    </span>
                    {step}
                  </span>
                </React.Fragment>
              );
            })}
          </div>

          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div
              role="progressbar"
              aria-label="Booking sequence progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress)}
              className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-[#BFCBCF]/12"
            >
              <div
                style={{ width: `${progress}%` }}
                className="relative h-full rounded-full bg-gradient-to-r from-[#4D1D80] via-[#8A5CF5] to-[#BFCBCF] transition-[width] duration-700 ease-out"
              >
                <span className="animate-pl-sheen absolute inset-y-0 right-0 w-10 bg-gradient-to-r from-transparent to-white/70" />
              </div>
            </div>
            <span className="w-9 shrink-0 text-right font-mono text-[10px] tabular-nums text-[#8A5CF5]">
              {Math.round(progress)}%
            </span>
          </div>
        </div>

        <div className="preloader-footer-ticker mt-2.5 hidden items-center gap-4 overflow-hidden border-t border-[#BFCBCF]/10 pt-2 sm:flex" aria-hidden="true">
          <span className="shrink-0 font-mono text-[7px] uppercase tracking-[0.22em] text-[#8A5CF5]">
            Now boarding
          </span>
          <div className="relative flex-1 overflow-hidden">
            <div className="preloader-marquee-track">
              {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, index) => (
                <span
                  key={`${item}-${index}`}
                  className="flex items-center gap-3 whitespace-nowrap pr-7 font-mono text-[7px] uppercase tracking-[0.18em] text-[#BFCBCF]/45"
                >
                  <span className="h-1 w-1 rotate-45 bg-[#8A5CF5]" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </footer>

    </div>
  );
};


