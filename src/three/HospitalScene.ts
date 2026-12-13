import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type CharacterState = 'IDLE' | 'WALK' | 'SIT';

export interface HospitalSceneCallbacks {
  onPatientStateChange?: (state: CharacterState) => void;
  onGlbLoaded?: (name: string) => void;
  onGlbError?: (err: string) => void;
  onContextLost?: () => void;
}

type InternalPatientPhase = 'idle_gate' | 'walk_mid' | 'walk_chair' | 'turning' | 'sitting' | 'seated';

const _camPosA = new THREE.Vector3(3.85, 2.55, 4.1);    // Scroll 0% — Wide architectural overview
const _camPosB = new THREE.Vector3(1.95, 1.78, 2.25);   // Scroll 50% — Rotating approach past desk
const _camPosC = new THREE.Vector3(0.06, 1.24, 1.08);   // Scroll 100% — Directly facing transparent glass screen

const _targetA = new THREE.Vector3(0.0, 1.0, 0.15);
const _targetB = new THREE.Vector3(0.05, 1.12, -0.1);
const _targetC = new THREE.Vector3(0.06, 1.18, -0.18);

const _desiredCamPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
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

function createFloorTexture(maxAniso: number, dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = dark ? '#1b2024' : '#e6eaee';
  ctx.fillRect(0, 0, 512, 512);

  const tile = 128;
  for (let y = 0; y < 512; y += tile) {
    for (let x = 0; x < 512; x += tile) {
      const even = ((x + y) / tile) % 2 === 0;
      ctx.fillStyle = dark
        ? even
          ? '#20262b'
          : '#1a1f24'
        : even
        ? '#eff2f5'
        : '#e4e9ee';
      ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      ctx.strokeStyle = dark ? '#2d343b' : '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, tile - 2, tile - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.anisotropy = maxAniso;
  return tex;
}

function createWallPlaqueTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15181b';
  ctx.fillRect(0, 0, 512, 192);
  ctx.strokeStyle = '#d99a2b';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 496, 176);

  // Warm amber medical cross
  ctx.fillStyle = '#d99a2b';
  ctx.fillRect(36, 68, 56, 18);
  ctx.fillRect(55, 49, 18, 56);

  ctx.fillStyle = '#f2efe8';
  ctx.font = '700 30px sans-serif';
  ctx.fillText('AROGYASETU 3D CLINIC', 112, 86);
  ctx.fillStyle = '#ecc27a';
  ctx.font = '500 18px monospace';
  ctx.fillText('OPD CONSULTATION · ROOM 101', 112, 126);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createWindowViewTexture(maxAniso: number, dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (dark) {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.55, '#1e293b');
    grad.addColorStop(0.75, '#334155');
    grad.addColorStop(1, '#0e1012');
  } else {
    grad.addColorStop(0, '#7dd3fc');
    grad.addColorStop(0.6, '#e0f2fe');
    grad.addColorStop(0.68, '#d9f99d');
    grad.addColorStop(1, '#4ade80');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Moon or Sun
  ctx.fillStyle = dark ? 'rgba(236, 194, 122, 0.85)' : 'rgba(254, 249, 195, 0.9)';
  ctx.beginPath();
  ctx.arc(380, 110, 42, 0, Math.PI * 2);
  ctx.fill();

  // Architectural skyline / trees
  ctx.fillStyle = dark ? '#0b0e11' : '#15803d';
  for (let i = 0; i < 6; i++) {
    const tx = 45 + i * 85;
    if (dark) {
      ctx.fillRect(tx - 24, 270 + (i % 3) * 28, 62, 240);
      ctx.fillStyle = 'rgba(236, 194, 122, 0.45)';
      ctx.fillRect(tx - 10, 295 + (i % 3) * 28, 10, 12);
      ctx.fillRect(tx + 12, 320 + (i % 3) * 28, 10, 12);
      ctx.fillStyle = '#0b0e11';
    } else {
      ctx.beginPath();
      ctx.arc(tx, 345 + (i % 2) * 14, 54, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.48)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class HospitalSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  // Theme-reactive materials
  private floorMesh!: THREE.Mesh;
  private wallMat!: THREE.MeshStandardMaterial;
  private wainscotMat!: THREE.MeshStandardMaterial;
  private winBackdropMat!: THREE.MeshBasicMaterial;
  private isDark = true;

  // Dynamic room elements
  private fanBlades!: THREE.Group;
  private doorPivot!: THREE.Group;
  private doorAngle = 0;
  private fanEnabled = true;

  // Doctor avatar rig
  private doctorHead!: THREE.Group;
  private doctorLeftForearm!: THREE.Group;
  private doctorRightForearm!: THREE.Group;
  private doctorMouth!: THREE.Mesh;
  private doctorSpeaking = false;

  // Patient avatar rig & 3-waypoint State Machine (IDLE -> WALK -> SIT)
  private patientGroup!: THREE.Group;
  private patientTorso!: THREE.Group;
  private patientHead!: THREE.Group;
  private patientMouth!: THREE.Mesh;
  private patientLeftArm!: THREE.Group;
  private patientRightArm!: THREE.Group;
  private patientLeftLeg!: THREE.Group;
  private patientRightLeg!: THREE.Group;
  private patientLeftShin!: THREE.Group;
  private patientRightShin!: THREE.Group;
  private patientPhase: InternalPatientPhase = 'idle_gate';
  private walkSegmentT = 0;
  private patientSitBlend = 0;
  private patientSpeaking = false;
  private lastEmittedState: CharacterState = 'IDLE';

  // Scroll-driven camera choreography (0.0 -> 0.5 -> 1.0)
  private scrollProgress = 0;
  private manualOrbitActive = false;

  // Optional custom .GLB model
  private customGlbGroup: THREE.Object3D | null = null;
  private customMixer: THREE.AnimationMixer | null = null;

  private callbacks: HospitalSceneCallbacks;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, darkInitial: boolean, callbacks: HospitalSceneCallbacks = {}) {
    this.container = container;
    this.isDark = darkInitial;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    const bgHex = darkInitial ? '#0e1012' : '#dfe4ea';
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, 10, 22);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 40);
    this.camera.position.copy(_camPosA);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onContextLost?.();
    });

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // OrbitControls — wheel zoom disabled so page scroll smoothly drives the 0%->50%->100% camera track!
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(_targetA);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.enableZoom = false;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = 0.42;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.minAzimuthAngle = -Math.PI * 0.45;
    this.controls.maxAzimuthAngle = Math.PI * 0.48;
    this.controls.addEventListener('start', () => {
      this.manualOrbitActive = true;
    });
    this.controls.update();

    this.setupLighting();
    this.buildRoom();
    this.buildFurnitureAndTransparentGlass();
    this.buildDoctorAvatar();
    this.buildPatientAvatar();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.clock.start();
    this.tick();
  }

  private emitState(state: CharacterState) {
    if (state !== this.lastEmittedState) {
      this.lastEmittedState = state;
      this.callbacks.onPatientStateChange?.(state);
    }
  }

  private setupLighting() {
    const hemi = new THREE.HemisphereLight('#d8e6f3', '#272420', 0.9);
    hemi.position.set(0, 4, 0);
    this.scene.add(hemi);

    // Warm architectural amber-daylight key light
    const keyLight = new THREE.DirectionalLight('#fff2db', 1.55);
    keyLight.position.set(4.2, 4.6, 2.2);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 14;
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    // Soft overhead clinic glow + subtle warm rim
    const ceilingLight = new THREE.PointLight('#f2efe8', 1.05, 9, 1.5);
    ceilingLight.position.set(0, 2.95, 0.2);
    this.scene.add(ceilingLight);

    const glassAccent = new THREE.PointLight('#ecc27a', 0.45, 3.2, 2);
    glassAccent.position.set(0.06, 1.35, 0.35);
    this.scene.add(glassAccent);
  }

  private buildRoom() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const roomGroup = new THREE.Group();

    // Tiled clinical floor
    const floorMat = new THREE.MeshStandardMaterial({
      map: createFloorTexture(maxAniso, this.isDark),
      roughness: 0.44,
      metalness: 0.08,
    });
    this.floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 6.8), floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.receiveShadow = true;
    roomGroup.add(this.floorMesh);

    // Examination rug under desk
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 0.018, 2.8),
      new THREE.MeshStandardMaterial({ color: '#27323a', roughness: 0.9, metalness: 0.0 })
    );
    rug.position.set(0, 0.009, 0.35);
    rug.receiveShadow = true;
    roomGroup.add(rug);

    // Walls
    this.wallMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? '#1d2227' : '#f3f4f6',
      roughness: 0.84,
      metalness: 0.02,
    });
    this.wainscotMat = new THREE.MeshStandardMaterial({
      color: this.isDark ? '#161a1e' : '#dbe3e8',
      roughness: 0.62,
      metalness: 0.06,
    });
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: '#d99a2b',
      roughness: 0.3,
      metalness: 0.82,
    });

    // Back wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.3, 0.14), this.wallMat);
    backWall.position.set(0, 1.65, -2.55);
    backWall.receiveShadow = true;
    roomGroup.add(backWall);

    const backWainscot = new THREE.Mesh(new THREE.BoxGeometry(7.56, 1.05, 0.04), this.wainscotMat);
    backWainscot.position.set(0, 0.525, -2.47);
    roomGroup.add(backWainscot);

    const backRail = new THREE.Mesh(new THREE.BoxGeometry(7.56, 0.04, 0.06), brassTrimMat);
    backRail.position.set(0, 1.06, -2.46);
    roomGroup.add(backRail);

    // Hospital Plaque
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.62, 0.04),
      new THREE.MeshStandardMaterial({
        map: createWallPlaqueTexture(maxAniso),
        roughness: 0.32,
        metalness: 0.18,
      })
    );
    plaque.position.set(0, 2.26, -2.45);
    roomGroup.add(plaque);

    // Right wall + Window
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 6.8), this.wallMat);
    rightWall.position.set(3.8, 1.65, 0.85);
    rightWall.receiveShadow = true;
    roomGroup.add(rightWall);

    const windowGroup = new THREE.Group();
    windowGroup.position.set(3.71, 1.82, -0.35);
    windowGroup.rotation.y = -Math.PI / 2;

    const windowFrameMat = new THREE.MeshStandardMaterial({ color: '#2a2f34', roughness: 0.35, metalness: 0.55 });
    this.winBackdropMat = new THREE.MeshBasicMaterial({ map: createWindowViewTexture(maxAniso, this.isDark) });
    const winBackdrop = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.24), this.winBackdropMat);
    winBackdrop.position.z = 0.01;
    windowGroup.add(winBackdrop);

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.09, 0.09), windowFrameMat);
    topBar.position.y = 0.64;
    const botSill = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.09, 0.16), windowFrameMat);
    botSill.position.y = -0.64;
    const leftBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.32, 0.09), windowFrameMat);
    leftBar.position.x = -0.89;
    const rightBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.32, 0.09), windowFrameMat);
    rightBar.position.x = 0.89;
    const midV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.24, 0.06), windowFrameMat);
    const midH = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 0.06), windowFrameMat);
    midH.position.y = 0.12;
    windowGroup.add(topBar, botSill, leftBar, rightBar, midV, midH);
    roomGroup.add(windowGroup);

    // Left wall with Doorway opening
    const leftWallBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 3.65), this.wallMat);
    leftWallBack.position.set(-3.8, 1.65, -0.72);
    const leftWallFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.3, 1.95), this.wallMat);
    leftWallFront.position.set(-3.8, 1.65, 3.28);
    const leftWallHeader = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.02, 1.22), this.wallMat);
    leftWallHeader.position.set(-3.8, 2.79, 1.7);
    roomGroup.add(leftWallBack, leftWallFront, leftWallHeader);

    // Door Frame
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: '#2a2f34', roughness: 0.42, metalness: 0.25 });
    const jambA = new THREE.Mesh(new THREE.BoxGeometry(0.19, 2.3, 0.08), doorFrameMat);
    jambA.position.set(-3.8, 1.15, 1.12);
    const jambB = new THREE.Mesh(new THREE.BoxGeometry(0.19, 2.3, 0.08), doorFrameMat);
    jambB.position.set(-3.8, 1.15, 2.28);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.08, 1.24), doorFrameMat);
    lintel.position.set(-3.8, 2.28, 1.7);
    roomGroup.add(jambA, jambB, lintel);

    // Hinged Timber Door
    this.doorPivot = new THREE.Group();
    this.doorPivot.position.set(-3.76, 0, 1.16);
    const doorMat = new THREE.MeshStandardMaterial({ color: '#8a5a2b', roughness: 0.56, metalness: 0.06 });
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.24, 1.08), doorMat);
    doorLeaf.position.set(0, 1.12, 0.54);
    doorLeaf.castShadow = true;
    const doorWindow = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.72, 0.24),
      new THREE.MeshStandardMaterial({ color: '#9dbbd1', roughness: 0.15, transparent: true, opacity: 0.42 })
    );
    doorWindow.position.set(0, 1.56, 0.74);
    const handleIn = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.14), brassTrimMat);
    handleIn.position.set(0.04, 1.04, 0.94);
    this.doorPivot.add(doorLeaf, doorWindow, handleIn);
    roomGroup.add(this.doorPivot);

    // Ceiling light panel + Rotating ceiling fan
    const ceilingLightPanel = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.05, 0.7),
      new THREE.MeshStandardMaterial({
        color: '#f7f6f3',
        emissive: '#ecc27a',
        emissiveIntensity: 0.55,
        roughness: 0.2,
      })
    );
    ceilingLightPanel.position.set(0, 3.24, -0.8);
    roomGroup.add(ceilingLightPanel);

    const fanGroup = new THREE.Group();
    fanGroup.position.set(0, 3.25, 0.45);
    const steelMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.28, metalness: 0.8 });
    const fanCanopy = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.07, 0.08, 16), steelMat);
    fanCanopy.position.y = -0.04;
    const fanRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 12), steelMat);
    fanRod.position.y = -0.25;
    fanGroup.add(fanCanopy, fanRod);

    this.fanBlades = new THREE.Group();
    this.fanBlades.position.y = -0.46;
    const motorHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 20), brassTrimMat);
    this.fanBlades.add(motorHousing);

    const bladeMat = new THREE.MeshStandardMaterial({ color: '#2a2f34', roughness: 0.35, metalness: 0.5 });
    for (let i = 0; i < 3; i++) {
      const holder = new THREE.Group();
      holder.rotation.y = (i * Math.PI * 2) / 3;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.018, 0.15), bladeMat);
      blade.position.x = 0.52;
      blade.rotation.x = 0.12;
      blade.castShadow = true;
      holder.add(blade);
      this.fanBlades.add(holder);
    }
    fanGroup.add(this.fanBlades);
    roomGroup.add(fanGroup);

    // Corner medical cabinet + indoor plant
    const cabGroup = new THREE.Group();
    cabGroup.position.set(-2.65, 0, -1.95);
    const cabBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.55, 0.52),
      new THREE.MeshStandardMaterial({ color: '#2a2f34', roughness: 0.42, metalness: 0.15 })
    );
    cabBody.position.y = 0.775;
    cabBody.castShadow = true;
    const cabAccent = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.56, 0.04), brassTrimMat);
    cabAccent.position.set(0, 1.14, 0.25);
    cabGroup.add(cabBody, cabAccent);
    roomGroup.add(cabGroup);

    const plantGroup = new THREE.Group();
    plantGroup.position.set(2.85, 0, -1.85);
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.16, 0.38, 16),
      new THREE.MeshStandardMaterial({ color: '#8a5a2b', roughness: 0.72 })
    );
    pot.position.y = 0.19;
    plantGroup.add(pot);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#2e6f56', roughness: 0.6 });
    for (let i = 0; i < 6; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 6), leafMat);
      const ang = (i / 6) * Math.PI * 2;
      leaf.position.set(Math.cos(ang) * 0.1, 0.58, Math.sin(ang) * 0.1);
      leaf.rotation.z = -Math.cos(ang) * 0.45;
      leaf.rotation.x = Math.sin(ang) * 0.45;
      plantGroup.add(leaf);
    }
    roomGroup.add(plantGroup);

    this.scene.add(roomGroup);
  }

  private buildFurnitureAndTransparentGlass() {
    const shadowTex = createContactShadowTexture();
    const makeShadow = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, d),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.55 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.022, z);
      this.scene.add(m);
    };

    const deskGroup = new THREE.Group();
    deskGroup.position.set(0, 0, -0.25);

    const timberMat = new THREE.MeshStandardMaterial({ color: '#784e2c', roughness: 0.5, metalness: 0.06 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#15181b', roughness: 0.3, metalness: 0.8 });
    const brushedGoldMat = new THREE.MeshStandardMaterial({ color: '#d99a2b', roughness: 0.24, metalness: 0.88 });

    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.07, 0.96), timberMat);
    deskTop.position.y = 0.78;
    deskTop.castShadow = true;
    deskTop.receiveShadow = true;
    deskGroup.add(deskTop);

    const modesty = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.54, 0.04),
      new THREE.MeshStandardMaterial({ color: '#22272c', roughness: 0.65 })
    );
    modesty.position.set(0, 0.46, 0.34);
    deskGroup.add(modesty);

    [
      [-0.96, -0.4],
      [0.96, -0.4],
      [-0.96, 0.4],
      [0.96, 0.4],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.75, 0.06), darkMetalMat);
      leg.position.set(lx, 0.375, lz);
      leg.castShadow = true;
      deskGroup.add(leg);
    });

    // Doctor's Laptop
    const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.28), darkMetalMat);
    laptopBase.position.set(-0.56, 0.825, -0.14);
    const laptopLid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.27, 0.018), darkMetalMat);
    laptopLid.position.set(-0.56, 0.95, -0.02);
    laptopLid.rotation.x = -0.22;
    const laptopGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.38, 0.23),
      new THREE.MeshBasicMaterial({ color: '#9dbbd1' })
    );
    laptopGlow.position.set(-0.56, 0.95, -0.032);
    laptopGlow.rotation.y = Math.PI;
    laptopGlow.rotation.x = 0.22;
    deskGroup.add(laptopBase, laptopLid, laptopGlow);

    // Transparent Glass Consultation Screen (Step 2: transparent: true, opacity: 0.3, HTML rendered on top when zoomed!)
    const glassFrameGroup = new THREE.Group();
    glassFrameGroup.position.set(0.06, 0.815, 0.2);

    const railBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.04, 0.08), darkMetalMat);
    railBase.position.y = 0.02;
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.76, 12), brushedGoldMat);
    postL.position.set(-0.68, 0.4, 0);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.76, 12), brushedGoldMat);
    postR.position.set(0.68, 0.4, 0);
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.024, 0.03), brushedGoldMat);
    topTrim.position.set(0, 0.78, 0);
    glassFrameGroup.add(railBase, postL, postR, topTrim);

    // Real crystal-clear transparent glass plane (opacity: 0.3 as requested!)
    const glassPaneMat = new THREE.MeshPhysicalMaterial({
      color: '#9dbbd1',
      roughness: 0.06,
      metalness: 0.08,
      transparent: true,
      opacity: 0.3,
      clearcoat: 1.0,
      depthWrite: false,
    });
    const glassPane = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.72, 0.016), glassPaneMat);
    glassPane.position.set(0, 0.4, 0);
    glassPane.renderOrder = 2;
    glassFrameGroup.add(glassPane);

    // Subtle glowing amber corner brackets on glass edge
    const edgeGlow = new THREE.Mesh(
      new THREE.BoxGeometry(1.34, 0.012, 0.022),
      new THREE.MeshBasicMaterial({ color: '#ecc27a' })
    );
    edgeGlow.position.set(0, 0.045, 0);
    glassFrameGroup.add(edgeGlow);

    deskGroup.add(glassFrameGroup);
    this.scene.add(deskGroup);
    makeShadow(2.4, 1.25, 0, -0.25);

    // Chair 1: Doctor's chair
    const docChair = this.createOfficeChair('#1e242a', true);
    docChair.position.set(0, 0, -1.08);
    this.scene.add(docChair);
    makeShadow(0.85, 0.85, 0, -1.08);

    // Chair 2: Patient's chair facing doctor
    const patChair = this.createOfficeChair('#3c5a70', false);
    patChair.position.set(0, 0, 1.24);
    patChair.rotation.y = Math.PI;
    this.scene.add(patChair);
    makeShadow(0.82, 0.82, 0, 1.24);
  }

  private createOfficeChair(cushionHex: string, isSwivel: boolean): THREE.Group {
    const group = new THREE.Group();
    const cushionMat = new THREE.MeshStandardMaterial({ color: cushionHex, roughness: 0.65, metalness: 0.05 });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#2a2f34', roughness: 0.28, metalness: 0.82 });

    if (isSwivel) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.045, 0.42, 12), frameMat);
      stem.position.y = 0.24;
      group.add(stem);
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.032, 0.04), frameMat);
        spoke.position.set(Math.cos(ang) * 0.16, 0.05, Math.sin(ang) * 0.16);
        spoke.rotation.y = -ang;
        group.add(spoke);
      }
    } else {
      [
        [-0.22, -0.22],
        [0.22, -0.22],
        [-0.22, 0.22],
        [0.22, 0.22],
      ].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.46, 10), frameMat);
        leg.position.set(lx, 0.23, lz);
        leg.castShadow = true;
        group.add(leg);
      });
    }

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.52), cushionMat);
    seat.position.y = 0.48;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.08), cushionMat);
    back.position.set(0, 0.78, -0.23);
    back.castShadow = true;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.36), frameMat);
    armL.position.set(-0.27, 0.66, -0.02);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.36), frameMat);
    armR.position.set(0.27, 0.66, -0.02);

    group.add(seat, back, armL, armR);
    return group;
  }

  private buildDoctorAvatar() {
    const doc = new THREE.Group();
    doc.position.set(0, 0, -1.02);

    const coatMat = new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.62, metalness: 0.02 });
    const scrubMat = new THREE.MeshStandardMaterial({ color: '#3c5a70', roughness: 0.7 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#d89b72', roughness: 0.6 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#15181b', roughness: 0.85 });
    const stethMat = new THREE.MeshStandardMaterial({ color: '#d99a2b', roughness: 0.3, metalness: 0.75 });

    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.3), hairMat);
    pelvis.position.set(0, 0.56, 0.02);
    doc.add(pelvis);

    [-0.11, 0.11].forEach((x) => {
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.13, 0.42), hairMat);
      thigh.position.set(x, 0.56, 0.24);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.12), hairMat);
      shin.position.set(x, 0.31, 0.41);
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.22), hairMat);
      shoe.position.set(x, 0.05, 0.46);
      doc.add(thigh, shin, shoe);
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.26), coatMat);
    torso.position.set(0, 0.89, 0);
    torso.castShadow = true;
    const scrubV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.27), scrubMat);
    scrubV.position.set(0, 0.91, 0.01);
    doc.add(torso, scrubV);

    const stethArc = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.016, 8, 18, Math.PI * 1.15), stethMat);
    stethArc.position.set(0, 1.11, 0.07);
    stethArc.rotation.x = Math.PI * 0.42;
    doc.add(stethArc);

    this.doctorHead = new THREE.Group();
    this.doctorHead.position.set(0, 1.24, 0.02);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 12), skinMat);
    neck.position.y = -0.04;
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 18), skinMat);
    headMesh.position.y = 0.11;
    headMesh.castShadow = true;
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.156, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hairCap.position.set(0, 0.12, -0.01);

    const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), eyeMat);
    eyeL.position.set(-0.05, 0.13, 0.135);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.05;

    const lensL = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 6, 16), stethMat);
    lensL.position.set(-0.052, 0.13, 0.148);
    const lensR = lensL.clone();
    lensR.position.x = 0.052;

    this.doctorMouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.016, 0.02),
      new THREE.MeshBasicMaterial({ color: '#7f1d1d' })
    );
    this.doctorMouth.position.set(0, 0.05, 0.142);

    this.doctorHead.add(neck, headMesh, hairCap, eyeL, eyeR, lensL, lensR, this.doctorMouth);
    doc.add(this.doctorHead);

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.26, 1.07, 0.02);
      const upper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.11), coatMat);
      upper.position.set(0, -0.12, 0.06);
      upper.rotation.x = -0.35;
      shoulder.add(upper);

      const forearm = new THREE.Group();
      forearm.position.set(0, -0.24, 0.12);
      const lower = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.34), coatMat);
      lower.position.set(0, 0, 0.16);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), skinMat);
      hand.position.set(0, -0.01, 0.34);
      forearm.add(lower, hand);
      shoulder.add(forearm);
      doc.add(shoulder);
      return forearm;
    };

    this.doctorLeftForearm = buildArm(-1);
    this.doctorRightForearm = buildArm(1);

    this.scene.add(doc);
  }

  private buildPatientAvatar() {
    this.patientGroup = new THREE.Group();
    this.patientGroup.position.set(-3.85, 0, 1.65);
    this.patientGroup.rotation.y = Math.PI / 2;

    const shirtMat = new THREE.MeshStandardMaterial({ color: '#d99a2b', roughness: 0.62, metalness: 0.06 });
    const collarMat = new THREE.MeshStandardMaterial({ color: '#f2efe8', roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: '#cf8e63', roughness: 0.62 });
    const hairMat = new THREE.MeshStandardMaterial({ color: '#15181b', roughness: 0.85 });
    const jeansMat = new THREE.MeshStandardMaterial({ color: '#2a343d', roughness: 0.78 });

    this.patientTorso = new THREE.Group();
    this.patientTorso.position.set(0, 0.92, 0);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.24), shirtMat);
    chest.position.y = 0.24;
    chest.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.05, 12), collarMat);
    collar.position.y = 0.5;
    this.patientTorso.add(chest, collar);

    this.patientHead = new THREE.Group();
    this.patientHead.position.set(0, 0.56, 0);
    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 18), skinMat);
    headMesh.position.y = 0.13;
    headMesh.castShadow = true;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.151, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.set(0, 0.145, -0.01);

    const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), eyeMat);
    eyeL.position.set(-0.048, 0.145, 0.132);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.048;

    this.patientMouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.016, 0.02),
      new THREE.MeshBasicMaterial({ color: '#7f1d1d' })
    );
    this.patientMouth.position.set(0, 0.068, 0.138);

    this.patientHead.add(headMesh, hair, eyeL, eyeR, this.patientMouth);
    this.patientTorso.add(this.patientHead);

    const makePatientArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.25, 0.44, 0);
      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.1), shirtMat);
      sleeve.position.y = -0.13;
      const fore = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.26, 0.085), skinMat);
      fore.position.y = -0.37;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), skinMat);
      hand.position.y = -0.52;
      arm.add(sleeve, fore, hand);
      return arm;
    };

    this.patientLeftArm = makePatientArm(-1);
    this.patientRightArm = makePatientArm(1);
    this.patientTorso.add(this.patientLeftArm, this.patientRightArm);

    const makePatientLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.11, 0.0, 0);
      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.44, 0.135), jeansMat);
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      hip.add(thigh);

      const shinGroup = new THREE.Group();
      shinGroup.position.set(0, -0.44, 0);
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.42, 0.115), jeansMat);
      shin.position.y = -0.21;
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.08, 0.22), hairMat);
      shoe.position.set(0, -0.44, 0.04);
      shinGroup.add(shin, shoe);
      hip.add(shinGroup);
      return { hip, shinGroup };
    };

    const leftLeg = makePatientLeg(-1);
    const rightLeg = makePatientLeg(1);
    this.patientLeftLeg = leftLeg.hip;
    this.patientLeftShin = leftLeg.shinGroup;
    this.patientRightLeg = rightLeg.hip;
    this.patientRightShin = rightLeg.shinGroup;

    this.patientTorso.add(this.patientLeftLeg, this.patientRightLeg);
    this.patientGroup.add(this.patientTorso);
    this.scene.add(this.patientGroup);
  }

  public setDarkTheme(dark: boolean) {
    if (this.isDark === dark) return;
    this.isDark = dark;
    const bgHex = dark ? '#0e1012' : '#dfe4ea';
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, 10, 22);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const fm = this.floorMesh.material as THREE.MeshStandardMaterial;
    fm.map?.dispose();
    fm.map = createFloorTexture(maxAniso, dark);
    fm.needsUpdate = true;

    this.wallMat.color.set(dark ? '#1d2227' : '#f3f4f6');
    this.wainscotMat.color.set(dark ? '#161a1e' : '#dbe3e8');

    this.winBackdropMat.map?.dispose();
    this.winBackdropMat.map = createWindowViewTexture(maxAniso, dark);
    this.winBackdropMat.needsUpdate = true;
  }

  public setScrollProgress(progress01: number) {
    this.scrollProgress = THREE.MathUtils.clamp(progress01, 0, 1);
    this.manualOrbitActive = false;
  }

  public setSpeakingState(patientSpeaking: boolean, doctorSpeaking: boolean) {
    this.patientSpeaking = patientSpeaking;
    this.doctorSpeaking = doctorSpeaking;
  }

  public triggerPatientEntry() {
    this.patientPhase = 'walk_mid';
    this.walkSegmentT = 0;
    this.patientSitBlend = 0;
    this.patientGroup.position.set(-3.85, 0, 1.65);
    this.patientGroup.rotation.y = Math.PI / 2;
    this.patientTorso.position.y = 0.92;
    this.emitState('WALK');
  }

  public seatPatientImmediately() {
    this.patientPhase = 'seated';
    this.patientSitBlend = 1;
    this.patientGroup.position.set(0, 0, 1.24);
    this.patientGroup.rotation.y = Math.PI;
    this.patientTorso.position.y = 0.54;
    this.emitState('SIT');
  }

  public setFanEnabled(enabled: boolean) {
    this.fanEnabled = enabled;
  }

  public loadCustomGlbFile(file: File) {
    const loader = new GLTFLoader();
    const url = URL.createObjectURL(file);
    loader.load(
      url,
      (gltf) => {
        URL.revokeObjectURL(url);
        if (this.customGlbGroup) {
          this.scene.remove(this.customGlbGroup);
          this.customGlbGroup = null;
        }
        if (this.customMixer) {
          this.customMixer.stopAllAction();
          this.customMixer = null;
        }

        const model = gltf.scene;
        model.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const m = child as THREE.Mesh;
            m.castShadow = !this.isSoftwareGl;
            m.receiveShadow = true;
          }
        });

        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        model.scale.setScalar(1.65 / maxDim);

        const scaledBox = new THREE.Box3().setFromObject(model);
        const center = scaledBox.getCenter(new THREE.Vector3());
        model.position.set(1.75 - center.x, -scaledBox.min.y, 0.85 - center.z);

        this.scene.add(model);
        this.customGlbGroup = model;

        if (gltf.animations && gltf.animations.length > 0) {
          this.customMixer = new THREE.AnimationMixer(model);
          gltf.animations.forEach((clip) => this.customMixer?.clipAction(clip).play());
        }
        this.callbacks.onGlbLoaded?.(file.name);
      },
      undefined,
      (err) => {
        URL.revokeObjectURL(url);
        this.callbacks.onGlbError?.(err instanceof Error ? err.message : 'Failed to load GLB file');
      }
    );
  }

  private handleResize() {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 280);
    const height = Math.max(this.container.clientHeight, 220);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private updateAnimations(delta: number, elapsed: number) {
    if (this.fanEnabled) {
      this.fanBlades.rotation.y += delta * 5.0;
    }

    // Doctor typing + nodding + speaking
    const typingSpeed = this.doctorSpeaking ? 2.6 : 8.5;
    this.doctorLeftForearm.rotation.x = Math.sin(elapsed * typingSpeed) * 0.07;
    this.doctorRightForearm.rotation.x = this.doctorSpeaking
      ? -0.35 + Math.sin(elapsed * 5.5) * 0.16
      : Math.cos(elapsed * typingSpeed) * 0.07;

    const nodWave = Math.sin(elapsed * 0.85) > 0.72 ? Math.sin(elapsed * 5.5) * 0.12 : 0;
    this.doctorHead.rotation.x = THREE.MathUtils.damp(
      this.doctorHead.rotation.x,
      this.doctorSpeaking ? Math.sin(elapsed * 4.0) * 0.08 : nodWave,
      6,
      delta
    );
    this.doctorHead.rotation.y = Math.sin(elapsed * 0.55) * 0.12;
    this.doctorMouth.scale.y = this.doctorSpeaking ? 1 + Math.abs(Math.sin(elapsed * 14)) * 2.2 : 1;

    // Patient 3-Waypoint State Machine: Gate (-3.85, 1.65) -> Mid (-1.45, 1.55) -> Chair (0, 1.24)
    let targetDoorAngle = 0;

    const applyWalkCycle = () => {
      const stride = Math.sin(elapsed * 8.0) * 0.54;
      this.patientLeftLeg.rotation.x = stride;
      this.patientRightLeg.rotation.x = -stride;
      this.patientLeftShin.rotation.x = Math.max(0, -stride * 0.45);
      this.patientRightShin.rotation.x = Math.max(0, stride * 0.45);
      this.patientLeftArm.rotation.x = -stride * 0.6;
      this.patientRightArm.rotation.x = stride * 0.6;
      this.patientTorso.position.y = 0.92 + Math.abs(Math.sin(elapsed * 8.0)) * 0.026;
    };

    if (this.patientPhase === 'walk_mid') {
      targetDoorAngle = -1.25;
      this.walkSegmentT = Math.min(1, this.walkSegmentT + delta * 0.62);
      const x = THREE.MathUtils.lerp(-3.85, -1.45, this.walkSegmentT);
      const z = THREE.MathUtils.lerp(1.65, 1.55, this.walkSegmentT);
      this.patientGroup.position.set(x, 0, z);
      this.patientGroup.rotation.y = Math.PI / 2;
      applyWalkCycle();
      if (this.walkSegmentT >= 1) {
        this.walkSegmentT = 0;
        this.patientPhase = 'walk_chair';
      }
    } else if (this.patientPhase === 'walk_chair') {
      targetDoorAngle = 0;
      this.walkSegmentT = Math.min(1, this.walkSegmentT + delta * 0.68);
      const x = THREE.MathUtils.lerp(-1.45, 0.0, this.walkSegmentT);
      const z = THREE.MathUtils.lerp(1.55, 1.44, this.walkSegmentT);
      this.patientGroup.position.set(x, 0, z);
      this.patientGroup.rotation.y = Math.PI / 2;
      applyWalkCycle();
      if (this.walkSegmentT >= 1) {
        this.patientPhase = 'turning';
      }
    } else if (this.patientPhase === 'turning') {
      targetDoorAngle = 0;
      this.patientGroup.rotation.y = THREE.MathUtils.damp(this.patientGroup.rotation.y, Math.PI, 6.5, delta);
      this.patientGroup.position.z = THREE.MathUtils.damp(this.patientGroup.position.z, 1.24, 5.5, delta);
      this.patientLeftLeg.rotation.x = THREE.MathUtils.damp(this.patientLeftLeg.rotation.x, 0, 8, delta);
      this.patientRightLeg.rotation.x = THREE.MathUtils.damp(this.patientRightLeg.rotation.x, 0, 8, delta);
      if (Math.abs(this.patientGroup.rotation.y - Math.PI) < 0.05) {
        this.patientPhase = 'sitting';
        this.emitState('SIT');
      }
    } else if (this.patientPhase === 'sitting' || this.patientPhase === 'seated') {
      targetDoorAngle = 0;
      this.patientSitBlend = THREE.MathUtils.damp(this.patientSitBlend, 1, 5.2, delta);
      this.patientGroup.position.x = THREE.MathUtils.damp(this.patientGroup.position.x, 0, 6, delta);
      this.patientGroup.position.z = THREE.MathUtils.damp(this.patientGroup.position.z, 1.24, 6, delta);
      this.patientGroup.rotation.y = THREE.MathUtils.damp(this.patientGroup.rotation.y, Math.PI, 6, delta);

      this.patientTorso.position.y = THREE.MathUtils.lerp(0.92, 0.54, this.patientSitBlend);
      this.patientLeftLeg.rotation.x = THREE.MathUtils.lerp(0, -Math.PI / 2, this.patientSitBlend);
      this.patientRightLeg.rotation.x = THREE.MathUtils.lerp(0, -Math.PI / 2, this.patientSitBlend);
      this.patientLeftShin.rotation.x = THREE.MathUtils.lerp(0, Math.PI / 2, this.patientSitBlend);
      this.patientRightShin.rotation.x = THREE.MathUtils.lerp(0, Math.PI / 2, this.patientSitBlend);

      if (this.patientSpeaking) {
        this.patientMouth.scale.y = 1 + Math.abs(Math.sin(elapsed * 15)) * 2.5;
        this.patientRightArm.rotation.x = THREE.MathUtils.damp(
          this.patientRightArm.rotation.x,
          -0.95 + Math.sin(elapsed * 6.5) * 0.22,
          8,
          delta
        );
        this.patientHead.rotation.y = Math.sin(elapsed * 3.5) * 0.1;
      } else {
        this.patientMouth.scale.y = 1;
        this.patientRightArm.rotation.x = THREE.MathUtils.damp(this.patientRightArm.rotation.x, -0.35, 6, delta);
        this.patientLeftArm.rotation.x = THREE.MathUtils.damp(this.patientLeftArm.rotation.x, -0.35, 6, delta);
        this.patientHead.rotation.y = Math.sin(elapsed * 0.7) * 0.08;
      }

      if (this.patientPhase === 'sitting' && this.patientSitBlend > 0.96) {
        this.patientPhase = 'seated';
      }
    }

    this.doorAngle = THREE.MathUtils.damp(this.doorAngle, targetDoorAngle, 4.5, delta);
    this.doorPivot.rotation.y = this.doorAngle;

    if (this.customMixer) {
      this.customMixer.update(delta);
    }

    // Smooth Scroll-Driven Camera Choreography (0% -> 50% -> 100%)
    if (!this.manualOrbitActive) {
      const p = this.scrollProgress;
      if (p <= 0.5) {
        const localT = p / 0.5;
        const smooth = localT * localT * (3 - 2 * localT);
        _desiredCamPos.lerpVectors(_camPosA, _camPosB, smooth);
        _desiredTarget.lerpVectors(_targetA, _targetB, smooth);
      } else {
        const localT = (p - 0.5) / 0.5;
        const smooth = localT * localT * (3 - 2 * localT);
        _desiredCamPos.lerpVectors(_camPosB, _camPosC, smooth);
        _desiredTarget.lerpVectors(_targetB, _targetC, smooth);
      }

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredCamPos.x, 5.5, delta);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredCamPos.y, 5.5, delta);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredCamPos.z, 5.5, delta);

      this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _desiredTarget.x, 5.5, delta);
      this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _desiredTarget.y, 5.5, delta);
      this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _desiredTarget.z, 5.5, delta);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const delta = Math.min(this.clock.getDelta(), 0.1);
    const elapsed = this.clock.getElapsedTime();

    this.updateAnimations(delta, elapsed);
    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.controls.dispose();

    this.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
