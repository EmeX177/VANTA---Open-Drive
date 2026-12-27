import * as THREE from 'three';
import type { ProceduralTextures } from './textures';
import type { CityBlock, ShopPOI } from './types';
import {
  BEACH_RECT,
  CITY_BLOCKS,
  CITY_ROADS,
  ISLAND_RECT,
  MAINLAND_RECT,
  MARINA_PIER,
  SHOP_POIS,
  WATER_LEVEL,
  getGroundHeight,
} from './worldData';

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

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface BuiltWorld {
  group: THREE.Group;
  obstacles: ObstacleBox[];
  update: (time: number, sunDir: THREE.Vector3) => void;
  setLampGlow: (intensity: number) => void;
  dispose: () => void;
}

function createMiamiDuskSkyDome(): {
  mesh: THREE.Mesh;
  uniforms: { uSunDir: { value: THREE.Vector3 }; uTime: { value: number } };
} {
  const geo = new THREE.SphereGeometry(1850, 32, 22);
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(-0.68, 0.14, -0.72).normalize() },
    uTime: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -0.1, 1.0);

        // Photorealistic Miami twilight sky: deep orchid-indigo zenith -> dusty rose-violet -> luminous peach-amber horizon
        vec3 zenith = vec3(0.24, 0.16, 0.38);
        vec3 midSky = vec3(0.68, 0.42, 0.68);
        vec3 horizon = vec3(0.98, 0.68, 0.72);
        vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.24, max(h, 0.0)));
        col = mix(col, zenith, smoothstep(0.22, 0.82, max(h, 0.0)));

        // Sunset glow halo along northwest horizon
        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
        col += vec3(1.0, 0.72, 0.50) * pow(sunDot, 5.5) * 0.48;
        col += vec3(1.0, 0.90, 0.80) * pow(sunDot, 56.0) * 0.55;

        // Soft layered cirrus dusk clouds catching warm under-lighting
        float c1 = sin(d.x * 7.5 + d.z * 2.1 + uTime * 0.008) * cos(d.z * 6.8 - uTime * 0.006) * 0.5 + 0.5;
        float c2 = sin((d.x - d.z) * 14.0 + uTime * 0.01) * 0.5 + 0.5;
        float c3 = cos((d.x * 0.8 + d.z) * 22.0 - uTime * 0.004) * 0.5 + 0.5;
        float mask =
          smoothstep(0.04, 0.18, h) *
          (1.0 - smoothstep(0.32, 0.74, h)) *
          smoothstep(0.38, 0.84, c1 * 0.52 + c2 * 0.3 + c3 * 0.18);
        vec3 cloudCol = mix(vec3(0.92, 0.70, 0.86), vec3(1.0, 0.82, 0.68), pow(sunDot, 1.6));
        col = mix(col, cloudCol, mask * 0.46);

        // Faint twilight stars high near zenith
        float starCell = fract(sin(dot(floor(d.xz * 260.0 / max(0.2, d.y)), vec2(12.9898, 78.233))) * 43758.5453);
        float star = smoothstep(0.996, 1.0, starCell) * smoothstep(0.35, 0.75, h);
        col += vec3(0.92, 0.90, 1.0) * star * 0.55;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), uniforms };
}

function createDuskOcean(): {
  mesh: THREE.Mesh;
  uniforms: { uTime: { value: number }; uSunDir: { value: THREE.Vector3 } };
} {
  const geo = new THREE.PlaneGeometry(4000, 4000, 72, 72);
  geo.rotateX(-Math.PI / 2);

  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.68, 0.14, -0.72).normalize() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w = sin(wp.x * 0.038 + uTime * 0.95) * 0.14 + cos(wp.z * 0.034 - uTime * 0.78) * 0.12;
        wp.y += w;
        vWorldPos = wp.xyz;
        vWave = w;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        vec3 V = normalize(cameraPosition - vWorldPos);
        float rx = cos(vWorldPos.x * 0.12 + uTime * 1.2) * 0.048;
        float rz = sin(vWorldPos.z * 0.13 - uTime * 1.0) * 0.048;
        vec3 N = normalize(vec3(rx, 1.0, rz));

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        vec3 deep = vec3(0.03, 0.07, 0.18);
        vec3 shallow = vec3(0.08, 0.24, 0.36);
        vec3 skyRef = vec3(0.76, 0.48, 0.72);

        float bay = smoothstep(420.0, 175.0, abs(vWorldPos.x - 24.0));
        vec3 base = mix(deep, shallow, clamp(bay * 0.65 + vWave + 0.14, 0.0, 1.0));
        vec3 col = mix(base, skyRef, fresnel * 0.68);

        float foamBeach = smoothstep(10.0, 0.5, abs(vWorldPos.x - 294.0)) * (0.5 + 0.5 * sin(vWorldPos.z * 0.17 + uTime * 1.8));
        float foamBayW = smoothstep(4.2, 0.4, abs(vWorldPos.x + 40.0)) * step(-292.0, vWorldPos.z) * step(vWorldPos.z, 292.0);
        float foamBayE = smoothstep(4.2, 0.4, abs(vWorldPos.x - 90.0)) * step(-288.0, vWorldPos.z) * step(vWorldPos.z, 288.0);
        float foam = clamp(foamBeach * 0.5 + (foamBayW + foamBayE) * 0.25, 0.0, 0.6);
        col = mix(col, vec3(0.95, 0.85, 0.94), foam);

        // Warm golden skyline reflection shimmer on bay water
        float shimmer = sin(vWorldPos.z * 0.35 + uTime * 2.2) * cos(vWorldPos.x * 0.22 - uTime * 1.5);
        float cityGlow = smoothstep(160.0, 0.0, abs(vWorldPos.x - 25.0)) * smoothstep(320.0, 40.0, abs(vWorldPos.z));
        col += vec3(0.98, 0.68, 0.38) * max(0.0, shimmer) * cityGlow * 0.18;

        vec3 H = normalize(normalize(uSunDir) + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0) * 1.55;
        col += vec3(1.0, 0.72, 0.84) * spec;

        float dist = length(cameraPosition.xz - vWorldPos.xz);
        float fogF = 1.0 - exp(-pow(dist * 0.0012, 2.0));
        col = mix(col, vec3(0.49, 0.34, 0.52), clamp(fogF, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.96);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WATER_LEVEL;
  return { mesh, uniforms };
}

function createRoundedLandGeo(w: number, d: number, h: number, radius: number): THREE.BufferGeometry {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const r = Math.min(radius, hw * 0.45, hd * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.28,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, -0.18, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, pos.getX(i) / 14, pos.getZ(i) / 14);
  }
  uv.needsUpdate = true;
  return geo;
}

function createLuxuryYacht(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f6, roughness: 0.16, metalness: 0.12, clearcoat: 0.92 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xffe4b8, emissive: 0xffc66e, emissiveIntensity: 0.95 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x8b6745, roughness: 0.68 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.1, 14), hullMat);
  hull.position.y = 0.85;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5.4, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.0, 1.0, 0.45);
  bow.position.set(0, 0.85, 9.2);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 11.5), deckMat);
  deck.position.set(0, 1.95, 0.2);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.6, 6.2), hullMat);
  cabin.position.set(0, 2.8, -0.8);
  const flybridge = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 3.6), hullMat);
  flybridge.position.set(0, 4.0, -1.2);
  const win = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.62, 4.8), winMat);
  win.position.set(0, 2.9, -0.5);
  const deckGlow = new THREE.Mesh(
    new THREE.BoxGeometry(4.5, 0.14, 13.0),
    new THREE.MeshBasicMaterial({ color: 0x80ecff }),
  );
  deckGlow.position.set(0, 0.2, 0);
  g.add(hull, bow, deck, cabin, flybridge, win, deckGlow);
  return g;
}

function createParkedCar(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 0.9,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x161d2b, roughness: 0.12, metalness: 0.55 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.88 });
  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 4.35), bodyMat);
  lower.position.y = 0.62;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.2), glassMat);
  cabin.position.set(0, 1.15, -0.15);
  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10);
  wGeo.rotateZ(Math.PI / 2);
  [
    [-0.9, 1.32],
    [0.9, 1.32],
    [-0.9, -1.32],
    [0.9, -1.32],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wGeo, tireMat);
    w.position.set(wx, 0.32, wz);
    g.add(w);
  });
  g.add(lower, cabin);
  return g;
}

