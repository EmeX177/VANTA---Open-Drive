/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CityMapOverlay } from './components/CityMapOverlay';
import { ErrorFallback } from './components/ErrorFallback';
import { GameHud } from './components/GameHud';
import { LoadingScreen } from './components/LoadingScreen';
import { PauseModal } from './components/PauseModal';
import { ShopModal } from './components/ShopModal';
import { StartOverlay } from './components/StartOverlay';
import { CAR_SPECS } from './game/carsData';
import { VantaEngine } from './game/engine';
import type { CameraMode, CarId, ControlInput, GamePhase, HudTelemetry, ShopPOI } from './game/types';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class GameErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Ocurrió un error inesperado al renderizar el juego.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          message={this.state.message}
          onRetry={() => window.location.reload()}
        />
      );
    }
    return this.props.children;
  }
}

const INITIAL_TELEMETRY: HudTelemetry = {
  speedKmh: 0,
  maxSpeedKmh: CAR_SPECS.scarlet.maxSpeedKmh,
  gearLabel: 'N',
  rpmRatio: 0.14,
  headingRad: Math.PI,
  x: 215,
  z: 22,
  surface: 'asphalt',
  zoneName: 'Paseo del Océano',
  isReversing: false,
  isBraking: false,
  distanceKm: 0,
  headlightsOn: true,
  cameraMode: 'exterior',
  nearbyShop: null,
  fuel: 100,
  isOutOfFuel: false,
  isElectric: false,
  justRefueled: false,
};

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches === true
  );
}

