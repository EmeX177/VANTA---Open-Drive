import * as THREE from 'three';
import { getGroundHeight } from './worldData';

interface Waypoint {
  x: number;
  z: number;
}

interface TrafficAgent {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  route: Waypoint[];
  segIdx: number;
  segT: number;
  speed: number;
  x: number;
  z: number;
  yaw: number;
  radius: number;
  halfLen: number;
  isBus: boolean;
}

interface PedestrianAgent {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  x: number;
  z: number;
}

export interface NpcManager {
  group: THREE.Group;
  update: (dt: number, elapsed: number, playerX: number, playerZ: number) => void;
  resolveCarCollisions: (
    px: number,
    pz: number,
    playerRadius: number,
    vx: number,
    vz: number,
  ) => { x: number; z: number; vx: number; vz: number; hit: boolean };
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Right-hand lane closed loops traversing Mainland, Ocean Drive, AND both bridges!
const TRAFFIC_ROUTES: Waypoint[][] = [
  // Grand Cross-Bay Loop (Mainland Central <-> North Bridge <-> Ocean Drive <-> South Bridge)
  [
    { x: -161, z: -116 },
    { x: 211, z: -116 },
    { x: 211, z: 124 },
    { x: -161, z: 124 },
  ],
  // Reverse Grand Loop (outer right-hand lane!)
  [
    { x: 219, z: -124 },
    { x: -169, z: -124 },
    { x: -169, z: 116 },
    { x: 219, z: 116 },
  ],
  // Ocean Drive & Commercial Avenue Island Loop
  [
    { x: 119, z: -236 },
    { x: 211, z: -236 },
    { x: 211, z: 236 },
    { x: 119, z: 236 },
  ],
  // Mainland Downtown Loop
  [
    { x: -261, z: -236 },
    { x: -69, z: -236 },
    { x: -69, z: 236 },
    { x: -261, z: 236 },
  ],
  // Bayfront Express Loop (across both bridges & Ocean Drive)
  [
    { x: -61, z: -116 },
    { x: 111, z: -116 },
    { x: 111, z: 124 },
    { x: -61, z: 124 },
  ],
];

function buildTrafficVehicle(
  kind: 'sedan' | 'suv' | 'coupe' | 'bus',
  colorHex: number,
): { group: THREE.Group; wheels: THREE.Mesh[]; radius: number; halfLen: number } {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: kind === 'bus' ? 0.2 : 0.62,
    roughness: kind === 'bus' ? 0.42 : 0.22,
    clearcoat: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x162230,
    roughness: 0.14,
    metalness: 0.45,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151618, roughness: 0.88 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e6,
    emissive: 0xfff3c9,
    emissiveIntensity: 2.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xc91e26,
    emissive: 0xe62028,
    emissiveIntensity: 2.0,
  });

  const w = kind === 'bus' ? 2.55 : kind === 'suv' ? 1.98 : 1.88;
  const l = kind === 'bus' ? 10.6 : kind === 'suv' ? 4.65 : kind === 'coupe' ? 4.3 : 4.5;
  const lowerH = kind === 'bus' ? 2.3 : kind === 'suv' ? 0.86 : 0.62;
  const upperH = kind === 'bus' ? 0.6 : kind === 'suv' ? 0.72 : kind === 'coupe' ? 0.46 : 0.56;
  const wheelR = kind === 'bus' ? 0.48 : 0.33;

  // Main chassis
  const lower = new THREE.Mesh(new THREE.BoxGeometry(w, lowerH, l), bodyMat);
  lower.position.y = wheelR + lowerH * 0.5;
  lower.castShadow = true;
  group.add(lower);

  if (kind === 'bus') {
    // Illuminated panoramic city bus windows (matches Miami photo!)
    const litWinMat = new THREE.MeshStandardMaterial({
      color: 0xcce8ff,
      emissive: 0x8ad0ff,
      emissiveIntensity: 0.85,
      roughness: 0.18,
    });
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 1.05, l - 0.8), litWinMat);
    winBand.position.y = wheelR + lowerH * 0.66;
    group.add(winBand);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.94, 0.28, l - 0.4), new THREE.MeshStandardMaterial({ color: 0xe8ebf0, roughness: 0.5 }));
    roof.position.y = wheelR + lowerH + 0.14;
    group.add(roof);
  } else {
    const cabinLen = kind === 'suv' ? l * 0.66 : kind === 'coupe' ? l * 0.46 : l * 0.54;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, upperH, cabinLen), glassMat);
    cabin.position.set(0, wheelR + lowerH + upperH * 0.48, kind === 'coupe' ? -0.2 : -0.1);
    cabin.castShadow = true;
    group.add(cabin);
  }

  // Headlights & Taillights
  [-w * 0.34, w * 0.34].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), headMat);
    hl.position.set(lx, wheelR + (kind === 'bus' ? 0.55 : lowerH * 0.6), l * 0.5 + 0.02);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.08), tailMat);
    tl.position.set(lx, wheelR + (kind === 'bus' ? 0.65 : lowerH * 0.62), -l * 0.5 - 0.02);
    group.add(hl, tl);
  });

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.26, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wzOff = kind === 'bus' ? 3.4 : l * 0.31;
  [
    [-w * 0.48, wzOff],
    [w * 0.48, wzOff],
    [-w * 0.48, -wzOff],
    [w * 0.48, -wzOff],
  ].forEach(([wx, wz]) => {
    const wm = new THREE.Mesh(wheelGeo, tireMat);
    wm.position.set(wx, wheelR, wz);
    group.add(wm);
    wheels.push(wm);
  });

  return { group, wheels, radius: w * 0.62, halfLen: l * 0.5 };
}