function createMonorailSystem(): { group: THREE.Group; updateTrain: (t: number) => void } {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x3b354c, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x201e2c, roughness: 0.4, metalness: 0.72 });
  const railGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffc878,
    emissiveIntensity: 1.05,
  });

  const trackX = -152;
  const trackY = 12.0;
  const trackLen = 472;

  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.2, trackLen), concreteMat);
  deck.position.set(trackX, trackY, 0);
  deck.castShadow = true;
  group.add(deck);

  [-2.4, 2.4].forEach((ox) => {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.05, trackLen), concreteMat);
    parapet.position.set(trackX + ox, trackY + 1.05, 0);
    group.add(parapet);
  });

  const strip = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.2, trackLen), railGlowMat);
  strip.position.set(trackX, trackY - 0.64, 0);
  group.add(strip);

  for (let z = -220; z <= 220; z += 44) {
    if (Math.abs(z - 120) < 16 || Math.abs(z) < 16 || Math.abs(z + 120) < 16) continue;
    const col = new THREE.Mesh(new THREE.BoxGeometry(1.7, trackY - 1.2, 1.9), concreteMat);
    col.position.set(trackX, (trackY - 1.2) * 0.5, z);
    col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.9, 2.2), concreteMat);
    cap.position.set(trackX, trackY - 0.95, z);
    group.add(col, cap);
  }

  const stZ = -34;
  const stPlatform = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.7, 36), concreteMat);
  stPlatform.position.set(trackX + 1.2, trackY + 0.1, stZ);
  const stRoof = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.45, 38), steelMat);
  stRoof.position.set(trackX + 1.2, trackY + 4.9, stZ);
  const stGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(8.8, 34),
    new THREE.MeshBasicMaterial({ color: 0xffdf9e, side: THREE.DoubleSide }),
  );
  stGlow.rotation.x = Math.PI / 2;
  stGlow.position.set(trackX + 1.2, trackY + 4.62, stZ);
  group.add(stPlatform, stRoof, stGlow);
  [-15, 0, 15].forEach((dz) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.8, 0.45), steelMat);
    post.position.set(trackX + 5.6, trackY + 2.4, stZ + dz);
    group.add(post);
  });

  const makeTrain = (accentHex: number) => {
    const train = new THREE.Group();
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0xe6e8f2, metalness: 0.48, roughness: 0.22 });
    const winMat = new THREE.MeshStandardMaterial({
      color: 0xffefd2,
      emissive: 0xffd07a,
      emissiveIntensity: 2.0,
    });
    const noseMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 1.8,
    });
    [-7.2, 7.2].forEach((cz) => {
      const car = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.75, 13.4), bodyMat);
      car.position.set(0, 1.9, cz);
      const win = new THREE.Mesh(new THREE.BoxGeometry(3.22, 1.05, 11.2), winMat);
      win.position.set(0, 2.15, cz);
      train.add(car, win);
    });
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 0.2), noseMat);
    head.position.set(0, 1.2, 14.0);
    const tail = head.clone();
    tail.position.z = -14.0;
    train.add(head, tail);
    return train;
  };

  const trainA = makeTrain(0x4de6ff);
  trainA.position.set(trackX - 0.85, trackY + 0.55, 0);
  const trainB = makeTrain(0xff85c8);
  trainB.position.set(trackX + 0.85, trackY + 0.55, -100);
  group.add(trainA, trainB);

  const updateTrain = (t: number) => {
    const span = 210;
    trainA.position.z = ((t * 17 + 40) % (span * 2)) - span;
    trainB.position.z = span - ((t * 15 + 160) % (span * 2));
  };

  return { group, updateTrain };
}

function buildSculptedSkyscraper(
  x: number,
  z: number,
  bw: number,
  bd: number,
  bh: number,
  style: 'balcony' | 'glass' | 'stepped',
  accentHex: number,
  textures: ProceduralTextures,
  glassMat: THREE.Material,
  balconyMat: THREE.Material,
  podiumMat: THREE.Material,
  whiteFinMat: THREE.Material,
  balconySlabMat: THREE.Material,
  billboardLabel?: { title: string; subtitle: string; accent: string },
): THREE.Group {
  const g = new THREE.Group();
  const baseY = 1.12;
  g.position.set(x, baseY, z);

  const podiumH = Math.min(13, bh * 0.16 + 4.5);
  const podiumW = bw * 1.1;
  const podiumD = bd * 1.1;
  const podium = new THREE.Mesh(new THREE.BoxGeometry(podiumW, podiumH, podiumD), podiumMat);
  podium.position.y = podiumH * 0.5;
  podium.receiveShadow = true;
  g.add(podium);

  const lobbyBand = new THREE.Mesh(
    new THREE.BoxGeometry(podiumW + 0.25, 3.9, podiumD + 0.25),
    new THREE.MeshStandardMaterial({
      map: textures.shopFrontMap,
      emissive: 0xffd088,
      emissiveMap: textures.shopFrontMap,
      emissiveIntensity: 0.72,
      roughness: 0.2,
    }),
  );
  lobbyBand.position.y = 2.4;
  g.add(lobbyBand);

  const podiumTrim = new THREE.Mesh(
    new THREE.BoxGeometry(podiumW + 0.45, 0.34, podiumD + 0.45),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.25 }),
  );
  podiumTrim.position.y = podiumH + 0.1;
  g.add(podiumTrim);

  const shaftH = bh - podiumH;
  const shaftMat = style === 'balcony' ? balconyMat : glassMat;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(bw, shaftH, bd), shaftMat);
  shaft.position.y = podiumH + shaftH * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  if (style === 'balcony') {
    const slabStep = 4.6;
    const slabCount = Math.floor(shaftH / slabStep);
    const slabGeo = new THREE.BoxGeometry(bw + 1.45, 0.32, bd + 1.45);
    const slabIm = new THREE.InstancedMesh(slabGeo, balconySlabMat, slabCount);
    const d = new THREE.Object3D();
    for (let i = 0; i < slabCount; i++) {
      d.position.set(0, podiumH + 2.2 + i * slabStep, 0);
      d.updateMatrix();
      slabIm.setMatrixAt(i, d.matrix);
    }
    slabIm.instanceMatrix.needsUpdate = true;
    slabIm.computeBoundingSphere();
    g.add(slabIm);
  } else if (style === 'stepped') {
    const tierH = shaftH * 0.28;
    const tier = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.72, tierH, bd * 0.72), balconyMat);
    tier.position.y = bh + tierH * 0.5 - 2;
    g.add(tier);
    const tierCrown = new THREE.Mesh(
      new THREE.BoxGeometry(bw * 0.75, 0.75, bd * 0.75),
      new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.85 }),
    );
    tierCrown.position.y = bh + tierH - 1.6;
    g.add(tierCrown);
  }

  const finH = shaftH * 0.86;
  [-2.6, 0, 2.6].forEach((oz, idx) => {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, finH * (idx === 1 ? 1.05 : 0.94), 0.5),
      whiteFinMat,
    );
    fin.position.set(bw * 0.5 + 0.32, podiumH + finH * 0.5, oz);
    g.add(fin);
  });
  [-2.8, 2.8].forEach((ox) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.46, finH * 0.88, 0.42), whiteFinMat);
    fin.position.set(ox, podiumH + finH * 0.48, bd * 0.5 + 0.32);
    g.add(fin);
  });

  const crownMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.9,
  });
  const crownY = style === 'stepped' ? bh - 2 : bh;
  const crown = new THREE.Mesh(new THREE.BoxGeometry(bw + 1.3, 0.92, bd + 1.3), crownMat);
  crown.position.y = crownY + 0.45;
  g.add(crown);

  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.44, 5.2, bd * 0.44), podiumMat);
  penthouse.position.y = (style === 'stepped' ? bh + shaftH * 0.28 - 2 : bh) + 2.6;
  g.add(penthouse);

  if (bh > 68) {
    const spireBaseY = penthouse.position.y + 2.6;
    const spire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.48, 16, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b384a, metalness: 0.7, roughness: 0.35 }),
    );
    spire.position.y = spireBaseY + 8;
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff3b52 }),
    );
    beacon.position.y = spireBaseY + 16.2;
    g.add(spire, beacon);
  }

  if (billboardLabel) {
    const billTex = textures.makeSignTexture(
      billboardLabel.title,
      billboardLabel.subtitle,
      '#0F0C1B',
      billboardLabel.accent,
    );
    const billMat = new THREE.MeshStandardMaterial({
      map: billTex,
      emissive: 0xffffff,
      emissiveMap: billTex,
      emissiveIntensity: 1.05,
    });
    const billFront = new THREE.Mesh(new THREE.BoxGeometry(Math.min(19, bw * 0.72), 4.6, 0.5), billMat);
    billFront.position.set(0, podiumH + 3.2, bd * 0.5 + 0.9);
    const billSide = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.6, Math.min(18, bd * 0.7)), billMat);
    billSide.position.set(bw * 0.5 + 0.9, podiumH + shaftH * 0.68, 0);
    g.add(billFront, billSide);
  }

  return g;
}