function VantaApp() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<VantaEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('loading');
  const [loadProgress, setLoadProgress] = useState(0.05);
  const [loadLabel, setLoadLabel] = useState('Preparando Bahía Vanta');
  const [errorMessage, setErrorMessage] = useState('');
  const [selectedCar, setSelectedCar] = useState<CarId>('scarlet');
  const [cameraMode, setCameraMode] = useState<CameraMode>('exterior');
  const [muted, setMuted] = useState(false);
  const [telemetry, setTelemetry] = useState<HudTelemetry>(INITIAL_TELEMETRY);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => detectTouchDevice());
  const [mapOpen, setMapOpen] = useState(false);
  const [activeShop, setActiveShop] = useState<ShopPOI | null>(null);
  const [bootKey, setBootKey] = useState(0);

  const phaseRef = useRef<GamePhase>('loading');
  phaseRef.current = phase;
  const mapOpenRef = useRef(false);
  mapOpenRef.current = mapOpen;
  const activeShopRef = useRef<ShopPOI | null>(null);
  activeShopRef.current = activeShop;

  useEffect(() => {
    const mq = window.matchMedia?.('(pointer: coarse)');
    if (!mq) return;
    const onChange = () => setShowTouchControls(detectTouchDevice());
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let cancelled = false;
    setPhase('loading');
    setLoadProgress(0.08);
    setLoadLabel('Preparando Bahía Vanta');
    setErrorMessage('');

    const watchdog = window.setTimeout(() => {
      if (!cancelled && phaseRef.current === 'loading') {
        setErrorMessage(
          'La carga tardó demasiado en este dispositivo. Comprueba que WebGL esté habilitado e inténtalo de nuevo.',
        );
        setPhase('error');
      }
    }, 15000);

    const engine = new VantaEngine(
      mount,
      {
        onProgress: (progress, label) => {
          if (cancelled) return;
          setLoadProgress(progress);
          setLoadLabel(label);
        },
        onReady: () => {
          if (cancelled) return;
          window.clearTimeout(watchdog);
          setLoadProgress(1);
          window.setTimeout(() => {
            if (!cancelled) setPhase('start');
          }, 260);
        },
        onTelemetry: (next) => {
          if (!cancelled) setTelemetry(next);
        },
        onPauseToggle: () => {
          if (cancelled) return;
          if (mapOpenRef.current) {
            setMapOpen(false);
            engineRef.current?.resumeDriving();
            return;
          }
          if (activeShopRef.current) {
            setActiveShop(null);
            engineRef.current?.resumeDriving();
            return;
          }
          setPhase((prev) => {
            if (prev === 'playing') {
              engineRef.current?.pauseDriving();
              return 'paused';
            }
            if (prev === 'paused') {
              engineRef.current?.resumeDriving();
              return 'playing';
            }
            return prev;
          });
        },
        onCameraChange: (mode) => {
          if (!cancelled) setCameraMode(mode);
        },
        onMapToggle: () => {
          if (cancelled) return;
          setMapOpen((prev) => {
            const next = !prev;
            if (next) engineRef.current?.pauseDriving();
            else if (phaseRef.current === 'playing') engineRef.current?.resumeDriving();
            return next;
          });
        },
        onShopInteract: (shop) => {
          if (cancelled) return;
          engineRef.current?.pauseDriving();
          setActiveShop(shop);
        },
                onGamepadStart: () => { if (!cancelled && phaseRef.current === 'start') { engineRef.current?.startDriving(); setPhase('playing'); } },
onError: (msg) => {
          if (cancelled) return;
          window.clearTimeout(watchdog);
          setErrorMessage(msg);
          setPhase('error');
        },
      },
      selectedCar,
    );

    engineRef.current = engine;
    engine.init();

    return () => {
      cancelled = true;
      window.clearTimeout(watchdog);
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bootKey]);

  const handleSelectCar = useCallback((id: CarId) => {
    setSelectedCar(id);
    engineRef.current?.setCar(id);
    setTelemetry((prev) => ({
      ...prev,
      maxSpeedKmh: CAR_SPECS[id].maxSpeedKmh,
    }));
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startDriving();
    setPhase('playing');
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseDriving();
    setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    setMapOpen(false);
    setActiveShop(null);
    engineRef.current?.resumeDriving();
    setPhase('playing');
  }, []);

  const handleReturnHome = useCallback(() => {
    setMapOpen(false);
    setActiveShop(null);
    engineRef.current?.returnToStart();
    setPhase('start');
  }, []);

  const handleToggleCamera = useCallback(() => {
    const next = engineRef.current?.toggleCameraMode();
    if (next) setCameraMode(next);
  }, []);

  const handleToggleHeadlights = useCallback(() => {
    engineRef.current?.toggleHeadlights();
  }, []);

  const handleResetRoad = useCallback(() => {
    engineRef.current?.resetToRoad();
  }, []);

  const handleOpenMap = useCallback(() => {
    engineRef.current?.pauseDriving();
    setMapOpen(true);
  }, []);

  const handleCloseMap = useCallback(() => {
    setMapOpen(false);
    engineRef.current?.resumeDriving();
  }, []);

  const handleFastTravel = useCallback((shopId: string) => {
    engineRef.current?.teleportToShop(shopId);
    setMapOpen(false);
    engineRef.current?.resumeDriving();
    setPhase('playing');
  }, []);

  const handleShopInteract = useCallback((shop: ShopPOI) => {
    if (shop.category === 'gas') {
      engineRef.current?.refuelFull();
    }
    engineRef.current?.pauseDriving();
    setActiveShop(shop);
  }, []);

  const handleRescueGas = useCallback(() => {
    engineRef.current?.rescueToNearestGasStation();
  }, []);

  const handleCloseShop = useCallback(() => {
    setActiveShop(null);
    engineRef.current?.resumeDriving();
  }, []);

  const handleChangePaint = useCallback((hexNum: number) => {
    engineRef.current?.setCarPaint(hexNum);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleTouchControl = useCallback((partial: Partial<ControlInput>) => {
    engineRef.current?.setTouchControl(partial);
  }, []);

  const handleRetry = useCallback(() => {
    setBootKey((k) => k + 1);
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0A0A0C]">
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        aria-label="Escena 3D de VANTA Open Drive"
      />

      {phase === 'loading' && (
        <LoadingScreen progress={loadProgress} label={loadLabel} />
      )}

      {phase === 'error' && (
        <ErrorFallback message={errorMessage} onRetry={handleRetry} />
      )}

      {phase === 'start' && (
        <StartOverlay
          selectedCar={selectedCar}
          onSelectCar={handleSelectCar}
          onStart={handleStart}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && !mapOpen && !activeShop && (
        <GameHud
          telemetry={telemetry}
          carId={selectedCar}
          cameraMode={cameraMode}
          muted={muted}
          showTouchControls={showTouchControls}
          onToggleCamera={handleToggleCamera}
          onToggleMute={handleToggleMute}
          onToggleHeadlights={handleToggleHeadlights}
          onResetRoad={handleResetRoad}
          onOpenMap={handleOpenMap}
          onShopInteract={handleShopInteract}
          onRescueGas={handleRescueGas}
          onPause={handlePause}
          onTouchControl={handleTouchControl}
        />
      )}

      {mapOpen && (
        <CityMapOverlay
          playerX={telemetry.x}
          playerZ={telemetry.z}
          headingRad={telemetry.headingRad}
          onClose={handleCloseMap}
          onFastTravel={handleFastTravel}
        />
      )}

      {activeShop && (
        <ShopModal
          shop={activeShop}
          selectedCar={selectedCar}
          onSelectCar={handleSelectCar}
          onChangePaint={handleChangePaint}
          onClose={handleCloseShop}
        />
      )}

      {phase === 'paused' && !mapOpen && !activeShop && (
        <PauseModal
          selectedCar={selectedCar}
          cameraMode={cameraMode}
          onSelectCar={handleSelectCar}
          onResume={handleResume}
          onToggleCamera={handleToggleCamera}
          onResetRoad={handleResetRoad}
          onReturnHome={handleReturnHome}
        />
      )}
    </main>
  );
}

export default function App() {
  return (
    <GameErrorBoundary>
      <VantaApp />
    </GameErrorBoundary>
  );
}
