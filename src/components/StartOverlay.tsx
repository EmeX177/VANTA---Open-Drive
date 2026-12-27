import React from 'react';
import { ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { CAR_LIST } from '../game/carsData';
import type { CarId } from '../game/types';

interface StartOverlayProps {
  selectedCar: CarId;
  onSelectCar: (id: CarId) => void;
  onStart: () => void;
  muted: boolean;
  onToggleMute: () => void;
}

export const StartOverlay: React.FC<StartOverlayProps> = ({
  selectedCar,
  onSelectCar,
  onStart,
  muted,
  onToggleMute,
}) => {
  const activeCar = CAR_LIST.find((c) => c.id === selectedCar) ?? CAR_LIST[0];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Measured top & bottom scrims to keep typography crisp without hiding the coastal 3D view */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-52"
        style={{
          background:
            'linear-gradient(to bottom, rgba(10,10,12,0.82) 0%, rgba(10,10,12,0.38) 58%, rgba(10,10,12,0) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-64"
        style={{
          background:
            'linear-gradient(to top, rgba(10,10,12,0.92) 0%, rgba(10,10,12,0.68) 55%, rgba(10,10,12,0) 100%)',
        }}
      />

      {/* Minimal Top Brand Header + Audio Affordance */}
      <header className="relative z-10 flex items-center justify-between px-6 pt-5 sm:px-10 sm:pt-7">
        <div className="flex items-baseline gap-3">
          <span className="font-display text-2xl font-medium tracking-[0.26em] text-[#F5F2EB] sm:text-3xl">
            VANTA
          </span>
          <span aria-hidden="true" className="text-[#D4AF37]/60">
            ·
          </span>
          <span className="text-xs tracking-[0.22em] text-[#C9A45C]">
            Open Drive
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-[#0A0A0C]/70 text-[#E8D5A3] transition-colors hover:border-[#D4AF37]/70 hover:text-[#D4AF37] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          title={muted ? 'Activar sonido' : 'Silenciar sonido'}
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </header>

      {/* Upper-Left / Center Editorial Hero Title leaving car center unobstructed */}
      <div className="relative z-10 mt-auto mb-auto flex flex-col items-start px-6 sm:px-10">
        <div className="max-w-xl vanta-fade-in">
          <h1
            className="font-display text-4xl font-normal leading-[1.06] text-[#F5F2EB] sm:text-5xl lg:text-6xl"
            style={{ textWrap: 'balance' }}
          >
            Encuentra tu propio camino
          </h1>
          <p className="mt-2.5 max-w-md text-sm font-light leading-relaxed text-[#D8D1C4]/90 sm:text-base">
            Conduce cuatro vehículos de lujo por una costa californiana de curvas abiertas, colinas doradas y vistas al océano.
          </p>
        </div>
      </div>

      {/* Unified Bottom Showroom Dock: Car Selector + Live Specs + Start Button */}
      <div className="pointer-events-auto relative z-10 mx-auto w-full max-w-5xl px-4 pb-5 sm:px-8 sm:pb-7">
        {/* Selected vehicle quiet spec strip */}
        <div className="mb-3 flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#C9A45C]">
              <span>{activeCar.category}</span>
              <span aria-hidden="true">·</span>
              <span>{activeCar.accentLabel}</span>
            </div>
            <div className="mt-0.5 font-display text-2xl font-medium tracking-[0.06em] text-[#F5F2EB] sm:text-3xl">
              {activeCar.name}
            </div>
          </div>

          <div className="flex items-center gap-6 text-right">
            <div>
              <div className="text-[11px] text-[#A8A194]">Potencia</div>
              <div className="font-mono text-sm tabular-nums text-[#F5F2EB]">
                {activeCar.powerHp}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#A8A194]">0–100 km/h</div>
              <div className="font-mono text-sm tabular-nums text-[#F5F2EB]">
                {activeCar.zeroToHundred}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#A8A194]">Velocidad máx.</div>
              <div className="font-mono text-sm tabular-nums text-[#D4AF37]">
                {activeCar.maxSpeedKmh} km/h
              </div>
            </div>
          </div>
        </div>

        {/* Selector row + Primary CTA */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4"
            role="radiogroup"
            aria-label="Seleccionar vehículo"
          >
            {CAR_LIST.map((car) => {
              const active = car.id === selectedCar;
              return (
                <button
                  key={car.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onSelectCar(car.id)}
                  className={`group flex flex-col items-start rounded-md border px-3 py-2.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37] ${
                    active
                      ? 'border-[#D4AF37] bg-[#171510]/95 text-[#F5F2EB]'
                      : 'border-white/12 bg-[#0E0E11]/85 text-[#B5AEA0] hover:border-white/30 hover:text-[#F5F2EB]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-xs font-medium tracking-[0.06em] whitespace-nowrap">
                      {car.name}
                    </span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                      style={{ backgroundColor: car.paintHex }}
                      aria-hidden="true"
                    />
                  </div>
                  <div className="mt-1 flex w-full items-center justify-between text-[11px] text-[#9A9385]">
                    <span className="truncate">{car.category}</span>
                    <span className="font-mono tabular-nums text-[#C9A45C]">
                      {car.maxSpeedKmh}
                    </span>
                  </div>
                  {/* Subtle hairline speed bar */}
                  <div className="mt-2 h-[2px] w-full bg-white/10">
                    <div
                      className="h-full bg-[#D4AF37] transition-all duration-300"
                      style={{ width: `${car.ratingSpeed}%`, opacity: active ? 1 : 0.45 }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onStart}
            className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-[#D4AF37] px-8 text-sm font-semibold tracking-[0.1em] text-[#0A0A0C] transition-colors duration-200 hover:bg-[#E5C662] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F2EB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0C] sm:h-[68px] whitespace-nowrap"
          >
            <span>Comenzar</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Quiet control hint */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9B9589]">
          <span>WASD o flechas · Mando Xbox / PS5: stick izq. + gatillos · A / ✕ comenzar</span>
          <span className="hidden sm:inline">Compatible con controles táctiles en móvil</span>
        </div>
      </div>
    </div>
  );
};
