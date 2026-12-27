import React, { useRef } from 'react';
import {
  BatteryCharging,
  Camera,
  ChevronLeft,
  ChevronRight,
  Fuel,
  Lightbulb,
  Map as MapIcon,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CAR_SPECS } from '../game/carsData';
import type { CameraMode, CarId, ControlInput, HudTelemetry, ShopPOI } from '../game/types';
import { CityMapSvg, ShopIcon } from './CityMapOverlay';

interface GameHudProps {
  telemetry: HudTelemetry;
  carId: CarId;
  cameraMode: CameraMode;
  muted: boolean;
  showTouchControls: boolean;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onToggleHeadlights: () => void;
  onResetRoad: () => void;
  onOpenMap: () => void;
  onShopInteract: (shop: ShopPOI) => void;
  onRescueGas: () => void;
  onPause: () => void;
  onTouchControl: (partial: Partial<ControlInput>) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  telemetry,
  carId,
  cameraMode,
  muted,
  showTouchControls,
  onToggleCamera,
  onToggleMute,
  onToggleHeadlights,
  onResetRoad,
  onOpenMap,
  onShopInteract,
  onRescueGas,
  onPause,
  onTouchControl,
}) => {
  const spec = CAR_SPECS[carId];

  const activeSteerPointers = useRef<Map<number, number>>(new Map());
  const activeThrottlePointers = useRef<Set<number>>(new Set());
  const activeBrakePointers = useRef<Set<number>>(new Set());

  const handleSteerDown = (dir: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeSteerPointers.current.set(e.pointerId, dir);
    onTouchControl({ steer: dir });
  };

  const handleSteerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    activeSteerPointers.current.delete(e.pointerId);
    const remaining = Array.from(activeSteerPointers.current.values());
    onTouchControl({ steer: remaining.length > 0 ? remaining[remaining.length - 1] : 0 });
  };

  const handleThrottleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeThrottlePointers.current.add(e.pointerId);
    onTouchControl({ throttle: 1 });
  };

  const handleThrottleUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    activeThrottlePointers.current.delete(e.pointerId);
    onTouchControl({ throttle: activeThrottlePointers.current.size > 0 ? 1 : 0 });
  };

  const handleBrakeDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeBrakePointers.current.add(e.pointerId);
    onTouchControl({ brake: 1 });
  };

  const handleBrakeUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    activeBrakePointers.current.delete(e.pointerId);
    onTouchControl({ brake: activeBrakePointers.current.size > 0 ? 1 : 0 });
  };

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const sweepFrac = 240 / 360;
  const arcLen = circumference * sweepFrac;
  const speedFrac = Math.min(1, telemetry.speedKmh / Math.max(1, spec.maxSpeedKmh));
  const speedDash = arcLen * speedFrac;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Top Bar */}
      <header className="flex items-start justify-between gap-3 px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="rounded-md bg-[#0A0A0C]/72 px-3 py-1.5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-xl font-medium tracking-[0.22em] text-[#F5F2EB] sm:text-2xl">
              VANTA
            </span>
            <span aria-hidden="true" className="text-[#D4AF37]/60">
              ·
            </span>
            <span className="text-xs font-medium tracking-[0.04em] text-[#E8D5A3]">
              {telemetry.zoneName}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#C8C0B2]">
            <span>{spec.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {telemetry.distanceKm.toFixed(1)} km
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenMap}
            className="flex h-10 items-center gap-1.5 rounded-md border border-white/15 bg-[#0A0A0C]/80 px-3 text-xs font-medium text-[#F5F2EB] transition-colors hover:border-[#D4AF37]/70 hover:text-[#D4AF37] whitespace-nowrap shrink-0"
            title="Mapa completo (M)"
          >
            <MapIcon className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline">Mapa</span>
          </button>

          <button
            type="button"
            onClick={onToggleCamera}
            className="flex h-10 items-center gap-1.5 rounded-md border border-white/15 bg-[#0A0A0C]/80 px-3 text-xs font-medium text-[#F5F2EB] transition-colors hover:border-[#D4AF37]/70 hover:text-[#D4AF37] whitespace-nowrap shrink-0"
            title="Cambiar cámara (C)"
          >
            <Camera className="h-3.5 w-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline">
              {cameraMode === 'exterior' ? 'Exterior' : 'Capó'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleHeadlights}
            className={`hidden h-10 w-10 items-center justify-center rounded-md border bg-[#0A0A0C]/80 transition-colors sm:flex ${
              telemetry.headlightsOn
                ? 'border-[#D4AF37]/50 text-[#D4AF37]'
                : 'border-white/15 text-[#9A9385] hover:text-[#F5F2EB]'
            }`}
            aria-label="Alternar faros"
            title="Faros (L)"
          >
            <Lightbulb className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onResetRoad}
            className="hidden h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#0A0A0C]/80 text-[#E8D5A3] transition-colors hover:border-[#D4AF37]/70 sm:flex"
            aria-label="Volver a la carretera"
            title="Centrar en carretera (R)"
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#0A0A0C]/80 text-[#E8D5A3] transition-colors hover:border-[#D4AF37]/70"
            aria-label={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-white/15 bg-[#0A0A0C]/80 text-[#F5F2EB] transition-colors hover:border-[#D4AF37]/70"
            aria-label="Pausar juego"
            title="Pausa (Esc)"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Low-fuel / Out-of-fuel / Refueled alerts */}
      {telemetry.isOutOfFuel && (
        <div className="pointer-events-auto absolute top-20 left-1/2 z-30 flex -translate-x-1/2 flex-col items-center gap-2 rounded-md border border-[#EF4444]/80 bg-[#180E10]/94 px-5 py-3 text-center shadow-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#FCA5A5]">
            <Fuel className="h-4 w-4 text-[#EF4444]" />
            <span>{telemetry.isElectric ? 'Sin batería' : 'Sin combustible'}</span>
          </div>
          <button
            type="button"
            onClick={onRescueGas}
            className="rounded bg-[#EF4444] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626]"
          >
            Ir a la gasolinera más cercana
          </button>
        </div>
      )}

      {!telemetry.isOutOfFuel && telemetry.fuel <= 22 && (
        <div className="pointer-events-none absolute top-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-md border border-[#F59E0B]/70 bg-[#19130A]/90 px-4 py-1.5 text-xs font-medium text-[#FCD34D]">
          <Fuel className="h-3.5 w-3.5" />
          <span>
            {telemetry.isElectric
              ? `Batería baja (${telemetry.fuel}%) · acude a una estación`
              : `Combustible bajo (${telemetry.fuel}%) · acude a una gasolinera`}
          </span>
        </div>
      )}

      {telemetry.justRefueled && (
        <div className="pointer-events-none absolute top-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-md border border-[#34D399]/70 bg-[#0B1712]/90 px-4 py-1.5 text-xs font-medium text-[#6EE7B7]">
          {telemetry.isElectric ? <BatteryCharging className="h-3.5 w-3.5" /> : <Fuel className="h-3.5 w-3.5" />}
          <span>{telemetry.isElectric ? 'Batería cargada al 100%' : 'Depósito lleno al 100%'}</span>
        </div>
      )}

      {/* Center-bottom interactive Shop Prompt when driving near any store */}
      {telemetry.nearbyShop && !telemetry.isOutOfFuel && (
        <div className="pointer-events-auto absolute bottom-32 left-1/2 z-30 -translate-x-1/2 sm:bottom-8">
          <button
            type="button"
            onClick={() => onShopInteract(telemetry.nearbyShop!)}
            className="flex items-center gap-3 rounded-md border border-[#D4AF37]/65 bg-[#0E1015]/92 px-4 py-2.5 text-left shadow-xl transition-transform hover:scale-[1.02] active:scale-[0.98]"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#0A0A0C]"
              style={{ backgroundColor: telemetry.nearbyShop.color }}
            >
              <ShopIcon category={telemetry.nearbyShop.category} className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs font-semibold text-[#F5F2EB]">
                {telemetry.nearbyShop.name}
              </div>
              <div className="text-[11px] text-[#E8D5A3]">
                {telemetry.nearbyShop.actionLabel}
                <span className="ml-1.5 font-mono text-[#D4AF37]">[E · A / ✕]</span>
              </div>
            </div>
          </button>
        </div>
      )}

      {/* Bottom HUD: GTA-style Rectangular Radar + Speedometer + Mobile Touch Controls */}
      <div className="relative flex flex-col gap-3 px-4 pb-4 sm:px-6 sm:pb-5">
        <div className={`flex items-end justify-between ${showTouchControls ? 'mb-1' : ''}`}>
          {/* GTA-Style Crisp Rectangular Radar Minimap (clickable to open Full Map!) */}
          <div className="pointer-events-auto flex flex-col gap-1.5">
            <button
              type="button"
              onClick={onOpenMap}
              className={`group relative overflow-hidden rounded-md border-2 border-[#D4AF37]/60 bg-[#0F465C] shadow-2xl transition-colors hover:border-[#D4AF37] ${
                showTouchControls ? 'h-24 w-36' : 'h-36 w-52 sm:h-40 sm:w-56'
              }`}
              title="Abrir mapa completo (M)"
              aria-label="Abrir mapa completo de Bahía Vanta"
            >
              <CityMapSvg
                playerX={telemetry.x}
                playerZ={telemetry.z}
                headingRad={telemetry.headingRad}
                mode="radar"
              />
              {/* Crisp North Indicator */}
              <span className="pointer-events-none absolute left-1/2 top-1 -translate-x-1/2 rounded bg-[#0A0A0C]/80 px-1.5 py-[1px] font-mono text-[9px] font-semibold text-[#D4AF37]">
                N
              </span>
              {/* Subtle District Footer Bar inside Radar */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#0A0A0C]/80 px-2 py-0.5 text-left text-[10px] font-medium text-[#E8D5A3]">
                <span className="truncate">{telemetry.zoneName}</span>
              </div>
            </button>
            {!showTouchControls && (
              <div className="text-[11px] text-[#F5F2EB]/80 drop-shadow">
                WASD / Flechas · Mando: stick + gatillos · B / ○ cámara · X / □ mapa · Menú pausa
              </div>
            )}
          </div>

          {/* Fuel / Battery Bar + Luxury Arc Speedometer */}
          <div className="flex items-end gap-2.5">
            <div className="flex flex-col items-center gap-1 rounded-md border border-white/12 bg-[#0A0A0C]/82 px-2.5 py-2">
              {telemetry.isElectric ? (
                <BatteryCharging
                  className={`h-3.5 w-3.5 ${
                    telemetry.fuel <= 20 ? 'text-[#EF4444]' : 'text-[#38BDF8]'
                  }`}
                />
              ) : (
                <Fuel
                  className={`h-3.5 w-3.5 ${
                    telemetry.fuel <= 15
                      ? 'text-[#EF4444]'
                      : telemetry.fuel <= 25
                        ? 'text-[#F59E0B]'
                        : 'text-[#D4AF37]'
                  }`}
                />
              )}
              <div className="relative h-14 w-2 overflow-hidden rounded-full bg-white/12 sm:h-16">
                <div
                  className="absolute inset-x-0 bottom-0 rounded-full transition-all duration-200"
                  style={{
                    height: `${Math.max(0, Math.min(100, telemetry.fuel))}%`,
                    backgroundColor:
                      telemetry.fuel <= 15
                        ? '#EF4444'
                        : telemetry.fuel <= 25
                          ? '#F59E0B'
                          : telemetry.isElectric
                            ? '#38BDF8'
                            : '#D4AF37',
                  }}
                />
              </div>
              <span className="font-mono text-[10px] tabular-nums text-[#E8D5A3]">
                {telemetry.fuel}%
              </span>
            </div>

            <div
              className={`relative flex items-center justify-center rounded-full border border-white/15 bg-[#0A0A0C]/85 ${
                showTouchControls ? 'h-24 w-24' : 'h-32 w-32 sm:h-36 sm:w-36'
              }`}
            >
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-[210deg]">
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="5"
                  strokeDasharray={`${arcLen} ${circumference}`}
                  strokeLinecap="round"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="42"
                  fill="none"
                  stroke={telemetry.rpmRatio > 0.86 ? 'rgba(217, 74, 74, 0.82)' : 'rgba(201, 164, 92, 0.38)'}
                  strokeWidth="2.5"
                  strokeDasharray={`${2 * Math.PI * 42 * sweepFrac * Math.min(1, telemetry.rpmRatio)} ${circumference}`}
                  strokeLinecap="round"
                />
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke="#D4AF37"
                  strokeWidth="5"
                  strokeDasharray={`${speedDash} ${circumference}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
                <span
                  className={`font-mono font-medium leading-none tabular-nums text-[#F5F2EB] ${
                    showTouchControls ? 'text-2xl' : 'text-3xl sm:text-4xl'
                  }`}
                >
                  {telemetry.speedKmh}
                </span>
                <span className="mt-0.5 text-[10px] tracking-[0.14em] text-[#A8A194]">
                  km/h
                </span>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px]">
                  <span
                    className={
                      telemetry.isReversing
                        ? 'text-[#E8C46A]'
                        : telemetry.isBraking
                          ? 'text-[#E06C6C]'
                          : 'text-[#D4AF37]'
                    }
                  >
                    {telemetry.gearLabel}
                  </span>
                  {telemetry.isBraking && (
                    <span className="text-[9px] text-[#E06C6C]">FRN</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Multi-Touch Mobile Controls */}
        {showTouchControls && (
          <div className="pointer-events-auto flex items-end justify-between gap-4 pb-1">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onPointerDown={handleSteerDown(-1)}
                onPointerUp={handleSteerUp}
                onPointerCancel={handleSteerUp}
                onPointerLeave={handleSteerUp}
                className="touch-control flex h-16 w-16 items-center justify-center rounded-full border border-[#D4AF37]/45 bg-[#0A0A0C]/85 text-[#F5F2EB] active:scale-95 active:border-[#D4AF37] active:bg-[#D4AF37]/25"
                aria-label="Girar a la izquierda"
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                type="button"
                onPointerDown={handleSteerDown(1)}
                onPointerUp={handleSteerUp}
                onPointerCancel={handleSteerUp}
                onPointerLeave={handleSteerUp}
                className="touch-control flex h-16 w-16 items-center justify-center rounded-full border border-[#D4AF37]/45 bg-[#0A0A0C]/85 text-[#F5F2EB] active:scale-95 active:border-[#D4AF37] active:bg-[#D4AF37]/25"
                aria-label="Girar a la derecha"
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </div>

            <div className="flex items-end gap-3">
              <button
                type="button"
                onPointerDown={handleBrakeDown}
                onPointerUp={handleBrakeUp}
                onPointerCancel={handleBrakeUp}
                onPointerLeave={handleBrakeUp}
                className="touch-control flex h-16 w-16 flex-col items-center justify-center rounded-lg border border-white/25 bg-[#191414]/88 text-[#F5F2EB] active:scale-95 active:border-[#E06C6C] active:bg-[#E06C6C]/25"
                aria-label="Frenar o marcha atrás"
              >
                <span className="text-[11px] font-medium tracking-[0.08em]">FRENO</span>
                <span className="text-[9px] text-[#B8A8A8]">R</span>
              </button>
              <button
                type="button"
                onPointerDown={handleThrottleDown}
                onPointerUp={handleThrottleUp}
                onPointerCancel={handleThrottleUp}
                onPointerLeave={handleThrottleUp}
                className="touch-control flex h-20 w-[72px] flex-col items-center justify-center rounded-lg border border-[#D4AF37]/75 bg-[#D4AF37]/24 text-[#F5F2EB] active:scale-95 active:bg-[#D4AF37]/45"
                aria-label="Acelerar"
              >
                <span className="text-xs font-semibold tracking-[0.08em] text-[#F0DC9C]">
                  GAS
                </span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
