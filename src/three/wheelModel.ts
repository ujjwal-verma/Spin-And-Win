import * as THREE from 'three';
import { Student, WheelFinish } from '../types';
import { WheelMaterialSet } from './materials';
import {
  createWheelFaceTexture,
  createRearBackplateTexture,
  FINISH_PALETTES,
} from './textures';

export const WHEEL_CENTER_Y = 3.25;
export const WHEEL_RADIUS = 2.14;
export const PEG_RING_RADIUS = 2.04;
export const WHEEL_THICKNESS = 0.24;

export interface WheelAssembly {
  root: THREE.Group;
  wheelGroup: THREE.Group;
  flapperPivot: THREE.Group;
  hubClickTarget: THREE.Mesh;
  confettiMesh: THREE.InstancedMesh;
  confettiStates: ConfettiParticle[];
  updateSlices: (
    students: Student[],
    finish: WheelFinish,
    maxAnisotropy: number,
    highlightIndex?: number
  ) => void;
  updateBackplate: (finish: WheelFinish, maxAnisotropy: number) => void;
  updateChaserBulbs: (mode: 'idle' | 'spinning' | 'celebrating', phase: number) => void;
  triggerConfetti: (finish: WheelFinish) => void;
  stepConfetti: (dt: number) => boolean;
  dispose: () => void;
}

export interface ConfettiParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  life: number;
  maxLife: number;
  scale: number;
}

