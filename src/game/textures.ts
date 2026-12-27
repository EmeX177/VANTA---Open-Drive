import * as THREE from 'three';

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

export interface ProceduralTextures {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughnessMap: THREE.CanvasTexture;
  asphaltBumpMap: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  sidewalkBumpMap: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  sandMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  lampPoolMap: THREE.CanvasTexture;
  glassTowerMap: THREE.CanvasTexture;
  balconyTowerMap: THREE.CanvasTexture;
  distantSkylineMap: THREE.CanvasTexture;
  artDecoWindowMap: THREE.CanvasTexture;
  midRiseMap: THREE.CanvasTexture;
  shopFrontMap: THREE.CanvasTexture;
  crosswalkMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  makeSignTexture: (title: string, subtitle: string, bgHex: string, accentHex: string) => THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const rand = mulberry32(202699);
  const createdSigns: THREE.CanvasTexture[] = [];

  // 1. Photorealistic Damp Dusk Boulevard Asphalt (deep charcoal-slate, aggregate, crisp lane paint)
  const aCanvas = document.createElement('canvas');
  aCanvas.width = 512;
  aCanvas.height = 512;
  const aCtx = aCanvas.getContext('2d')!;
  aCtx.fillStyle = '#181a22';
  aCtx.fillRect(0, 0, 512, 512);

