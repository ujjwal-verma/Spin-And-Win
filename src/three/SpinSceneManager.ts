import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { CameraPreset, SpinResult, SpinSpeed, Student, WheelFinish } from '../types';
import { spinAudio } from '../utils/audio';
import { applyWheelFinish, createWheelMaterials, WheelMaterialSet } from './materials';
import { buildCasinoStage, CasinoStageAssembly } from './casinoStage';
import { createContactShadowTexture, getSliceColor } from './textures';
import { buildCompleteWheelModel, WHEEL_CENTER_Y, WheelAssembly } from './wheelModel';

interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

const CAMERA_PRESETS: Record<CameraPreset, CameraPose> = {
  front: {
    position: new THREE.Vector3(0, 3.35, 7.6),
    target: new THREE.Vector3(0, 3.1, 0),
  },
  studio: {
    position: new THREE.Vector3(3.6, 4.15, 6.9),
    target: new THREE.Vector3(0, 3.05, 0),
  },
  crown: {
    position: new THREE.Vector3(0.45, 5.15, 3.55),
    target: new THREE.Vector3(0, 4.7, 0.15),
  },
  side: {
    position: new THREE.Vector3(6.6, 3.45, 2.2),
    target: new THREE.Vector3(0, 2.9, -0.2),
  },
};

// Dramatic reveal camera pose framing the 12 o'clock pointer & winning wedge
const REVEAL_ZOOM_POSE: CameraPose = {
  position: new THREE.Vector3(0.32, 4.95, 4.05),
  target: new THREE.Vector3(0, 4.45, 0.16),
};

const SPIN_SPEED_CONFIG: Record<
  Exclude<SpinSpeed, 'custom'>,
  { minDuration: number; maxDuration: number; minTurns: number; maxTurns: number }
> = {
  quick: { minDuration: 2.3, maxDuration: 2.7, minTurns: 3, maxTurns: 4 },
  normal: { minDuration: 4.8, maxDuration: 5.2, minTurns: 6, maxTurns: 7 },
  suspense: { minDuration: 9.8, maxDuration: 10.2, minTurns: 12, maxTurns: 15 },
};

export interface SpinLaunchOptions {
  /** -1 = clockwise (default), +1 = counter-clockwise */
  direction?: -1 | 1;
  /** Optional flick momentum boost in rad/s */
  initialFlickSpeed?: number;
}

export interface SceneCallbacks {
  onSpinStart?: () => void;
  onSpinComplete?: (result: SpinResult) => void;
  onLiveStudentChange?: (student: Student | null) => void;
  onSpinTimeRemaining?: (secondsLeft: number | null) => void;
  onWebglError?: (message: string) => void;
}

