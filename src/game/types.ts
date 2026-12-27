export type CarId = 'aurelia' | 'noir' | 'scarlet' | 'glacier';

export type GamePhase = 'loading' | 'start' | 'playing' | 'paused' | 'error';

export type CameraMode = 'exterior' | 'hood';

export type SurfaceType = 'asphalt' | 'sidewalk' | 'sand' | 'grass';

export type ShopCategory =
  | 'dealership'
  | 'garage'
  | 'gas'
  | 'boutique'
  | 'cafe'
  | 'hotel'
  | 'marina'
  | 'landmark';

export interface ShopPOI {
  id: string;
  name: string;
  subtitle: string;
  category: ShopCategory;
  x: number;
  z: number;
  facingYaw: number;
  color: string; // Hex accent for map marker & sign
  actionLabel: string;
  spawnX: number;
  spawnZ: number;
  spawnYaw: number;
}

export interface CityRoadSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  isBridge?: boolean;
  isMain?: boolean;
}

export interface CityBlock {
  x: number;
  z: number;
  w: number;
  d: number;
  kind: 'downtown' | 'artdeco' | 'shops' | 'park' | 'plaza' | 'marina';
}

export interface CarSpec {
  id: CarId;
  name: string;
  category: string;
  tagline: string;
  accentLabel: string;
  // Visual styling
  paintColor: number;
  paintHex: string;
  paintMetalness: number;
  paintRoughness: number;
  paintClearcoat: number;
  paintClearcoatRoughness: number;
  secondaryColor: number;
  roofColor: number;
  rimColor: number;
  caliperColor: number;
  interiorColor: number;
  headlightColor: number;
  // Proportions
  length: number;
  width: number;
  bodyHeight: number;
  wheelRadius: number;
  wheelWidth: number;
  wheelBase: number;
  trackWidth: number;
  groundClearance: number;
  // Physics / stats
  maxSpeedKmh: number;
  reverseSpeedKmh: number;
  accelForce: number;
  brakeForce: number;
  steerRate: number;
  grip: number;
  gears: number;
  isElectric: boolean;
  // Display ratings
  ratingSpeed: number;
  ratingAccel: number;
  ratingHandling: number;
  powerHp: string;
  zeroToHundred: string;
  // Audio profile
  audioBaseFreq: number;
  audioTopFreq: number;
  hoodCamHeight: number;
  hoodCamForward: number;
}

export interface ControlInput {
  throttle: number;
  brake: number;
  steer: number;
}

export interface HudTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  gearLabel: string;
  rpmRatio: number;
  headingRad: number;
  x: number;
  z: number;
  surface: SurfaceType;
  zoneName: string;
  isReversing: boolean;
  isBraking: boolean;
  distanceKm: number;
  headlightsOn: boolean;
  cameraMode: CameraMode;
  nearbyShop: ShopPOI | null;
  fuel: number; // 0..100
  isOutOfFuel: boolean;
  isElectric: boolean;
  justRefueled: boolean;
}
