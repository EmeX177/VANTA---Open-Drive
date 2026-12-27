import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EngineAudio } from './audio';
import { buildLuxuryCar, type BuiltCar } from './buildCar';
import { buildCoastalCity, type BuiltWorld } from './buildWorld';
import { CAR_SPECS } from './carsData';
import { createNpcManager, type NpcManager } from './npcs';
import { createProceduralTextures, type ProceduralTextures } from './textures';
import type { CameraMode, CarId, ControlInput, HudTelemetry, ShopPOI } from './types';
import {
  CITY_ROADS,
  SHOP_POIS,
  getGroundHeight,
  getGroundNormal,
  getNearbyShop,
  getRoadSpawn,
  getShowcaseSpot,
  getSurfaceType,
  getZoneName,
  isDrivableLand,
} from './worldData';

const _vFwd = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vNormal = new THREE.Vector3();
const _vSmoothedNormal = new THREE.Vector3(0, 1, 0);
const _vTargetCamPos = new THREE.Vector3();
const _vTargetLook = new THREE.Vector3();
const _vCurrentCamPos = new THREE.Vector3();
const _vCurrentLook = new THREE.Vector3();
const _vHoodPos = new THREE.Vector3();
const _vHoodLook = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _mBasis = new THREE.Matrix4();
const _qTarget = new THREE.Quaternion();
const _qCurrent = new THREE.Quaternion();
// Iconic Miami dusk western glow direction matching the attached violet-magenta skyline photo
const _sunDir = new THREE.Vector3(-0.68, 0.16, -0.72).normalize();

export interface VantaEngineCallbacks {
  onProgress: (progress: number, label: string) => void;
  onReady: () => void;
  onTelemetry: (telemetry: HudTelemetry) => void;
  onPauseToggle: () => void;
  onCameraChange: (mode: CameraMode) => void;
  onMapToggle: () => void;
  onShopInteract: (shop: ShopPOI) => void;
    onGamepadStart: () => void;
onError: (message: string) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class VantaEngine {
  private container: HTMLElement;
  private callbacks: VantaEngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private textures!: ProceduralTextures;
  private world!: BuiltWorld;
  private npcs!: NpcManager;
  private car!: BuiltCar;
  private audio = new EngineAudio();

  private isSoftwareGl = false;
  private disposed = false;
  private frameId = 0;
  private lastTime = 0;
  private elapsedTime = 0;
  private telemetryTimer = 0;
  private contextLost = false;

  private mode: 'showcase' | 'driving' | 'paused' = 'showcase';
  private carId: CarId = 'scarlet';
  private cameraMode: CameraMode = 'exterior';
  private headlightsOn = true;

  private pos = new THREE.Vector3();
  private yaw = 0;
  private vx = 0;
  private vz = 0;
  private wheelSpin = 0;
  private visualSteer = 0;
  private bodyPitch = 0;
  private bodyRoll = 0;
  private prevSpeed = 0;
  private distanceMeters = 0;
  private showcaseAngle = 0.65;
  private currentFov = 54;
  private currentGear = 1;
  private lastShiftTime = 0;
  private carYawOffset = 0;
  private camOrbitYaw = 0;
  private camOrbitPitch = 0.24;
  private camZoomOffset = 0;
  private camDragActive = false;
  private camPointerId: number | null = null;
  private camLastX = 0;
  private camLastY = 0;
  private camIdleTimer = 0;
  private nearbyShop: ShopPOI | null = null;
  private fuel = 100;
  private refuelFlashTimer = 0;

    private gamepadButtons = new Set<number>();
private keys = new Set<string>();
  private touchInput: ControlInput = { throttle: 0, brake: 0, steer: 0 };

  constructor(container: HTMLElement, callbacks: VantaEngineCallbacks, initialCar: CarId = 'scarlet') {
    this.container = container;
    this.callbacks = callbacks;
    this.carId = initialCar;
  }

  public init(): void {
    try {
      this.callbacks.onProgress(0.15, 'Inicializando motor gráfico');
      this.isSoftwareGl = detectSoftwareGl();

      const canvasCheck = document.createElement('canvas');
      const hasWebGl = !!(canvasCheck.getContext('webgl2') || canvasCheck.getContext('webgl'));
      if (!hasWebGl) {
        throw new Error(
          'Tu navegador o dispositivo no tiene WebGL disponible. Activa la aceleración por hardware o prueba en otro navegador.',
        );
      }

      const renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      const compactDevice = window.matchMedia?.('(pointer: coarse)').matches === true; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : compactDevice ? 1.5 : 2));
      renderer.shadowMap.enabled = !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(
        this.container.clientWidth || window.innerWidth,
        this.container.clientHeight || window.innerHeight,
      );

      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.style.cursor = 'grab';
      this.container.innerHTML = '';
      this.container.appendChild(renderer.domElement);
      this.renderer = renderer;

      renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
      renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
      renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
      window.addEventListener('pointermove', this.handlePointerMove);
      window.addEventListener('pointerup', this.handlePointerUp);
      window.addEventListener('pointercancel', this.handlePointerUp);
      renderer.domElement.addEventListener('wheel', this.handleWheel, { passive: false });

      // Cohesive twilight atmosphere melting distant skyline into soft rose-violet haze
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x835785);
      scene.fog = new THREE.FogExp2(0x7c5382, 0.00128);
      this.scene = scene;

