import React from 'react';
import { Camera, Home, Play, RotateCcw } from 'lucide-react';
import { CAR_LIST } from '../game/carsData';
import type { CameraMode, CarId } from '../game/types';

interface PauseModalProps {
  selectedCar: CarId;
  cameraMode: CameraMode;
  onSelectCar: (id: CarId) => void;
  onResume: () => void;
  onToggleCamera: () => void;
  onResetRoad: () => void;
  onReturnHome: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  selectedCar,
  cameraMode,
  onSelectCar,
  onResume,
  onToggleCamera,
  onResetRoad,
  onReturnHome,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#09090B]/82 px-5"
      role="dialog"
      aria-modal="true"
      aria-label="Juego en pausa"
    >
      <div className="w-full max-w-md rounded-md border border-[#D4AF37]/25 bg-[#101014] p-7 text-[#F5F2EB] shadow-2xl">
        <div className="text-center">
          <div className="text-xs tracking-[0.26em] text-[#C9A45C]">VANTA</div>
          <h2 className="mt-1 font-display text-4xl font-normal text-[#F5F2EB]">
            Pausa
          </h2>
          <div className="mx-auto mt-3 h-px w-16 bg-[#D4AF37]/60" />
        </div>

        {/* Quick Car Switcher */}
        <div className="mt-6">
          <div className="mb-2.5 text-xs text-[#A8A194]">Cambiar vehículo</div>
          <div className="grid grid-cols-2 gap-2">
            {CAR_LIST.map((car) => {
              const active = car.id === selectedCar;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectCar(car.id)}
                  className={`flex items-center justify-between rounded-md border px-3 py-2 text-xs transition-colors ${
                    active
                      ? 'border-[#D4AF37] bg-[#1C1810] text-[#F5F2EB]'
                      : 'border-white/12 bg-[#16161B] text-[#B5AEA0] hover:border-white/30 hover:text-[#F5F2EB]'
                  }`}
                >
                  <span className="truncate font-medium">{car.name}</span>
                  <span
                    className="ml-2 h-2.5 w-2.5 shrink-0 rounded-full border border-white/25"
                    style={{ backgroundColor: car.paintHex }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#D4AF37] text-sm font-semibold tracking-[0.06em] text-[#0A0A0C] transition-colors hover:bg-[#E5C662]"
          >
            <Play className="h-4 w-4" />
            Reanudar conducción
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onToggleCamera}
              className="flex h-10 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-[#16161B] text-xs font-medium text-[#E8D5A3] transition-colors hover:border-[#D4AF37]/60"
            >
              <Camera className="h-3.5 w-3.5 text-[#D4AF37]" />
              {cameraMode === 'exterior' ? 'Vista: Exterior' : 'Vista: Capó'}
            </button>

            <button
              type="button"
              onClick={() => {
                onResetRoad();
                onResume();
              }}
              className="flex h-10 items-center justify-center gap-1.5 rounded-md border border-white/15 bg-[#16161B] text-xs font-medium text-[#E8D5A3] transition-colors hover:border-[#D4AF37]/60"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#D4AF37]" />
              Carretera
            </button>
          </div>

          <button
            type="button"
            onClick={onReturnHome}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-md border border-white/10 text-xs text-[#B5AEA0] transition-colors hover:border-white/25 hover:text-[#F5F2EB]"
          >
            <Home className="h-3.5 w-3.5" />
            Volver al inicio
          </button>
        </div>
      </div>
    </div>
  );
};