const TWO_PI = Math.PI * 2;
const _pointerNdc = new THREE.Vector2();
const _wheelCenterProj = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SpinSceneManager {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isSoftwareGl: boolean;
  private prefersReducedMotion: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envRT: THREE.WebGLRenderTarget;

  private materials: WheelMaterialSet;
  private wheelAssembly: WheelAssembly;
  private casinoStage: CasinoStageAssembly;
  private winnerSpotLight!: THREE.SpotLight;
  private contactShadowTexture: THREE.CanvasTexture;
  private staticDisposables: Array<{ dispose: () => void }> = [];

  private students: Student[];
  private finish: WheelFinish;
  private spinSpeed: SpinSpeed = 'normal';
  private customSpinSeconds = 10;
  private autoZoomEnabled = true;
  private maxAnisotropy: number;

  // Spin physics state
  private wheelAngle = 0; // radians around Z (clockwise spin decreases angle)
  private angularVelocity = 0; // signed rad/s
  private isSpinning = false;
  private spinStartTime = 0;
  private spinElapsed = 0;
  private spinDuration = 5.0;
  private spinStartAngle = 0;
  private spinTotalDelta = 0; // negative = CW, positive = CCW
  private lastPegBucket = -1;
  private lastReportedIndex = -1;
  private lastReportedTenths = -1;

  // Spring-loaded 3D flapper state
  private flapperAngle = 0;
  private flapperVel = 0;

  // Celebration & marquee bulb animation state
  private confettiActive = false;
  private chaserPhase = 0;
  private celebrationTimer = 0; // > 0 while spotlight & marquee bulbs celebrate a win
  private reshuffleFlashTimer = 0;
  private spotlightIntensity = 0.4;

  // Camera transition & auto-zoom reveal choreography
  private cameraGoalPos: THREE.Vector3 | null = null;
  private cameraGoalTarget: THREE.Vector3 | null = null;
  private preSpinCamPos: THREE.Vector3 | null = null;
  private preSpinCamTarget: THREE.Vector3 | null = null;
  private revealHoldTimer = 0;
  private userInterruptedCamera = false;

  // Render loop & software WebGL pacing
  private frameId = 0;
  private renderBusy = false;
  private renderDirty = false;
  private lastFrameTime = 0;
  private disposed = false;

  // Raycasting & bi-directional flick-to-spin drag state
  private raycaster = new THREE.Raycaster();
  private pointerDownPos = { x: 0, y: 0 };
  private isHoveringWheel = false;
  private lastRaycastTime = 0;

  private isGrabbingWheel = false;
  private grabPointerId: number | null = null;
  private grabLastPointerAngle = 0;
  private grabLastTime = 0;
  private grabAngularVel = 0; // signed rad/s
  private grabTravelPx = 0;

  // Observers
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialStudents: Student[],
    initialFinish: WheelFinish,
    initialSpinSpeed: SpinSpeed,
    initialCustomSpinSeconds: number,
    initialAutoZoom: boolean,
    callbacks: SceneCallbacks
  ) {
    this.container = container;
    this.students = initialStudents;
    this.finish = initialFinish;
    this.spinSpeed = initialSpinSpeed;
    this.customSpinSeconds = Math.min(60, Math.max(2, Math.round(initialCustomSpinSeconds)));
    this.autoZoomEnabled = initialAutoZoom;
    this.callbacks = callbacks;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    // 1. Renderer setup with modern color pipeline & software WebGL guards
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Scene, luxury casino hall atmosphere & fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16080c);
    this.scene.fog = new THREE.FogExp2(0x16080c, 0.032);

    // Studio environment map via RoomEnvironment on all devices
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.85;
    pmremGenerator.dispose();

    // 3. Camera & OrbitControls (bounded comfortably inside the 3D casino showroom)
    this.camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 80);
    this.updateCameraProjection(width, height);
    this.camera.position.copy(CAMERA_PRESETS.studio.position);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.studio.target);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.06;
    this.controls.enablePan = false;
    this.controls.minDistance = 3.1;
    this.controls.maxDistance = 10.6;
    this.controls.minPolarAngle = 0.28;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.update();

    this.controls.addEventListener('start', () => {
      // Never fight manual user camera drag
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
      this.revealHoldTimer = 0;
      this.userInterruptedCamera = true;
    });
    this.controls.addEventListener('change', () => {
      this.requestRender();
    });

    // 4. Warm luxury casino showroom lighting rig + Winner Crown Spotlight
    this.setupLighting();

    // 5. Complete 3D Casino Stage (velvet carpet, 360° arches, fluted columns, stanchions, chips, chandelier)
    this.casinoStage = buildCasinoStage(this.maxAnisotropy);
    this.scene.add(this.casinoStage.root);

    this.contactShadowTexture = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(5.6, 5.6);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTexture,
      transparent: true,
      depthWrite: false,
      opacity: 0.82,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y = 0.022;
    this.scene.add(shadowPlane);
    this.staticDisposables.push(shadowPlaneGeo, shadowPlaneMat);

    // 6. Complete multi-part 3D prize wheel model
    this.materials = createWheelMaterials(initialFinish, this.isSoftwareGl);
    this.wheelAssembly = buildCompleteWheelModel(
      this.materials,
      initialStudents,
      initialFinish,
      this.maxAnisotropy
    );
    this.scene.add(this.wheelAssembly.root);

    this.wheelAngle = 0.18;
    this.wheelAssembly.wheelGroup.rotation.z = this.wheelAngle;
    this.lastPegBucket = this.getCurrentSliceIndex();

    // Configure raycaster for layer 1 (wheel click & flick hit target)
    this.raycaster.layers.set(1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.requestRender();
  }

  private setupLighting(): void {
    // Warm chandelier ceiling fill paired with deep velvet-carpet bounce
    const hemi = new THREE.HemisphereLight(0xffe1b5, 0x260c14, 0.78);
    hemi.position.set(0, 14, 0);
    this.scene.add(hemi);

    // Warm golden showroom Key Light
    const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.95);
    keyLight.position.set(4.5, 8.2, 6.4);
    keyLight.target.position.set(0, WHEEL_CENTER_Y, 0);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 22;
    const d = 5.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);
    this.scene.add(keyLight.target);

    // Rich ruby-velvet casino accent fill from stage left
    const fillLight = new THREE.DirectionalLight(0xd96b8a, 0.68);
    fillLight.position.set(-5.8, 4.2, 4.5);
    this.scene.add(fillLight);

    // Warm antique-gold chandelier rim light from behind the wheel
    const rimLight = new THREE.DirectionalLight(0xffcf75, 1.38);
    rimLight.position.set(-2.5, 6.8, -5.5);
    this.scene.add(rimLight);

    // Subtle emerald casino baize glow from rear-right lounge tables
    const emeraldGlow = new THREE.PointLight(0x22b07d, 3.2, 16, 1.6);
    emeraldGlow.position.set(5.4, 2.6, -4.6);
    this.scene.add(emeraldGlow);

    // Warm chandelier overhead point light
    const chandelierLight = new THREE.PointLight(0xffd280, 4.5, 18, 1.5);
    chandelierLight.position.set(0, 8.2, -0.4);
    this.scene.add(chandelierLight);

    // Focused golden stage SpotLight aimed at the 12 o'clock winning wedge
    this.winnerSpotLight = new THREE.SpotLight(
      0xffe4a8,
      this.spotlightIntensity,
      14,
      Math.PI / 6.2,
      0.68,
      1.3
    );
    this.winnerSpotLight.position.set(0, 6.45, 3.15);
    this.winnerSpotLight.target.position.set(0, WHEEL_CENTER_Y + 1.35, 0.2);
    this.scene.add(this.winnerSpotLight);
    this.scene.add(this.winnerSpotLight.target);

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const softbox = new THREE.RectAreaLight(0xffe9c2, 2.2, 4.8, 1.6);
      softbox.position.set(0, 7.2, 2.8);
      softbox.lookAt(0, WHEEL_CENTER_Y, 0);
      this.scene.add(softbox);
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('webglcontextlost', this.onContextLost, false);
    dom.addEventListener('webglcontextrestored', this.onContextRestored, false);
  }

  private unbindEvents(): void {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('webglcontextlost', this.onContextLost, false);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored, false);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.renderBusy = false;
    this.callbacks.onWebglError?.('3D context was interrupted. Waiting to restore…');
  };

  private onContextRestored = (): void => {
    this.callbacks.onWebglError?.('');
    this.requestRender();
  };

  /**
   * Computes polar angle of pointer around the projected 2D screen center of the 3D wheel.
   */
  private getPointerAngleAroundWheel(clientX: number, clientY: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect();
    _wheelCenterProj.set(0, WHEEL_CENTER_Y, 0).project(this.camera);
    const cx = rect.left + ((_wheelCenterProj.x + 1) / 2) * rect.width;
    const cy = rect.top + (-(_wheelCenterProj.y - 1) / 2) * rect.height;
    return Math.atan2(-(clientY - cy), clientX - cx);
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };

    if (this.isSpinning || this.students.length === 0) return;

    // Grab the 3D wheel directly for tactile flick-to-spin (CW or CCW)
    if (e.button === 0 && this.raycastWheel(e)) {
      this.isGrabbingWheel = true;
      this.grabPointerId = e.pointerId;
      this.grabLastPointerAngle = this.getPointerAngleAroundWheel(e.clientX, e.clientY);
      this.grabLastTime = performance.now();
      this.grabAngularVel = 0;
      this.grabTravelPx = 0;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      this.lastPegBucket = this.getCurrentSliceIndex();
      // Cancel any reveal return so user feels immediate grip
      this.revealHoldTimer = 0;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.isGrabbingWheel && e.pointerId === this.grabPointerId) {
      const now = performance.now();
      const dt = Math.max(0.004, (now - this.grabLastTime) / 1000);
      const currentAngle = this.getPointerAngleAroundWheel(e.clientX, e.clientY);

      let dAngle = currentAngle - this.grabLastPointerAngle;
      if (dAngle > Math.PI) dAngle -= TWO_PI;
      if (dAngle < -Math.PI) dAngle += TWO_PI;

      this.grabTravelPx = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );

      // Rotate wheel live with pointer hand drag
      this.wheelAngle += dAngle;
      this.wheelAssembly.wheelGroup.rotation.z = this.wheelAngle;

      const instantVel = dAngle / dt;
      // Exponential smoothing of hand angular velocity
      this.grabAngularVel = this.grabAngularVel * 0.55 + instantVel * 0.45;
      this.grabLastPointerAngle = currentAngle;
      this.grabLastTime = now;

      // Live peg clicks & directional 3D flapper deflection while turning by hand
      const currentBucket = this.getCurrentSliceIndex();
      if (currentBucket !== this.lastPegBucket) {
        this.lastPegBucket = currentBucket;
        const dirSign = dAngle <= 0 ? 1 : -1;
        this.flapperVel = dirSign * Math.min(9.5, 3.8 + Math.abs(instantVel) * 0.45);
        spinAudio.playPegTick(Math.abs(instantVel));
        this.callbacks.onLiveStudentChange?.(this.students[currentBucket] ?? null);
      }

      this.requestRender();
      return;
    }

    if (this.isSpinning) {
      if (this.isHoveringWheel) {
        this.isHoveringWheel = false;
        this.renderer.domElement.style.cursor = 'grab';
      }
      return;
    }

    const now = performance.now();
    if (now - this.lastRaycastTime < 60) return;
    this.lastRaycastTime = now;

    const hit = this.raycastWheel(e);
    if (hit !== this.isHoveringWheel) {
      this.isHoveringWheel = hit;
      this.renderer.domElement.style.cursor = hit ? 'grab' : 'default';
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (!this.isGrabbingWheel) return;
    if (this.grabPointerId !== null && e.pointerId !== this.grabPointerId) return;

    this.isGrabbingWheel = false;
    this.grabPointerId = null;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = this.isHoveringWheel ? 'grab' : 'default';

    if (this.isSpinning || this.students.length === 0) return;

    // Quick click/tap on wheel launches a normal clockwise spin
    if (this.grabTravelPx < 7) {
      this.spin();
      return;
    }

    // Check if the user released cleanly with flick momentum (CW or CCW)
    const timeSinceMove = performance.now() - this.grabLastTime;
    const effectiveVel = timeSinceMove > 140 ? 0 : this.grabAngularVel;

    if (Math.abs(effectiveVel) >= 1.15) {
      const direction: -1 | 1 = effectiveVel < 0 ? -1 : 1;
      this.spin({
        direction,
        initialFlickSpeed: Math.min(24, Math.abs(effectiveVel)),
      });
    } else {
      // Gentle hand turn without flick -> clear live readout
      this.callbacks.onLiveStudentChange?.(null);
      this.requestRender();
    }
  };

  private raycastWheel(e: PointerEvent): boolean {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = this.raycaster.intersectObject(this.wheelAssembly.hubClickTarget, false);
    return hits.length > 0;
  }

  public updateStudents(students: Student[]): void {
    this.students = students;
    this.wheelAssembly.updateSlices(students, this.finish, this.maxAnisotropy, -1);
    this.lastPegBucket = this.getCurrentSliceIndex();
    this.requestRender();
  }

  public setFinish(finish: WheelFinish): void {
    if (this.finish === finish) return;
    this.finish = finish;
    applyWheelFinish(this.materials, finish);
    this.wheelAssembly.updateSlices(this.students, finish, this.maxAnisotropy, -1);
    this.wheelAssembly.updateBackplate(finish, this.maxAnisotropy);
    this.requestRender();
  }

  public setSpinSpeed(speed: SpinSpeed): void {
    this.spinSpeed = speed;
  }

  public setCustomSpinSeconds(seconds: number): void {
    this.customSpinSeconds = Math.min(60, Math.max(2, Math.round(seconds)));
  }

  public setAutoZoom(enabled: boolean): void {
    this.autoZoomEnabled = enabled;
  }

  public setCameraPreset(preset: CameraPreset): void {
    const pose = CAMERA_PRESETS[preset];
    if (!pose) return;
    this.revealHoldTimer = 0;
    this.preSpinCamPos = null;
    this.preSpinCamTarget = null;
    if (this.prefersReducedMotion) {
      this.camera.position.copy(pose.position);
      this.controls.target.copy(pose.target);
      this.controls.update();
      this.cameraGoalPos = null;
      this.cameraGoalTarget = null;
      this.requestRender();
      return;
    }
    this.cameraGoalPos = pose.position.clone();
    this.cameraGoalTarget = pose.target.clone();
    this.requestRender();
  }

  /**
   * Triggers a 3D metallic confetti + marquee light celebration (e.g. for Team Picker draws).
   */
  public celebrateBurst(): void {
    if (!this.prefersReducedMotion) {
      this.wheelAssembly.triggerConfetti(this.finish);
      this.confettiActive = true;
    }
    this.celebrationTimer = 3.2;
    this.lastFrameTime = performance.now();
    this.requestRender();
  }

  /**
   * Gives the 3D wheel a quick tactile flapper kick, rim chaser flash, and audio tick when reshuffling the board.
   */
  public reshufflePulse(): void {
    if (this.isSpinning) return;
    this.flapperVel = 6.4;
    this.reshuffleFlashTimer = 0.55;
    this.chaserPhase += 1.25;
    spinAudio.playPegTick(9.5);
    this.lastFrameTime = performance.now();
    this.requestRender();
  }

  /**
   * Computes which student slice is currently directly under the 12 o'clock pointer.
   */
  private getCurrentSliceIndex(angle: number = this.wheelAngle): number {
    const count = Math.max(1, this.students.length);
    const sliceArc = TWO_PI / count;
    const raw = (Math.PI / 2 - angle) % TWO_PI;
    const normalized = raw < 0 ? raw + TWO_PI : raw;
    return Math.floor(normalized / sliceArc) % count;
  }

  /**
   * Launches a smooth randomized spin (supports both CW and CCW flick physics + speed presets).
   */
  public spin(options?: SpinLaunchOptions): boolean {
    if (this.isSpinning || this.students.length === 0) return false;

    this.wheelAssembly.updateSlices(this.students, this.finish, this.maxAnisotropy, -1);

    const count = this.students.length;
    const sliceArc = TWO_PI / count;
    const direction: -1 | 1 = options?.direction ?? -1;

    // Uniform random winner selection
    let rand01 = Math.random();
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      rand01 = buf[0] / 0xffffffff;
    }
    const targetIndex = Math.floor(rand01 * count) % count;

    // Comfortable inner resting point inside winning slice (18%–82%)
    const innerOffset = (0.18 + Math.random() * 0.64) * sliceArc;
    const targetLocalTheta = targetIndex * sliceArc + innerOffset;

    const desiredMod = (((Math.PI / 2 - targetLocalTheta) % TWO_PI) + TWO_PI) % TWO_PI;
    const currentMod = ((this.wheelAngle % TWO_PI) + TWO_PI) % TWO_PI;

    let deltaToMod = desiredMod - currentMod;
    if (direction === -1 && deltaToMod > 0) deltaToMod -= TWO_PI;
    if (direction === 1 && deltaToMod < 0) deltaToMod += TWO_PI;

    const flickBoostTurns =
      options?.initialFlickSpeed != null
        ? Math.min(3, Math.floor(options.initialFlickSpeed / 6))
        : 0;

    let targetDuration: number;
    let extraTurns: number;

    if (this.spinSpeed === 'custom') {
      targetDuration = this.customSpinSeconds;
      const baseTurns = Math.max(2, Math.round(targetDuration * 1.55));
      extraTurns = baseTurns + Math.floor(Math.random() * 3) + flickBoostTurns;
    } else {
      const cfg = SPIN_SPEED_CONFIG[this.spinSpeed];
      targetDuration =
        cfg.minDuration + Math.random() * (cfg.maxDuration - cfg.minDuration);
      extraTurns =
        cfg.minTurns +
        Math.floor(Math.random() * (cfg.maxTurns - cfg.minTurns + 1)) +
        flickBoostTurns;
    }

    const startNow = performance.now();
    this.spinTotalDelta = deltaToMod + direction * extraTurns * TWO_PI;
    this.spinStartAngle = this.wheelAngle;
    this.spinDuration = targetDuration;
    this.spinStartTime = startNow;
    this.spinElapsed = 0;
    this.isSpinning = true;
    this.celebrationTimer = 0;
    this.revealHoldTimer = 0;
    this.userInterruptedCamera = false;
    this.lastPegBucket = this.getCurrentSliceIndex();
    this.lastReportedIndex = this.lastPegBucket;
    this.lastReportedTenths = Math.ceil(this.spinDuration * 10);

    // Remember current camera pose so auto-zoom can pull back smoothly after the reveal
    if (this.autoZoomEnabled && !this.prefersReducedMotion) {
      this.preSpinCamPos = this.camera.position.clone();
      this.preSpinCamTarget = this.controls.target.clone();
    } else {
      this.preSpinCamPos = null;
      this.preSpinCamTarget = null;
    }

    spinAudio.playSpinLaunch();
    this.callbacks.onSpinStart?.();
    this.callbacks.onSpinTimeRemaining?.(Number(this.spinDuration.toFixed(1)));
    this.lastFrameTime = startNow;
    this.requestRender();
    return true;
  }

  public isWheelSpinning(): boolean {
    return this.isSpinning;
  }

  private updateCameraProjection(width: number, height: number): void {
    const aspect = width / height;
    this.camera.aspect = aspect;
    // Preserve comfortable horizontal framing of the 3D wheel on portrait phones and tablets
    if (aspect < 1.15) {
      const targetHFovRad = THREE.MathUtils.degToRad(50);
      const vFovRad =
        2 * Math.atan(Math.tan(targetHFovRad / 2) / Math.max(0.42, aspect));
      this.camera.fov = THREE.MathUtils.clamp(
        THREE.MathUtils.radToDeg(vFovRad),
        40,
        66
      );
    } else {
      this.camera.fov = 40;
    }
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.updateCameraProjection(width, height);
    this.renderer.setSize(width, height);
    this.requestRender();
  }

  private spinEase(t: number): number {
    const inv = 1 - Math.min(1, Math.max(0, t));
    // Gentler deceleration curve on longer 10s–60s spins so the wheel stays visibly moving right to 0.0s
    const power = THREE.MathUtils.lerp(3.25, 2.45, THREE.MathUtils.clamp((this.spinDuration - 3) / 10, 0, 1));
    return 1 - Math.pow(inv, power);
  }

  private stepSimulation(dt: number, now: number): boolean {
    let needsMoreFrames = false;

    // 1. Spin wheel physics (exact wall-clock elapsed time so timer is identical on every display/GPU)
    if (this.isSpinning) {
      needsMoreFrames = true;
      const prevAngle = this.wheelAngle;
      this.spinElapsed = Math.max(0, (now - this.spinStartTime) / 1000);
      const t = Math.min(1, this.spinElapsed / this.spinDuration);
      const eased = this.spinEase(t);

      this.wheelAngle = this.spinStartAngle + this.spinTotalDelta * eased;
      this.angularVelocity = dt > 0 ? (this.wheelAngle - prevAngle) / dt : 0;
      const absSpeed = Math.abs(this.angularVelocity);
      this.wheelAssembly.wheelGroup.rotation.z = this.wheelAngle;

      // Update marquee chaser bulbs proportionally to wheel velocity
      this.chaserPhase += dt * (0.8 + absSpeed * 0.45);
      this.wheelAssembly.updateChaserBulbs('spinning', this.chaserPhase);

      const remaining = Math.max(0, this.spinDuration - this.spinElapsed);
      const tenths = Math.ceil(remaining * 10);
      if (tenths !== this.lastReportedTenths) {
        this.lastReportedTenths = tenths;
        this.callbacks.onSpinTimeRemaining?.(tenths / 10);
      }

      // Dramatic auto-zoom toward 12 o'clock pointer during final deceleration (last ~2.4s)
      const zoomLeadSeconds = Math.min(2.4, this.spinDuration * 0.36);
      if (
        this.autoZoomEnabled &&
        !this.prefersReducedMotion &&
        !this.userInterruptedCamera &&
        remaining <= zoomLeadSeconds &&
        !this.cameraGoalPos
      ) {
        this.cameraGoalPos = REVEAL_ZOOM_POSE.position.clone();
        this.cameraGoalTarget = REVEAL_ZOOM_POSE.target.clone();
      }

      // Check peg passage under 12 o'clock pointer
      const currentBucket = this.getCurrentSliceIndex();
      if (currentBucket !== this.lastPegBucket) {
        this.lastPegBucket = currentBucket;

        // Kick spring-loaded 3D flapper in the direction of wheel motion
        const dirSign = this.angularVelocity <= 0 ? 1 : -1;
        const kickStrength = Math.min(11.5, 4.2 + absSpeed * 0.55);
        this.flapperVel = dirSign * Math.max(Math.abs(this.flapperVel), kickStrength);
        spinAudio.playPegTick(absSpeed);

        if (currentBucket !== this.lastReportedIndex) {
          this.lastReportedIndex = currentBucket;
          this.callbacks.onLiveStudentChange?.(this.students[currentBucket] ?? null);
        }
      }

      if (t >= 1) {
        this.isSpinning = false;
        this.angularVelocity = 0;
        this.callbacks.onSpinTimeRemaining?.(null);
        const winIdx = this.getCurrentSliceIndex();
        const winner = this.students[winIdx];

        if (winner) {
          this.wheelAssembly.updateSlices(
            this.students,
            this.finish,
            this.maxAnisotropy,
            winIdx
          );

          if (!this.prefersReducedMotion) {
            this.wheelAssembly.triggerConfetti(this.finish);
            this.confettiActive = true;
          }

          this.celebrationTimer = 3.6;
          if (
            this.autoZoomEnabled &&
            !this.prefersReducedMotion &&
            !this.userInterruptedCamera &&
            this.preSpinCamPos &&
            this.preSpinCamTarget
          ) {
            this.revealHoldTimer = 2.2;
          }

          spinAudio.playWinFanfare();
          this.callbacks.onSpinComplete?.({
            student: winner,
            sliceIndex: winIdx,
            sliceColor: getSliceColor(winIdx, this.students.length, this.finish),
          });
        }
      }
    } else if (this.celebrationTimer > 0) {
      // Celebratory marquee bulb pulse & stage spotlight glow
      needsMoreFrames = true;
      this.celebrationTimer = Math.max(0, this.celebrationTimer - dt);
      this.chaserPhase += dt;
      if (this.celebrationTimer > 0) {
        this.wheelAssembly.updateChaserBulbs('celebrating', this.chaserPhase);
      } else {
        this.wheelAssembly.updateChaserBulbs('idle', 0);
      }
    } else if (this.reshuffleFlashTimer > 0) {
      needsMoreFrames = true;
      this.reshuffleFlashTimer = Math.max(0, this.reshuffleFlashTimer - dt);
      this.chaserPhase += dt * 7.5;
      if (this.reshuffleFlashTimer > 0) {
        this.wheelAssembly.updateChaserBulbs('spinning', this.chaserPhase);
      } else {
        this.wheelAssembly.updateChaserBulbs('idle', 0);
      }
    }

    // 2. Smooth Winner Crown Spotlight intensity ramp
    const targetSpot = this.isSpinning
      ? this.spinElapsed / this.spinDuration > 0.6
        ? 5.2
        : 1.6
      : this.celebrationTimer > 0
        ? 6.4
        : 0.45;
    if (Math.abs(this.spotlightIntensity - targetSpot) > 0.02) {
      needsMoreFrames = true;
      this.spotlightIntensity = THREE.MathUtils.damp(
        this.spotlightIntensity,
        targetSpot,
        4.5,
        dt
      );
      this.winnerSpotLight.intensity = this.spotlightIntensity;
    }

    // 3. Auto-zoom reveal hold countdown -> smooth pull-back to pre-spin camera
    if (this.revealHoldTimer > 0 && !this.userInterruptedCamera) {
      needsMoreFrames = true;
      this.revealHoldTimer -= dt;
      if (this.revealHoldTimer <= 0 && this.preSpinCamPos && this.preSpinCamTarget) {
        this.cameraGoalPos = this.preSpinCamPos.clone();
        this.cameraGoalTarget = this.preSpinCamTarget.clone();
        this.preSpinCamPos = null;
        this.preSpinCamTarget = null;
      }
    }

    // 4. Second-order spring kinematics for the 3D top pointer flapper (CW & CCW)
    if (Math.abs(this.flapperAngle) > 0.0008 || Math.abs(this.flapperVel) > 0.005) {
      needsMoreFrames = true;
      const stiffness = 240;
      const damping = 16;
      const accel = -stiffness * this.flapperAngle - damping * this.flapperVel;
      this.flapperVel += accel * dt;
      this.flapperAngle += this.flapperVel * dt;
      this.flapperAngle = THREE.MathUtils.clamp(this.flapperAngle, -0.72, 0.72);
      this.wheelAssembly.flapperPivot.rotation.z = this.flapperAngle;
    } else if (this.flapperAngle !== 0) {
      this.flapperAngle = 0;
      this.flapperVel = 0;
      this.wheelAssembly.flapperPivot.rotation.z = 0;
    }

    // 5. 3D Confetti particles
    if (this.confettiActive) {
      this.confettiActive = this.wheelAssembly.stepConfetti(dt);
      if (this.confettiActive) needsMoreFrames = true;
    }

    // 6. Smooth exponential camera preset / reveal zoom damping
    if (this.cameraGoalPos && this.cameraGoalTarget) {
      const lambda = 4.6;
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.cameraGoalPos.x,
        lambda,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.cameraGoalPos.y,
        lambda,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.cameraGoalPos.z,
        lambda,
        dt
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.cameraGoalTarget.x,
        lambda,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.cameraGoalTarget.y,
        lambda,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.cameraGoalTarget.z,
        lambda,
        dt
      );

      const posDist = this.camera.position.distanceTo(this.cameraGoalPos);
      const tgtDist = this.controls.target.distanceTo(this.cameraGoalTarget);
      if (posDist < 0.018 && tgtDist < 0.018) {
        this.camera.position.copy(this.cameraGoalPos);
        this.controls.target.copy(this.cameraGoalTarget);
        this.cameraGoalPos = null;
        this.cameraGoalTarget = null;
      } else {
        needsMoreFrames = true;
      }
    }

    // 7. Gentle casino background bokeh drift during active animations
    this.casinoStage.stepAmbient(dt);

    return needsMoreFrames;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public requestRender(): void {
    if (this.disposed) return;
    if (this.renderBusy) {
      this.renderDirty = true;
      return;
    }
    this.renderBusy = true;

    this.frameId = requestAnimationFrame((now) => {
      if (this.disposed) return;
      this.renderDirty = false;

      const rawDt = this.lastFrameTime > 0 ? (now - this.lastFrameTime) / 1000 : 1 / 60;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.lastFrameTime = now;

      const activeAnim = this.stepSimulation(dt, now);
      const controlsMoved = this.controls.update();

      this.renderer.render(this.scene, this.camera);

      const done = () => {
        if (this.disposed) return;
        this.renderBusy = false;
        if (this.renderDirty || activeAnim || (controlsMoved && !this.isSoftwareGl)) {
          this.requestRender();
        } else {
          this.lastFrameTime = 0;
        }
      };

      if (this.isSoftwareGl) {
        this.afterDraw(done);
      } else {
        done();
      }
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.unbindEvents();
    this.controls.dispose();
    this.wheelAssembly.dispose();
    this.casinoStage.dispose();
    this.materials.dispose();
    this.contactShadowTexture.dispose();
    this.envRT.dispose();
    this.staticDisposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