      const aspect =
        (this.container.clientWidth || window.innerWidth) /
        Math.max(1, this.container.clientHeight || window.innerHeight);
      this.camera = new THREE.PerspectiveCamera(52, aspect, 0.15, 2200);

      // Studio-grade environment reflection map so sculpted metallic paint & wet asphalt gleam!
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();

      // Miami dusk lavender/rose sky hemisphere + deep slate-violet ground bounce
      const hemi = new THREE.HemisphereLight(0xe4aae8, 0x262033, 0.96);
      scene.add(hemi);

      const sunLight = new THREE.DirectionalLight(0xffb6cc, 2.15);
      sunLight.position.copy(_sunDir).multiplyScalar(160);
      sunLight.castShadow = !this.isSoftwareGl;
      const shadowResolution = compactDevice ? 1536 : 3072; sunLight.shadow.mapSize.width = shadowResolution;
      sunLight.shadow.mapSize.height = shadowResolution;
      const d = 58;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.camera.near = 20;
      sunLight.shadow.camera.far = 320;
      sunLight.shadow.bias = -0.00045;
      sunLight.shadow.normalBias = 0.03;
      scene.add(sunLight);
      scene.add(sunLight.target);
      this.sunLight = sunLight;

      // Cool electric cyan/blue city rim light sculpting reflections across opposite flank
      const rim = new THREE.DirectionalLight(0x88d0ff, 0.98);
      rim.position.set(110, 48, 120);
      scene.add(rim);

