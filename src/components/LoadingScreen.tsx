import React from 'react';

interface LoadingScreenProps {
  progress: number;
  label: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ progress, label }) => {
  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)));

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#09090B] text-[#F5F2EB]"
      role="status"
      aria-live="polite"
      aria-label="Cargando VANTA Open Drive"
    >
      {/* Subtle radial obsidian vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 50% 48%, rgba(212, 175, 55, 0.09) 0%, rgba(9, 9, 11, 0) 68%)',
        }}
      />

      {/* Minimalist luxury crest + wordmark */}
      <div className="relative z-10 flex w-full max-w-md flex-col items-center px-8 text-center">
        <svg
          width="48"
          height="32"
          viewBox="0 0 48 32"
          fill="none"
          aria-hidden="true"
          className="mb-6 text-[#D4AF37]"
        >
          <path
            d="M4 5L24 27L44 5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14 5L24 18L34 5"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeOpacity="0.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <h1 className="font-display text-5xl font-medium tracking-[0.28em] text-[#F5F2EB] sm:text-6xl">
          VANTA
        </h1>

        <div className="mt-2 h-px w-24 bg-gradient-to-r from-transparent via-[#D4AF37]/80 to-transparent vanta-reveal-line" />

        <p className="mt-3 text-xs tracking-[0.34em] text-[#C9A45C]">
          OPEN DRIVE
        </p>

        <p className="mt-8 font-display text-xl italic text-[#E8D5A3]/90">
          Encuentra tu propio camino
        </p>

        {/* Precision hairline gold progress track */}
        <div className="relative mt-10 w-full max-w-xs overflow-hidden bg-white/10" style={{ height: '2px' }}>
          <div
            className="h-full bg-gradient-to-r from-[#8F6F28] via-[#D4AF37] to-[#F0DC9C] transition-transform duration-300 ease-out"
            style={{
              width: '100%',
              transformOrigin: 'left center',
              transform: `scaleX(${Math.max(0.04, progress)})`,
            }}
          />
        </div>

        <div className="mt-3 flex w-full max-w-xs items-center justify-between text-[12px] text-[#B8B2A6]">
          <span className="truncate">{label}</span>
          <span className="font-mono tabular-nums text-[#D4AF37]">{pct}%</span>
        </div>
      </div>

      {/* Discreet coastal tagline */}
      <p className="absolute bottom-8 text-[12px] tracking-[0.18em] text-[#7A756B]">
        Costa de California · Mundo Abierto
      </p>
    </div>
  );
};
