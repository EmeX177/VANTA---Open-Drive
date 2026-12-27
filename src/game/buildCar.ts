import * as THREE from 'three';
import type { CarSpec } from './types';

export interface BuiltCar {
  root: THREE.Group;
  bodyTilt: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelSpinGroups: THREE.Group[];
  brakeLightMat: THREE.MeshStandardMaterial;
  reverseLightMat: THREE.MeshStandardMaterial;
  headlightMat: THREE.MeshStandardMaterial;
  headlightBeams: THREE.Mesh[];
  setPaintColor: (hex: number) => void;
  dispose: () => void;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function gauss(x: number, mu: number, sigma: number): number {
  const d = (x - mu) / sigma;
  return Math.exp(-d * d);
}

/**
 * Generates a smooth, sculpted exotic hypercar / grand-tourer lower body shell
 * with raised muscular front & rear fenders, sunken nose valley, Coke-bottle waist,
 * and smooth compound curvature (no boxy extrusions!).
 */
function buildSculptedBodyGeometry(spec: CarSpec): THREE.BufferGeometry {
  const halfL = spec.length * 0.5;
  const maxHalfW = spec.width * 0.5;
  const gc = spec.groundClearance;
  const isMidEngine = spec.id === 'scarlet' || spec.id === 'noir';
  const isElectric = spec.id === 'glacier';

  const stations = 32; // along length u: 0 (rear -Z) -> 1 (front +Z)
  // Cross-section perimeter points going around from left-bottom -> left-side -> top -> right-side -> right-bottom
  const ringPts = 22;

  // Profile sample angles: 0..1 across width (0=left bottom, 0.5=center top, 1=right bottom)
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= stations; i++) {
    const u = i / stations;
    const z = -halfL + u * spec.length;

    // Normalized wheel center stations
    const frontU = 0.5 + (spec.wheelBase * 0.5) / spec.length;
    const rearU = 0.5 - (spec.wheelBase * 0.5) / spec.length;

    // Plan-view width taper: rounded nose & tail + muscular arches + pinched waist
    let noseTaper = 1.0;
    if (u > 0.84) {
      const nt = (u - 0.84) / 0.16;
      noseTaper = Math.sqrt(Math.max(0.08, 1 - nt * nt * 0.78));
    }
    let tailTaper = 1.0;
    if (u < 0.12) {
      const tt = (0.12 - u) / 0.12;
      tailTaper = Math.sqrt(Math.max(0.28, 1 - tt * tt * 0.45));
    }

    const frontArch = gauss(u, frontU, 0.11);
    const rearArch = gauss(u, rearU, 0.125);
    const waistPinch = gauss(u, 0.48, 0.16);
    const localHalfW =
      maxHalfW *
      noseTaper *
      tailTaper *
      (0.92 + frontArch * 0.085 + rearArch * 0.11 - waistPinch * (isMidEngine ? 0.068 : 0.035));

    // Bottom rocker height with subtle front splitter lip & rear diffuser upsweep
    let bottomY = gc + 0.025;
    if (u < 0.08) bottomY += ((0.08 - u) / 0.08) * 0.12;
    if (u > 0.94) bottomY += ((u - 0.94) / 0.06) * 0.04;

    // Beltline / shoulder fender height
    const baseBelt = isElectric ? gc + 0.68 : isMidEngine ? gc + 0.58 : gc + 0.64;
    let shoulderY =
      baseBelt +
      frontArch * (isMidEngine ? 0.19 : 0.14) +
      rearArch * (isMidEngine ? 0.25 : 0.2) -
      waistPinch * (isMidEngine ? 0.05 : 0.02);

    // Smooth sloping nose curve down toward razor front lip
    if (u > 0.74) {
      const nt = (u - 0.74) / 0.26;
      const drop = Math.pow(nt, 1.55) * (isElectric ? 0.34 : 0.42);
      shoulderY -= drop;
    }
    // Clean sculpted tail drop
    if (u < 0.11) {
      const tt = (0.11 - u) / 0.11;
      shoulderY -= tt * tt * 0.1;
    }

    // Center deck height (hood slightly sunken between raised front fenders on exotic cars!)
    const hoodDip =
      u > 0.62 ? (isMidEngine ? 0.11 : 0.05) * gauss(u, 0.82, 0.16) : 0;
    const rearDeckLift =
      u < 0.35 ? (isMidEngine ? 0.07 : 0.04) * gauss(u, 0.16, 0.14) : 0;
    const centerY = Math.max(bottomY + 0.12, shoulderY - hoodDip + rearDeckLift);

    // Subtle wheel-well upward curve along very edge of lower rocker so tires tuck cleanly
    const wheelCutFront = gauss(u, frontU, 0.075);
    const wheelCutRear = gauss(u, rearU, 0.078);
    const archEdgeLift = Math.max(wheelCutFront, wheelCutRear) * 0.12;

    for (let j = 0; j <= ringPts; j++) {
      const s = j / ringPts; // 0 (left bottom) .. 0.5 (top center) .. 1 (right bottom)
      const sideT = (s - 0.5) * 2; // -1 .. +1
      const absT = Math.abs(sideT);
      const sign = sideT < 0 ? -1 : 1;

      let x = 0;
      let y = 0;

      if (absT >= 0.72) {
        // Vertical / sculpted curved lower flank
        const vT = (1 - absT) / 0.28; // 0 at rocker bottom -> 1 at fender hip
        const bellyOut = Math.sin(vT * Math.PI * 0.85) * 0.065;
        const lowerPinch = (1 - vT) * 0.095;
        x = sign * localHalfW * (1 - lowerPinch + bellyOut);
        y =
          bottomY +
          archEdgeLift * (1 - vT) +
          (shoulderY - bottomY - archEdgeLift) * Math.pow(vT, 0.82);
      } else {
        // Smooth curved top crown sweeping from shoulder ridge to center hood/deck
        const hT = absT / 0.72; // 0 at center -> 1 at shoulder
        const crownCurve = Math.sin(hT * Math.PI * 0.5);
        x = sign * localHalfW * 0.96 * hT;
        // Raised fender arches over hT ~ 0.78 create iconic supercar shoulders!
        const fenderRidge = Math.sin(hT * Math.PI) * (frontArch + rearArch) * (isMidEngine ? 0.06 : 0.03);
        const yBlend = centerY + (shoulderY - centerY) * (crownCurve * crownCurve) + fenderRidge;
        y = yBlend;
      }

      positions.push(x, y, z);
      uvs.push(s, u);
    }
  }