function buildMidRiseBlock(
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  accentHex: number,
  midRiseMat: THREE.Material,
  shopFrontMat: THREE.Material,
  roofMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 1.1, z);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), midRiseMat);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;

  // Ground-floor illuminated storefronts wrap
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 3.6, d + 0.3), shopFrontMat);
  base.position.y = 1.9;

  // Rooftop mechanical parapet & subtle accent trim
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.85, d + 0.7), roofMat);
  roof.position.y = h + 0.35;

  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.82, 0.24, d + 0.82),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.1 }),
  );
  trim.position.y = h + 0.05;

  g.add(body, base, roof, trim);
  return g;
}

function createShopBuilding(
  shop: ShopPOI,
  textures: ProceduralTextures,
  obstacles: ObstacleBox[],
): THREE.Group {
  const g = new THREE.Group();
  const yBase = getGroundHeight(shop.x, shop.z);
  g.position.set(shop.x, yBase, shop.z);
  g.rotation.y = shop.facingYaw;

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(shop.color),
    emissive: new THREE.Color(shop.color),
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    map: textures.shopFrontMap,
    emissive: 0xffc470,
    emissiveMap: textures.shopFrontMap,
    emissiveIntensity: 0.74,
    roughness: 0.14,
    metalness: 0.35,
  });
  const signTex = textures.makeSignTexture(
    shop.name.toUpperCase(),
    shop.subtitle.toUpperCase(),
    '#0E0D16',
    shop.color,
  );
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.92,
    roughness: 0.25,
  });

  if (shop.category === 'dealership') {
    const w = 34, d = 22, h = 10.2;
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x161522, roughness: 0.3, metalness: 0.65 });
    const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), frameMat);
    back.position.set(0, h / 2, -d / 2 + 1.5);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 2.4, 1.5, d + 4.4), frameMat);
    roof.position.set(0, h + 0.75, 1);
    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(w + 2.6, 0.36, d + 4.6), accentMat);
    glowStrip.position.set(0, h + 0.25, 1);
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(w - 2, h - 1, 0.4), glassMat);
    frontGlass.position.set(0, (h - 1) / 2, d / 2 - 2);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 0.5), signMat);
    sign.position.set(0, h + 3.2, d / 2 + 1.8);
    g.add(back, roof, glowStrip, frontGlass, sign);
    obstacles.push({ minX: shop.x - 10, maxX: shop.x + 10, minZ: shop.z - 16, maxZ: shop.z + 16 });
  } else if (shop.category === 'garage') {
    const w = 28, d = 20, h = 7.8;
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x22202c, roughness: 0.68, metalness: 0.25 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d - 6), wallMat);
    body.position.set(0, h / 2, -3);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 0.9, 12), wallMat);
    canopy.position.set(0, 5.5, 7);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 2.1, 0.34, 12.1), accentMat);
    strip.position.set(0, 5.1, 7);
    g.add(body, canopy, strip);
    [-11, 11].forEach((px) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.85, 5.3, 0.85), wallMat);
      p.position.set(px, 2.65, 12);
      g.add(p);
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(15, 3.8, 0.5), signMat);
    sign.position.set(0, h + 1.9, 12.2);
    g.add(sign);
    obstacles.push({ minX: shop.x - 9, maxX: shop.x + 9, minZ: shop.z - 13, maxZ: shop.z + 13 });
  } else if (shop.category === 'gas') {
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x222230, roughness: 0.38 });
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(24, 1.15, 15.5), roofMat);
    canopy.position.set(0, 6.2, 2);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(24.3, 0.42, 15.8), accentMat);
    trim.position.set(0, 5.75, 2);
    const underLight = new THREE.Mesh(
      new THREE.PlaneGeometry(21, 12.5),
      new THREE.MeshBasicMaterial({ color: 0xfff0d4, side: THREE.DoubleSide }),
    );
    underLight.rotation.x = Math.PI / 2;
    underLight.position.set(0, 5.56, 2);
    g.add(canopy, trim, underLight);
    [-7.5, 7.5].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.0, 0.9), roofMat);
      pillar.position.set(px, 3.0, 2);
      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 2.2, 0.85),
        new THREE.MeshStandardMaterial({ color: 0x1a1a24, emissive: 0x5c1a1a, emissiveIntensity: 0.65 }),
      );
      pump.position.set(px, 1.1, 4.8);
      g.add(pillar, pump);
    });
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(18, 4.8, 8), glassMat);
    kiosk.position.set(0, 2.4, -7.5);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(14, 3.8, 0.45), signMat);
    sign.position.set(0, 8.3, 9.2);
    g.add(kiosk, sign);
    obstacles.push({ minX: shop.x - 10, maxX: shop.x - 2, minZ: shop.z - 8, maxZ: shop.z + 8 });
  } else if (shop.category === 'hotel') {
    const facade = new THREE.MeshStandardMaterial({
      map: textures.artDecoWindowMap,
      emissive: 0xd9a87a,
      emissiveMap: textures.artDecoWindowMap,
      emissiveIntensity: 0.58,
      roughness: 0.48,
    });
    const stucco = new THREE.MeshStandardMaterial({ color: 0x3b2f45, roughness: 0.78 });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(28, 38, 18), [facade, facade, stucco, stucco, facade, facade]);
    tower.position.set(0, 19, -4);
    g.add(tower);
    [12, 24, 38].forEach((hy) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(28.6, 0.56, 18.6), accentMat);
      band.position.set(0, hy, -4);
      g.add(band);
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 0.55), signMat);
    sign.position.set(0, 8.6, 6.2);
    g.add(sign);
    obstacles.push({ minX: shop.x - 10, maxX: shop.x + 10, minZ: shop.z - 14, maxZ: shop.z + 14 });
  } else if (shop.category === 'landmark') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f0ec, roughness: 0.7 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xd63646, roughness: 0.62 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 8, 16), whiteMat);
    base.position.y = 4;
    const mid = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.2, 10, 16), redMat);
    mid.position.y = 13;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.2, 8, 16), whiteMat);
    top.position.y = 22;
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 3.2, 14),
      new THREE.MeshStandardMaterial({ color: 0xfff5d4, emissive: 0xffd066, emissiveIntensity: 3.2 }),
    );
    lantern.position.y = 27.6;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.0, 14), redMat);
    cap.position.y = 30.7;
    g.add(base, mid, top, lantern, cap);
    obstacles.push({ minX: shop.x - 5.5, maxX: shop.x + 5.5, minZ: shop.z - 5.5, maxZ: shop.z + 5.5 });
  } else if (shop.category === 'marina') {
    const sign = new THREE.Mesh(new THREE.BoxGeometry(12, 3.2, 0.5), signMat);
    sign.position.set(0, 7.2, 0);
    g.add(sign);
    [-5.5, 5.5].forEach((px) => {
      const p = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 7.2, 10),
        new THREE.MeshStandardMaterial({ color: 0x1d232c, metalness: 0.65, roughness: 0.3 }),
      );
      p.position.set(px, 3.6, 0);
      g.add(p);
    });
  } else {
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x2a2434, roughness: 0.76 });
    const main = new THREE.Mesh(new THREE.BoxGeometry(20, 7.8, 13), wallMat);
    main.position.set(0, 3.9, -3);
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(17, 4.2, 0.35), glassMat);
    frontGlass.position.set(0, 2.2, 3.55);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(19, 0.48, 4.2), accentMat);
    awning.position.set(0, 4.5, 5.3);
    awning.rotation.x = 0.18;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(12, 3.2, 0.45), signMat);
    sign.position.set(0, 8.7, 3.8);
    g.add(main, frontGlass, awning, sign);
    obstacles.push({ minX: shop.x - 8, maxX: shop.x + 8, minZ: shop.z - 10, maxZ: shop.z + 10 });
  }

  const pad = new THREE.Mesh(
    new THREE.RingGeometry(4.5, 5.8, 32),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(shop.color),
      transparent: true,
      opacity: 0.76,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, 0.1, shop.category === 'marina' ? 0 : shop.category === 'landmark' ? -16 : 18);
  g.add(pad);

  return g;
}

