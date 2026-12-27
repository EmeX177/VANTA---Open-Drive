import React from 'react';
import {
  Anchor,
  Building2,
  Car,
  Coffee,
  Compass,
  Fuel,
  MapPin,
  Navigation,
  ShoppingBag,
  Wrench,
  X,
} from 'lucide-react';
import type { ShopCategory, ShopPOI } from '../game/types';
import {
  BEACH_RECT,
  CITY_BLOCKS,
  CITY_ROADS,
  ISLAND_RECT,
  MAINLAND_RECT,
  MARINA_PIER,
  SHOP_POIS,
  WORLD_BOUNDS,
} from '../game/worldData';

export function ShopIcon({ category, className = 'h-3.5 w-3.5' }: { category: ShopCategory; className?: string }) {
  switch (category) {
    case 'dealership':
      return <Car className={className} />;
    case 'garage':
      return <Wrench className={className} />;
    case 'gas':
      return <Fuel className={className} />;
    case 'boutique':
      return <ShoppingBag className={className} />;
    case 'cafe':
      return <Coffee className={className} />;
    case 'hotel':
      return <Building2 className={className} />;
    case 'marina':
      return <Anchor className={className} />;
    case 'landmark':
      return <Compass className={className} />;
    default:
      return <MapPin className={className} />;
  }
}

interface RadarMapSvgProps {
  playerX: number;
  playerZ: number;
  headingRad: number;
  mode: 'radar' | 'full';
  onSelectShop?: (shop: ShopPOI) => void;
}

/**
 * High-contrast GTA-style twilight vector map of Bahía Vanta:
 * deep-to-shallow bay contours, rounded coastlines, distant barrier islands,
 * building footprints inside blocks, elevated Metromover rail line,
 * glowing avenues/bridges, and color-coded interactive shop icons.
 */