  const stride = ringPts + 1;
  for (let i = 0; i < stations; i++) {
    for (let j = 0; j < ringPts; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      // Outward facing normals
      indices.push(a, c, b, b, c, d);
    }
  }

  // Cap rear face (i = 0, outward normal -Z) and front nose (i = stations, outward normal +Z)
  const rearCenterIdx = positions.length / 3;
  positions.push(0, gc + 0.34, -halfL);
  uvs.push(0.5, 0);
  for (let j = 0; j < ringPts; j++) {
    indices.push(rearCenterIdx, j, j + 1);
  }

  const frontStart = stations * stride;
  const frontCenterIdx = positions.length / 3;
  positions.push(0, gc + 0.16, halfL + 0.03);
  uvs.push(0.5, 1);
  for (let j = 0; j < ringPts; j++) {
    indices.push(frontCenterIdx, frontStart + j + 1, frontStart + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Seamless wrap-around teardrop glass canopy + domed black roof
 * (like the iconic black-canopy hypercar silhouette in the user's reference).
 */
function buildTeardropCanopyGeometry(spec: CarSpec): THREE.BufferGeometry {
  const isMid = spec.id === 'scarlet' || spec.id === 'noir';
  const isElec = spec.id === 'glacier';

  const zRear = isMid ? -spec.length * 0.25 : isElec ? -spec.length * 0.33 : -spec.length * 0.28;
  const zFront = isMid ? spec.length * 0.24 : isElec ? spec.length * 0.21 : spec.length * 0.15;
  const baseW = spec.width * 0.42;
  const roofY = spec.bodyHeight;
  const baseY = spec.groundClearance + (isMid ? 0.56 : 0.66);

  const uSteps = 22;
  const vSteps = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps; // 0 rear -> 1 front windshield base
    const z = zRear + u * (zFront - zRear);

    // Teardrop dome width & height profile
    const envW = Math.sin(clamp01(u) * Math.PI);
    const widthScale = Math.pow(envW, isMid ? 0.46 : 0.4) * (0.72 + 0.28 * Math.sin(u * Math.PI));
    const peakU = isMid ? 0.48 : isElec ? 0.54 : 0.42;
    const hProfile =
      u < peakU
        ? Math.pow(Math.sin((u / peakU) * Math.PI * 0.5), 0.72)
        : Math.pow(Math.cos(((u - peakU) / (1 - peakU)) * Math.PI * 0.5), 0.78);

    const w = baseW * Math.max(0.18, widthScale);
    const yPeak = baseY + (roofY - baseY) * hProfile;

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const theta = v * Math.PI; // 0 left base -> PI/2 center peak -> PI right base
      const x = -Math.cos(theta) * w;
      const y = baseY + (yPeak - baseY) * Math.pow(Math.sin(theta), 0.72);
      positions.push(x, y, z);
      uvs.push(v, u);
    }
  }

  const stride = vSteps + 1;
  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < vSteps; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWheel(
  spec: CarSpec,
  tireMat: THREE.MeshStandardMaterial,
  rimMat: THREE.MeshStandardMaterial,
  discMat: THREE.MeshStandardMaterial,
  caliperMat: THREE.MeshStandardMaterial,
  centerCapMat: THREE.MeshStandardMaterial,
  sideSign: number,
): { pivot: THREE.Group; spin: THREE.Group } {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  const r = spec.wheelRadius;
  const w = spec.wheelWidth;

  // Low-profile sculpted tire with subtle rounded shoulder
  const tireGeo = new THREE.CylinderGeometry(r, r, w, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spin.add(tire);

  const rimR = r * 0.75;
  // Outer bevel lip
  const lipGeo = new THREE.TorusGeometry(rimR, 0.026, 10, 28);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, rimMat);
  lip.position.x = sideSign * (w * 0.45);
  spin.add(lip);

  // Dark inner barrel
  const barrelGeo = new THREE.CylinderGeometry(rimR * 0.96, rimR * 0.96, w * 0.84, 24);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, discMat);
  spin.add(barrel);

  // Concave spoke patterns matching each vehicle
  const outerX = sideSign * (w * 0.39);
  if (spec.id === 'scarlet') {
    // Signature gloss-black 5-twin-spoke star concave wheel (from user's reference image!)
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      [-0.14, 0.14].forEach((offset) => {
        const a = baseAngle + offset;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, rimR * 0.92, 0.032),
          rimMat,
        );
        spoke.position.set(
          outerX - sideSign * 0.015,
          Math.cos(a) * rimR * 0.48,
          Math.sin(a) * rimR * 0.48,
        );
        spoke.rotation.x = -a - offset * 0.9;
        spoke.rotation.z = sideSign * 0.12; // subtle concave dish!
        spin.add(spoke);
      });
    }
  } else {
    const spokeCount = spec.id === 'aurelia' ? 10 : spec.id === 'noir' ? 7 : 6;
    const spokeW = spec.id === 'glacier' ? 0.11 : spec.id === 'noir' ? 0.048 : 0.036;
    const spokeGeo = new THREE.BoxGeometry(0.036, rimR * 0.92, spokeW);
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        outerX,
        Math.cos(a) * rimR * 0.48,
        Math.sin(a) * rimR * 0.48,
      );
      spoke.rotation.x = -a + (spec.id === 'glacier' ? 0.2 : spec.id === 'noir' ? 0.15 : 0);
      spoke.rotation.z = sideSign * 0.09;
      spin.add(spoke);
    }
  }

  // Center lock metallic cap (gold/silver accent)
  const capGeo = new THREE.CylinderGeometry(rimR * 0.2, rimR * 0.22, 0.06, 14);
  capGeo.rotateZ(Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, centerCapMat);
  cap.position.x = sideSign * (w * 0.43);
  spin.add(cap);

  // Vented brake rotor disc + prominent painted caliper
  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, 0.035, 22);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, discMat);
  rotor.position.x = sideSign * (w * 0.1);
  pivot.add(rotor);

  const caliperGeo = new THREE.BoxGeometry(0.095, 0.21, 0.15);
  const caliper = new THREE.Mesh(caliperGeo, caliperMat);
  caliper.position.set(sideSign * (w * 0.18), 0.04, -rimR * 0.56);
  pivot.add(caliper);

  pivot.add(spin);
  return { pivot, spin };
}

