import type { CityBlock, CityRoadSegment, ShopPOI, SurfaceType } from './types';

export const WATER_LEVEL = 0.0;
export const ROAD_ELEV = 0.14;
export const SIDEWALK_ELEV = 0.3;

// World coordinate bounds for the full map & radar
export const WORLD_BOUNDS = {
  minX: -360,
  maxX: 310,
  minZ: -320,
  maxZ: 320,
};

// Landmass boxes (for clean collision, ground height, and exact GTA-style radar drawing)
export const MAINLAND_RECT = { minX: -325, maxX: -40, minZ: -290, maxZ: 290 };
export const ISLAND_RECT = { minX: 90, maxX: 245, minZ: -285, maxZ: 285 };
export const BEACH_RECT = { minX: 238, maxX: 295, minZ: -285, maxZ: 285 };
export const MARINA_PIER = { minX: -45, maxX: 12, minZ: -24, maxZ: 24 };

// City road grid & bridges connecting Mainland <-> Beach Island
export const CITY_ROADS: CityRoadSegment[] = [
  // Mainland North-South avenues
  { id: 'ns-w1', x1: -265, z1: -245, x2: -265, z2: 245, width: 16 },
  { id: 'ns-w2', x1: -165, z1: -245, x2: -165, z2: 245, width: 18, isMain: true },
  { id: 'ns-w3', x1: -65, z1: -245, x2: -65, z2: 245, width: 18, isMain: true },

  // Mainland East-West streets
  { id: 'ew-m1', x1: -273, z1: -240, x2: -57, z2: -240, width: 16 },
  { id: 'ew-m2', x1: -273, z1: -120, x2: -57, z2: -120, width: 18, isMain: true },
  { id: 'ew-m3', x1: -273, z1: 0, x2: -57, z2: 0, width: 18, isMain: true },
  { id: 'ew-m4', x1: -273, z1: 120, x2: -57, z2: 120, width: 18, isMain: true },
  { id: 'ew-m5', x1: -273, z1: 240, x2: -57, z2: 240, width: 16 },

  // Two sweeping coastal causeway bridges spanning the turquoise bay
  { id: 'br-north', x1: -65, z1: -120, x2: 115, z2: -120, width: 18, isBridge: true, isMain: true },
  { id: 'br-south', x1: -65, z1: 120, x2: 115, z2: 120, width: 18, isBridge: true, isMain: true },

  // Marina pier access street
  { id: 'marina-rd', x1: -65, z1: 0, x2: 2, z2: 0, width: 14 },

  // Beach Island North-South boulevards
  { id: 'ns-e1', x1: 115, z1: -245, x2: 115, z2: 245, width: 18, isMain: true },
  { id: 'ns-e2', x1: 215, z1: -245, x2: 215, z2: 245, width: 18, isMain: true }, // Ocean Drive!

  // Beach Island East-West connectors
  { id: 'ew-e1', x1: 107, z1: -240, x2: 223, z2: -240, width: 16 },
  { id: 'ew-e2', x1: 107, z1: -120, x2: 223, z2: -120, width: 18, isMain: true },
  { id: 'ew-e3', x1: 107, z1: 0, x2: 223, z2: 0, width: 16 },
  { id: 'ew-e4', x1: 107, z1: 120, x2: 223, z2: 120, width: 18, isMain: true },
  { id: 'ew-e5', x1: 107, z1: 240, x2: 223, z2: 240, width: 16 },
];

// Clean city blocks between avenues for skyscrapers, Art-Deco hotels, shops, and parks
export const CITY_BLOCKS: CityBlock[] = [
  // Mainland Downtown West column (x between -255 and -175)
  { x: -215, z: -180, w: 72, d: 92, kind: 'downtown' },
  { x: -215, z: -60, w: 72, d: 92, kind: 'downtown' },
  { x: -215, z: 60, w: 72, d: 92, kind: 'plaza' },
  { x: -215, z: 180, w: 72, d: 92, kind: 'downtown' },

  // Mainland Bayfront column (x between -155 and -75)
  { x: -115, z: -180, w: 72, d: 92, kind: 'downtown' },
  { x: -115, z: -60, w: 72, d: 92, kind: 'shops' }, // Gasolinera Sol sits here
  { x: -115, z: 60, w: 72, d: 92, kind: 'shops' },  // Taller Dorado sits here
  { x: -115, z: 180, w: 72, d: 92, kind: 'park' },

  // Beach Island commercial / Art-Deco strip (x between 125 and 205)
  { x: 165, z: -180, w: 72, d: 92, kind: 'artdeco' }, // Hotel Mirador
  { x: 165, z: -60, w: 72, d: 92, kind: 'shops' },    // Concesionario Vanta
  { x: 165, z: 60, w: 72, d: 92, kind: 'shops' },     // Moda Palma & Café Brisa
  { x: 165, z: 180, w: 72, d: 92, kind: 'artdeco' },
];

