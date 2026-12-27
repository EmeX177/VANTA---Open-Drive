import React from 'react';
import { Check, X } from 'lucide-react';
import { CAR_LIST } from '../game/carsData';
import type { CarId, ShopPOI } from '../game/types';
import { ShopIcon } from './CityMapOverlay';

const CUSTOM_PAINTS = [
  { name: 'Rojo Carmesí', hex: '#C91624', num: 0xc91624 },
  { name: 'Oro Champán', hex: '#D1A84F', num: 0xd1a84f },
  { name: 'Obsidiana', hex: '#1F232B', num: 0x16181e },
  { name: 'Gris Glaciar', hex: '#DCE2E8', num: 0xdce2e8 },
  { name: 'Azul Pacífico', hex: '#1E5CA8', num: 0x1e5ca8 },
  { name: 'Verde Esmeralda', hex: '#1C6E4F', num: 0x1c6e4f },
  { name: 'Bronce Cobre', hex: '#9E5B32', num: 0x9e5b32 },
  { name: 'Turquesa Bahía', hex: '#1F9BA8', num: 0x1f9ba8 },
];

interface ShopModalProps {
  shop: ShopPOI;
  selectedCar: CarId;
  onSelectCar: (id: CarId) => void;
  onChangePaint: (num: number) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  shop,
  selectedCar,
  onSelectCar,
  onChangePaint,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#09090B]/78 px-4"
      role="dialog"
      aria-modal="true"
      aria-label={shop.name}
    >
      <div className="w-full max-w-md rounded-lg border border-white/15 bg-[#101218] p-6 text-[#F5F2EB] shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#0A0A0C]"
              style={{ backgroundColor: shop.color }}
            >
              <ShopIcon category={shop.category} className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-2xl font-medium leading-tight">
                {shop.name}
              </h3>
              <p className="text-xs text-[#A8A194]">{shop.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/15 text-[#C8C0B2] hover:border-[#D4AF37]"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-4 h-px w-full bg-white/10" />

        {shop.category === 'dealership' && (
          <div>
            <div className="mb-3 text-xs text-[#C9A45C]">
              Elige el vehículo para conducir por Bahía Vanta
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {CAR_LIST.map((car) => {
                const active = car.id === selectedCar;
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => {
                      onSelectCar(car.id);
                    }}
                    className={`flex flex-col items-start rounded-md border p-3 text-left transition-colors ${
                      active
                        ? 'border-[#D4AF37] bg-[#1C1810]'
                        : 'border-white/12 bg-[#161820] hover:border-white/30'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs font-semibold">{car.name}</span>
                      <span
                        className="h-3 w-3 rounded-full border border-white/25"
                        style={{ backgroundColor: car.paintHex }}
                      />
                    </div>
                    <span className="mt-1 text-[11px] text-[#9E978B]">
                      {car.powerHp} · {car.maxSpeedKmh} km/h
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {shop.category === 'garage' && (
          <div>
            <div className="mb-3 text-xs text-[#F59E0B]">
              Pintura metálica instantánea para tu vehículo
            </div>
            <div className="grid grid-cols-2 gap-2">
              {CUSTOM_PAINTS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => onChangePaint(p.num)}
                  className="flex items-center gap-2.5 rounded-md border border-white/12 bg-[#161820] px-3 py-2 text-xs transition-colors hover:border-[#F59E0B]"
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-white/30"
                    style={{ backgroundColor: p.hex }}
                  />
                  <span className="truncate">{p.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {shop.category !== 'dealership' && shop.category !== 'garage' && (
          <div className="flex items-center gap-3 rounded-md border border-white/10 bg-[#161820] p-4 text-sm text-[#E5DFD3]">
            <Check className="h-5 w-5 shrink-0" style={{ color: shop.color }} />
            <span>
              {shop.category === 'gas'
                ? 'Depósito lleno y presión de neumáticos revisada. Listo para volver al bulevar.'
                : shop.category === 'cafe'
                  ? 'Pausa perfecta frente al mar en Paseo del Océano.'
                  : shop.category === 'boutique'
                    ? 'Colección costera de temporada disponible en Moda Palma.'
                    : shop.category === 'hotel'
                      ? 'Bienvenido a Hotel Mirador. Servicio de aparcacoches disponible.'
                      : shop.category === 'marina'
                        ? 'Los yates están listos en el muelle de Bahía Central.'
                        : 'Disfruta de la vista panorámica sobre Playa Dorada desde el Faro del Sur.'}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 flex h-11 w-full items-center justify-center rounded-md bg-[#D4AF37] text-sm font-semibold text-[#0A0A0C] transition-colors hover:bg-[#E5C662]"
        >
          Volver a conducir
        </button>
      </div>
    </div>
  );
};