export function buildLuxuryCar(
  spec: CarSpec,
  contactShadowMap: THREE.CanvasTexture,
): BuiltCar {
  const root = new THREE.Group();
  root.name = `car-${spec.id}`;

  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  // Rich clearcoat automotive PBR paint
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.paintColor,
    metalness: spec.paintMetalness,
    roughness: spec.paintRoughness,
    clearcoat: spec.paintClearcoat,
    clearcoatRoughness: spec.paintClearcoatRoughness,
    reflectivity: 1.0,
    envMapIntensity: 1.35,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: spec.secondaryColor,
    roughness: 0.36,
    metalness: 0.48,
  });

  const roofCapMat = new THREE.MeshPhysicalMaterial({
    color: spec.roofColor,
    roughness: 0.38,
    metalness: 0.25,
    clearcoat: 0.5,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1822,
    roughness: 0.05,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.86,
    envMapIntensity: 1.6,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: spec.id === 'aurelia' ? 0xe0bf72 : 0xd5dae0,
    roughness: 0.15,
    metalness: 0.96,
  });

  const goldCapMat = new THREE.MeshStandardMaterial({
    color: spec.id === 'scarlet' || spec.id === 'noir' || spec.id === 'aurelia' ? 0xd4af37 : 0xdce2e8,
    roughness: 0.22,
    metalness: 0.92,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x111215,
    roughness: 0.88,
    metalness: 0.04,
  });

  const rimMat = new THREE.MeshPhysicalMaterial({
    color: spec.rimColor,
    roughness: 0.2,
    metalness: 0.86,
    clearcoat: 0.6,
  });

  const discMat = new THREE.MeshStandardMaterial({
    color: 0x454952,
    roughness: 0.45,
    metalness: 0.8,
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: spec.caliperColor,
    roughness: 0.28,
    metalness: 0.5,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: spec.headlightColor,
    emissive: spec.headlightColor,
    emissiveIntensity: 2.5,
    roughness: 0.1,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991218,
    emissive: 0xe61922,
    emissiveIntensity: 1.15,
    roughness: 0.18,
  });

  const reverseLightMat = new THREE.MeshStandardMaterial({
    color: 0xeef3f8,
    emissive: 0xffffff,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  const halfL = spec.length * 0.5;
  const halfW = spec.width * 0.5;
  const gc = spec.groundClearance;

  // 1. Sculpted organic lofted body shell
  const bodyGeo = buildSculptedBodyGeometry(spec);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyTilt.add(bodyMesh);

  // 2. Wrap-around teardrop dark glass canopy + matte-black roof cap
  const canopyGeo = buildTeardropCanopyGeometry(spec);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.castShadow = true;
  bodyTilt.add(canopy);

  // Distinct matte-black roof skin sitting seamlessly atop canopy peak
  const roofLen = spec.id === 'glacier' ? 1.38 : 1.08;
  const roofW = spec.width * 0.56;
  const roofCapGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.36);
  roofCapGeo.scale(roofW * 0.62, 0.28, roofLen * 0.65);
  const roofCap = new THREE.Mesh(roofCapGeo, roofCapMat);
  roofCap.position.set(0, spec.bodyHeight - 0.19, spec.id === 'noir' ? 0.02 : -0.14);
  bodyTilt.add(roofCap);

  // Small shark-fin aero roof antenna
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.075, 0.18), trimMat);
  fin.position.set(0, spec.bodyHeight + 0.015, -0.58);
  fin.rotation.x = -0.2;
  bodyTilt.add(fin);

  // 3. Recessed matte-black wheel-well liners so tires tuck inside sculpted fenders
  const wellGeo = new THREE.CylinderGeometry(
    spec.wheelRadius + 0.045,
    spec.wheelRadius + 0.045,
    spec.wheelWidth + 0.14,
    20,
  );
  wellGeo.rotateZ(Math.PI / 2);
  const halfTrack = spec.trackWidth * 0.5;
  const halfBase = spec.wheelBase * 0.5;
  [
    [-halfTrack + 0.04, halfBase],
    [halfTrack - 0.04, halfBase],
    [-halfTrack + 0.04, -halfBase],
    [halfTrack - 0.04, -halfBase],
  ].forEach(([wx, wz]) => {
    const well = new THREE.Mesh(wellGeo, trimMat);
    well.position.set(wx, spec.wheelRadius + 0.02, wz);
    bodyTilt.add(well);
  });

  // 4. Lower gloss-black side skirts & front splitter + diffuser
  const skirtLen = spec.wheelBase - spec.wheelRadius * 2.15;
  [-1, 1].forEach((side) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.075, skirtLen), trimMat);
    skirt.position.set(side * (halfW - 0.06), gc + 0.065, 0);
    bodyTilt.add(skirt);
  });

  // Deep sculpted front chin splitter
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width * 0.86, 0.05, 0.42),
    trimMat,
  );
  splitter.position.set(0, gc + 0.048, halfL - 0.12);
  bodyTilt.add(splitter);

  // Sculpted dark front air intake channels
  [-1, 1].forEach((side) => {
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 0.12), trimMat);
    intake.position.set(side * 0.42, gc + 0.15, halfL - 0.13);
    intake.rotation.y = side * -0.22;
    bodyTilt.add(intake);
  });

  // Thin-stalk aero door wing mirrors
  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.06), paintMat);
    stalk.position.set(side * (halfW * 0.84), gc + 0.62, 0.48);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.072, 0.16), paintMat);
    mirror.position.set(side * (halfW * 0.96), gc + 0.65, 0.44);
    mirror.rotation.y = side * -0.18;
    bodyTilt.add(stalk, mirror);
  });

  // 5. Recessed sculptural side air intakes (iconic hypercar/SF look)
  if (spec.id === 'scarlet' || spec.id === 'noir') {
    [-1, 1].forEach((side) => {
      const sideDuct = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.56), trimMat);
      sideDuct.position.set(side * (halfW * 0.78), gc + 0.66, -0.78);
      sideDuct.rotation.y = side * 0.28;
      sideDuct.rotation.x = 0.08;
      bodyTilt.add(sideDuct);
    });
  }

  // 6. Model-specific luxury signature details
  if (spec.id === 'aurelia') {
    // Classic vertical gold-chrome GT grille bars
    const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.2, 0.08), trimMat);
    grilleBg.position.set(0, gc + 0.18, halfL - 0.05);
    bodyTilt.add(grilleBg);
    for (let i = -4; i <= 4; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.19, 0.09), chromeMat);
      bar.position.set(i * 0.1, gc + 0.18, halfL - 0.045);
      bodyTilt.add(bar);
    }
  } else if (spec.id === 'noir') {
    // Gold splitter pinstripe + sculpted rear GT wing
    const pin = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.84, 0.018, 0.03),
      goldCapMat,
    );
    pin.position.set(0, gc + 0.06, halfL + 0.075);
    bodyTilt.add(pin);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.9, 0.05, 0.34), trimMat);
    wing.position.set(0, gc + 0.96, -halfL + 0.2);
    wing.rotation.x = 0.09;
    wing.castShadow = true;
    [-0.44, 0.44].forEach((wx) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.26, 0.16), trimMat);
      strut.position.set(wx, gc + 0.83, -halfL + 0.24);
      bodyTilt.add(strut);
    });
    [-spec.width * 0.45, spec.width * 0.45].forEach((ex) => {
      const ep = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.2, 0.38), goldCapMat);
      ep.position.set(ex, gc + 0.96, -halfL + 0.2);
      bodyTilt.add(ep);
    });
    bodyTilt.add(wing);
  } else if (spec.id === 'scarlet') {
    // Integrated floating rear deck spoiler bridge between muscular rear buttresses
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.68, 0.045, 0.22), paintMat);
    bridge.position.set(0, gc + 0.78, -halfL + 0.32);
    bridge.castShadow = true;
    bodyTilt.add(bridge);
    // Subtle dark rear window vent deck
    const ventDeck = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.04, 0.56), trimMat);
    ventDeck.position.set(0, gc + 0.74, -1.35);
    ventDeck.rotation.x = -0.1;
    bodyTilt.add(ventDeck);
  } else {
    // Glacier X: continuous glowing icy-white lightbar
    const bar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.72, 0.05, 0.08), headlightMat);
    bar.position.set(0, gc + 0.36, halfL - 0.06);
    bodyTilt.add(bar);
  }

  // 7. Recessed dual-blade LED headlights (faithful to the reference car!)
  const headlightBeams: THREE.Mesh[] = [];
  const beamGeo = new THREE.PlaneGeometry(1.5, 11);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: spec.headlightColor,
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  [-1, 1].forEach((side) => {
    // Dark recessed pocket housing
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.085, 0.22), trimMat);
    pocket.position.set(side * (halfW * 0.64), gc + 0.34, halfL - 0.34);
    pocket.rotation.y = side * -0.34;
    pocket.rotation.x = 0.22;
    bodyTilt.add(pocket);

    // Dual crisp horizontal LED light blades inside pocket
    [0.018, -0.018].forEach((dy) => {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.14), headlightMat);
      blade.position.set(side * (halfW * 0.64), gc + 0.34 + dy, halfL - 0.29);
      blade.rotation.y = side * -0.34;
      blade.rotation.x = 0.22;
      bodyTilt.add(blade);
    });

    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(side * 0.58, 0.08, halfL + 5.5);
    headlightBeams.push(beam);
    root.add(beam);
  });

  // 8. Sculpted rear LED taillights + reactive brake lights + reverse lamps + diffuser
  if (spec.id === 'glacier' || spec.id === 'noir') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.78, 0.06, 0.08), brakeLightMat);
    bar.position.set(0, gc + 0.58, -halfL + 0.02);
    bodyTilt.add(bar);
  } else {
    // Iconic dual twin-element rear tail lamps
    [-0.58, -0.34, 0.34, 0.58].forEach((tx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.085, 0.09), brakeLightMat);
      tl.position.set(tx, gc + 0.58, -halfL + 0.01);
      bodyTilt.add(tl);
    });
  }
  [-0.22, 0.22].forEach((rx) => {
    const rev = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.06), reverseLightMat);
    rev.position.set(rx, gc + 0.44, -halfL + 0.01);
    bodyTilt.add(rev);
  });

  // Rear diffuser + vertical fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.76, 0.16, 0.24), trimMat);
  diffuser.position.set(0, gc + 0.14, -halfL + 0.08);
  bodyTilt.add(diffuser);
  [-0.48, -0.24, 0, 0.24, 0.48].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.17, 0.26), trimMat);
    fin.position.set(fx, gc + 0.13, -halfL + 0.05);
    bodyTilt.add(fin);
  });

  if (!spec.isElectric) {
    const pipes = spec.id === 'scarlet' ? [-0.24, 0.24] : spec.id === 'noir' ? [-0.42, -0.26, 0.26, 0.42] : [-0.48, 0.48];
    const pipeGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.18, 14);
    pipeGeo.rotateX(Math.PI / 2);
    pipes.forEach((px) => {
      const pipe = new THREE.Mesh(pipeGeo, chromeMat);
      pipe.position.set(px, spec.id === 'scarlet' ? gc + 0.36 : gc + 0.19, -halfL - 0.02);
      bodyTilt.add(pipe);
    });
  }

  // 9. Four Articulated Wheels (front steer + all spin)
  const frontWheelPivots: THREE.Group[] = [];
  const wheelSpinGroups: THREE.Group[] = [];
  const wheelDefs = [
    { x: -halfTrack, z: halfBase, isFront: true, side: -1 },
    { x: halfTrack, z: halfBase, isFront: true, side: 1 },
    { x: -halfTrack, z: -halfBase, isFront: false, side: -1 },
    { x: halfTrack, z: -halfBase, isFront: false, side: 1 },
  ];

  wheelDefs.forEach((wd) => {
    const { pivot, spin } = buildWheel(
      spec,
      tireMat,
      rimMat,
      discMat,
      caliperMat,
      goldCapMat,
      wd.side,
    );
    pivot.position.set(wd.x, spec.wheelRadius, wd.z);
    root.add(pivot);
    wheelSpinGroups.push(spin);
    if (wd.isFront) frontWheelPivots.push(pivot);
  });

  // 10. Grounded Soft Radial Contact Shadow
  const shadowGeo = new THREE.PlaneGeometry(spec.width * 1.48, spec.length * 1.3);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowMap,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.03;
  shadowPlane.renderOrder = 2;
  root.add(shadowPlane);

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
  };

  return {
    root,
    bodyTilt,
    frontWheelPivots,
    wheelSpinGroups,
    brakeLightMat,
    reverseLightMat,
    headlightMat,
    headlightBeams,
    setPaintColor: (hex: number) => {
      paintMat.color.setHex(hex);
    },
    dispose,
  };
}