  // Realistic subtle oil/tire wear bands in each lane
  [78, 186, 326, 434].forEach((cx) => {
    const g = aCtx.createLinearGradient(cx - 46, 0, cx + 46, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, 'rgba(8,9,14,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(cx - 46, 0, 92, 512);
  });

  // Fine mineral asphalt aggregate
  for (let i = 0; i < 28000; i++) {
    const v = 19 + Math.floor(rand() * 26);
    aCtx.fillStyle = `rgb(${v},${v + 1},${v + 5})`;
    aCtx.fillRect(rand() * 512, rand() * 512, 1.5, 1.5);
  }
  // Subtle micro-cracks & tar seams
  aCtx.strokeStyle = 'rgba(10, 11, 16, 0.45)';
  aCtx.lineWidth = 1.2;
  for (let c = 0; c < 6; c++) {
    aCtx.beginPath();
    let cx = rand() * 512;
    let cy = rand() * 512;
    aCtx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (rand() - 0.5) * 38;
      cy += rand() * 34;
      aCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
  }

  // Subtle gutter shading at curbs
  const gLeft = aCtx.createLinearGradient(0, 0, 26, 0);
  gLeft.addColorStop(0, 'rgba(5,5,8,0.65)');
  gLeft.addColorStop(1, 'rgba(5,5,8,0)');
  aCtx.fillStyle = gLeft;
  aCtx.fillRect(0, 0, 26, 512);
  const gRight = aCtx.createLinearGradient(512, 0, 486, 0);
  gRight.addColorStop(0, 'rgba(5,5,8,0.65)');
  gRight.addColorStop(1, 'rgba(5,5,8,0)');
  aCtx.fillStyle = gRight;
  aCtx.fillRect(486, 0, 26, 512);

  // Crisp reflective thermoplastic lane lines
  aCtx.fillStyle = 'rgba(226, 230, 238, 0.85)';
  aCtx.fillRect(16, 0, 6, 512);
  aCtx.fillRect(490, 0, 6, 512);
  aCtx.fillStyle = 'rgba(226, 230, 238, 0.68)';
  for (let y = 20; y < 512; y += 128) {
    aCtx.fillRect(132, y, 5, 56);
    aCtx.fillRect(375, y, 5, 56);
  }
  // Double amber-gold median lines
  aCtx.fillStyle = 'rgba(228, 178, 56, 0.92)';
  aCtx.fillRect(247, 0, 5.5, 512);
  aCtx.fillRect(259.5, 0, 5.5, 512);

  const asphaltMap = new THREE.CanvasTexture(aCanvas);
  asphaltMap.wrapS = THREE.ClampToEdgeWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.anisotropy = maxAnisotropy;

  // 2. Damp twilight roughness map (glossy puddles + tire tracks catch sky/neon reflections!)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#9a9a9a';
  rCtx.fillRect(0, 0, 512, 512);
  // Subtle damp patches (darker = glossier reflection!)
  for (let p = 0; p < 22; p++) {
    const px = rand() * 512;
    const py = rand() * 512;
    const rad = 28 + rand() * 72;
    const pg = rCtx.createRadialGradient(px, py, 4, px, py, rad);
    pg.addColorStop(0, 'rgba(32, 32, 32, 0.72)');
    pg.addColorStop(0.55, 'rgba(72, 72, 72, 0.35)');
    pg.addColorStop(1, 'rgba(154, 154, 154, 0)');
    rCtx.fillStyle = pg;
    rCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 12000; i++) {
    const v = 100 + Math.floor(rand() * 110);
    rCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    rCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const asphaltRoughnessMap = new THREE.CanvasTexture(rCanvas);
  asphaltRoughnessMap.wrapS = THREE.RepeatWrapping;
  asphaltRoughnessMap.wrapT = THREE.RepeatWrapping;
  asphaltRoughnessMap.colorSpace = THREE.NoColorSpace;

  // 3. Fine asphalt aggregate bump map for grazing sunset highlights
  const abCanvas = document.createElement('canvas');
  abCanvas.width = 256;
  abCanvas.height = 256;
  const abCtx = abCanvas.getContext('2d')!;
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 14000; i++) {
    const v = 60 + Math.floor(rand() * 140);
    abCtx.fillStyle = `rgb(${v},${v},${v})`;
    abCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const asphaltBumpMap = new THREE.CanvasTexture(abCanvas);
  asphaltBumpMap.wrapS = THREE.RepeatWrapping;
  asphaltBumpMap.wrapT = THREE.RepeatWrapping;
  asphaltBumpMap.repeat.set(4, 18);
  asphaltBumpMap.colorSpace = THREE.NoColorSpace;

  // 4. Architectural Granite/Travertine Urban Sidewalk Pavers + Bump Map
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 512;
  swCanvas.height = 512;
  const swCtx = swCanvas.getContext('2d')!;
  swCtx.fillStyle = '#36323e';
  swCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    const rowOff = (y / 64) % 2 === 0 ? 0 : 32;
    for (let x = -32; x < 544; x += 64) {
      const shade = 48 + Math.floor(rand() * 18);
      swCtx.fillStyle = `rgb(${shade + 2},${shade},${shade + 8})`;
      swCtx.fillRect(x + rowOff + 2, y + 2, 60, 60);
      // Slight bevel edge
      swCtx.fillStyle = 'rgba(255,245,238,0.05)';
      swCtx.fillRect(x + rowOff + 2, y + 2, 60, 2);
      swCtx.fillRect(x + rowOff + 2, y + 2, 2, 60);
    }
  }
  for (let i = 0; i < 9000; i++) {
    const v = 35 + Math.floor(rand() * 42);
    swCtx.fillStyle = `rgba(${v},${v},${v + 6},0.28)`;
    swCtx.fillRect(rand() * 512, rand() * 512, 2, 2);
  }
  const sidewalkMap = new THREE.CanvasTexture(swCanvas);
  sidewalkMap.wrapS = THREE.RepeatWrapping;
  sidewalkMap.wrapT = THREE.RepeatWrapping;
  sidewalkMap.colorSpace = THREE.SRGBColorSpace;
  sidewalkMap.anisotropy = maxAnisotropy;

  const sbCanvas = document.createElement('canvas');
  sbCanvas.width = 256;
  sbCanvas.height = 256;
  const sbCtx = sbCanvas.getContext('2d')!;
  sbCtx.fillStyle = '#b0b0b0';
  sbCtx.fillRect(0, 0, 256, 256);
  sbCtx.fillStyle = '#303030';
  for (let p = 0; p < 256; p += 32) {
    sbCtx.fillRect(0, p, 256, 2);
    sbCtx.fillRect(p, 0, 2, 256);
  }
  const sidewalkBumpMap = new THREE.CanvasTexture(sbCanvas);
  sidewalkBumpMap.wrapS = THREE.RepeatWrapping;
  sidewalkBumpMap.wrapT = THREE.RepeatWrapping;
  sidewalkBumpMap.colorSpace = THREE.NoColorSpace;

  // 5. Lush Tropical Park Lawn Texture
  const grCanvas = document.createElement('canvas');
  grCanvas.width = 256;
  grCanvas.height = 256;
  const grCtx = grCanvas.getContext('2d')!;
  grCtx.fillStyle = '#23412b';
  grCtx.fillRect(0, 0, 256, 256);
  for (let s = 0; s < 256; s += 32) {
    grCtx.fillStyle = s % 64 === 0 ? 'rgba(54, 96, 62, 0.28)' : 'rgba(18, 36, 22, 0.22)';
    grCtx.fillRect(s, 0, 16, 256);
  }
  for (let i = 0; i < 8000; i++) {
    grCtx.fillStyle = rand() > 0.5 ? 'rgba(66, 114, 70, 0.35)' : 'rgba(18, 38, 22, 0.42)';
    grCtx.fillRect(rand() * 256, rand() * 256, 2, 3);
  }
  const grassMap = new THREE.CanvasTexture(grCanvas);
  grassMap.wrapS = THREE.RepeatWrapping;
  grassMap.wrapT = THREE.RepeatWrapping;
  grassMap.repeat.set(6, 6);
  grassMap.colorSpace = THREE.SRGBColorSpace;
  grassMap.anisotropy = maxAnisotropy;

  // 6. Twilight Coastal Beach Sand
  const saCanvas = document.createElement('canvas');
  saCanvas.width = 256;
  saCanvas.height = 256;
  const saCtx = saCanvas.getContext('2d')!;
  saCtx.fillStyle = '#a99180';
  saCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8500; i++) {
    saCtx.fillStyle = rand() > 0.5 ? 'rgba(236,208,190,0.32)' : 'rgba(108,86,74,0.32)';
    saCtx.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  const sandMap = new THREE.CanvasTexture(saCanvas);
  sandMap.wrapS = THREE.RepeatWrapping;
  sandMap.wrapT = THREE.RepeatWrapping;
  sandMap.repeat.set(16, 16);
  sandMap.colorSpace = THREE.SRGBColorSpace;

  // 7. Soft radial contact shadow under vehicles
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 256;
  sCanvas.height = 256;
  const sCtx = sCanvas.getContext('2d')!;
  const sg = sCtx.createRadialGradient(128, 128, 14, 128, 128, 122);
  sg.addColorStop(0, 'rgba(5, 6, 9, 0.86)');
  sg.addColorStop(0.55, 'rgba(5, 6, 9, 0.54)');
  sg.addColorStop(0.84, 'rgba(5, 6, 9, 0.16)');
  sg.addColorStop(1, 'rgba(5, 6, 9, 0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(sCanvas);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;

  // 8. Warm Golden Streetlamp Asphalt Pool
  const lpCanvas = document.createElement('canvas');
  lpCanvas.width = 256;
  lpCanvas.height = 256;
  const lpCtx = lpCanvas.getContext('2d')!;
  const lg = lpCtx.createRadialGradient(128, 128, 4, 128, 128, 124);
  lg.addColorStop(0, 'rgba(255, 218, 162, 0.52)');
  lg.addColorStop(0.32, 'rgba(255, 188, 124, 0.25)');
  lg.addColorStop(0.68, 'rgba(186, 134, 186, 0.06)');
  lg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  lpCtx.fillStyle = lg;
  lpCtx.fillRect(0, 0, 256, 256);
  const lampPoolMap = new THREE.CanvasTexture(lpCanvas);
  lampPoolMap.colorSpace = THREE.SRGBColorSpace;

  // 9. High-Res Architectural Glass Curtain-Wall Tower (512x1024 — realistic dark glass + warm suites!)
  const gtCanvas = document.createElement('canvas');
  gtCanvas.width = 512;
  gtCanvas.height = 1024;
  const gtCtx = gtCanvas.getContext('2d')!;
  const gg = gtCtx.createLinearGradient(0, 0, 0, 1024);
  gg.addColorStop(0, '#1e1b2f');
  gg.addColorStop(0.45, '#151424');
  gg.addColorStop(1, '#0d0c18');
  gtCtx.fillStyle = gg;
  gtCtx.fillRect(0, 0, 512, 1024);

  for (let y = 0; y < 1024; y += 34) {
    // Structural spandrel beam band
    gtCtx.fillStyle = 'rgba(18, 16, 28, 0.94)';
    gtCtx.fillRect(0, y, 512, 10);
    gtCtx.fillStyle = 'rgba(142, 132, 174, 0.24)';
    gtCtx.fillRect(0, y + 10, 512, 2);

    const floorOccupancy = 0.16 + rand() * 0.42;
    for (let x = 0; x < 512; x += 32) {
      const lit = rand() < floorOccupancy;
      if (lit) {
        const tone = rand();
        const wg = gtCtx.createLinearGradient(x + 2, y + 12, x + 2, y + 32);
        if (tone < 0.56) {
          wg.addColorStop(0, '#ffdfb0');
          wg.addColorStop(1, '#cf934e');
        } else if (tone < 0.84) {
          wg.addColorStop(0, '#fff7e8');
          wg.addColorStop(1, '#c8b8a4');
        } else if (tone < 0.95) {
          wg.addColorStop(0, '#b5e8ff');
          wg.addColorStop(1, '#4c8fb0');
        } else {
          wg.addColorStop(0, '#ffbad4');
          wg.addColorStop(1, '#995272');
        }
        gtCtx.fillStyle = wg;
        gtCtx.fillRect(x + 2, y + 12, 28, 20);
        // Subtle interior ceiling blind / mullion divider
        gtCtx.fillStyle = 'rgba(15, 13, 24, 0.25)';
        gtCtx.fillRect(x + 15, y + 12, 2, 20);
      } else {
        // Dark reflective sky-tinted glass pane
        const r = 28 + Math.floor(rand() * 20);
        const g = 24 + Math.floor(rand() * 18);
        const b = 46 + Math.floor(rand() * 28);
        gtCtx.fillStyle = `rgb(${r},${g},${b})`;
        gtCtx.fillRect(x + 2, y + 12, 28, 20);
        // Subtle diagonal twilight reflection streak
        if (rand() > 0.7) {
          gtCtx.fillStyle = 'rgba(182, 146, 202, 0.14)';
          gtCtx.fillRect(x + 4, y + 13, 10, 18);
        }
      }
    }
  }
  const glassTowerMap = new THREE.CanvasTexture(gtCanvas);
  glassTowerMap.wrapS = THREE.RepeatWrapping;
  glassTowerMap.wrapT = THREE.RepeatWrapping;
  glassTowerMap.colorSpace = THREE.SRGBColorSpace;
  glassTowerMap.anisotropy = maxAnisotropy;

  // 10. High-Res Horizontal Balcony Residential Tower (Brickell style!)
  const btCanvas = document.createElement('canvas');
  btCanvas.width = 512;
  btCanvas.height = 1024;
  const btCtx = btCanvas.getContext('2d')!;
  btCtx.fillStyle = '#151220';
  btCtx.fillRect(0, 0, 512, 1024);
  for (let y = 0; y < 1024; y += 28) {
    // Crisp sunlit lavender-concrete balcony edge
    btCtx.fillStyle = 'rgba(158, 142, 174, 0.56)';
    btCtx.fillRect(0, y, 512, 4);
    // Frosted glass railing strip
    btCtx.fillStyle = 'rgba(58, 52, 82, 0.72)';
    btCtx.fillRect(0, y + 4, 512, 6);
    // Recessed sliding glass doors & warm apartments
    for (let x = 0; x < 512; x += 64) {
      const lit = rand();
      if (lit > 0.68) {
        btCtx.fillStyle = 'rgba(255, 206, 132, 0.9)';
        btCtx.fillRect(x + 6, y + 11, 52, 14);
      } else if (lit > 0.54) {
        btCtx.fillStyle = 'rgba(255, 240, 218, 0.8)';
        btCtx.fillRect(x + 6, y + 11, 52, 14);
      } else {
        btCtx.fillStyle = 'rgba(24, 20, 38, 0.94)';
        btCtx.fillRect(x + 6, y + 11, 52, 14);
      }
      // Subtle balcony divider wall
      btCtx.fillStyle = 'rgba(122, 108, 136, 0.45)';
      btCtx.fillRect(x, y + 4, 4, 24);
    }
  }
  const balconyTowerMap = new THREE.CanvasTexture(btCanvas);
  balconyTowerMap.wrapS = THREE.RepeatWrapping;
  balconyTowerMap.wrapT = THREE.RepeatWrapping;
  balconyTowerMap.colorSpace = THREE.SRGBColorSpace;
  balconyTowerMap.anisotropy = maxAnisotropy;

  // 11. Smooth Atmospheric Distant Skyline Texture (FIXES TV-static checkerboard noise!)
  const dsCanvas = document.createElement('canvas');
  dsCanvas.width = 256;
  dsCanvas.height = 512;
  const dsCtx = dsCanvas.getContext('2d')!;
  const dsg = dsCtx.createLinearGradient(0, 0, 0, 512);
  dsg.addColorStop(0, '#3a2d4f');
  dsg.addColorStop(0.65, '#2b223d');
  dsg.addColorStop(1, '#201930');
  dsCtx.fillStyle = dsg;
  dsCtx.fillRect(0, 0, 256, 512);
  // Subtle horizontal floor bands (soft low-contrast)
  for (let y = 16; y < 500; y += 22) {
    dsCtx.fillStyle = 'rgba(84, 68, 112, 0.22)';
    dsCtx.fillRect(0, y, 256, 2);
    // Sparse tiny warm distant window dots (never noisy checkerboard!)
    for (let x = 10; x < 246; x += 26) {
      if (rand() < 0.22) {
        dsCtx.fillStyle = rand() > 0.3 ? 'rgba(255, 224, 178, 0.55)' : 'rgba(175, 222, 255, 0.4)';
        dsCtx.fillRect(x, y + 5, 10, 4);
      }
    }
  }
  const distantSkylineMap = new THREE.CanvasTexture(dsCanvas);
  distantSkylineMap.wrapS = THREE.RepeatWrapping;
  distantSkylineMap.wrapT = THREE.RepeatWrapping;
  distantSkylineMap.colorSpace = THREE.SRGBColorSpace;

  // 12. Mid-Rise Contemporary Residential / Office Facade (fills perimeters & secondary blocks!)
  const mrCanvas = document.createElement('canvas');
  mrCanvas.width = 256;
  mrCanvas.height = 256;
  const mrCtx = mrCanvas.getContext('2d')!;
  mrCtx.fillStyle = '#332c3d';
  mrCtx.fillRect(0, 0, 256, 256);
  for (let y = 12; y < 252; y += 36) {
    mrCtx.fillStyle = 'rgba(90, 80, 108, 0.42)';
    mrCtx.fillRect(0, y - 4, 256, 4);
    for (let x = 12; x < 244; x += 48) {
      const lit = rand();
      mrCtx.fillStyle =
        lit > 0.58 ? '#ffd394' : lit > 0.44 ? '#e8ecf5' : '#1e1b2c';
      mrCtx.fillRect(x, y + 2, 34, 22);
    }
  }
  const midRiseMap = new THREE.CanvasTexture(mrCanvas);
  midRiseMap.wrapS = THREE.RepeatWrapping;
  midRiseMap.wrapT = THREE.RepeatWrapping;
  midRiseMap.colorSpace = THREE.SRGBColorSpace;
  midRiseMap.anisotropy = maxAnisotropy;

  // 13. Art-Deco Hotel Windows
  const adCanvas = document.createElement('canvas');
  adCanvas.width = 256;
  adCanvas.height = 256;
  const adCtx = adCanvas.getContext('2d')!;
  adCtx.fillStyle = '#3e324a';
  adCtx.fillRect(0, 0, 256, 256);
  for (let y = 18; y < 248; y += 44) {
    for (let x = 16; x < 248; x += 48) {
      adCtx.fillStyle = rand() > 0.34 ? '#ffd08e' : '#262b40';
      adCtx.fillRect(x, y, 30, 28);
      adCtx.strokeStyle = 'rgba(255, 206, 228, 0.48)';
      adCtx.lineWidth = 2;
      adCtx.strokeRect(x - 2, y - 2, 34, 32);
    }
  }
  const artDecoWindowMap = new THREE.CanvasTexture(adCanvas);
  artDecoWindowMap.wrapS = THREE.RepeatWrapping;
  artDecoWindowMap.wrapT = THREE.RepeatWrapping;
  artDecoWindowMap.colorSpace = THREE.SRGBColorSpace;

  // 14. Ground-floor illuminated luxury storefront windows
  const sfCanvas = document.createElement('canvas');
  sfCanvas.width = 512;
  sfCanvas.height = 192;
  const sfCtx = sfCanvas.getContext('2d')!;
  sfCtx.fillStyle = '#12111a';
  sfCtx.fillRect(0, 0, 512, 192);
  for (let i = 0; i < 4; i++) {
    const x = 14 + i * 124;
    const wg = sfCtx.createLinearGradient(x, 16, x, 174);
    wg.addColorStop(0, '#fff0d2');
    wg.addColorStop(0.55, '#cf9452');
    wg.addColorStop(1, '#322620');
    sfCtx.fillStyle = wg;
    sfCtx.fillRect(x, 20, 108, 152);
    // Display silhouette shelving inside
    sfCtx.fillStyle = 'rgba(18, 14, 20, 0.38)';
    sfCtx.fillRect(x + 12, 118, 84, 54);
    sfCtx.fillRect(x + 28, 70, 52, 8);
  }
  const shopFrontMap = new THREE.CanvasTexture(sfCanvas);
  shopFrontMap.colorSpace = THREE.SRGBColorSpace;
  shopFrontMap.anisotropy = maxAnisotropy;

  // 15. Crisp Zebra Crosswalk
  const cwCanvas = document.createElement('canvas');
  cwCanvas.width = 256;
  cwCanvas.height = 64;
  const cwCtx = cwCanvas.getContext('2d')!;
  cwCtx.clearRect(0, 0, 256, 64);
  cwCtx.fillStyle = 'rgba(235, 238, 244, 0.78)';
  for (let x = 10; x < 248; x += 28) {
    cwCtx.fillRect(x, 6, 16, 52);
  }
  const crosswalkMap = new THREE.CanvasTexture(cwCanvas);
  crosswalkMap.colorSpace = THREE.SRGBColorSpace;

  // 16. Palm Bark
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 128;
  bCanvas.height = 128;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#5c4b47';
  bCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 7) {
    bCtx.fillStyle = y % 14 === 0 ? 'rgba(34,26,24,0.62)' : 'rgba(128,104,96,0.28)';
    bCtx.fillRect(0, y, 128, 3);
  }
  const barkMap = new THREE.CanvasTexture(bCanvas);
  barkMap.wrapS = THREE.RepeatWrapping;
  barkMap.wrapT = THREE.RepeatWrapping;
  barkMap.colorSpace = THREE.SRGBColorSpace;

  const makeSignTexture = (
    title: string,
    subtitle: string,
    bgHex: string,
    accentHex: string,
  ): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 144;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 128);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 44px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(title, 256, 58);
    ctx.fillStyle = accentHex;
    ctx.font = '500 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(subtitle, 256, 102);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAnisotropy;
    createdSigns.push(tex);
    return tex;
  };

  return {
    asphaltMap,
    asphaltRoughnessMap,
    asphaltBumpMap,
    sidewalkMap,
    sidewalkBumpMap,
    grassMap,
    sandMap,
    contactShadowMap,
    lampPoolMap,
    glassTowerMap,
    balconyTowerMap,
    distantSkylineMap,
    artDecoWindowMap,
    midRiseMap,
    shopFrontMap,
    crosswalkMap,
    barkMap,
    makeSignTexture,
    dispose: () => {
      asphaltMap.dispose();
      asphaltRoughnessMap.dispose();
      asphaltBumpMap.dispose();
      sidewalkMap.dispose();
      sidewalkBumpMap.dispose();
      grassMap.dispose();
      sandMap.dispose();
      contactShadowMap.dispose();
      lampPoolMap.dispose();
      glassTowerMap.dispose();
      balconyTowerMap.dispose();
      distantSkylineMap.dispose();
      artDecoWindowMap.dispose();
      midRiseMap.dispose();
      shopFrontMap.dispose();
      crosswalkMap.dispose();
      barkMap.dispose();
      createdSigns.forEach((t) => t.dispose());
    },
  };
}