// Interactive Stores & Landmarks visible in 3D + GTA-style Radar + Full Map
export const SHOP_POIS: ShopPOI[] = [
  {
    id: 'concesionario',
    name: 'Concesionario Vanta',
    subtitle: 'Vehículos de lujo · Exhibición',
    category: 'dealership',
    x: 150,
    z: -60,
    facingYaw: -Math.PI / 2,
    color: '#D4AF37',
    actionLabel: 'Abrir concesionario',
    spawnX: 120,
    spawnZ: -60,
    spawnYaw: 0,
  },
  {
    id: 'taller',
    name: 'Taller Dorado',
    subtitle: 'Pintura personalizada y puesta a punto',
    category: 'garage',
    x: -102,
    z: 60,
    facingYaw: Math.PI / 2,
    color: '#F59E0B',
    actionLabel: 'Entrar al taller',
    spawnX: -72,
    spawnZ: 60,
    spawnYaw: Math.PI,
  },
  {
    id: 'gasolinera',
    name: 'Gasolinera Sol',
    subtitle: 'Servicio 24h · Avenida Central',
    category: 'gas',
    x: -102,
    z: -60,
    facingYaw: Math.PI / 2,
    color: '#EF4444',
    actionLabel: 'Repostar vehículo',
    spawnX: -72,
    spawnZ: -60,
    spawnYaw: Math.PI,
  },
  {
    id: 'boutique',
    name: 'Moda Palma',
    subtitle: 'Boutique costera · Paseo del Sol',
    category: 'boutique',
    x: 146,
    z: 50,
    facingYaw: -Math.PI / 2,
    color: '#EC4899',
    actionLabel: 'Visitar boutique',
    spawnX: 121,
    spawnZ: 50,
    spawnYaw: 0,
  },
  {
    id: 'cafe',
    name: 'Café Brisa',
    subtitle: 'Terraza frente al mar',
    category: 'cafe',
    x: 186,
    z: 70,
    facingYaw: Math.PI / 2,
    color: '#06B6D4',
    actionLabel: 'Parar en terraza',
    spawnX: 209,
    spawnZ: 70,
    spawnYaw: Math.PI,
  },
  {
    id: 'hotel',
    name: 'Hotel Mirador',
    subtitle: 'Art Déco · Paseo del Océano',
    category: 'hotel',
    x: 182,
    z: -165,
    facingYaw: Math.PI / 2,
    color: '#A78BFA',
    actionLabel: 'Llegar al hotel',
    spawnX: 210,
    spawnZ: -165,
    spawnYaw: Math.PI,
  },
  {
    id: 'marina',
    name: 'Club Marina',
    subtitle: 'Muelle de yates · Bahía Central',
    category: 'marina',
    x: -12,
    z: 0,
    facingYaw: -Math.PI / 2,
    color: '#38BDF8',
    actionLabel: 'Explorar muelle',
    spawnX: -28,
    spawnZ: 0,
    spawnYaw: Math.PI / 2,
  },
  {
    id: 'faro',
    name: 'Faro del Sur',
    subtitle: 'Mirador costero · Playa Dorada',
    category: 'landmark',
    x: 230,
    z: 256,
    facingYaw: 0,
    color: '#34D399',
    actionLabel: 'Ver mirador',
    spawnX: 215,
    spawnZ: 232,
    spawnYaw: 0,
  },
  {
    id: 'estacion_bahia',
    name: 'Estación Bahía',
    subtitle: 'Gasolinera y carga eléctrica · Isla del Sol',
    category: 'gas',
    x: 150,
    z: 165,
    facingYaw: -Math.PI / 2,
    color: '#EF4444',
    actionLabel: 'Repostar / Cargar',
    spawnX: 120,
    spawnZ: 165,
    spawnYaw: 0,
  },
];

function insideRect(
  x: number,
  z: number,
  r: { minX: number; maxX: number; minZ: number; maxZ: number },
  pad = 0,
): boolean {
  return x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad;
}

export function isOnBridge(x: number, z: number): boolean {
  // North Bridge
  if (x >= -65 && x <= 115 && Math.abs(z + 120) <= 11.2) return true;
  // South Bridge
  if (x >= -65 && x <= 115 && Math.abs(z - 120) <= 11.2) return true;
  return false;
}