export const CityMapSvg: React.FC<RadarMapSvgProps> = ({
  playerX,
  playerZ,
  headingRad,
  mode,
  onSelectShop,
}) => {
  const radarSpan = 215;
  const vb =
    mode === 'radar'
      ? `${playerX - radarSpan * 0.58} ${playerZ - radarSpan * 0.42} ${radarSpan * 1.16} ${radarSpan * 0.84}`
      : `${WORLD_BOUNDS.minX - 28} ${WORLD_BOUNDS.minZ - 28} ${WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 56} ${WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + 56}`;

  const arrowDeg = (-headingRad * 180) / Math.PI + 180;
  const iconR = mode === 'radar' ? 8.2 : 13.5;

  return (
    <svg
      viewBox={vb}
      className="h-full w-full select-none"
      preserveAspectRatio="xMidYMid slice"
      aria-label="Mapa de Bahía Vanta"
    >
      <defs>
        <linearGradient id="vantaOceanGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#142945" />
          <stop offset="52%" stopColor="#10445E" />
          <stop offset="100%" stopColor="#1C3152" />
        </linearGradient>
        <radialGradient id="vantaBayGlow" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor="#267996" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#10445E" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Deep Twilight Ocean */}
      <rect
        x={WORLD_BOUNDS.minX - 320}
        y={WORLD_BOUNDS.minZ - 320}
        width={WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 640}
        height={WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + 640}
        fill="url(#vantaOceanGrad)"
      />

      {/* Shallow Bay Contours */}
      <ellipse cx={25} cy={0} rx={138} ry={335} fill="url(#vantaBayGlow)" />
      <rect
        x={MAINLAND_RECT.minX - 10}
        y={MAINLAND_RECT.minZ - 10}
        width={MAINLAND_RECT.maxX - MAINLAND_RECT.minX + 20}
        height={MAINLAND_RECT.maxZ - MAINLAND_RECT.minZ + 20}
        rx={32}
        fill="#1E6B85"
        opacity="0.34"
      />
      <rect
        x={ISLAND_RECT.minX - 10}
        y={ISLAND_RECT.minZ - 10}
        width={BEACH_RECT.maxX - ISLAND_RECT.minX + 22}
        height={ISLAND_RECT.maxZ - ISLAND_RECT.minZ + 20}
        rx={34}
        fill="#227996"
        opacity="0.36"
      />

      {/* Subtle shoreline surf line */}
      <rect
        x={BEACH_RECT.maxX + 2}
        y={BEACH_RECT.minZ + 12}
        width={5}
        height={BEACH_RECT.maxZ - BEACH_RECT.minZ - 24}
        rx={2.5}
        fill="#D6EDF5"
        opacity="0.28"
      />

      {/* Mainland Landmass (organic rounded corners) */}
      <rect
        x={MAINLAND_RECT.minX}
        y={MAINLAND_RECT.minZ}
        width={MAINLAND_RECT.maxX - MAINLAND_RECT.minX}
        height={MAINLAND_RECT.maxZ - MAINLAND_RECT.minZ}
        rx={24}
        fill="#23222E"
        stroke="#48425B"
        strokeWidth="3"
      />

      {/* Beach Island Landmass */}
      <rect
        x={ISLAND_RECT.minX}
        y={ISLAND_RECT.minZ}
        width={ISLAND_RECT.maxX - ISLAND_RECT.minX}
        height={ISLAND_RECT.maxZ - ISLAND_RECT.minZ}
        rx={26}
        fill="#23222E"
        stroke="#48425B"
        strokeWidth="3"
      />

      {/* Golden Beach Strip (Playa Dorada) */}
      <rect
        x={BEACH_RECT.minX}
        y={BEACH_RECT.minZ + 2}
        width={BEACH_RECT.maxX - BEACH_RECT.minX}
        height={BEACH_RECT.maxZ - BEACH_RECT.minZ - 4}
        rx={22}
        fill="#C2A374"
        opacity="0.9"
      />

      {/* Marina Pier & Finger Docks */}
      <rect
        x={MARINA_PIER.minX}
        y={MARINA_PIER.minZ}
        width={MARINA_PIER.maxX - MARINA_PIER.minX}
        height={MARINA_PIER.maxZ - MARINA_PIER.minZ}
        rx={6}
        fill="#6A5545"
        stroke="#9A7E66"
        strokeWidth="1.8"
      />
      <rect x={8} y={-18} width={18} height={4} rx={1.5} fill="#7B624F" />
      <rect x={8} y={14} width={18} height={4} rx={1.5} fill="#7B624F" />

      {/* City Blocks + Architectural Building Footprints */}
      {CITY_BLOCKS.map((b, i) => {
        const isGreen = b.kind === 'park' || b.kind === 'plaza';
        const fill = isGreen
          ? '#294933'
          : b.kind === 'downtown'
            ? '#312E42'
            : b.kind === 'artdeco'
              ? '#42354A'
              : '#36323B';

        return (
          <g key={i}>
            <rect
              x={b.x - b.w / 2}
              y={b.z - b.d / 2}
              width={b.w}
              height={b.d}
              rx={4}
              fill={fill}
              stroke="rgba(255,255,255,0.09)"
              strokeWidth="1"
            />
            {isGreen ? (
              <>
                <circle cx={b.x} cy={b.z} r={9.5} fill="#319EB3" stroke="#7A738C" strokeWidth="1.6" />
                <circle cx={b.x - 20} cy={b.z - 26} r={5} fill="#386643" />
                <circle cx={b.x + 20} cy={b.z + 24} r={5.5} fill="#386643" />
                <circle cx={b.x + 18} cy={b.z - 28} r={4.2} fill="#386643" />
                <circle cx={b.x - 18} cy={b.z + 26} r={4.5} fill="#386643" />
              </>
            ) : b.kind === 'downtown' ? (
              <>
                <rect x={b.x - 18} y={b.z - 35} width={36} height={28} rx={2} fill="#4E4868" stroke="#6E6591" strokeWidth="1" />
                <rect x={b.x - 16} y={b.z + 7} width={32} height={28} rx={2} fill="#484261" stroke="#6E6591" strokeWidth="1" />
              </>
            ) : b.kind === 'artdeco' ? (
              <>
                <rect x={b.x - 20} y={b.z - 36} width={40} height={24} rx={2} fill="#5C4966" stroke="#856A91" strokeWidth="1" />
                <rect x={b.x - 20} y={b.z + 12} width={40} height={24} rx={2} fill="#5C4966" stroke="#856A91" strokeWidth="1" />
              </>
            ) : null}
          </g>
        );
      })}

      {/* Mainland Bayfront Linear Park & Golden Beach Boardwalk */}
      <rect x={-54} y={-280} width={11} height={150} rx={3} fill="#294933" />
      <rect x={-54} y={-97} width={11} height={74} rx={3} fill="#294933" />
      <rect x={-54} y={23} width={11} height={74} rx={3} fill="#294933" />
      <rect x={-54} y={130} width={11} height={150} rx={3} fill="#294933" />
      <rect x={237} y={-245} width={6} height={490} rx={2} fill="#7B624F" />

      {/* Perimeter Urban Infill Footprints (no empty margins!) */}
      <g fill="#423C59" stroke="#5E557C" strokeWidth="1">
        {[-224, -168, -112, -56, 0, 56, 112, 168, 224].map((pz) => (
          <rect key={`pw-${pz}`} x={-315} y={pz - 20} width={34} height={40} rx={2} />
        ))}
        {[-288, -228, -104, -64].map((px) => (
          <rect key={`pn-${px}`} x={px - 19} y={-282} width={38} height={24} rx={2} />
        ))}
        {[-288, -226, -165, -104, -64].map((px) => (
          <rect key={`ps-${px}`} x={px - 19} y={258} width={38} height={24} rx={2} />
        ))}
        {[124, 174, 214].map((px) => (
          <rect key={`in-${px}`} x={px - 18} y={-278} width={36} height={22} rx={2} />
        ))}
        {[124, 174].map((px) => (
          <rect key={`is-${px}`} x={px - 18} y={256} width={36} height={22} rx={2} />
        ))}
      </g>

      {/* Hero North Terminus Tower Footprint */}
      <rect x={-188} y={-285} width={46} height={26} rx={3} fill="#554C75" stroke="#FF84CC" strokeWidth="1.4" />

      {/* Road Network & Arched Bridges */}
      {CITY_ROADS.map((r) => (
        <g key={r.id}>
          <line
            x1={r.x1}
            y1={r.z1}
            x2={r.x2}
            y2={r.z2}
            stroke={r.isBridge ? '#171521' : '#121118'}
            strokeWidth={r.width + 2.4}
            strokeLinecap="round"
          />
          <line
            x1={r.x1}
            y1={r.z1}
            x2={r.x2}
            y2={r.z2}
            stroke={r.isBridge ? '#C9C0CE' : '#76798C'}
            strokeWidth={r.width - 3}
            strokeLinecap="round"
          />
          <line
            x1={r.x1}
            y1={r.z1}
            x2={r.x2}
            y2={r.z2}
            stroke="#D4AF37"
            strokeWidth={r.isMain ? 1.4 : 0.8}
            strokeDasharray={r.isBridge ? 'none' : '8 6'}
            opacity={0.78}
          />
        </g>
      ))}

      {/* Elevated Metromover Rail Line (Brickell Viaduct) */}
      <line
        x1={-152}
        y1={-236}
        x2={-152}
        y2={236}
        stroke="#4DE6FF"
        strokeWidth="2.4"
        strokeDasharray="6 4"
        opacity="0.72"
      />
      <rect x={-156.5} y={-50} width={9} height={32} rx={2} fill="#141926" stroke="#4DE6FF" strokeWidth="1.5" />

      {/* District labels in full map mode */}
      {mode === 'full' && (
        <g className="pointer-events-none" textAnchor="middle" fill="rgba(245,242,235,0.62)" fontSize="13.5" fontWeight="700" letterSpacing="2">
          <text x={-165} y={-300}>BRICKELL CENTRO</text>
          <text x={24} y={-205} fill="rgba(165,232,248,0.68)" fontSize="12">BAHÍA CENTRAL</text>
          <text x={168} y={-298}>ISLA DEL SOL</text>
          <text x={268} y={0} transform="rotate(90, 268, 0)" fill="rgba(255,242,212,0.8)" fontSize="11">PLAYA DORADA</text>
          <text x={-115} y={184} fill="rgba(175,238,188,0.7)" fontSize="9.5" letterSpacing="1">PARQUE</text>
        </g>
      )}

      {/* Shop & Landmark Markers */}
      {SHOP_POIS.map((shop) => (
        <g
          key={shop.id}
          transform={`translate(${shop.x}, ${shop.z})`}
          className={onSelectShop ? 'cursor-pointer' : ''}
          onClick={() => onSelectShop?.(shop)}
        >
          <circle r={iconR + 1.8} fill="#0A0A0C" opacity="0.92" />
          <circle r={iconR} fill={shop.color} stroke="#FFFFFF" strokeWidth={mode === 'radar' ? 1.3 : 2} />
          <circle r={iconR * 0.36} fill="#0A0A0C" />
          {mode === 'full' && (
            <text
              y={iconR + 14}
              textAnchor="middle"
              fill="#F5F2EB"
              fontSize="11"
              fontWeight="600"
              style={{ paintOrder: 'stroke', stroke: '#0A0A0C', strokeWidth: 4 }}
            >
              {shop.name}
            </text>
          )}
        </g>
      ))}

      {/* Player Directional Arrow */}
      <g transform={`translate(${playerX}, ${playerZ}) rotate(${arrowDeg})`}>
        <polygon
          points={mode === 'radar' ? '0,-10.5 7.4,7.8 0,3.4 -7.4,7.8' : '0,-15.5 11.2,11.2 0,5.2 -11.2,11.2'}
          fill="#FFFFFF"
          stroke="#0A0A0C"
          strokeWidth={mode === 'radar' ? 1.6 : 2.2}
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
};

interface CityMapOverlayProps {
  playerX: number;
  playerZ: number;
  headingRad: number;
  onClose: () => void;
  onFastTravel: (shopId: string) => void;
}

export const CityMapOverlay: React.FC<CityMapOverlayProps> = ({
  playerX,
  playerZ,
  headingRad,
  onClose,
  onFastTravel,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#08090C]/92 p-4 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label="Mapa completo de Bahía Vanta"
    >
      <div className="flex h-full max-h-[690px] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-[#D4AF37]/30 bg-[#0E1015] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div>
            <div className="text-[11px] tracking-[0.24em] text-[#C9A45C]">BAHÍA VANTA</div>
            <h2 className="font-display text-2xl font-medium text-[#F5F2EB]">
              Mapa de la ciudad y tiendas
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 text-[#E8D5A3] transition-colors hover:border-[#D4AF37] hover:text-[#D4AF37]"
            aria-label="Cerrar mapa"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Map + Shop Fast-Travel Sidebar */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <div className="relative min-h-[280px] flex-1 bg-[#10445E]">
            <CityMapSvg
              playerX={playerX}
              playerZ={playerZ}
              headingRad={headingRad}
              mode="full"
              onSelectShop={(s) => onFastTravel(s.id)}
            />
            <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-3 rounded bg-[#0A0A0C]/82 px-2.5 py-1 text-[11px] text-[#E8D5A3]">
              <span>Pulsa un punto para viajar rápido</span>
              <span className="inline-flex items-center gap-1.5 text-[#4DE6FF]">
                <span className="inline-block h-0.5 w-3 bg-[#4DE6FF]" />
                Monorraíl
              </span>
            </div>
          </div>

          <aside className="flex max-h-60 w-full flex-col overflow-y-auto border-t border-white/10 bg-[#0B0C10] p-3 lg:max-h-none lg:w-72 lg:border-l lg:border-t-0">
            <div className="mb-2 px-2 text-xs text-[#A8A194]">
              Tiendas y lugares ({SHOP_POIS.length})
            </div>
            <div className="flex flex-col gap-1.5">
              {SHOP_POIS.map((shop) => (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => onFastTravel(shop.id)}
                  className="flex items-center gap-3 rounded-md border border-white/8 bg-[#12141A] px-3 py-2.5 text-left transition-colors hover:border-[#D4AF37]/60 hover:bg-[#191B22]"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#0A0A0C]"
                    style={{ backgroundColor: shop.color }}
                  >
                    <ShopIcon category={shop.category} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-[#F5F2EB]">
                      {shop.name}
                    </div>
                    <div className="truncate text-[11px] text-[#9A948A]">
                      {shop.subtitle}
                    </div>
                  </div>
                  <Navigation className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]/70" />
                </button>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