      this.frameId = requestAnimationFrame(() => this.buildStageTextures());
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo inicializar el motor 3D en este dispositivo.';
      this.callbacks.onError(msg);
    }
  }

  private buildStageTextures(): void {
    if (this.disposed) return;
    try {
      this.callbacks.onProgress(0.4, 'Generando texturas de Bahía Vanta');
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.textures = createProceduralTextures(maxAniso);
      this.frameId = requestAnimationFrame(() => this.buildStageWorld());
    } catch (err) {
      this.callbacks.onError(
        err instanceof Error ? err.message : 'Error al generar las texturas.',
      );
    }
  }

  private buildStageWorld(): void {
    if (this.disposed) return;
    try {
      this.callbacks.onProgress(0.7, 'Construyendo rascacielos, monorraíl, tiendas y NPCs');
      this.world = buildCoastalCity(this.textures);
      this.scene.add(this.world.group);
      this.npcs = createNpcManager();
      this.scene.add(this.npcs.group);
      this.frameId = requestAnimationFrame(() => this.buildStageVehicle());
    } catch (err) {
      this.callbacks.onError(
        err instanceof Error ? err.message : 'Error al construir la ciudad en 3D.',
      );
    }
  }

  private buildStageVehicle(): void {
    if (this.disposed) return;
    try {
      this.callbacks.onProgress(0.92, 'Esculpiendo vehículos de lujo');
      this.placeCarModel(this.carId);
      this.resetToShowcaseSpot();
      this.snapCameraToShowcase();

      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }

      window.addEventListener('resize', this.handleResize);
      window.addEventListener('keydown', this.handleKeyDown);
      window.addEventListener('keyup', this.handleKeyUp);

      this.callbacks.onProgress(1, 'Listo');
      this.callbacks.onReady();

      this.lastTime = performance.now();
      this.scheduleNextFrame();
    } catch (err) {
      this.callbacks.onError(
        err instanceof Error ? err.message : 'Error al cargar el vehículo seleccionado.',
      );
    }
  }

  private placeCarModel(carId: CarId): void {
    if (this.car) {
      this.scene.remove(this.car.root);
      this.car.dispose();
    }
    this.carId = carId;
    const spec = CAR_SPECS[carId];
    this.car = buildLuxuryCar(spec, this.textures.contactShadowMap);
    this.scene.add(this.car.root);
    this.applyHeadlights();
    this.updateCarTransform(1);
  }

  public setCarPaint(hex: number): void {
    this.car?.setPaintColor(hex);
  }

  private applyHeadlights(): void {
    if (!this.car) return;
    const on = this.headlightsOn;
    this.car.headlightMat.emissiveIntensity = on ? 2.5 : 0.2;
    this.car.headlightBeams.forEach((b) => {
      b.visible = on;
    });
  }

  public setCar(carId: CarId): void {
    if (carId === this.carId || !this.textures) return;
    this.placeCarModel(carId);
    if (this.mode === 'driving') {
      this.emitTelemetry();
    }
  }

  public startDriving(): void {
    this.audio.unlock();
    const spawn = getRoadSpawn();
    this.pos.set(spawn.x, spawn.y, spawn.z);
    this.yaw = spawn.heading;
    this.vx = 0;
    this.vz = 0;
    this.prevSpeed = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.visualSteer = 0;
    this.currentGear = 1;
    this.distanceMeters = 0;
    this.fuel = 100;
    this.refuelFlashTimer = 0;
    this.mode = 'driving';
    this.updateCarTransform(1);
    this.snapCameraBehindCar();
    this.emitTelemetry();
  }

  public refuelFull(): void {
    this.fuel = 100;
    this.refuelFlashTimer = 2.6;
    this.emitTelemetry();
  }

  public rescueToNearestGasStation(): void {
    let best = SHOP_POIS.find((s) => s.category === 'gas')!;
    let bestDistSq = Infinity;
    for (const s of SHOP_POIS) {
      if (s.category !== 'gas') continue;
      const dSq = (s.x - this.pos.x) ** 2 + (s.z - this.pos.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = s;
      }
    }
    if (best) {
      this.teleportToShop(best.id);
      this.refuelFull();
    }
  }

  public resumeDriving(): void {
    this.audio.unlock();
    this.mode = 'driving';
    this.lastTime = performance.now();
  }

  public pauseDriving(): void {
    this.mode = 'paused';
    this.keys.clear();
    this.touchInput = { throttle: 0, brake: 0, steer: 0 };
    this.audio.update(CAR_SPECS[this.carId], 0, 0, 0, false);
  }

  public returnToStart(): void {
    this.mode = 'showcase';
    this.keys.clear();
    this.touchInput = { throttle: 0, brake: 0, steer: 0 };
    this.vx = 0;
    this.vz = 0;
    this.resetToShowcaseSpot();
    this.snapCameraToShowcase();
    this.audio.update(CAR_SPECS[this.carId], 0, 0, 0, false);
  }

  public teleportToShop(shopId: string): void {
    const shop = SHOP_POIS.find((s) => s.id === shopId);
    if (!shop) return;
    this.pos.set(shop.spawnX, getGroundHeight(shop.spawnX, shop.spawnZ) + 0.04, shop.spawnZ);
    this.yaw = shop.spawnYaw;
    this.vx = 0;
    this.vz = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.updateCarTransform(1);
    this.snapCameraBehindCar();
    this.emitTelemetry();
  }

  public resetToRoad(): void {
    // Snap smoothly to nearest road avenue centerline
    let bestX = 215;
    let bestZ = 36;
    let bestDistSq = Infinity;
    let bestYaw = Math.PI;
    for (const r of CITY_ROADS) {
      const isNS = Math.abs(r.x1 - r.x2) < 0.1;
      const cx = isNS ? r.x1 : Math.max(Math.min(r.x1, r.x2), Math.min(Math.max(r.x1, r.x2), this.pos.x));
      const cz = isNS ? Math.max(Math.min(r.z1, r.z2), Math.min(Math.max(r.z1, r.z2), this.pos.z)) : r.z1;
      const dSq = (cx - this.pos.x) ** 2 + (cz - this.pos.z) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestX = cx;
        bestZ = cz;
        bestYaw = isNS ? Math.PI : Math.PI / 2;
      }
    }
    this.pos.set(bestX, getGroundHeight(bestX, bestZ) + 0.04, bestZ);
    this.yaw = bestYaw;
    this.vx = 0;
    this.vz = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.updateCarTransform(1);
    this.snapCameraBehindCar();
    this.emitTelemetry();
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'exterior' ? 'hood' : 'exterior';
    this.callbacks.onCameraChange(this.cameraMode);
    if (this.mode === 'driving') {
      if (this.cameraMode === 'exterior') this.snapCameraBehindCar();
      this.emitTelemetry();
    }
    return this.cameraMode;
  }

  public toggleHeadlights(): boolean {
    this.headlightsOn = !this.headlightsOn;
    this.applyHeadlights();
    this.emitTelemetry();
    return this.headlightsOn;
  }

  public setMuted(muted: boolean): void {
    this.audio.unlock();
    this.audio.setMuted(muted);
  }

  public setTouchControl(partial: Partial<ControlInput>): void {
    if (partial.throttle !== undefined) this.touchInput.throttle = partial.throttle;
    if (partial.brake !== undefined) this.touchInput.brake = partial.brake;
    if (partial.steer !== undefined) this.touchInput.steer = partial.steer;
    if (this.mode === 'driving' && (partial.throttle || partial.brake || partial.steer)) {
      this.audio.unlock();
    }
  }

  private resetToShowcaseSpot(): void {
    const spot = getShowcaseSpot();
    this.pos.set(spot.x, spot.y + 0.04, spot.z);
    this.yaw = spot.heading;
    _vSmoothedNormal.set(0, 1, 0);
    this.updateCarTransform(1);
  }

  private snapCameraToShowcase(): void {
    const dist = 6.75;
    const height = 1.65;
    _vCurrentCamPos.set(
      this.pos.x + Math.sin(this.yaw + this.showcaseAngle) * dist,
      this.pos.y + height,
      this.pos.z + Math.cos(this.yaw + this.showcaseAngle) * dist,
    );
    _vCurrentLook.set(this.pos.x, this.pos.y + 0.58, this.pos.z);
    this.camera.position.copy(_vCurrentCamPos);
    this.camera.lookAt(_vCurrentLook);
    this.camera.fov = 42;
    this.camera.updateProjectionMatrix();
  }

  private snapCameraBehindCar(): void {
    _vFwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    _vCurrentCamPos.copy(this.pos).addScaledVector(_vFwd, -7.8).addScaledVector(_vUp, 2.8);
    _vCurrentLook.copy(this.pos).addScaledVector(_vFwd, 4.5).addScaledVector(_vUp, 1.05);
    this.camera.position.copy(_vCurrentCamPos);
    this.camera.lookAt(_vCurrentLook);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onError('Se perdió el contexto gráfico 3D. Pulsa «Reintentar» para restaurar la vista.');
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  };

  private handleResize = (): void => {
    if (!this.renderer || !this.camera || this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    if (e.repeat) return;

    if (code === 'Escape') {
      if (this.mode === 'driving' || this.mode === 'paused') {
        this.callbacks.onPauseToggle();
      }
      return;
    }
    if (code === 'KeyM' && (this.mode === 'driving' || this.mode === 'paused')) {
      this.callbacks.onMapToggle();
      return;
    }
    if (code === 'KeyE' && this.mode === 'driving' && this.nearbyShop) {
      this.callbacks.onShopInteract(this.nearbyShop);
      return;
    }
    if (code === 'KeyC' && this.mode === 'driving') {
      this.toggleCameraMode();
      return;
    }
    if (code === 'KeyR' && this.mode === 'driving') {
      this.resetToRoad();
      return;
    }
    if (code === 'KeyL' && (this.mode === 'driving' || this.mode === 'showcase')) {
      this.toggleHeadlights();
      return;
    }

    if (this.mode === 'driving') this.audio.unlock();
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.mode === 'paused') return;
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    if (this.camPointerId !== null) return;
    this.camPointerId = e.pointerId;
    this.camDragActive = true;
    this.camLastX = e.clientX;
    this.camLastY = e.clientY;
    this.camIdleTimer = 0;
    if (this.renderer?.domElement) {
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.camDragActive || e.pointerId !== this.camPointerId) return;
    const dx = e.clientX - this.camLastX;
    const dy = e.clientY - this.camLastY;
    this.camLastX = e.clientX;
    this.camLastY = e.clientY;
    this.camIdleTimer = 0;

    const sens = e.pointerType === 'touch' ? 0.0075 : 0.0058;
    if (this.mode === 'showcase') {
      this.showcaseAngle -= dx * sens;
      this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * sens * 0.75, 0.05, 0.72);
    } else if (this.cameraMode === 'hood') {
      this.camOrbitYaw = THREE.MathUtils.clamp(this.camOrbitYaw - dx * sens, -1.15, 1.15);
      this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * sens * 0.65, -0.25, 0.42);
    } else {
      this.camOrbitYaw -= dx * sens;
      this.camOrbitPitch = THREE.MathUtils.clamp(this.camOrbitPitch + dy * sens * 0.78, 0.04, 0.92);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.camPointerId) return;
    this.camDragActive = false;
    this.camPointerId = null;
    if (this.renderer?.domElement) {
      this.renderer.domElement.style.cursor = 'grab';
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    if (this.mode === 'paused' || this.cameraMode === 'hood') return;
    e.preventDefault();
    this.camZoomOffset = THREE.MathUtils.clamp(this.camZoomOffset + e.deltaY * 0.004, -2.0, 5.2);
  };

    private getGamepadInput(): ControlInput {
    const pad = navigator.getGamepads?.().find((candidate) => candidate?.connected);
    if (!pad) return { throttle: 0, brake: 0, steer: 0 };
    const axis = pad.axes[0] ?? 0;
    const deadzone = 0.14;
    const steer = Math.abs(axis) > deadzone ? Math.sign(axis) * ((Math.abs(axis) - deadzone) / (1 - deadzone)) : 0;
    return { throttle: pad.buttons[7]?.value ?? 0, brake: pad.buttons[6]?.value ?? 0, steer };
  }

  private pollGamepadActions(): void {
    const pad = navigator.getGamepads?.().find((candidate) => candidate?.connected);
    const pressed = new Set<number>();
    pad?.buttons.forEach((button, index) => { if (button.pressed) pressed.add(index); });
    const tapped = (index: number) => pressed.has(index) && !this.gamepadButtons.has(index);
    if (this.mode === 'showcase' && tapped(0)) this.callbacks.onGamepadStart();
    if ((this.mode === 'driving' || this.mode === 'paused') && tapped(9)) this.callbacks.onPauseToggle();
    if (this.mode === 'driving') {
      if (tapped(0) && this.nearbyShop) this.callbacks.onShopInteract(this.nearbyShop);
      if (tapped(1)) this.toggleCameraMode();
      if (tapped(2)) this.callbacks.onMapToggle();
      if (tapped(3)) this.toggleHeadlights();
      if (tapped(4)) this.resetToRoad();
    }
    this.gamepadButtons = pressed;
  }