export function isOnRoad(x: number, z: number): boolean {
  for (let i = 0; i < CITY_ROADS.length; i++) {
    const r = CITY_ROADS[i];
    const halfW = r.width * 0.5;
    if (Math.abs(r.x1 - r.x2) < 0.1) {
      // vertical (N-S)
      if (Math.abs(x - r.x1) <= halfW && z >= Math.min(r.z1, r.z2) - halfW && z <= Math.max(r.z1, r.z2) + halfW) {
        return true;
      }
    } else {
      // horizontal (E-W)
      if (Math.abs(z - r.z1) <= halfW && x >= Math.min(r.x1, r.x2) - halfW && x <= Math.max(r.x1, r.x2) + halfW) {
        return true;
      }
    }
  }
  return false;
}

export function isDrivableLand(x: number, z: number): boolean {
  if (insideRect(x, z, MAINLAND_RECT, -1)) return true;
  if (insideRect(x, z, ISLAND_RECT, -1)) return true;
  if (insideRect(x, z, BEACH_RECT, -1)) return true;
  if (insideRect(x, z, MARINA_PIER, -1)) return true;
  if (isOnBridge(x, z)) return true;
  return false;
}

export function getGroundHeight(x: number, z: number): number {
  if (isOnBridge(x, z)) {
    // Graceful subtle arch across the turquoise bay causeways!
    const bx = Math.max(-45, Math.min(95, x));
    const t = (bx + 45) / 140; // 0..1 across bay
    const arch = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 3.2;
    return ROAD_ELEV + arch + 0.85;
  }

  if (insideRect(x, z, MARINA_PIER)) {
    return ROAD_ELEV + 0.65;
  }

  // Beach slopes softly from island curb down toward turquoise Atlantic waves
  if (x > ISLAND_RECT.maxX && x <= BEACH_RECT.maxX + 6) {
    const bt = (x - ISLAND_RECT.maxX) / (BEACH_RECT.maxX - ISLAND_RECT.maxX);
    return Math.max(0.15, 0.88 * (1 - bt * 0.78));
  }

  if (insideRect(x, z, MAINLAND_RECT) || insideRect(x, z, ISLAND_RECT)) {
    if (isOnRoad(x, z)) return 0.92;
    return 0.92 + 0.08;
  }

  return -1.5; // Bay / Atlantic Ocean
}

export function getSurfaceType(x: number, z: number): SurfaceType {
  if (isOnRoad(x, z) || isOnBridge(x, z)) return 'asphalt';
  if (x > ISLAND_RECT.maxX) return 'sand';
  if (insideRect(x, z, MAINLAND_RECT) || insideRect(x, z, ISLAND_RECT)) {
    // Park check
    if (Math.abs(x + 115) < 34 && Math.abs(z - 180) < 44) return 'grass';
    return 'sidewalk';
  }
  return 'sand';
}

export function getGroundNormal(x: number, z: number, out: { set: (x: number, y: number, z: number) => { normalize: () => unknown } }): void {
  const eps = 1.6;
  const hL = getGroundHeight(x - eps, z);
  const hR = getGroundHeight(x + eps, z);
  const hD = getGroundHeight(x, z - eps);
  const hU = getGroundHeight(x, z + eps);
  if (hL < 0 || hR < 0 || hD < 0 || hU < 0) {
    out.set(0, 1, 0).normalize();
    return;
  }
  out.set(hL - hR, 2 * eps, hD - hU).normalize();
}

export function getRoadSpawn(): { x: number; y: number; z: number; heading: number } {
  // Spawn right on iconic Downtown Brickell Avenue facing north into the illuminated twin towers, monorail viaduct & buses!
  return { x: -161, y: getGroundHeight(-161, 88), z: 88, heading: Math.PI };
}

export function getShowcaseSpot(): { x: number; y: number; z: number; heading: number } {
  // Dramatic opening showcase framing the sculpted car against the illuminated Brickell skyline & elevated monorail
  return { x: -165, y: getGroundHeight(-165, 62), z: 62, heading: Math.PI + 0.14 };
}

export function getZoneName(x: number, z: number): string {
  if (isOnBridge(x, z)) {
    return z < 0 ? 'Puente Dorado Norte' : 'Puente Bahía Sur';
  }
  if (insideRect(x, z, MARINA_PIER)) return 'Club Marina';
  if (x > 235) return 'Playa Dorada';
  if (x > 175) return 'Paseo del Océano';
  if (x > 85) return z < -100 ? 'Distrito Art Déco' : 'Avenida Comercial';
  if (x < -190) return z < 40 ? 'Centro Financiero' : 'Plaza del Sol';
  return z < 0 ? 'Distrito Norte' : 'Bulevar de la Bahía';
}

export function getNearbyShop(x: number, z: number, radius = 34): ShopPOI | null {
  let best: ShopPOI | null = null;
  let bestDistSq = radius * radius;
  for (let i = 0; i < SHOP_POIS.length; i++) {
    const s = SHOP_POIS[i];
    const dx = x - s.x;
    const dz = z - s.z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = s;
    }
  }
  return best;
}