export function buildCoastalCity(textures: ProceduralTextures): BuiltWorld {
  const group = new THREE.Group();
  const obstacles: ObstacleBox[] = [];
  const rand = mulberry32(202612);
  const dummy = new THREE.Object3D();

  // 1. Violet-Magenta Miami Twilight Sky & Shimmering Dusk Ocean
  const sky = createMiamiDuskSkyDome();
  const ocean = createDuskOcean();
  group.add(sky.mesh, ocean.mesh);

  // 2. High-Detail PBR Ground Materials (Travertine Pavers, Lush Grass, Damp Asphalt)
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalkMap,
    bumpMap: textures.sidewalkBumpMap,
    bumpScale: 0.08,
    color: 0x767085,
    roughness: 0.68,
    metalness: 0.08,
  });
  const seawallMat = new THREE.MeshStandardMaterial({ color: 0x454054, roughness: 0.84 });
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grassMap,
    color: 0x3b6944,
    roughness: 0.94,
  });
  const sandMat = new THREE.MeshStandardMaterial({
    map: textures.sandMap,
    color: 0xb09886,
    roughness: 0.92,
  });

  const addRoundedLand = (
    r: { minX: number; maxX: number; minZ: number; maxZ: number },
    topY: number,
    radius: number,
    mat: THREE.Material,
  ) => {
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const h = topY + 2.6;
    const geo = createRoundedLandGeo(w, d, h, radius);
    const mesh = new THREE.Mesh(geo, [mat, seawallMat]);
    mesh.position.set((r.minX + r.maxX) * 0.5, topY, (r.minZ + r.maxZ) * 0.5);
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  addRoundedLand(MAINLAND_RECT, 0.92, 24, sidewalkMat);
  addRoundedLand(ISLAND_RECT, 0.92, 26, sidewalkMat);
  addRoundedLand(MARINA_PIER, 0.78, 6, new THREE.MeshStandardMaterial({ color: 0x635046, roughness: 0.8 }));

  const beachGeo = createRoundedLandGeo(
    BEACH_RECT.maxX - BEACH_RECT.minX + 12,
    BEACH_RECT.maxZ - BEACH_RECT.minZ + 6,
    1.9,
    24,
  );
  const beach = new THREE.Mesh(beachGeo, sandMat);
  beach.position.set((BEACH_RECT.minX + BEACH_RECT.maxX) * 0.5 + 3, 0.52, 0);
  beach.rotation.z = -0.015;
  beach.receiveShadow = true;
  group.add(beach);

  // Wooden bayfront finger docks
  const dockMat = new THREE.MeshStandardMaterial({ color: 0x5c473e, roughness: 0.85 });
  [-16, 16].forEach((dz) => {
    const finger = new THREE.Mesh(new THREE.BoxGeometry(22, 0.5, 4.2), dockMat);
    finger.position.set(16, 0.56, dz);
    group.add(finger);
  });

  // 3. Smooth Atmospheric Distant Horizon Skyline (ZERO TV-static checkerboard!)
  const distantIslandMat = new THREE.MeshStandardMaterial({ color: 0x261f35, roughness: 0.95 });
  const distantTowerMat = new THREE.MeshStandardMaterial({
    map: textures.distantSkylineMap,
    emissive: 0x45355a,
    emissiveMap: textures.distantSkylineMap,
    emissiveIntensity: 0.22,
    color: 0x52466e,
    roughness: 0.75,
    metalness: 0.15,
  });

  const distantClusterGeo = new THREE.BoxGeometry(1, 1, 1);
  const distantMatrices: THREE.Matrix4[] = [];
  const skylineArcs = [
    { cx: -165, cz: -560, w: 540, count: 24, minH: 26, maxH: 108 },
    { cx: -575, cz: -20, w: 560, count: 22, minH: 24, maxH: 94 },
    { cx: 545, cz: -100, w: 480, count: 14, minH: 18, maxH: 64 },
    { cx: -120, cz: 545, w: 540, count: 22, minH: 22, maxH: 82 },
  ];
  skylineArcs.forEach((arc, ai) => {
    const isEW = ai === 0 || ai === 3;
    const baseLand = new THREE.Mesh(
      createRoundedLandGeo(isEW ? arc.w + 110 : 120, isEW ? 120 : arc.w + 110, 4.5, 42),
      distantIslandMat,
    );
    baseLand.position.set(arc.cx, 1.4, arc.cz);
    group.add(baseLand);

    for (let i = 0; i < arc.count; i++) {
      const offset = (i / Math.max(1, arc.count - 1) - 0.5) * arc.w;
      const depthJitter = (rand() - 0.5) * 44;
      const tx = isEW ? arc.cx + offset : arc.cx + depthJitter;
      const tz = isEW ? arc.cz + depthJitter : arc.cz + offset;
      const tw = 22 + rand() * 20;
      const td = 20 + rand() * 18;
      const th = arc.minH + rand() * (arc.maxH - arc.minH);
      dummy.position.set(tx, 1.4 + th * 0.5, tz);
      dummy.rotation.set(0, (rand() - 0.5) * 0.2, 0);
      dummy.scale.set(tw, th, td);
      dummy.updateMatrix();
      distantMatrices.push(dummy.matrix.clone());
    }
  });
  const distantIm = new THREE.InstancedMesh(distantClusterGeo, distantTowerMat, distantMatrices.length);
  distantMatrices.forEach((m, i) => distantIm.setMatrixAt(i, m));
  distantIm.instanceMatrix.needsUpdate = true;
  distantIm.computeBoundingSphere();
  group.add(distantIm);

  // 4. Damp Gloss-Reflective Multi-Lane Boulevards with Bump Mapping & Bridges
  const asphaltBaseMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRoughnessMap,
    bumpMap: textures.asphaltBumpMap,
    bumpScale: 0.04,
    color: 0xa2a5b8,
    roughness: 0.36,
    metalness: 0.26,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  CITY_ROADS.forEach((r) => {
    const isNS = Math.abs(r.x1 - r.x2) < 0.1;
    const len = isNS ? Math.abs(r.z2 - r.z1) : Math.abs(r.x2 - r.x1);
    const mat = asphaltBaseMat.clone();
    const mapClone = textures.asphaltMap.clone();
    mapClone.needsUpdate = true;
    mapClone.wrapS = THREE.ClampToEdgeWrapping;
    mapClone.wrapT = THREE.RepeatWrapping;
    mapClone.repeat.set(1, Math.max(1, len / 18));
    mat.map = mapClone;

    if (r.isBridge) {
      const segs = 28;
      const geo = new THREE.PlaneGeometry(len, r.width, segs, 1);
      geo.rotateX(-Math.PI / 2);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const lx = pos.getX(i);
        const wx = (r.x1 + r.x2) * 0.5 + lx;
        const bx = Math.max(-45, Math.min(95, wx));
        const t = (bx + 45) / 140;
        pos.setY(i, 0.96 + Math.sin(t * Math.PI) * 3.2);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((r.x1 + r.x2) * 0.5, 0, (r.z1 + r.z2) * 0.5);
      mesh.receiveShadow = true;
      group.add(mesh);

      const railMat = new THREE.MeshStandardMaterial({ color: 0x565268, roughness: 0.72 });
      const glowRailMat = new THREE.MeshStandardMaterial({ color: 0xffd28c, emissive: 0xffb347, emissiveIntensity: 1.55 });
      [-r.width * 0.5 - 0.45, r.width * 0.5 + 0.45].forEach((oz) => {
        for (let s = 0; s < segs; s += 2) {
          const t0 = s / segs;
          const x0 = r.x1 + t0 * (r.x2 - r.x1);
          const bx = Math.max(-45, Math.min(95, x0));
          const arch = Math.sin(((bx + 45) / 140) * Math.PI) * 3.2;
          const rail = new THREE.Mesh(new THREE.BoxGeometry((len / segs) * 2.05, 1.05, 0.55), railMat);
          rail.position.set(x0 + len / segs, 1.45 + arch, r.z1 + oz);
          group.add(rail);
          if (s % 4 === 0) {
            const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.45), glowRailMat);
            beacon.position.set(x0 + len / segs, 2.04 + arch, r.z1 + oz);
            group.add(beacon);
          }
          if (s % 6 === 0) {
            const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.38, 6.2 + arch, 10), railMat);
            pier.position.set(x0, (arch - 2.6) * 0.5, r.z1 + oz * 0.9);
            group.add(pier);
          }
        }
      });
    } else {
      const geo = new THREE.PlaneGeometry(isNS ? r.width : len, isNS ? len : r.width);
      geo.rotateX(-Math.PI / 2);
      if (!isNS) {
        const uvs = geo.attributes.uv as THREE.BufferAttribute;
        for (let i = 0; i < uvs.count; i++) {
          const u = uvs.getX(i);
          const v = uvs.getY(i);
          uvs.setXY(i, v, u);
        }
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set((r.x1 + r.x2) * 0.5, 0.96, (r.z1 + r.z2) * 0.5);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  });

  // 5. Crosswalks & Cantilever Traffic Light Gantries
  const crosswalkMat = new THREE.MeshBasicMaterial({
    map: textures.crosswalkMap,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const cwGeo = new THREE.PlaneGeometry(16.2, 3.6);
  cwGeo.rotateX(-Math.PI / 2);
  const nsCoords = [-265, -165, -65, 115, 215];
  const ewCoords = [-240, -120, 0, 120, 240];
  const cwMatrices: THREE.Matrix4[] = [];
  const gantryPoleMat = new THREE.MeshStandardMaterial({ color: 0x1e1d29, metalness: 0.72, roughness: 0.36 });
  const redLightMat = new THREE.MeshBasicMaterial({ color: 0xff3b47 });
  const amberLightMat = new THREE.MeshBasicMaterial({ color: 0xffc045 });
  const greenLightMat = new THREE.MeshBasicMaterial({ color: 0x3ef08a });

  const addTrafficGantry = (ix: number, iz: number, sideX: number, sideZ: number, armYaw: number) => {
    const g = new THREE.Group();
    g.position.set(ix + sideX, 1.0, iz + sideZ);
    g.rotation.y = armYaw;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 7.6, 8), gantryPoleMat);
    pole.position.y = 3.8;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 7.2), gantryPoleMat);
    arm.position.set(0, 7.2, 3.5);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, 0.4), gantryPoleMat);
    box.position.set(0, 6.75, 5.8);
    const lMat = (ix + iz) % 240 === 0 ? greenLightMat : (ix - iz) % 240 === 0 ? amberLightMat : redLightMat;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), lMat);
    bulb.position.set(0, 6.75, 6.02);
    g.add(pole, arm, box, bulb);
    group.add(g);
  };

  nsCoords.forEach((nx) => {
    ewCoords.forEach((ez) => {
      const arms = [
        { dx: 0, dz: -11.5, rot: 0 },
        { dx: 0, dz: 11.5, rot: 0 },
        { dx: -11.5, dz: 0, rot: Math.PI / 2 },
        { dx: 11.5, dz: 0, rot: Math.PI / 2 },
      ];
      arms.forEach((a) => {
        const cx = nx + a.dx;
        const cz = ez + a.dz;
        if (Math.abs(cz) > 250 || cx < -275 || cx > 228) return;
        if (cx > -54 && cx < 104 && Math.abs(cz) !== 120) return;
        dummy.position.set(cx, 0.978, cz);
        dummy.rotation.set(0, a.rot, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        cwMatrices.push(dummy.matrix.clone());
      });

      if ((nx === -165 || nx === -65 || nx === 115 || nx === 215) && Math.abs(ez) <= 120) {
        addTrafficGantry(nx, ez, 10.2, 10.2, -Math.PI * 0.5);
        addTrafficGantry(nx, ez, -10.2, -10.2, Math.PI * 0.5);
      }
    });
  });

  const cwIm = new THREE.InstancedMesh(cwGeo, crosswalkMat, cwMatrices.length);
  cwMatrices.forEach((m, i) => cwIm.setMatrixAt(i, m));
  cwIm.instanceMatrix.needsUpdate = true;
  cwIm.computeBoundingSphere();
  group.add(cwIm);

  // 6. Shared Architectural Materials
  const glassTowerMat = new THREE.MeshStandardMaterial({
    map: textures.glassTowerMap,
    emissive: 0xffffff,
    emissiveMap: textures.glassTowerMap,
    emissiveIntensity: 0.92,
    metalness: 0.62,
    roughness: 0.18,
  });
  const balconyTowerMat = new THREE.MeshStandardMaterial({
    map: textures.balconyTowerMap,
    emissive: 0xffffff,
    emissiveMap: textures.balconyTowerMap,
    emissiveIntensity: 0.85,
    metalness: 0.36,
    roughness: 0.34,
  });
  const midRiseMat = new THREE.MeshStandardMaterial({
    map: textures.midRiseMap,
    emissive: 0xffd7a3,
    emissiveMap: textures.midRiseMap,
    emissiveIntensity: 0.42,
    roughness: 0.58,
    metalness: 0.18,
  });
  const shopFrontMat = new THREE.MeshStandardMaterial({
    map: textures.shopFrontMap,
    emissive: 0xffcf88,
    emissiveMap: textures.shopFrontMap,
    emissiveIntensity: 0.68,
    roughness: 0.18,
  });
  const podiumMat = new THREE.MeshStandardMaterial({ color: 0x262235, roughness: 0.62, metalness: 0.25 });
  const balconySlabMat = new THREE.MeshStandardMaterial({ color: 0x5c5372, roughness: 0.52, metalness: 0.2 });
  const whiteFinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe4be,
    emissiveIntensity: 2.1,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2f2a3e, roughness: 0.72 });
  const neonAccents = [0xff7cc8, 0x4de6ff, 0xffd166, 0xba8aff];
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x61493c, roughness: 0.78 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x1f452c, roughness: 0.9 });
  const canopyLeafMat = new THREE.MeshStandardMaterial({ color: 0x245132, roughness: 0.82 });
  const canopyTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3e34, roughness: 0.92 });
  const parkedColors = [0xd6d9e0, 0x262b36, 0x7c2930, 0x284e6e, 0x3b3532, 0xc9b080, 0x1b1d24];

  // Collect lush organic canopy trees (instanced for ultra-high FPS!)
  const canopyPositions: { x: number; z: number; sc: number }[] = [];

  // 7. Populate EVERY City Block (NO MORE empty shop blocks or bare parks!)
  CITY_BLOCKS.forEach((b: CityBlock) => {
    const isGreen = b.kind === 'park' || b.kind === 'plaza';
    const curb = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.28, b.d), isGreen ? grassMat : sidewalkMat);
    curb.position.set(b.x, 1.03, b.z);
    curb.receiveShadow = true;
    group.add(curb);

    const shopsInBlock = SHOP_POIS.filter(
      (s) => Math.abs(s.x - b.x) < b.w * 0.54 && Math.abs(s.z - b.z) < b.d * 0.54,
    );

    if (isGreen) {
      // Sculpted luminous park plaza with pergola, hedges, cross paths, benches, trees & fountain!
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(8.8, 9.6, 0.95, 24),
        new THREE.MeshStandardMaterial({ color: 0x635b73, roughness: 0.65 }),
      );
      ring.position.set(b.x, 1.5, b.z);
      const water = new THREE.Mesh(
        new THREE.CylinderGeometry(7.4, 7.4, 0.25, 24),
        new THREE.MeshStandardMaterial({ color: 0x3ecae0, emissive: 0x1a9db8, emissiveIntensity: 1.15 }),
      );
      water.position.set(b.x, 1.92, b.z);
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(1.1, 6.2, 8),
        new THREE.MeshStandardMaterial({ color: 0xd4af37, emissive: 0xb88628, emissiveIntensity: 0.55 }),
      );
      spire.position.set(b.x, 4.3, b.z);
      group.add(ring, water, spire);

      // Cross paver paths
      const pathA = new THREE.Mesh(new THREE.BoxGeometry(b.w - 2, 0.16, 7.5), sidewalkMat);
      pathA.position.set(b.x, 1.18, b.z);
      const pathB = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.16, b.d - 2), sidewalkMat);
      pathB.position.set(b.x, 1.18, b.z);
      group.add(pathA, pathB);

      // Low perimeter hedges framing each quadrant
      [
        [-20, -42, 26, 1.8],
        [20, -42, 26, 1.8],
        [-20, 42, 26, 1.8],
        [20, 42, 26, 1.8],
      ].forEach(([ox, oz, len, d]) => {
        const hedge = new THREE.Mesh(new THREE.BoxGeometry(len, 1.05, d), hedgeMat);
        hedge.position.set(b.x + ox, 1.55, b.z + oz);
        group.add(hedge);
      });

      // Warm illuminated modern park pergola in corner quadrant
      const perg = new THREE.Group();
      perg.position.set(b.x - 19, 1.18, b.z - 22);
      const pRoof = new THREE.Mesh(new THREE.BoxGeometry(11, 0.4, 9), roofMat);
      pRoof.position.y = 4.2;
      const pGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(9.6, 7.6),
        new THREE.MeshBasicMaterial({ color: 0xffe4b2, side: THREE.DoubleSide }),
      );
      pGlow.rotation.x = Math.PI / 2;
      pGlow.position.y = 3.96;
      perg.add(pRoof, pGlow);
      [
        [-4.8, -3.8],
        [4.8, -3.8],
        [-4.8, 3.8],
        [4.8, 3.8],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.2, 0.45), roofMat);
        post.position.set(px, 2.1, pz);
        perg.add(post);
      });
      group.add(perg);

      // Park benches
      [-14, 14].forEach((ox) => {
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 1.2), benchMat);
        b1.position.set(b.x + ox, 1.48, b.z + 12.5);
        const b2 = b1.clone();
        b2.position.z = b.z - 12.5;
        group.add(b1, b2);
      });

      // Dense lush canopy tree clusters in all 4 park quadrants!
      [
        [-22, 24],
        [-12, 32],
        [20, -24],
        [25, -14],
        [18, 22],
        [26, 32],
        [-24, -10],
        [-10, -34],
        [10, 34],
      ].forEach(([ox, oz]) => {
        canopyPositions.push({ x: b.x + ox, z: b.z + oz, sc: 0.95 + rand() * 0.45 });
      });
      return;
    }

    if (shopsInBlock.length > 0) {
      // NEVER leave shop blocks empty! Add companion mid-rise commercial/residential buildings
      // in the open north/south portions of the block, plus parked cars & tropical greenery!
      [-31, 31].forEach((oz) => {
        const candZ = b.z + oz;
        const tooCloseToShop = shopsInBlock.some(
          (s) => Math.abs(s.z - candZ) < 23 && Math.abs(s.x - b.x) < 30,
        );
        if (!tooCloseToShop) {
          const bw = 42 + rand() * 14;
          const bd = 18 + rand() * 4;
          const bh = 16 + rand() * 20;
          const accent = neonAccents[Math.floor(rand() * neonAccents.length)];
          const comp = buildMidRiseBlock(b.x, candZ, bw, bd, bh, accent, midRiseMat, shopFrontMat, roofMat);
          group.add(comp);
          obstacles.push({
            minX: b.x - bw * 0.52,
            maxX: b.x + bw * 0.52,
            minZ: candZ - bd * 0.52,
            maxZ: candZ + bd * 0.52,
          });
        }
      });

      // Add corner canopy trees & hedges + 2 parked cars neatly off the shop entrances
      canopyPositions.push({ x: b.x - 28, z: b.z - 36, sc: 0.85 + rand() * 0.25 });
      canopyPositions.push({ x: b.x + 28, z: b.z + 36, sc: 0.85 + rand() * 0.25 });
      const carSpot = b.x < 0 ? b.x - 22 : b.x + 22;
      const car = createParkedCar(parkedColors[Math.floor(rand() * parkedColors.length)]);
      car.position.set(carSpot, 1.15, b.z + 18);
      car.rotation.y = Math.PI * 0.5;
      group.add(car);

      // Café outdoor umbrellas & glow tables if Café Brisa is in this block
      if (shopsInBlock.some((s) => s.id === 'cafe')) {
        [-6, 0, 6].forEach((dz) => {
          const umb = new THREE.Mesh(
            new THREE.ConeGeometry(1.9, 0.8, 8),
            new THREE.MeshStandardMaterial({ color: dz === 0 ? 0xf5ebd6 : 0x06b6d4, roughness: 0.7 }),
          );
          umb.position.set(199, 3.6, 70 + dz);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.5, 6), roofMat);
          pole.position.set(199, 2.35, 70 + dz);
          group.add(umb, pole);
        });
      }
      return;
    }

    if (b.kind === 'downtown') {
      [-20, 20].forEach((oz, idx) => {
        const bw = 32 + rand() * 12;
        const bd = 28 + rand() * 8;
        const bh = 54 + rand() * 68 + (idx === 0 ? 22 : 0);
        const tx = b.x + (rand() - 0.5) * 4;
        const tz = b.z + oz;
        const style: 'balcony' | 'glass' | 'stepped' =
          idx === 0 && (b.z === -60 || b.z === -180)
            ? 'balcony'
            : rand() > 0.45
              ? 'stepped'
              : 'glass';
        const accentHex = neonAccents[Math.floor(rand() * neonAccents.length)];
        const billboard =
          bh > 80
            ? {
                title: b.z < 0 && idx === 0 ? 'VANTA' : idx === 0 ? 'OCEANA' : 'SOL BAY',
                subtitle: b.z < 0 && idx === 0 ? 'BRICKELL TOWER' : 'LUXURY RESIDENCES',
                accent: idx === 0 ? '#D4AF37' : '#4DE6FF',
              }
            : undefined;

        const tower = buildSculptedSkyscraper(
          tx,
          tz,
          bw,
          bd,
          bh,
          style,
          accentHex,
          textures,
          glassTowerMat,
          balconyTowerMat,
          podiumMat,
          whiteFinMat,
          balconySlabMat,
          billboard,
        );
        group.add(tower);

        obstacles.push({
          minX: tx - bw * 0.56,
          maxX: tx + bw * 0.56,
          minZ: tz - bd * 0.56,
          maxZ: tz + bd * 0.56,
        });
      });

      // Street-level planters & canopy trees around skyscraper corners
      canopyPositions.push({ x: b.x - 28, z: b.z, sc: 0.78 });
      canopyPositions.push({ x: b.x + 28, z: b.z, sc: 0.78 });
    } else if (b.kind === 'artdeco') {
      [-24, 24].forEach((oz) => {
        const bw = 40 + rand() * 10;
        const bd = 24;
        const bh = 24 + rand() * 20;
        const neonC = neonAccents[Math.floor(rand() * neonAccents.length)];
        const decoMat = new THREE.MeshStandardMaterial({ color: 0x3b2f48, roughness: 0.74 });
        const winMat = new THREE.MeshStandardMaterial({
          map: textures.artDecoWindowMap,
          emissive: 0xffc688,
          emissiveMap: textures.artDecoWindowMap,
          emissiveIntensity: 0.58,
          roughness: 0.46,
        });
        const building = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          [winMat, winMat, decoMat, decoMat, winMat, winMat],
        );
        building.position.set(b.x, 1.1 + bh * 0.5, b.z + oz);
        building.castShadow = true;
        const step = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.68, 4.5, bd * 0.72), decoMat);
        step.position.set(b.x, 1.1 + bh + 2.2, b.z + oz);
        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.7, 0.55, bd + 0.7),
          new THREE.MeshStandardMaterial({ color: neonC, emissive: neonC, emissiveIntensity: 1.55 }),
        );
        trim.position.set(b.x, 1.1 + bh + 0.25, b.z + oz);
        const trimTop = new THREE.Mesh(
          new THREE.BoxGeometry(bw * 0.7 + 0.4, 0.4, bd * 0.74 + 0.4),
          new THREE.MeshStandardMaterial({ color: neonC, emissive: neonC, emissiveIntensity: 1.55 }),
        );
        trimTop.position.set(b.x, 1.1 + bh + 4.4, b.z + oz);
        group.add(building, step, trim, trimTop);

        obstacles.push({
          minX: b.x - bw * 0.52,
          maxX: b.x + bw * 0.52,
          minZ: b.z + oz - bd * 0.52,
          maxZ: b.z + oz + bd * 0.52,
        });
      });
      canopyPositions.push({ x: b.x - 24, z: b.z, sc: 0.85 });
      canopyPositions.push({ x: b.x + 24, z: b.z, sc: 0.85 });
    }
  });

  // 8. FULL PERIMETER URBAN INFILL (Eliminates ALL blank gray slabs visible in video!)
  // A. Mainland West edge (x = -298): dense row of towers & mid-rises from z = -238 to +238
  for (let z = -224; z <= 224; z += 56) {
    const bw = 34;
    const bd = 42;
    const bh = 28 + rand() * 54;
    const tx = -298;
    const accent = neonAccents[Math.floor(rand() * neonAccents.length)];
    if (z === -112 || z === 56) {
      group.add(
        buildSculptedSkyscraper(
          tx,
          z,
          30,
          32,
          bh + 18,
          z < 0 ? 'balcony' : 'glass',
          accent,
          textures,
          glassTowerMat,
          balconyTowerMat,
          podiumMat,
          whiteFinMat,
          balconySlabMat,
        ),
      );
    } else {
      group.add(buildMidRiseBlock(tx, z, bw, bd, bh, accent, midRiseMat, shopFrontMat, roofMat));
    }
    obstacles.push({ minX: tx - bw * 0.52, maxX: tx + bw * 0.52, minZ: z - bd * 0.52, maxZ: z + bd * 0.52 });
  }

  // B. Mainland North edge (z = -270) — hero Brickell terminus tower in center + flanking condos!
  const heroTower = buildSculptedSkyscraper(
    -165,
    -272,
    46,
    26,
    134,
    'balcony',
    0xff84cc,
    textures,
    glassTowerMat,
    balconyTowerMat,
    podiumMat,
    whiteFinMat,
    balconySlabMat,
    { title: 'VANTA', subtitle: 'SKYLINE PLAZA', accent: '#D4AF37' },
  );
  group.add(heroTower);
  obstacles.push({ minX: -191, maxX: -139, minZ: -288, maxZ: -256 });

  [-288, -228, -104, -64].forEach((tx, idx) => {
    const bw = 38;
    const bd = 24;
    const bh = 32 + rand() * 44;
    const accent = neonAccents[(idx + 1) % neonAccents.length];
    group.add(buildMidRiseBlock(tx, -270, bw, bd, bh, accent, midRiseMat, shopFrontMat, roofMat));
    obstacles.push({ minX: tx - bw * 0.52, maxX: tx + bw * 0.52, minZ: -283, maxZ: -257 });
  });

  // C. Mainland South edge (z = +270) — waterfront residential mid-rises & palms!
  [-288, -226, -165, -104, -64].forEach((tx, idx) => {
    const bw = 38;
    const bd = 24;
    const bh = 22 + rand() * 34;
    const accent = neonAccents[idx % neonAccents.length];
    group.add(buildMidRiseBlock(tx, 270, bw, bd, bh, accent, midRiseMat, shopFrontMat, roofMat));
    obstacles.push({ minX: tx - bw * 0.52, maxX: tx + bw * 0.52, minZ: 257, maxZ: 283 });
  });

  // D. Mainland Bayfront Linear Park (x = -48, along seawall — fixes empty waterfront view!)
  [
    { z: -215, l: 130 },
    { z: -60, l: 74 },
    { z: 60, l: 74 },
    { z: 215, l: 130 },
  ].forEach((strip) => {
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.24, strip.l), grassMat);
    lawn.position.set(-48, 1.0, strip.z);
    lawn.receiveShadow = true;
    group.add(lawn);
  });
  for (let z = -265; z <= 265; z += 26) {
    if (Math.abs(z) < 28 || Math.abs(z - 120) < 16 || Math.abs(z + 120) < 16) continue;
    canopyPositions.push({ x: -48, z, sc: 0.85 + rand() * 0.3 });
  }

  // E. Island North & South Waterfront Strips + Island Bayfront Promenade
  [124, 174, 214].forEach((tx, idx) => {
    const bw = 36;
    const bd = 22;
    group.add(buildMidRiseBlock(tx, -267, bw, bd, 22 + idx * 8, neonAccents[idx], midRiseMat, shopFrontMat, roofMat));
    obstacles.push({ minX: tx - 19, maxX: tx + 19, minZ: -279, maxZ: -255 });
  });
  [124, 174].forEach((tx, idx) => {
    const bw = 36;
    const bd = 22;
    group.add(buildMidRiseBlock(tx, 267, bw, bd, 18 + idx * 6, neonAccents[idx + 1], midRiseMat, shopFrontMat, roofMat));
    obstacles.push({ minX: tx - 19, maxX: tx + 19, minZ: 255, maxZ: 279 });
  });
  for (let z = -255; z <= 255; z += 28) {
    if (Math.abs(z - 120) < 16 || Math.abs(z + 120) < 16) continue;
    canopyPositions.push({ x: 98, z, sc: 0.82 + rand() * 0.28 });
  }

  // F. Golden Beach Props (Colorful Umbrellas, Loungers, Lifeguard Towers & Boardwalk!)
  const boardwalk = new THREE.Mesh(
    new THREE.BoxGeometry(6.5, 0.28, 490),
    new THREE.MeshStandardMaterial({ color: 0x6b5342, roughness: 0.86 }),
  );
  boardwalk.position.set(240, 0.96, 0);
  group.add(boardwalk);

  const umbPalette = [0xf5ebd6, 0x32b8cc, 0xf27a9a, 0xd4af37, 0x45d6a4];
  for (let z = -220; z <= 220; z += 26) {
    const ux = 262 + (rand() - 0.5) * 14;
    const uy = getGroundHeight(ux, z);
    const umb = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 1.0, 8),
      new THREE.MeshStandardMaterial({ color: umbPalette[Math.floor(rand() * umbPalette.length)], roughness: 0.72 }),
    );
    umb.position.set(ux, uy + 2.4, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), roofMat);
    pole.position.set(ux, uy + 1.2, z);
    group.add(umb, pole);
  }
  [-155, 85].forEach((lz) => {
    const lg = new THREE.Group();
    const ly = getGroundHeight(274, lz);
    lg.position.set(274, ly, lz);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 3.2, 3.8),
      new THREE.MeshStandardMaterial({ color: 0xf4eee6, roughness: 0.65 }),
    );
    cabin.position.y = 4.2;
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(3.2, 1.3, 4),
      new THREE.MeshStandardMaterial({ color: 0x3ecae0, roughness: 0.6 }),
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 6.4;
    [
      [-1.5, -1.5],
      [1.5, -1.5],
      [-1.5, 1.5],
      [1.5, 1.5],
    ].forEach(([px, pz]) => {
      const stilt = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.0, 0.28), dockMat);
      stilt.position.set(px, 1.5, pz);
      lg.add(stilt);
    });
    lg.add(cabin, roof);
    group.add(lg);
  });

  // 9. Elevated Metromover Viaduct, Station Canopy & Twin Animated Trains
  const monorail = createMonorailSystem();
  group.add(monorail.group);

  // 10. Interactive Stores & Landmarks (including both gas stations!)
  SHOP_POIS.forEach((shop) => {
    group.add(createShopBuilding(shop, textures, obstacles));
  });

  // 11. Bus Shelters & Boulevard Medians (kept clear of spawn (-165, 62))
  const shelterMat = new THREE.MeshStandardMaterial({ color: 0x1e212e, metalness: 0.65, roughness: 0.35 });
  const shelterGlassMat = new THREE.MeshBasicMaterial({ color: 0x99e0ff, transparent: true, opacity: 0.48 });
  [
    { x: -176.5, z: -20, yaw: Math.PI / 2 },
    { x: -176.5, z: 148, yaw: Math.PI / 2 },
    { x: 226.5, z: -42, yaw: -Math.PI / 2 },
    { x: 226.5, z: 92, yaw: -Math.PI / 2 },
  ].forEach((bs) => {
    const sg = new THREE.Group();
    sg.position.set(bs.x, 1.0, bs.z);
    sg.rotation.y = bs.yaw;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.25, 2.2), shelterMat);
    roof.position.y = 2.9;
    const back = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.5, 0.14), shelterGlassMat);
    back.position.set(0, 1.5, -0.95);
    const adGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 2.1, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xffd28c }),
    );
    adGlow.position.set(3.2, 1.55, 0);
    sg.add(roof, back, adGlow);
    group.add(sg);
  });

  [
    { x: -165, z: -60, l: 74 },
    { x: -165, z: -180, l: 74 },
    { x: 215, z: -60, l: 70 },
    { x: 215, z: 60, l: 70 },
  ].forEach((m) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, m.l), hedgeMat);
    strip.position.set(m.x, 1.02, m.z);
    group.add(strip);
  });

  // 12. Moored Luxury Yachts in the Shimmering Bay
  [
    { x: 24, z: -26, yaw: 0.15 },
    { x: 34, z: 24, yaw: -0.25 },
    { x: 46, z: -68, yaw: 0.08 },
    { x: 20, z: 68, yaw: 0.35 },
    { x: 56, z: 162, yaw: -0.1 },
    { x: 64, z: -180, yaw: 0.22 },
  ].forEach((ys) => {
    const yacht = createLuxuryYacht();
    yacht.position.set(ys.x, 0.1, ys.z);
    yacht.rotation.y = ys.yaw;
    group.add(yacht);
  });

  // 13. Instanced Lush Organic Tropical Canopy Trees (huge visual realism upgrade!)
  const cTrunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 4.2, 7);
  cTrunkGeo.translate(0, 2.1, 0);
  const cLeafGeo = new THREE.IcosahedronGeometry(2.6, 1);
  const cTrunkIm = new THREE.InstancedMesh(cTrunkGeo, canopyTrunkMat, canopyPositions.length);
  const cLeafIm = new THREE.InstancedMesh(cLeafGeo, canopyLeafMat, canopyPositions.length * 2);
  canopyPositions.forEach((cp, idx) => {
    const y = getGroundHeight(cp.x, cp.z);
    dummy.position.set(cp.x, y, cp.z);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(cp.sc, cp.sc, cp.sc);
    dummy.updateMatrix();
    cTrunkIm.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(cp.x, y + 4.8 * cp.sc, cp.z);
    dummy.scale.set(cp.sc * 1.15, cp.sc * 0.78, cp.sc * 1.05);
    dummy.updateMatrix();
    cLeafIm.setMatrixAt(idx * 2, dummy.matrix);

    dummy.position.set(cp.x + 1.1 * cp.sc, y + 5.6 * cp.sc, cp.z - 0.6 * cp.sc);
    dummy.scale.set(cp.sc * 0.8, cp.sc * 0.65, cp.sc * 0.85);
    dummy.updateMatrix();
    cLeafIm.setMatrixAt(idx * 2 + 1, dummy.matrix);
  });
  cTrunkIm.instanceMatrix.needsUpdate = true;
  cLeafIm.instanceMatrix.needsUpdate = true;
  cTrunkIm.computeBoundingSphere();
  cLeafIm.computeBoundingSphere();
  group.add(cTrunkIm, cLeafIm);

  // 14. Instanced Palm Trees
  const palmPositions: { x: number; z: number; sc: number; yaw: number }[] = [];
  for (let z = -225; z <= 225; z += 26) {
    if (Math.abs(z - 120) < 14 || Math.abs(z) < 14 || Math.abs(z + 120) < 14) continue;
    palmPositions.push({ x: 230, z, sc: 0.92 + rand() * 0.3, yaw: rand() * Math.PI * 2 });
    palmPositions.push({ x: 102, z: z + 6, sc: 0.85 + rand() * 0.3, yaw: rand() * Math.PI * 2 });
    palmPositions.push({ x: -50, z, sc: 0.88 + rand() * 0.28, yaw: rand() * Math.PI * 2 });
    palmPositions.push({ x: -178, z: z + 8, sc: 0.88 + rand() * 0.28, yaw: rand() * Math.PI * 2 });
    palmPositions.push({ x: -275, z: z + 4, sc: 0.85 + rand() * 0.28, yaw: rand() * Math.PI * 2 });
  }
  [-86, -60, -34, -206, -180, -154].forEach((z) => {
    palmPositions.push({ x: -165, z, sc: 0.78 + rand() * 0.16, yaw: rand() * Math.PI * 2 });
  });
  [-82, -60, -38, 38, 60, 82].forEach((z) => {
    palmPositions.push({ x: 215, z, sc: 0.78 + rand() * 0.16, yaw: rand() * Math.PI * 2 });
  });
  for (let i = 0; i < 48; i++) {
    palmPositions.push({ x: 248 + rand() * 24, z: -245 + rand() * 490, sc: 0.8 + rand() * 0.36, yaw: rand() * Math.PI * 2 });
  }

  const barkMat = new THREE.MeshStandardMaterial({ map: textures.barkMap, color: 0x6b5852, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x244e34, roughness: 0.7, side: THREE.DoubleSide });
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.32, 11.5, 7);
  trunkGeo.translate(0, 5.75, 0);

  const fp: number[] = [];
  const fi: number[] = [];
  for (let f = 0; f < 9; f++) {
    const a = (f / 9) * Math.PI * 2;
    const len = f % 2 === 0 ? 3.55 : 2.95;
    const droop = f % 2 === 0 ? 1.05 : 0.5;
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca;
    const bIdx = fp.length / 3;
    for (let s = 0; s <= 4; s++) {
      const t = s / 4;
      const dist = t * len;
      const lift = Math.sin(t * Math.PI * 0.78) * 1.2 - t * t * droop * 2.0;
      const hw = 0.54 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85) + 0.06;
      fp.push(ca * dist - px * hw, lift, sa * dist - pz * hw);
      fp.push(ca * dist + px * hw, lift, sa * dist + pz * hw);
      if (s < 4) {
        const i0 = bIdx + s * 2;
        fi.push(i0, i0 + 2, i0 + 1, i0 + 1, i0 + 2, i0 + 3);
      }
    }
  }
  const crownGeo = new THREE.BufferGeometry();
  crownGeo.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
  crownGeo.setIndex(fi);
  crownGeo.computeVertexNormals();

  const trunkIm = new THREE.InstancedMesh(trunkGeo, barkMat, palmPositions.length);
  const crownIm = new THREE.InstancedMesh(crownGeo, frondMat, palmPositions.length);
  palmPositions.forEach((p, idx) => {
    const py = getGroundHeight(p.x, p.z);
    dummy.position.set(p.x, py, p.z);
    dummy.rotation.set((rand() - 0.5) * 0.08, p.yaw, (rand() - 0.5) * 0.08);
    dummy.scale.set(p.sc, p.sc, p.sc);
    dummy.updateMatrix();
    trunkIm.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, py + 11.4 * p.sc, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(p.sc, p.sc, p.sc);
    dummy.updateMatrix();
    crownIm.setMatrixAt(idx, dummy.matrix);
  });
  trunkIm.instanceMatrix.needsUpdate = true;
  crownIm.instanceMatrix.needsUpdate = true;
  trunkIm.computeBoundingSphere();
  crownIm.computeBoundingSphere();
  group.add(trunkIm, crownIm);

  // 15. Dusk Streetlamps + Projected Warm Golden Asphalt Light Pools
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x1a1924, roughness: 0.36, metalness: 0.82 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffeacc,
    emissive: 0xffc66e,
    emissiveIntensity: 2.8,
    roughness: 0.15,
  });
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lampPoolMap,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const poolGeo = new THREE.PlaneGeometry(18.5, 18.5);
  poolGeo.rotateX(-Math.PI / 2);

  const lampPos: { x: number; z: number; yaw: number }[] = [];
  for (let z = -215; z <= 215; z += 36) {
    lampPos.push({ x: 204, z, yaw: Math.PI / 2 });
    lampPos.push({ x: 126, z, yaw: -Math.PI / 2 });
    lampPos.push({ x: -76, z, yaw: Math.PI / 2 });
    lampPos.push({ x: -176, z, yaw: -Math.PI / 2 });
    lampPos.push({ x: -154, z, yaw: Math.PI / 2 });
    lampPos.push({ x: -254, z, yaw: Math.PI / 2 });
  }
  const lPoleGeo = new THREE.CylinderGeometry(0.09, 0.14, 7.2, 7);
  lPoleGeo.translate(0, 3.6, 0);
  const lBulbGeo = new THREE.BoxGeometry(0.68, 0.18, 1.5);
  lBulbGeo.translate(0, 7.15, 0.95);
  const lpIm = new THREE.InstancedMesh(lPoleGeo, lampPoleMat, lampPos.length);
  const lbIm = new THREE.InstancedMesh(lBulbGeo, lampBulbMat, lampPos.length);
  const poolIm = new THREE.InstancedMesh(poolGeo, lampPoolMat, lampPos.length);

  lampPos.forEach((lp, i) => {
    dummy.position.set(lp.x, 0.95, lp.z);
    dummy.rotation.set(0, lp.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lpIm.setMatrixAt(i, dummy.matrix);
    lbIm.setMatrixAt(i, dummy.matrix);

    const px = lp.x + Math.sin(lp.yaw) * 4.2;
    const pz = lp.z + Math.cos(lp.yaw) * 4.2;
    dummy.position.set(px, 0.988, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poolIm.setMatrixAt(i, dummy.matrix);
  });
  lpIm.instanceMatrix.needsUpdate = true;
  lbIm.instanceMatrix.needsUpdate = true;
  poolIm.instanceMatrix.needsUpdate = true;
  lpIm.computeBoundingSphere();
  lbIm.computeBoundingSphere();
  poolIm.computeBoundingSphere();
  group.add(lpIm, lbIm, poolIm);

  // 16. Seawall Glowing Bollards along both bayfronts
  const bollardGeo = new THREE.CylinderGeometry(0.16, 0.2, 1.0, 8);
  bollardGeo.translate(0, 0.5, 0);
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xffb866,
    emissiveIntensity: 1.8,
  });
  const bollardCoords: [number, number][] = [];
  for (let z = -250; z <= 250; z += 22) {
    if (Math.abs(z) < 26 || Math.abs(z - 120) < 16 || Math.abs(z + 120) < 16) continue;
    bollardCoords.push([-42.5, z]);
    bollardCoords.push([92.5, z]);
  }
  const bolIm = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardCoords.length);
  bollardCoords.forEach(([bx, bz], idx) => {
    dummy.position.set(bx, 0.92, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bolIm.setMatrixAt(idx, dummy.matrix);
  });
  bolIm.instanceMatrix.needsUpdate = true;
  bolIm.computeBoundingSphere();
  group.add(bolIm);

  return {
    group,
    obstacles,
    update: (time: number, sunDir: THREE.Vector3) => {
      sky.uniforms.uTime.value = time;
      sky.uniforms.uSunDir.value.copy(sunDir);
      ocean.uniforms.uTime.value = time;
      ocean.uniforms.uSunDir.value.copy(sunDir);
      monorail.updateTrain(time);
    },
    setLampGlow: (intensity: number) => {
      lampBulbMat.emissiveIntensity = intensity;
      lampPoolMat.opacity = Math.min(0.68, Math.max(0.28, intensity * 0.2));
    },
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