private readCombinedInput(): ControlInput {
    const gamepad = this.getGamepadInput(); const kThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const kBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    let kSteer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kSteer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kSteer += 1;

    return {
      throttle: Math.max(kThrottle, this.touchInput.throttle, gamepad.throttle),
      brake: Math.max(kBrake, this.touchInput.brake, gamepad.brake),
      steer: Math.abs(gamepad.steer) > Math.max(Math.abs(this.touchInput.steer), Math.abs(kSteer)) ? gamepad.steer : Math.abs(this.touchInput.steer) > Math.abs(kSteer) ? this.touchInput.steer : kSteer,
    };
  }

  private stepPhysics(dt: number): void {
    const spec = CAR_SPECS[this.carId];
    const input = this.readCombinedInput();

    _vFwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    _vRight.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    let forwardSpeed = this.vx * _vFwd.x + this.vz * _vFwd.z;
    let lateralSpeed = this.vx * _vRight.x + this.vz * _vRight.z;

    const surface = getSurfaceType(this.pos.x, this.pos.z);
    const offRoadFactor = surface === 'asphalt' ? 1.0 : surface === 'sidewalk' ? 0.92 : surface === 'grass' ? 0.8 : 0.72;
    const maxSpeedMs = (spec.maxSpeedKmh / 3.6) * offRoadFactor;
    const maxRevMs = spec.reverseSpeedKmh / 3.6;

    let isBraking = false;
    let isReversing = false;
    const isOutOfFuel = this.fuel <= 0.01;
    const effectiveThrottle = isOutOfFuel ? 0 : input.throttle;

    // Fuel / electric charge consumption proportional to throttle & car efficiency
    const drainRate =
      spec.id === 'noir' ? 1.85 : spec.id === 'scarlet' ? 1.55 : spec.id === 'aurelia' ? 1.3 : 1.15;
    if (effectiveThrottle > 0) {
      this.fuel = Math.max(0, this.fuel - drainRate * effectiveThrottle * dt);
    } else if (input.brake > 0 && forwardSpeed <= 0.5 && !isOutOfFuel) {
      this.fuel = Math.max(0, this.fuel - drainRate * 0.5 * dt);
    } else if (!isOutOfFuel) {
      this.fuel = Math.max(0, this.fuel - 0.06 * dt);
    }

    if (this.refuelFlashTimer > 0) {
      this.refuelFlashTimer = Math.max(0, this.refuelFlashTimer - dt);
    }

    if (effectiveThrottle > 0) {
      if (forwardSpeed < -0.5) {
        forwardSpeed += spec.brakeForce * effectiveThrottle * dt;
        isBraking = true;
      } else {
        const speedRatio = Math.min(1, Math.max(0, forwardSpeed / maxSpeedMs));
        const powerCurve = spec.isElectric
          ? Math.max(0.24, 1.0 - Math.pow(speedRatio, 1.9) * 0.76)
          : Math.max(0.22, 1.05 - Math.pow(speedRatio, 1.45) * 0.8);
        forwardSpeed += spec.accelForce * powerCurve * effectiveThrottle * dt;
      }
    }

    if (input.brake > 0) {
      if (forwardSpeed > 0.65) {
        forwardSpeed = Math.max(0, forwardSpeed - spec.brakeForce * input.brake * dt);
        isBraking = true;
      } else if (!isOutOfFuel) {
        forwardSpeed = Math.max(-maxRevMs, forwardSpeed - spec.accelForce * 0.56 * input.brake * dt);
        isReversing = forwardSpeed < -0.3;
      }
    }

    const rollingDrag = surface === 'asphalt' ? 0.25 : 0.85;
    const aeroDrag = 0.0021 * Math.abs(forwardSpeed) * forwardSpeed;
    if (effectiveThrottle === 0 && input.brake === 0) {
      if (Math.abs(forwardSpeed) < 0.25) forwardSpeed = 0;
      else forwardSpeed -= (Math.sign(forwardSpeed) * (rollingDrag + 1.4) + aeroDrag) * dt;
    } else {
      forwardSpeed -= aeroDrag * 0.5 * dt;
    }

    forwardSpeed = Math.max(-maxRevMs, Math.min(maxSpeedMs, forwardSpeed));

    this.visualSteer = THREE.MathUtils.damp(this.visualSteer, input.steer, 10.0, dt);
    const speedAbs = Math.abs(forwardSpeed);
    const speedSteerScale = THREE.MathUtils.clamp(speedAbs / 5.2, 0, 1);
    const highSpeedDamp = 1.0 / (1.0 + speedAbs * 0.022);
    const reverseSign = forwardSpeed >= -0.1 ? 1 : -1;
    this.yaw += -this.visualSteer * spec.steerRate * speedSteerScale * highSpeedDamp * reverseSign * dt;

    const gripFactor = spec.grip * (surface === 'asphalt' ? 1.0 : 0.65);
    lateralSpeed = THREE.MathUtils.damp(lateralSpeed, 0, gripFactor, dt);

    _vFwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    _vRight.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.vx = _vFwd.x * forwardSpeed + _vRight.x * lateralSpeed;
    this.vz = _vFwd.z * forwardSpeed + _vRight.z * lateralSpeed;

    let nextX = this.pos.x + this.vx * dt;
    let nextZ = this.pos.z + this.vz * dt;

    // Gentle seawall/water guard so car never sinks into bay/ocean
    if (!isDrivableLand(nextX, nextZ)) {
      if (isDrivableLand(nextX, this.pos.z)) {
        nextZ = this.pos.z;
        this.vz *= -0.35;
      } else if (isDrivableLand(this.pos.x, nextZ)) {
        nextX = this.pos.x;
        this.vx *= -0.35;
      } else {
        nextX = this.pos.x;
        nextZ = this.pos.z;
        this.vx *= -0.38;
        this.vz *= -0.38;
      }
    }

    // Smooth AABB collision resolution against buildings, shops, hotels & skyscrapers
    const carR = spec.width * 0.56;
    const obs = this.world.obstacles;
    for (let i = 0; i < obs.length; i++) {
      const b = obs[i];
      const closestX = Math.max(b.minX, Math.min(nextX, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(nextZ, b.maxZ));
      const dx = nextX - closestX;
      const dz = nextZ - closestZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < carR * carR) {
        if (dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          nextX = closestX + nx * carR;
          nextZ = closestZ + nz * carR;
          const vn = this.vx * nx + this.vz * nz;
          if (vn < 0) {
            this.vx -= nx * vn * 1.18;
            this.vz -= nz * vn * 1.18;
            this.vx *= 0.85;
            this.vz *= 0.85;
          }
        }
      }
    }

    // Resolve bump collisions with moving NPC traffic cars & buses
    if (this.npcs) {
      const hitRes = this.npcs.resolveCarCollisions(nextX, nextZ, carR, this.vx, this.vz);
      if (hitRes.hit) {
        nextX = hitRes.x;
        nextZ = hitRes.z;
        this.vx = hitRes.vx;
        this.vz = hitRes.vz;
      }
    }

    this.distanceMeters += Math.hypot(nextX - this.pos.x, nextZ - this.pos.z);
    this.pos.x = nextX;
    this.pos.z = nextZ;
    this.pos.y = Math.max(0.22, getGroundHeight(this.pos.x, this.pos.z) + 0.04);

    // Auto-refuel when pulling into any gas station bay pad!
    this.nearbyShop = getNearbyShop(this.pos.x, this.pos.z, 34);
    if (this.nearbyShop?.category === 'gas' && this.fuel < 98) {
      const dToStation = Math.hypot(this.pos.x - this.nearbyShop.x, this.pos.z - this.nearbyShop.z);
      if (dToStation < 26) {
        this.fuel = Math.min(100, this.fuel + 42 * dt);
        if (this.fuel >= 99.5) {
          this.fuel = 100;
          this.refuelFlashTimer = 2.6;
        }
      }
    }

    // Subtle suspension pitch & roll
    const accelMeasured = (forwardSpeed - this.prevSpeed) / Math.max(0.001, dt);
    this.prevSpeed = forwardSpeed;
    this.bodyPitch = THREE.MathUtils.damp(
      this.bodyPitch,
      THREE.MathUtils.clamp(-accelMeasured * 0.0026, -0.045, 0.038),
      8.5,
      dt,
    );
    this.bodyRoll = THREE.MathUtils.damp(
      this.bodyRoll,
      THREE.MathUtils.clamp(-this.visualSteer * (speedAbs / 32) * 0.05, -0.06, 0.06),
      8.5,
      dt,
    );

    this.wheelSpin += (forwardSpeed * dt) / spec.wheelRadius;
    this.car.brakeLightMat.emissiveIntensity = isBraking ? 4.0 : this.headlightsOn ? 1.15 : 0.45;
    this.car.reverseLightMat.emissiveIntensity = isReversing ? 3.2 : 0.0;

    const speedKmh = Math.abs(forwardSpeed) * 3.6;
    const speedRatio = Math.min(1, speedKmh / spec.maxSpeedKmh);
    let rpmRatio = 0.14;
    if (spec.isElectric) {
      rpmRatio = 0.08 + speedRatio * 0.92;
      this.currentGear = isReversing ? -1 : 1;
    } else if (isReversing) {
      this.currentGear = -1;
      rpmRatio = 0.2 + Math.min(0.8, speedKmh / spec.reverseSpeedKmh);
    } else if (speedKmh < 1.2) {
      this.currentGear = 1;
      rpmRatio = 0.13 + input.throttle * 0.25;
    } else {
      const scaled = speedRatio * spec.gears;
      const desiredGear = Math.max(1, Math.min(spec.gears, Math.floor(scaled) + 1));
      if (desiredGear !== this.currentGear && this.elapsedTime - this.lastShiftTime > 0.24) {
        this.currentGear = desiredGear;
        this.lastShiftTime = this.elapsedTime;
      }
      const gearMin = ((this.currentGear - 1) / spec.gears) * spec.maxSpeedKmh * 0.86;
      const gearMax = (this.currentGear / spec.gears) * spec.maxSpeedKmh * 1.02;
      rpmRatio = THREE.MathUtils.clamp((speedKmh - gearMin) / Math.max(15, gearMax - gearMin), 0.2, 0.98);
    }

    this.audio.update(spec, rpmRatio, input.throttle, speedRatio, true);
    this.updateCarTransform(dt);
    this.updateDrivingCamera(dt, speedRatio, input.steer);

    this.nearbyShop = getNearbyShop(this.pos.x, this.pos.z, 34);

    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.05) {
      this.telemetryTimer = 0;
      this.emitTelemetry(speedKmh, rpmRatio, isReversing, isBraking);
    }
  }

  private updateCarTransform(dt: number): void {
    if (!this.car) return;
    getGroundNormal(this.pos.x, this.pos.z, _vNormal);
    _vSmoothedNormal.lerp(_vNormal, Math.min(1, dt * 8.0)).normalize();

    _vFwd.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const dot = _vFwd.dot(_vSmoothedNormal);
    _vFwd.addScaledVector(_vSmoothedNormal, -dot).normalize();
    _vRight.crossVectors(_vSmoothedNormal, _vFwd).normalize();

    _mBasis.makeBasis(_vRight, _vSmoothedNormal, _vFwd);
    _qTarget.setFromRotationMatrix(_mBasis);
    _qCurrent.copy(this.car.root.quaternion).slerp(_qTarget, dt >= 1 ? 1 : Math.min(1, dt * 11.0));

    this.car.root.position.copy(this.pos);
    this.car.root.quaternion.copy(_qCurrent);

    this.car.bodyTilt.rotation.x = this.bodyPitch;
    this.car.bodyTilt.rotation.z = this.bodyRoll;

    for (let i = 0; i < this.car.frontWheelPivots.length; i++) {
      this.car.frontWheelPivots[i].rotation.y = -this.visualSteer * 0.44;
    }
    for (let i = 0; i < this.car.wheelSpinGroups.length; i++) {
      this.car.wheelSpinGroups[i].rotation.x = this.wheelSpin;
    }

    this.sunLight.target.position.copy(this.pos);
    this.sunLight.position.copy(this.pos).addScaledVector(_sunDir, 150);
    this.sunLight.target.updateMatrixWorld();
  }

  private updateDrivingCamera(dt: number, speedRatio: number, steer: number): void {
    const spec = CAR_SPECS[this.carId];

    // Gentle auto-recenter after releasing mouse/finger while moving forward
    if (!this.camDragActive) {
      this.camIdleTimer += dt;
      if (this.camIdleTimer > 2.2 && speedRatio > 0.08) {
        this.camOrbitYaw = THREE.MathUtils.damp(this.camOrbitYaw, 0, 2.2, dt);
        this.camOrbitPitch = THREE.MathUtils.damp(this.camOrbitPitch, 0.24, 2.0, dt);
      }
    }

    if (this.cameraMode === 'hood') {
      const lookYaw = this.camOrbitYaw - this.visualSteer * 0.06;
      const lookPitch = this.camOrbitPitch - 0.14;
      _vHoodPos
        .set(0, spec.hoodCamHeight, spec.hoodCamForward)
        .applyQuaternion(this.car.root.quaternion)
        .add(this.pos);
      _vHoodLook
        .set(
          Math.sin(lookYaw) * 26,
          spec.hoodCamHeight + Math.sin(lookPitch) * 14,
          Math.cos(lookYaw) * 26,
        )
        .applyQuaternion(this.car.root.quaternion)
        .add(this.pos);

      this.camera.position.copy(_vHoodPos);
      this.camera.lookAt(_vHoodLook);

      const targetFov = 58 + speedRatio * 14;
      this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 5.5, dt);
      if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
        this.camera.fov = this.currentFov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    this.carYawOffset = THREE.MathUtils.damp(this.carYawOffset, steer * 0.11 * speedRatio, 3.8, dt);
    const camYaw = this.yaw + this.carYawOffset + this.camOrbitYaw;
    _vFwd.set(Math.sin(camYaw), 0, Math.cos(camYaw));

    const camRadius = 7.4 + speedRatio * 1.8 + this.camZoomOffset;
    const horizDist = Math.cos(this.camOrbitPitch) * camRadius;
    const camHeight = Math.max(0.85, Math.sin(this.camOrbitPitch) * camRadius + 0.9 + speedRatio * 0.25);

    _vTargetCamPos.copy(this.pos).addScaledVector(_vFwd, -horizDist).addScaledVector(_vUp, camHeight);
    const lookForward = Math.abs(this.camOrbitYaw) < 0.35 ? 6.2 : 0.8;
    _vTargetLook.copy(this.pos).addScaledVector(_vFwd, lookForward).addScaledVector(_vUp, 1.05);

    const followSharpness = this.camDragActive ? 18.0 : 7.2;
    _vCurrentCamPos.x = THREE.MathUtils.damp(_vCurrentCamPos.x, _vTargetCamPos.x, followSharpness, dt);
    _vCurrentCamPos.y = THREE.MathUtils.damp(_vCurrentCamPos.y, _vTargetCamPos.y, followSharpness, dt);
    _vCurrentCamPos.z = THREE.MathUtils.damp(_vCurrentCamPos.z, _vTargetCamPos.z, followSharpness, dt);

    _vCurrentLook.x = THREE.MathUtils.damp(_vCurrentLook.x, _vTargetLook.x, 12.0, dt);
    _vCurrentLook.y = THREE.MathUtils.damp(_vCurrentLook.y, _vTargetLook.y, 12.0, dt);
    _vCurrentLook.z = THREE.MathUtils.damp(_vCurrentLook.z, _vTargetLook.z, 12.0, dt);

    this.camera.position.copy(_vCurrentCamPos);
    this.camera.lookAt(_vCurrentLook);

    const targetFov = 52 + speedRatio * 13;
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 4.5, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.05) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }
  }

  private emitTelemetry(
    speedKmhOverride?: number,
    rpmOverride?: number,
    isReversing = false,
    isBraking = false,
  ): void {
    const spec = CAR_SPECS[this.carId];
    const speedKmh =
      speedKmhOverride !== undefined ? speedKmhOverride : Math.hypot(this.vx, this.vz) * 3.6;
    const gearLabel = spec.isElectric
      ? isReversing ? 'R' : speedKmh < 0.8 ? 'P' : 'D'
      : isReversing ? 'R' : speedKmh < 0.8 ? 'N' : String(this.currentGear);

    this.callbacks.onTelemetry({
      speedKmh: Math.round(speedKmh),
      maxSpeedKmh: spec.maxSpeedKmh,
      gearLabel,
      rpmRatio: rpmOverride ?? 0.14,
      headingRad: this.yaw,
      x: this.pos.x,
      z: this.pos.z,
      surface: getSurfaceType(this.pos.x, this.pos.z),
      zoneName: getZoneName(this.pos.x, this.pos.z),
      isReversing,
      isBraking,
      distanceKm: this.distanceMeters / 1000,
      headlightsOn: this.headlightsOn,
      cameraMode: this.cameraMode,
      nearbyShop: this.nearbyShop,
      fuel: Math.round(this.fuel),
      isOutOfFuel: this.fuel <= 0.01,
      isElectric: spec.isElectric,
      justRefueled: this.refuelFlashTimer > 0,
    });
  }

  private afterDraw(cb: () => void): void {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback
    }
    this.frameId = window.setTimeout(cb, 90);
  }

  private scheduleNextFrame(): void {
    if (this.disposed || this.contextLost) return;
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    if (this.disposed || this.contextLost) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
        this.pollGamepadActions();
this.elapsedTime += dt;

    if (this.world) this.world.update(this.elapsedTime, _sunDir);
    if (this.npcs) this.npcs.update(dt, this.elapsedTime, this.pos.x, this.pos.z);

    if (this.mode === 'showcase') {
      if (!this.camDragActive) {
        this.camIdleTimer += dt;
        if (this.camIdleTimer > 2.6) {
          this.showcaseAngle += dt * 0.14;
        }
      }
      const dist = THREE.MathUtils.clamp(6.75 + this.camZoomOffset, 4.5, 12.0);
      const height = Math.max(0.85, Math.sin(this.camOrbitPitch) * dist + 0.55);
      const horiz = Math.cos(this.camOrbitPitch) * dist;
      _vTargetCamPos.set(
        this.pos.x + Math.sin(this.yaw + this.showcaseAngle) * horiz,
        this.pos.y + height,
        this.pos.z + Math.cos(this.yaw + this.showcaseAngle) * horiz,
      );
      _vTargetLook.set(this.pos.x, this.pos.y + 0.56, this.pos.z);
      this.camera.position.lerp(_vTargetCamPos, Math.min(1, dt * (this.camDragActive ? 16 : 4.2)));
      this.camera.lookAt(_vTargetLook);
      this.car.brakeLightMat.emissiveIntensity = 1.05;
      this.car.reverseLightMat.emissiveIntensity = 0;
    } else if (this.mode === 'driving') {
      this.stepPhysics(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
      this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
      this.renderer.domElement.removeEventListener('wheel', this.handleWheel);
    }
    this.audio.dispose();
    this.car?.dispose();
    this.npcs?.dispose();
    this.world?.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
  }
}