function buildPedestrian(
  shirtHex: number,
  pantsHex: number,
  skinHex: number,
  hairHex: number,
): {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
} {
  const group = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.85 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.72 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.88 });

  const legGeo = new THREE.BoxGeometry(0.15, 0.72, 0.16);
  legGeo.translate(0, -0.36, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.set(-0.1, 0.74, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.set(0.1, 0.74, 0);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.24), shirtMat);
  torso.position.set(0, 1.04, 0);
  torso.castShadow = true;

  const armGeo = new THREE.BoxGeometry(0.12, 0.52, 0.13);
  armGeo.translate(0, -0.24, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.set(-0.27, 1.28, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.set(0.27, 1.28, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), skinMat);
  head.position.set(0, 1.48, 0);
  head.castShadow = true;

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.168, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.set(0, 1.51, -0.01);

  group.add(leftLeg, rightLeg, torso, leftArm, rightArm, head, hair);
  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export function createNpcManager(): NpcManager {
  const group = new THREE.Group();
  const rand = mulberry32(99042);

  // 1. Spawn 22 Moving NPC Traffic Vehicles (including 3 illuminated city buses!)
  const carColors = [0xe8eaed, 0x262a33, 0x3b5978, 0x8c2a30, 0x5c646d, 0xd4c8b2, 0x2e4c44, 0x1b1d24];
  const traffic: TrafficAgent[] = [];

  for (let i = 0; i < 22; i++) {
    const route = TRAFFIC_ROUTES[i % TRAFFIC_ROUTES.length];
    const isBus = i === 0 || i === 5 || i === 12;
    const kind: 'sedan' | 'suv' | 'coupe' | 'bus' = isBus
      ? 'bus'
      : i % 3 === 0
        ? 'suv'
        : i % 3 === 1
          ? 'sedan'
          : 'coupe';
    const colorHex = isBus ? 0x264b73 : carColors[Math.floor(rand() * carColors.length)];
    const built = buildTrafficVehicle(kind, colorHex);

    // Place a couple of vehicles directly in the Downtown Brickell opening vista ahead of spawn (-165, 62)
    let segIdx = Math.floor(rand() * route.length);
    let segT = rand();
    if (i === 0) {
      // City bus gliding along Brickell northbound lane well ahead of player
      segIdx = 3;
      segT = 0.42;
    } else if (i === 1) {
      // Oncoming car in southbound Brickell lane
      segIdx = 1;
      segT = 0.56;
    }
    const p0 = route[segIdx];
    const p1 = route[(segIdx + 1) % route.length];
    const x = p0.x + (p1.x - p0.x) * segT;
    const z = p0.z + (p1.z - p0.z) * segT;
    const yaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);

    built.group.position.set(x, getGroundHeight(x, z) + 0.04, z);
    built.group.rotation.y = yaw;
    group.add(built.group);

    traffic.push({
      group: built.group,
      wheels: built.wheels,
      route,
      segIdx,
      segT,
      speed: isBus ? 9.5 : 11.5 + rand() * 5.5,
      x,
      z,
      yaw,
      radius: built.radius,
      halfLen: built.halfLen,
      isBus,
    });
  }

  // 2. Spawn 44 Walking Human Pedestrians on Sidewalks, Ocean Drive, Plazas & Beach Boardwalk
  const shirtPalette = [0xf2f0eb, 0xe86f8c, 0x38b2c2, 0xd4af37, 0x2e3545, 0xc84b4b, 0x6b8f71, 0x7b63a8];
  const pantsPalette = [0x222630, 0x36495c, 0x5c5346, 0x1a1c20, 0xb8ad9c];
  const skinPalette = [0xf1c7a6, 0xddb08a, 0xb9825c, 0x7e5235];
  const hairPalette = [0x1c1714, 0x453122, 0x8f6b43, 0x101012];

  const sidewalks: [number, number, number, number][] = [
    // Ocean Drive promenade
    [227, -220, 227, 220],
    [203, -220, 203, 220],
    // Commercial Avenue
    [127, -220, 127, 220],
    [103, -220, 103, 220],
    // Mainland Downtown avenues (like Brickell photo!)
    [-53, -210, -53, 210],
    [-77, -210, -77, 210],
    [-153, -210, -153, 210],
    [-177, -210, -177, 210],
    // Plaza walkways
    [-250, 110, -180, 110],
    [-250, 10, -180, 10],
    // Beach boardwalk
    [244, -200, 244, 200],
  ];

  const peds: PedestrianAgent[] = [];
  for (let i = 0; i < 44; i++) {
    const sw = sidewalks[i % sidewalks.length];
    const [x1, z1, x2, z2] = sw;
    const t = rand();
    const x = x1 + (x2 - x1) * t + (rand() - 0.5) * 1.4;
    const z = z1 + (z2 - z1) * t + (rand() - 0.5) * 1.4;
    const built = buildPedestrian(
      shirtPalette[Math.floor(rand() * shirtPalette.length)],
      pantsPalette[Math.floor(rand() * pantsPalette.length)],
      skinPalette[Math.floor(rand() * skinPalette.length)],
      hairPalette[Math.floor(rand() * hairPalette.length)],
    );
    built.group.position.set(x, getGroundHeight(x, z), z);
    group.add(built.group);

    peds.push({
      ...built,
      x1,
      z1,
      x2,
      z2,
      t,
      dir: rand() > 0.5 ? 1 : -1,
      speed: 1.35 + rand() * 0.85,
      phase: rand() * Math.PI * 2,
      x,
      z,
    });
  }

  const update = (dt: number, elapsed: number, playerX: number, playerZ: number) => {
    // Advance traffic smoothly along road loops
    for (let i = 0; i < traffic.length; i++) {
      const a = traffic[i];
      const p0 = a.route[a.segIdx];
      const p1 = a.route[(a.segIdx + 1) % a.route.length];
      const segLen = Math.hypot(p1.x - p0.x, p1.z - p0.z) || 1;

      // Gentle spacing so NPC cars don't pile into player directly ahead
      let curSpeed = a.speed;
      const dxp = playerX - a.x;
      const dzp = playerZ - a.z;
      const fwdX = Math.sin(a.yaw);
      const fwdZ = Math.cos(a.yaw);
      const ahead = dxp * fwdX + dzp * fwdZ;
      const side = Math.abs(dxp * fwdZ - dzp * fwdX);
      if (ahead > 2 && ahead < a.halfLen + 9 && side < 3.2) {
        curSpeed = 0;
      }

      a.segT += (curSpeed * dt) / segLen;
      if (a.segT >= 1) {
        a.segT -= 1;
        a.segIdx = (a.segIdx + 1) % a.route.length;
      }

      const np0 = a.route[a.segIdx];
      const np1 = a.route[(a.segIdx + 1) % a.route.length];
      a.x = np0.x + (np1.x - np0.x) * a.segT;
      a.z = np0.z + (np1.z - np0.z) * a.segT;
      const targetYaw = Math.atan2(np1.x - np0.x, np1.z - np0.z);

      // Smooth turn angle wrap
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 6.5);

      const y = getGroundHeight(a.x, a.z) + 0.04;
      a.group.position.set(a.x, y, a.z);
      a.group.rotation.y = a.yaw;

      const spinDelta = (curSpeed * dt) / (a.isBus ? 0.48 : 0.33);
      for (let w = 0; w < a.wheels.length; w++) {
        a.wheels[w].rotation.x += spinDelta;
      }
    }

    // Advance walking pedestrians with swinging limbs & gentle dodge away from player
    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      const segLen = Math.hypot(p.x2 - p.x1, p.z2 - p.z1) || 1;
      p.t += (p.dir * p.speed * dt) / segLen;
      if (p.t >= 1) {
        p.t = 1;
        p.dir = -1;
      } else if (p.t <= 0) {
        p.t = 0;
        p.dir = 1;
      }

      let bx = p.x1 + (p.x2 - p.x1) * p.t;
      let bz = p.z1 + (p.z2 - p.z1) * p.t;

      // Step aside cleanly if player car gets very close
      const dx = bx - playerX;
      const dz = bz - playerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < 4.5 * 4.5 && dSq > 0.01) {
        const d = Math.sqrt(dSq);
        const push = 4.5 - d;
        bx += (dx / d) * push;
        bz += (dz / d) * push;
      }

      p.x = bx;
      p.z = bz;
      const yaw = Math.atan2((p.x2 - p.x1) * p.dir, (p.z2 - p.z1) * p.dir);
      p.group.position.set(bx, getGroundHeight(bx, bz), bz);
      p.group.rotation.y = yaw;

      const swing = Math.sin(elapsed * (3.6 + p.speed * 1.4) + p.phase) * 0.45;
      p.leftLeg.rotation.x = swing;
      p.rightLeg.rotation.x = -swing;
      p.leftArm.rotation.x = -swing * 0.7;
      p.rightArm.rotation.x = swing * 0.7;
    }
  };

  const resolveCarCollisions = (
    px: number,
    pz: number,
    playerRadius: number,
    vx: number,
    vz: number,
  ) => {
    let x = px;
    let z = pz;
    let nvx = vx;
    let nvz = vz;
    let hit = false;

    for (let i = 0; i < traffic.length; i++) {
      const a = traffic[i];
      const dx = x - a.x;
      const dz = z - a.z;
      const minDist = playerRadius + a.radius + (a.isBus ? 1.1 : 0.4);
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        x += nx * (minDist - d);
        z += nz * (minDist - d);
        const vn = nvx * nx + nvz * nz;
        if (vn < 0) {
          nvx -= nx * vn * 1.3;
          nvz -= nz * vn * 1.3;
          nvx *= 0.82;
          nvz *= 0.82;
        }
        hit = true;
      }
    }

    return { x, z, vx: nvx, vz: nvz, hit };
  };

  return {
    group,
    update,
    resolveCarCollisions,
    dispose: () => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material?.dispose();
        }
      });
    },
  };
}