const CONFETTI_COUNT = 130;
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function buildCompleteWheelModel(
  mats: WheelMaterialSet,
  initialStudents: Student[],
  finish: WheelFinish,
  maxAnisotropy: number
): WheelAssembly {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // =========================================================================
  // 1. SCULPTED STEPPED PEDESTAL PLINTH (LatheGeometry grounded at y = 0)
  // =========================================================================
  const pedestalPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.68, 0.0),
    new THREE.Vector2(1.68, 0.08),
    new THREE.Vector2(1.58, 0.14),
    new THREE.Vector2(1.42, 0.16),
    new THREE.Vector2(1.36, 0.28),
    new THREE.Vector2(1.18, 0.34),
    new THREE.Vector2(1.06, 0.42),
    new THREE.Vector2(0.0, 0.42),
  ];
  const pedestalGeo = new THREE.LatheGeometry(pedestalPoints, 64);
  disposables.push(pedestalGeo);
  const pedestalMesh = new THREE.Mesh(pedestalGeo, mats.pedestalBase);
  pedestalMesh.castShadow = true;
  pedestalMesh.receiveShadow = true;
  root.add(pedestalMesh);

  // Machined brass inlay trim rings on the pedestal
  const lowerTrimGeo = new THREE.TorusGeometry(1.52, 0.028, 16, 72);
  lowerTrimGeo.rotateX(Math.PI / 2);
  disposables.push(lowerTrimGeo);
  const lowerTrimMesh = new THREE.Mesh(lowerTrimGeo, mats.primaryMetal);
  lowerTrimMesh.position.y = 0.15;
  lowerTrimMesh.castShadow = true;
  root.add(lowerTrimMesh);

  const upperTrimGeo = new THREE.TorusGeometry(1.12, 0.022, 16, 64);
  upperTrimGeo.rotateX(Math.PI / 2);
  disposables.push(upperTrimGeo);
  const upperTrimMesh = new THREE.Mesh(upperTrimGeo, mats.primaryMetal);
  upperTrimMesh.position.y = 0.39;
  root.add(upperTrimMesh);

  // =========================================================================
  // 2. TWIN ARCHITECTURAL A-FRAME UPRIGHTS (ExtrudeGeometry with bevels)
  // =========================================================================
  const uprightShape = new THREE.Shape();
  uprightShape.moveTo(-0.34, 0.0);
  uprightShape.lineTo(0.34, 0.0);
  uprightShape.bezierCurveTo(0.28, 0.9, 0.2, 1.9, 0.16, 2.95);
  uprightShape.absarc(0, 2.95, 0.16, 0, Math.PI, false);
  uprightShape.bezierCurveTo(-0.2, 1.9, -0.28, 0.9, -0.34, 0.0);

  // Architectural weight-relief slot cut into each upright
  const holePath = new THREE.Path();
  holePath.moveTo(-0.11, 0.45);
  holePath.lineTo(0.11, 0.45);
  holePath.lineTo(0.065, 2.25);
  holePath.lineTo(-0.065, 2.25);
  holePath.closePath();
  uprightShape.holes.push(holePath);

  const uprightGeo = new THREE.ExtrudeGeometry(uprightShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 24,
  });
  uprightGeo.translate(0, 0, -0.07);
  disposables.push(uprightGeo);

  // Left & Right splayed A-frame legs behind the wheel
  const legOffsets = [-0.58, 0.58];
  const legTilts = [-0.14, 0.14];
  legOffsets.forEach((xOff, idx) => {
    const leg = new THREE.Mesh(uprightGeo, mats.standBody);
    leg.position.set(xOff, 0.36, -0.54);
    leg.rotation.z = legTilts[idx];
    leg.rotation.y = idx === 0 ? 0.16 : -0.16;
    leg.castShadow = true;
    leg.receiveShadow = true;
    root.add(leg);

    // Brass base mounting flange plate at foot of each leg
    const flangeGeo = new THREE.BoxGeometry(0.74, 0.07, 0.32);
    disposables.push(flangeGeo);
    const flange = new THREE.Mesh(flangeGeo, mats.primaryMetal);
    flange.position.set(xOff, 0.41, -0.54);
    flange.rotation.y = idx === 0 ? 0.16 : -0.16;
    flange.castShadow = true;
    root.add(flange);
  });

  // Structural horizontal cross-brace tying the uprights together
  const crossBraceGeo = new THREE.CylinderGeometry(0.075, 0.075, 1.05, 24);
  crossBraceGeo.rotateZ(Math.PI / 2);
  disposables.push(crossBraceGeo);
  const crossBrace = new THREE.Mesh(crossBraceGeo, mats.primaryMetal);
  crossBrace.position.set(0, 1.55, -0.54);
  crossBrace.castShadow = true;
  root.add(crossBrace);

  // Pedestal base hex bolts (InstancedMesh)
  const hexBoltGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.045, 6);
  disposables.push(hexBoltGeo);
  const boltCount = 12;
  const baseBolts = new THREE.InstancedMesh(hexBoltGeo, mats.accentMetal, boltCount);
  for (let i = 0; i < boltCount; i++) {
    const a = (i / boltCount) * Math.PI * 2;
    _dummy.position.set(Math.cos(a) * 1.24, 0.34, Math.sin(a) * 1.24);
    _dummy.rotation.set(0, a, 0);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    baseBolts.setMatrixAt(i, _dummy.matrix);
  }
  baseBolts.instanceMatrix.needsUpdate = true;
  baseBolts.computeBoundingSphere();
  root.add(baseBolts);

  // =========================================================================
  // 3. REAR AXLE HOUSING, BEARINGS & DRIVESHAFT (LatheGeometry)
  // =========================================================================
  const housingPoints = [
    new THREE.Vector2(0.0, -0.48),
    new THREE.Vector2(0.24, -0.48),
    new THREE.Vector2(0.32, -0.42),
    new THREE.Vector2(0.32, -0.26),
    new THREE.Vector2(0.38, -0.22),
    new THREE.Vector2(0.38, 0.14),
    new THREE.Vector2(0.28, 0.22),
    new THREE.Vector2(0.18, 0.26),
    new THREE.Vector2(0.0, 0.26),
  ];
  const housingGeo = new THREE.LatheGeometry(housingPoints, 48);
  housingGeo.rotateX(Math.PI / 2);
  disposables.push(housingGeo);
  const housingMesh = new THREE.Mesh(housingGeo, mats.standBody);
  housingMesh.position.set(0, WHEEL_CENTER_Y, -0.54);
  housingMesh.castShadow = true;
  root.add(housingMesh);

  // Brass rear end-cap and front bearing collar
  const endCapGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.09, 32);
  endCapGeo.rotateX(Math.PI / 2);
  disposables.push(endCapGeo);
  const endCap = new THREE.Mesh(endCapGeo, mats.primaryMetal);
  endCap.position.set(0, WHEEL_CENTER_Y, -1.03);
  endCap.castShadow = true;
  root.add(endCap);

  const collarGeo = new THREE.TorusGeometry(0.31, 0.036, 16, 48);
  disposables.push(collarGeo);
  const collar = new THREE.Mesh(collarGeo, mats.primaryMetal);
  collar.position.set(0, WHEEL_CENTER_Y, -0.34);
  root.add(collar);

  // Machined steel main shaft linking axle housing to wheel hub
  const shaftGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.72, 32);
  shaftGeo.rotateX(Math.PI / 2);
  disposables.push(shaftGeo);
  const shaft = new THREE.Mesh(shaftGeo, mats.steelShaft);
  shaft.position.set(0, WHEEL_CENTER_Y, -0.24);
  shaft.castShadow = true;
  root.add(shaft);

  // =========================================================================
  // 4. FORGED CROWN ARCH & SPRING-LOADED 3D POINTER FLAPPER (12 O'CLOCK)
  // =========================================================================
  const archCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, WHEEL_CENTER_Y + 0.12, -0.54),
    new THREE.Vector3(0, WHEEL_CENTER_Y + 1.45, -0.56),
    new THREE.Vector3(0, WHEEL_CENTER_Y + 2.48, -0.34),
    new THREE.Vector3(0, WHEEL_CENTER_Y + 2.66, 0.05),
    new THREE.Vector3(0, WHEEL_CENTER_Y + 2.44, 0.30),
  ]);
  const archGeo = new THREE.TubeGeometry(archCurve, 48, 0.068, 18, false);
  disposables.push(archGeo);
  const archMesh = new THREE.Mesh(archGeo, mats.standBody);
  archMesh.castShadow = true;
  root.add(archMesh);

  // Brass crown bracket housing at the tip of the arch
  const bracketGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.16, 24);
  bracketGeo.rotateX(Math.PI / 2);
  disposables.push(bracketGeo);
  const bracketMesh = new THREE.Mesh(bracketGeo, mats.primaryMetal);
  bracketMesh.position.set(0, WHEEL_CENTER_Y + 2.42, 0.30);
  bracketMesh.castShadow = true;
  root.add(bracketMesh);

  // Pivoting 3D pointer/flapper assembly positioned right above the 12 o'clock peg ring
  const flapperPivot = new THREE.Group();
  flapperPivot.position.set(0, WHEEL_CENTER_Y + 2.42, 0.31);
  root.add(flapperPivot);

  // Tapered beveled pointer blade (ExtrudeGeometry pointing down toward wheel center)
  const pointerShape = new THREE.Shape();
  pointerShape.moveTo(0, -0.49); // sharp tip reaching into peg ring (y = 3.25 + 1.93)
  pointerShape.lineTo(0.11, -0.14);
  pointerShape.quadraticCurveTo(0.12, 0.06, 0, 0.11);
  pointerShape.quadraticCurveTo(-0.12, 0.06, -0.11, -0.14);
  pointerShape.closePath();

  const pointerGeo = new THREE.ExtrudeGeometry(pointerShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.014,
    bevelSegments: 3,
  });
  pointerGeo.translate(0, 0, -0.0275);
  disposables.push(pointerGeo);

  const pointerMesh = new THREE.Mesh(pointerGeo, mats.pointerTip);
  pointerMesh.castShadow = true;
  flapperPivot.add(pointerMesh);

  // Brass pivot cap bolt on the flapper face
  const pivotCapGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.095, 24);
  pivotCapGeo.rotateX(Math.PI / 2);
  disposables.push(pivotCapGeo);
  const pivotCap = new THREE.Mesh(pivotCapGeo, mats.accentMetal);
  pivotCap.position.z = 0.03;
  flapperPivot.add(pivotCap);

  // Subtle metallic spine rib along the pointer blade
  const pointerSpineGeo = new THREE.BoxGeometry(0.028, 0.34, 0.092);
  disposables.push(pointerSpineGeo);
  const pointerSpine = new THREE.Mesh(pointerSpineGeo, mats.accentMetal);
  pointerSpine.position.set(0, -0.2, 0);
  flapperPivot.add(pointerSpine);

  // =========================================================================
  // 5. SPINNING WHEEL ASSEMBLY (wheelGroup pivoted at (0, WHEEL_CENTER_Y, 0))
  // =========================================================================
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, WHEEL_CENTER_Y, 0);
  root.add(wheelGroup);

  // Sculpted stepped outer bezel rim (LatheGeometry around Y, rotated onto XY plane)
  const rimProfile = [
    new THREE.Vector2(WHEEL_RADIUS - 0.03, -0.15),
    new THREE.Vector2(WHEEL_RADIUS + 0.17, -0.15),
    new THREE.Vector2(WHEEL_RADIUS + 0.21, -0.11),
    new THREE.Vector2(WHEEL_RADIUS + 0.21, 0.12),
    new THREE.Vector2(WHEEL_RADIUS + 0.16, 0.18),
    new THREE.Vector2(WHEEL_RADIUS + 0.04, 0.18),
    new THREE.Vector2(WHEEL_RADIUS - 0.01, 0.145),
    new THREE.Vector2(WHEEL_RADIUS - 0.03, 0.12),
    new THREE.Vector2(WHEEL_RADIUS - 0.03, -0.15),
  ];
  const rimGeo = new THREE.LatheGeometry(rimProfile, 96);
  rimGeo.rotateX(Math.PI / 2);
  disposables.push(rimGeo);
  const rimMesh = new THREE.Mesh(rimGeo, mats.rimMaterial);
  rimMesh.castShadow = true;
  rimMesh.receiveShadow = true;
  wheelGroup.add(rimMesh);

  // Inner metallic accent pinstripe ring nestled inside the bezel lip
  const innerLipGeo = new THREE.TorusGeometry(WHEEL_RADIUS + 0.015, 0.022, 14, 96);
  disposables.push(innerLipGeo);
  const innerLip = new THREE.Mesh(innerLipGeo, mats.accentMetal);
  innerLip.position.z = 0.155;
  wheelGroup.add(innerLip);

  // Solid wheel core drum
  const coreGeo = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_THICKNESS, 72);
  coreGeo.rotateX(Math.PI / 2);
  disposables.push(coreGeo);
  const coreMesh = new THREE.Mesh(coreGeo, mats.standBody);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  wheelGroup.add(coreMesh);

  // Front dial face (high-res CanvasTexture with student names)
  const frontFaceGeo = new THREE.CircleGeometry(WHEEL_RADIUS - 0.01, 96);
  disposables.push(frontFaceGeo);
  const frontFaceMesh = new THREE.Mesh(frontFaceGeo, mats.wheelFace);
  frontFaceMesh.position.z = WHEEL_THICKNESS / 2 + 0.008;
  frontFaceMesh.receiveShadow = true;
  wheelGroup.add(frontFaceMesh);

  // Rear engraved medallion backplate
  const rearFaceGeo = new THREE.CircleGeometry(WHEEL_RADIUS - 0.01, 72);
  rearFaceGeo.rotateY(Math.PI);
  disposables.push(rearFaceGeo);
  const rearFaceMesh = new THREE.Mesh(rearFaceGeo, mats.rearFace);
  rearFaceMesh.position.z = -WHEEL_THICKNESS / 2 - 0.008;
  rearFaceMesh.receiveShadow = true;
  wheelGroup.add(rearFaceMesh);

  // Multi-part machined center hub & clickable medallion
  const hubProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.36, 0.05),
    new THREE.Vector2(0.32, 0.09),
    new THREE.Vector2(0.28, 0.095),
    new THREE.Vector2(0.25, 0.145),
    new THREE.Vector2(0.18, 0.175),
    new THREE.Vector2(0.08, 0.195),
    new THREE.Vector2(0.0, 0.20),
  ];
  const hubGeo = new THREE.LatheGeometry(hubProfile, 48);
  hubGeo.rotateX(Math.PI / 2);
  disposables.push(hubGeo);
  const hubMesh = new THREE.Mesh(hubGeo, mats.primaryMetal);
  hubMesh.position.z = WHEEL_THICKNESS / 2 + 0.006;
  hubMesh.castShadow = true;
  wheelGroup.add(hubMesh);

  // Recessed inner dark enamel ring on hub
  const hubRingGeo = new THREE.TorusGeometry(0.255, 0.018, 12, 48);
  disposables.push(hubRingGeo);
  const hubRing = new THREE.Mesh(hubRingGeo, mats.standBody);
  hubRing.position.z = WHEEL_THICKNESS / 2 + 0.12;
  wheelGroup.add(hubRing);

  // Center jewel cap (clickable spin trigger)
  const capGeo = new THREE.SphereGeometry(0.15, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.55);
  capGeo.rotateX(Math.PI / 2);
  disposables.push(capGeo);
  const capMesh = new THREE.Mesh(capGeo, mats.accentMetal);
  capMesh.position.z = WHEEL_THICKNESS / 2 + 0.11;
  capMesh.castShadow = true;
  wheelGroup.add(capMesh);

  // 8 radial micro-bolts around the center hub collar
  const hubBolts = new THREE.InstancedMesh(hexBoltGeo, mats.accentMetal, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    _dummy.position.set(Math.cos(a) * 0.305, Math.sin(a) * 0.305, WHEEL_THICKNESS / 2 + 0.088);
    _dummy.rotation.set(Math.PI / 2, 0, a);
    _dummy.scale.setScalar(0.55);
    _dummy.updateMatrix();
    hubBolts.setMatrixAt(i, _dummy.matrix);
  }
  hubBolts.instanceMatrix.needsUpdate = true;
  hubBolts.computeBoundingSphere();
  wheelGroup.add(hubBolts);

  // Dedicated invisible hit proxy for fast raycasting (layer 1)
  const hubClickTarget = new THREE.Mesh(
    new THREE.CylinderGeometry(WHEEL_RADIUS * 0.98, WHEEL_RADIUS * 0.98, 0.36, 24),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hubClickTarget.geometry.rotateX(Math.PI / 2);
  hubClickTarget.layers.set(1);
  disposables.push(hubClickTarget.geometry, hubClickTarget.material as THREE.Material);
  wheelGroup.add(hubClickTarget);

  // =========================================================================
  // 6. DYNAMIC SLICE PARTS (3D Brass Rim Pegs + Raised Radial Divider Ribs)
  // =========================================================================
  const pegProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.044, 0.0),
    new THREE.Vector2(0.044, 0.025),
    new THREE.Vector2(0.028, 0.035),
    new THREE.Vector2(0.026, 0.14),
    new THREE.Vector2(0.036, 0.165),
    new THREE.Vector2(0.024, 0.195),
    new THREE.Vector2(0.0, 0.205),
  ];
  const pegGeo = new THREE.LatheGeometry(pegProfile, 16);
  pegGeo.rotateX(Math.PI / 2);
  disposables.push(pegGeo);

  const ribLength = WHEEL_RADIUS - 0.38;
  const ribGeo = new THREE.BoxGeometry(ribLength, 0.015, 0.016);
  ribGeo.translate(0.35 + ribLength / 2, 0, 0);
  disposables.push(ribGeo);

  let pegsInstanced: THREE.InstancedMesh | null = null;
  let ribsInstanced: THREE.InstancedMesh | null = null;
  let currentFaceTex: THREE.CanvasTexture | null = null;
  let currentRearTex: THREE.CanvasTexture | null = null;

  const updateSlices = (
    students: Student[],
    activeFinish: WheelFinish,
    anisotropy: number,
    highlightIndex: number = -1
  ) => {
    const count = Math.max(1, students.length);
    const sliceArc = (Math.PI * 2) / count;

    // Dispose old dynamic face texture
    if (currentFaceTex) {
      currentFaceTex.dispose();
    }
    currentFaceTex = createWheelFaceTexture(students, activeFinish, anisotropy, highlightIndex);
    mats.wheelFace.map = currentFaceTex;
    mats.wheelFace.needsUpdate = true;

    // Rebuild 3D brass rim pegs & raised radial divider ribs at slice boundaries
    if (pegsInstanced) {
      wheelGroup.remove(pegsInstanced);
      pegsInstanced.dispose();
    }
    if (ribsInstanced) {
      wheelGroup.remove(ribsInstanced);
      ribsInstanced.dispose();
    }

    const pegCount = Math.max(2, count);
    pegsInstanced = new THREE.InstancedMesh(pegGeo, mats.accentMetal, pegCount);
    pegsInstanced.castShadow = true;

    ribsInstanced = new THREE.InstancedMesh(ribGeo, mats.primaryMetal, count);

    for (let i = 0; i < count; i++) {
      const theta = i * sliceArc;

      // Peg sitting at exact slice boundary
      _dummy.position.set(
        Math.cos(theta) * PEG_RING_RADIUS,
        Math.sin(theta) * PEG_RING_RADIUS,
        WHEEL_THICKNESS / 2 + 0.008
      );
      _dummy.rotation.set(0, 0, theta);
      _dummy.scale.setScalar(count > 24 ? 0.78 : 1.0);
      _dummy.updateMatrix();
      pegsInstanced.setMatrixAt(i, _dummy.matrix);

      // Raised divider rib along slice boundary
      _dummy.position.set(0, 0, WHEEL_THICKNESS / 2 + 0.014);
      _dummy.rotation.set(0, 0, theta);
      _dummy.scale.set(1, count > 20 ? 0.75 : 1, 1);
      _dummy.updateMatrix();
      ribsInstanced.setMatrixAt(i, _dummy.matrix);
    }

    // If only 1 student, place a second opposite peg so visual symmetry holds
    if (count === 1) {
      _dummy.position.set(-PEG_RING_RADIUS, 0, WHEEL_THICKNESS / 2 + 0.008);
      _dummy.rotation.set(0, 0, Math.PI);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      pegsInstanced.setMatrixAt(1, _dummy.matrix);
    }

    pegsInstanced.instanceMatrix.needsUpdate = true;
    pegsInstanced.computeBoundingSphere();

    ribsInstanced.instanceMatrix.needsUpdate = true;
    ribsInstanced.computeBoundingSphere();

    wheelGroup.add(pegsInstanced);
    wheelGroup.add(ribsInstanced);
  };

  const updateBackplate = (activeFinish: WheelFinish, anisotropy: number) => {
    if (currentRearTex) {
      currentRearTex.dispose();
    }
    currentRearTex = createRearBackplateTexture(activeFinish, anisotropy);
    mats.rearFace.map = currentRearTex;
    mats.rearFace.needsUpdate = true;
  };

  // Initial population
  updateSlices(initialStudents, finish, maxAnisotropy, -1);
  updateBackplate(finish, maxAnisotropy);

  // =========================================================================
  // 6B. 24 3D MARQUEE RIM CHASER BULBS (Brass Sockets + Glowing Glass Globes)
  // =========================================================================
  const BULB_COUNT = 24;
  const BULB_RING_RADIUS = WHEEL_RADIUS + 0.105;

  const socketGeo = new THREE.CylinderGeometry(0.044, 0.052, 0.036, 16);
  socketGeo.rotateX(Math.PI / 2);
  const bulbGeo = new THREE.SphereGeometry(0.038, 16, 12);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  disposables.push(socketGeo, bulbGeo, bulbMat);

  const bulbSockets = new THREE.InstancedMesh(socketGeo, mats.accentMetal, BULB_COUNT);
  const chaserBulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, BULB_COUNT);

  for (let i = 0; i < BULB_COUNT; i++) {
    const theta = (i / BULB_COUNT) * Math.PI * 2;
    const bx = Math.cos(theta) * BULB_RING_RADIUS;
    const by = Math.sin(theta) * BULB_RING_RADIUS;

    _dummy.position.set(bx, by, 0.184);
    _dummy.rotation.set(0, 0, theta);
    _dummy.scale.setScalar(1);
    _dummy.updateMatrix();
    bulbSockets.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(bx, by, 0.214);
    _dummy.scale.set(1, 1, 0.85);
    _dummy.updateMatrix();
    chaserBulbs.setMatrixAt(i, _dummy.matrix);
  }
  bulbSockets.instanceMatrix.needsUpdate = true;
  bulbSockets.computeBoundingSphere();
  chaserBulbs.instanceMatrix.needsUpdate = true;
  chaserBulbs.computeBoundingSphere();

  wheelGroup.add(bulbSockets);
  wheelGroup.add(chaserBulbs);

  const bulbDimColor = new THREE.Color(0x523b18);
  const bulbWarmColor = new THREE.Color(0xdca84c);
  const bulbBrightColor = new THREE.Color(0xfff5d4);

  const updateChaserBulbs = (
    mode: 'idle' | 'spinning' | 'celebrating',
    phase: number
  ) => {
    for (let i = 0; i < BULB_COUNT; i++) {
      if (mode === 'idle') {
        // Warm architectural alternating static shimmer
        const intensity = i % 2 === 0 ? 0.72 : 0.42;
        _color.copy(bulbDimColor).lerp(bulbWarmColor, intensity);
      } else if (mode === 'spinning') {
        // Multi-head warm filament marquee chase synced to spin phase
        const wave = 0.5 + 0.5 * Math.sin((i / BULB_COUNT) * Math.PI * 6 - phase * 9.5);
        const crisp = Math.pow(wave, 2.2);
        _color.copy(bulbDimColor).lerp(bulbBrightColor, crisp);
      } else {
        // Celebratory alternating golden marquee flash on winner reveal
        const flash = 0.5 + 0.5 * Math.sin(phase * 14 + (i % 2 === 0 ? 0 : Math.PI));
        _color.copy(bulbWarmColor).lerp(bulbBrightColor, flash);
      }
      chaserBulbs.setColorAt(i, _color);
    }
    if (chaserBulbs.instanceColor) {
      chaserBulbs.instanceColor.needsUpdate = true;
    }
  };

  updateChaserBulbs('idle', 0);

  // =========================================================================
  // 7. 3D METALLIC CONFETTI CELEBRATION SYSTEM (InstancedMesh)
  // =========================================================================
  const confettiGeo = new THREE.PlaneGeometry(0.11, 0.055);
  const confettiMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.65,
    roughness: 0.25,
    side: THREE.DoubleSide,
  });
  disposables.push(confettiGeo, confettiMat);

  const confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_COUNT);
  confettiMesh.frustumCulled = false;
  confettiMesh.visible = false;
  root.add(confettiMesh);

  const confettiStates: ConfettiParticle[] = Array.from({ length: CONFETTI_COUNT }, () => ({
    active: false,
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    vrx: 0,
    vry: 0,
    vrz: 0,
    life: 0,
    maxLife: 2.5,
    scale: 1,
  }));

  const triggerConfetti = (activeFinish: WheelFinish) => {
    const palette = FINISH_PALETTES[activeFinish].confettiColors;
    confettiMesh.visible = true;

    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const p = confettiStates[i];
      p.active = true;
      // Burst from around the top crown & rim
      const spreadAngle = (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = 2.6 + Math.random() * 4.2;
      p.x = (Math.random() - 0.5) * 0.6;
      p.y = WHEEL_CENTER_Y + 2.15 + (Math.random() - 0.5) * 0.25;
      p.z = 0.35 + (Math.random() - 0.5) * 0.3;

      p.vx = Math.sin(spreadAngle) * speed;
      p.vy = Math.cos(spreadAngle) * speed * 0.9 + 1.8;
      p.vz = (Math.random() - 0.3) * 2.4;

      p.rx = Math.random() * Math.PI * 2;
      p.ry = Math.random() * Math.PI * 2;
      p.rz = Math.random() * Math.PI * 2;
      p.vrx = (Math.random() - 0.5) * 11;
      p.vry = (Math.random() - 0.5) * 11;
      p.vrz = (Math.random() - 0.5) * 9;

      p.life = 0;
      p.maxLife = 2.4 + Math.random() * 1.6;
      p.scale = 0.75 + Math.random() * 0.7;

      _color.setHex(palette[i % palette.length]);
      confettiMesh.setColorAt(i, _color);
    }
    if (confettiMesh.instanceColor) {
      confettiMesh.instanceColor.needsUpdate = true;
    }
  };

  const stepConfetti = (dt: number): boolean => {
    let anyActive = false;
    for (let i = 0; i < CONFETTI_COUNT; i++) {
      const p = confettiStates[i];
      if (!p.active) {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.life += dt;
      if (p.life >= p.maxLife || p.y < 0.04) {
        p.active = false;
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        confettiMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      anyActive = true;
      // Air drag & gentle flutter gravity
      const drag = Math.exp(-1.55 * dt);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = p.vy * Math.exp(-0.65 * dt) - 4.4 * dt;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;
      p.rz += p.vrz * dt;

      const fade = p.life > p.maxLife * 0.72
        ? Math.max(0, 1 - (p.life - p.maxLife * 0.72) / (p.maxLife * 0.28))
        : 1;

      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rx, p.ry, p.rz);
      _dummy.scale.setScalar(p.scale * fade);
      _dummy.updateMatrix();
      confettiMesh.setMatrixAt(i, _dummy.matrix);
    }

    confettiMesh.instanceMatrix.needsUpdate = true;
    if (!anyActive) {
      confettiMesh.visible = false;
    }
    return anyActive;
  };

  const dispose = () => {
    if (currentFaceTex) currentFaceTex.dispose();
    if (currentRearTex) currentRearTex.dispose();
    if (pegsInstanced) pegsInstanced.dispose();
    if (ribsInstanced) ribsInstanced.dispose();
    baseBolts.dispose();
    hubBolts.dispose();
    bulbSockets.dispose();
    chaserBulbs.dispose();
    confettiMesh.dispose();
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    wheelGroup,
    flapperPivot,
    hubClickTarget,
    confettiMesh,
    confettiStates,
    updateSlices,
    updateBackplate,
    updateChaserBulbs,
    triggerConfetti,
    stepConfetti,
    dispose,
  };
}
