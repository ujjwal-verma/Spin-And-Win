import * as THREE from 'three';

export interface CasinoStageAssembly {
  root: THREE.Group;
  stepAmbient: (dt: number) => void;
  dispose: () => void;
}

/**
 * Generates a high-resolution luxury casino floor texture:
 * royal crimson velvet central dais, Art Deco gold filigree borders with subtle card-suit inlays,
 * and rich emerald casino baize outer carpet.
 */
function createCasinoFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Base emerald casino baize carpet fading into deep lounge shadow at perimeter
  const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  baseGrad.addColorStop(0, '#0f3f2e');
  baseGrad.addColorStop(0.45, '#0b3023');
  baseGrad.addColorStop(0.75, '#071d16');
  baseGrad.addColorStop(1, '#12070a');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle Art Deco diamond carpet weave across emerald field
  ctx.save();
  ctx.strokeStyle = 'rgba(218, 178, 92, 0.065)';
  ctx.lineWidth = 1.5;
  const step = 48;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  ctx.restore();

  // Central VIP crimson-velvet stage medallion (maps to r ≈ 3.95 on the 22m floor disc)
  const stageR = size * 0.182;
  const crimsonGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, stageR);
  crimsonGrad.addColorStop(0, '#4f1021');
  crimsonGrad.addColorStop(0.65, '#380a16');
  crimsonGrad.addColorStop(1, '#24050e');
  ctx.beginPath();
  ctx.arc(cx, cy, stageR, 0, Math.PI * 2);
  ctx.fillStyle = crimsonGrad;
  ctx.fill();

  // Sunburst Art Deco rays inside crimson VIP circle
  ctx.save();
  ctx.strokeStyle = 'rgba(226, 184, 98, 0.14)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (stageR * 0.32), cy + Math.sin(a) * (stageR * 0.32));
    ctx.lineTo(cx + Math.cos(a) * (stageR * 0.94), cy + Math.sin(a) * (stageR * 0.94));
    ctx.stroke();
  }
  ctx.restore();

  // Concentric antique-gold filigree border rings
  const rings: Array<{ r: number; w: number; color: string }> = [
    { r: stageR, w: 6, color: 'rgba(232, 189, 98, 0.72)' },
    { r: stageR - 14, w: 2, color: 'rgba(232, 189, 98, 0.35)' },
    { r: stageR + 18, w: 2.5, color: 'rgba(232, 189, 98, 0.36)' },
    { r: size * 0.285, w: 3.5, color: 'rgba(232, 189, 98, 0.32)' },
    { r: size * 0.305, w: 1.5, color: 'rgba(232, 189, 98, 0.18)' },
    { r: size * 0.415, w: 2.5, color: 'rgba(232, 189, 98, 0.16)' },
  ];
  rings.forEach((ring) => {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.w;
    ctx.stroke();
  });

  // Subtle gold playing-card suit inlays around the VIP outer ring
  const suits = ['♠', '♦', '♣', '♥'];
  const suitRingR = size * 0.245;
  ctx.save();
  ctx.font = '600 22px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * suitRingR, cy + Math.sin(a) * suitRingR);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(234, 192, 104, 0.34)' : 'rgba(214, 92, 108, 0.32)';
    ctx.fillText(suits[i % 4], 0, 0);
    ctx.restore();
  }
  ctx.restore();

  // Outer perimeter radial vignette so the floor blends seamlessly into fog
  const edgeVig = ctx.createRadialGradient(cx, cy, size * 0.34, cx, cy, size * 0.5);
  edgeVig.addColorStop(0, 'rgba(18, 7, 10, 0)');
  edgeVig.addColorStop(1, 'rgba(18, 7, 10, 0.92)');
  ctx.fillStyle = edgeVig;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a panoramic 360° luxury casino hall interior texture for the curved showroom wall:
 * oxblood velvet arches, mahogany wainscoting, Art Deco brass fanbursts, and warm wall sconces.
 */
function createCasinoBackdropTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Rich vertical gradient: dark velvet ceiling -> deep burgundy hall -> mahogany wainscot
  const wallGrad = ctx.createLinearGradient(0, 0, 0, height);
  wallGrad.addColorStop(0, '#0c0508');
  wallGrad.addColorStop(0.22, '#220912');
  wallGrad.addColorStop(0.62, '#2b0b16');
  wallGrad.addColorStop(0.76, '#1a0a0d');
  wallGrad.addColorStop(1, '#110608');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, width, height);

  // Repeat 12 grand Art Deco casino bays around the 360° cylinder
  const bays = 12;
  const bayW = width / bays;

  for (let i = 0; i < bays; i++) {
    const x0 = i * bayW;
    const xMid = x0 + bayW / 2;

    // Subtle vertical velvet drapery flutes inside each bay
    for (let f = 0; f < 6; f++) {
      const fx = x0 + 18 + (f / 5) * (bayW - 36);
      const fluteGrad = ctx.createLinearGradient(fx - 10, 0, fx + 10, 0);
      fluteGrad.addColorStop(0, 'rgba(0,0,0,0)');
      fluteGrad.addColorStop(0.5, 'rgba(92, 18, 36, 0.24)');
      fluteGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fluteGrad;
      ctx.fillRect(fx - 10, height * 0.16, 20, height * 0.56);
    }

    // Glowing warm ambient sconce halo inside each bay
    const sconceY = height * 0.44;
    const halo = ctx.createRadialGradient(xMid, sconceY, 4, xMid, sconceY, bayW * 0.52);
    halo.addColorStop(0, 'rgba(255, 224, 150, 0.58)');
    halo.addColorStop(0.22, 'rgba(235, 168, 72, 0.24)');
    halo.addColorStop(0.6, 'rgba(166, 46, 62, 0.1)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x0, sconceY - bayW * 0.55, bayW, bayW * 1.1);

    // Tall Art Deco gold arch frame
    const archMargin = 18;
    const archTop = height * 0.22;
    const archBottom = height * 0.72;
    const archRadius = (bayW - archMargin * 2) / 2;

    ctx.strokeStyle = 'rgba(222, 178, 86, 0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0 + archMargin, archBottom);
    ctx.lineTo(x0 + archMargin, archTop + archRadius);
    ctx.arc(xMid, archTop + archRadius, archRadius, Math.PI, 0, false);
    ctx.lineTo(x0 + bayW - archMargin, archBottom);
    ctx.stroke();

    // Inner filigree arch line
    ctx.strokeStyle = 'rgba(222, 178, 86, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(xMid, archTop + archRadius, archRadius - 10, Math.PI, 0, false);
    ctx.stroke();

    // Art Deco sunburst fan rays at top of arch
    ctx.strokeStyle = 'rgba(236, 196, 108, 0.24)';
    ctx.lineWidth = 1.5;
    for (let r = 1; r <= 7; r++) {
      const ang = Math.PI + (r / 8) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(xMid, archTop + archRadius);
      ctx.lineTo(
        xMid + Math.cos(ang) * (archRadius - 12),
        archTop + archRadius + Math.sin(ang) * (archRadius - 12)
      );
      ctx.stroke();
    }

    // Brass sconce fixture silhouette + bright warm filament bulb
    ctx.fillStyle = '#c89b44';
    ctx.fillRect(xMid - 4, sconceY + 4, 8, 22);
    ctx.beginPath();
    ctx.arc(xMid, sconceY, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3cf';
    ctx.fill();

    // Subtle emerald casino table glow near lower wainscot on alternating bays
    if (i % 2 === 0) {
      const greenGlow = ctx.createRadialGradient(
        xMid,
        height * 0.78,
        6,
        xMid,
        height * 0.78,
        bayW * 0.46
      );
      greenGlow.addColorStop(0, 'rgba(28, 140, 96, 0.2)');
      greenGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = greenGlow;
      ctx.fillRect(x0, height * 0.56, bayW, height * 0.4);
    }

    // Dark mahogany pilaster divider between bays
    ctx.fillStyle = '#14070a';
    ctx.fillRect(x0 - 6, height * 0.14, 12, height * 0.86);
    ctx.fillStyle = 'rgba(218, 174, 84, 0.28)';
    ctx.fillRect(x0 - 1, height * 0.16, 2, height * 0.56);
  }

  // Horizontal upper gold cornice & lower mahogany chair rail
  ctx.fillStyle = 'rgba(222, 178, 86, 0.35)';
  ctx.fillRect(0, height * 0.15, width, 4);
  ctx.fillRect(0, height * 0.162, width, 2);
  ctx.fillRect(0, height * 0.725, width, 4);
  ctx.fillRect(0, height * 0.738, width, 2);

  // Soft distant chandelier golden bokeh lights along the upper showroom ceiling band
  for (let b = 0; b < 42; b++) {
    const bx = ((b * 97 + 43) % width);
    const by = height * (0.04 + ((b * 37) % 100) / 1000);
    const br = 8 + (b % 4) * 5;
    const bokeh = ctx.createRadialGradient(bx, by, 1, bx, by, br);
    bokeh.addColorStop(0, 'rgba(255, 232, 165, 0.55)');
    bokeh.addColorStop(0.5, 'rgba(232, 176, 82, 0.2)');
    bokeh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bokeh;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Procedural striped side texture for stacked 3D casino chips.
 */
function createChipSideTexture(): THREE.CanvasTexture {
  const width = 256;
  const height = 32;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // 6 crisp ivory edge stripes that multiply with instance color
  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) {
    const x = (i / 6) * width;
    ctx.fillRect(x + 4, 0, 14, height);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, width, 4);
  ctx.fillRect(0, height - 4, width, 4);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Soft glowing radial bokeh sprite for ambient golden casino showroom motes.
 */
function createBokehSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 240, 190, 0.95)');
  grad.addColorStop(0.35, 'rgba(240, 186, 86, 0.45)');
  grad.addColorStop(1, 'rgba(240, 186, 86, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the complete procedural 3D luxury casino stage environment:
 * - Crimson & emerald Art Deco carpet floor with flush brass stage ring
 * - 360° velvet-and-gold casino showroom backdrop cylinder
 * - 8 fluted architectural casino columns with warm marquee light strips
 * - Rear VIP brass stanchions with draped crimson velvet ropes
 * - Grounded instanced 3D casino chip stacks on the carpet perimeter
 * - Overhead tiered brass & warm-crystal casino chandelier halo
 * - Subtle shimmering golden showroom bokeh motes
 */
export function buildCasinoStage(maxAnisotropy: number): CasinoStageAssembly {
  const root = new THREE.Group();
  root.name = 'CasinoStage';

  const disposables: Array<{ dispose: () => void }> = [];

  // Shared luxury casino materials
  const casinoBrassMat = new THREE.MeshStandardMaterial({
    color: 0xd9ad54,
    metalness: 0.92,
    roughness: 0.22,
  });
  const darkMarbleMat = new THREE.MeshStandardMaterial({
    color: 0x1a0c10,
    metalness: 0.15,
    roughness: 0.34,
  });
  const velvetRopeMat = new THREE.MeshStandardMaterial({
    color: 0x7a1226,
    metalness: 0.05,
    roughness: 0.85,
  });
  const sconceGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffefc2,
    emissive: 0xffb84d,
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.1,
  });
  disposables.push(casinoBrassMat, darkMarbleMat, velvetRopeMat, sconceGlowMat);

  // -------------------------------------------------------------------------
  // 1. Luxury Casino Carpet Stage Floor + Flush Brass Stage Trim Ring
  // -------------------------------------------------------------------------
  const floorTex = createCasinoFloorTexture(maxAnisotropy);
  const floorGeo = new THREE.CircleGeometry(22, 72);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.84,
    metalness: 0.08,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);
  disposables.push(floorTex, floorGeo, floorMat);

  // Flush circular brass trim molding around the crimson VIP stage medallion
  const trimRingGeo = new THREE.TorusGeometry(4.0, 0.045, 16, 80);
  trimRingGeo.rotateX(Math.PI / 2);
  const trimRing = new THREE.Mesh(trimRingGeo, casinoBrassMat);
  trimRing.position.y = 0.032;
  trimRing.receiveShadow = true;
  root.add(trimRing);
  disposables.push(trimRingGeo);

  // -------------------------------------------------------------------------
  // 2. 360° Curved Luxury Casino Hall Backdrop Wall
  // -------------------------------------------------------------------------
  const backdropTex = createCasinoBackdropTexture(maxAnisotropy);
  const wallGeo = new THREE.CylinderGeometry(16.2, 16.2, 15.5, 64, 1, true);
  const wallMat = new THREE.MeshBasicMaterial({
    map: backdropTex,
    side: THREE.BackSide,
    fog: true,
  });
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.position.y = 6.2;
  root.add(wallMesh);
  disposables.push(backdropTex, wallGeo, wallMat);

  // -------------------------------------------------------------------------
  // 3. 8 Fluted Architectural Casino Columns with Art Deco Brass Capitals
  // -------------------------------------------------------------------------
  const colRadius = 12.2;
  const colCount = 8;
  const plinthGeo = new THREE.BoxGeometry(1.1, 0.42, 1.1);
  const shaftGeo = new THREE.CylinderGeometry(0.36, 0.42, 9.6, 16);
  const collarGeo = new THREE.CylinderGeometry(0.48, 0.44, 0.24, 16);
  const lightStripGeo = new THREE.BoxGeometry(0.08, 6.2, 0.05);
  disposables.push(plinthGeo, shaftGeo, collarGeo, lightStripGeo);

  for (let i = 0; i < colCount; i++) {
    const angle = (i / colCount) * Math.PI * 2 + Math.PI / 8;
    const colGroup = new THREE.Group();
    colGroup.position.set(Math.cos(angle) * colRadius, 0, Math.sin(angle) * colRadius);
    colGroup.lookAt(0, 0, 0);

    const plinth = new THREE.Mesh(plinthGeo, darkMarbleMat);
    plinth.position.y = 0.21;
    colGroup.add(plinth);

    const baseCollar = new THREE.Mesh(collarGeo, casinoBrassMat);
    baseCollar.position.y = 0.54;
    colGroup.add(baseCollar);

    const shaft = new THREE.Mesh(shaftGeo, darkMarbleMat);
    shaft.position.y = 5.4;
    colGroup.add(shaft);

    const topCollar = new THREE.Mesh(collarGeo, casinoBrassMat);
    topCollar.position.y = 9.95;
    colGroup.add(topCollar);

    const strip = new THREE.Mesh(lightStripGeo, sconceGlowMat);
    strip.position.set(0, 5.1, 0.4);
    colGroup.add(strip);

    root.add(colGroup);
  }

  // -------------------------------------------------------------------------
  // 4. VIP Brass Stanchions & Draped Crimson Velvet Ropes (Rear Semicircle)
  // -------------------------------------------------------------------------
  const stanchionBaseGeo = new THREE.CylinderGeometry(0.16, 0.22, 0.06, 20);
  const stanchionPoleGeo = new THREE.CylinderGeometry(0.028, 0.032, 1.12, 14);
  const stanchionFinialGeo = new THREE.SphereGeometry(0.058, 16, 12);
  disposables.push(stanchionBaseGeo, stanchionPoleGeo, stanchionFinialGeo);

  const stanchionAngles = [-2.55, -2.1, -1.65, -1.2, -0.75, -0.3];
  const stanchionR = 5.25;
  const postPositions: THREE.Vector3[] = [];

  stanchionAngles.forEach((ang) => {
    const px = Math.cos(ang) * stanchionR;
    const pz = Math.sin(ang) * stanchionR;
    postPositions.push(new THREE.Vector3(px, 1.04, pz));

    const post = new THREE.Group();
    post.position.set(px, 0, pz);

    const base = new THREE.Mesh(stanchionBaseGeo, casinoBrassMat);
    base.position.y = 0.03;
    post.add(base);

    const pole = new THREE.Mesh(stanchionPoleGeo, casinoBrassMat);
    pole.position.y = 0.62;
    post.add(pole);

    const finial = new THREE.Mesh(stanchionFinialGeo, casinoBrassMat);
    finial.position.y = 1.22;
    post.add(finial);

    root.add(post);
  });

  // Draped crimson velvet ropes connecting consecutive stanchion posts
  for (let i = 0; i < postPositions.length - 1; i++) {
    const pA = postPositions[i];
    const pB = postPositions[i + 1];
    const mid = pA.clone().add(pB).multiplyScalar(0.5);
    mid.y -= 0.34; // Natural velvet rope sag
    const ropeCurve = new THREE.QuadraticBezierCurve3(pA, mid, pB);
    const ropeGeo = new THREE.TubeGeometry(ropeCurve, 18, 0.032, 10, false);
    const ropeMesh = new THREE.Mesh(ropeGeo, velvetRopeMat);
    root.add(ropeMesh);
    disposables.push(ropeGeo);
  }

  // -------------------------------------------------------------------------
  // 5. Instanced 3D Casino Chip Stacks Around the VIP Carpet Edge
  // -------------------------------------------------------------------------
  const chipSideTex = createChipSideTexture();
  const chipGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.055, 22);
  const chipMat = new THREE.MeshStandardMaterial({
    map: chipSideTex,
    roughness: 0.36,
    metalness: 0.14,
  });
  disposables.push(chipSideTex, chipGeo, chipMat);

  const stackSpecs: Array<{ x: number; z: number; count: number; color: number }> = [
    { x: -3.55, z: -2.05, count: 9, color: 0xb91c2e }, // crimson chips
    { x: -4.05, z: -1.7, count: 6, color: 0x0f766e }, // emerald chips
    { x: -3.72, z: -1.42, count: 4, color: 0xd99b26 }, // gold chips
    { x: 3.62, z: -1.95, count: 8, color: 0x1d4ed8 }, // sapphire chips
    { x: 4.1, z: -1.55, count: 5, color: 0xb91c2e }, // crimson chips
    { x: 3.78, z: -1.28, count: 3, color: 0xd99b26 }, // gold chips
  ];

  const totalChips = stackSpecs.reduce((sum, s) => sum + s.count, 0);
  const chipInstanced = new THREE.InstancedMesh(chipGeo, chipMat, totalChips);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let chipIdx = 0;

  stackSpecs.forEach((stack, sIdx) => {
    color.setHex(stack.color);
    for (let c = 0; c < stack.count; c++) {
      const jitterX = Math.sin(c * 2.1 + sIdx) * 0.012;
      const jitterZ = Math.cos(c * 1.7 + sIdx) * 0.012;
      dummy.position.set(stack.x + jitterX, 0.028 + c * 0.056, stack.z + jitterZ);
      dummy.rotation.set(0, c * 0.48 + sIdx, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      chipInstanced.setMatrixAt(chipIdx, dummy.matrix);
      chipInstanced.setColorAt(chipIdx, color);
      chipIdx++;
    }
  });
  chipInstanced.instanceMatrix.needsUpdate = true;
  if (chipInstanced.instanceColor) chipInstanced.instanceColor.needsUpdate = true;
  chipInstanced.computeBoundingSphere();
  root.add(chipInstanced);

  // -------------------------------------------------------------------------
  // 6. Overhead Tiered Casino Chandelier Halo (y = 8.9)
  // -------------------------------------------------------------------------
  const chandelierGroup = new THREE.Group();
  chandelierGroup.position.set(0, 8.9, -0.4);

  const outerRingGeo = new THREE.TorusGeometry(3.2, 0.06, 12, 48);
  outerRingGeo.rotateX(Math.PI / 2);
  const outerRing = new THREE.Mesh(outerRingGeo, casinoBrassMat);
  chandelierGroup.add(outerRing);

  const innerRingGeo = new THREE.TorusGeometry(1.9, 0.05, 12, 36);
  innerRingGeo.rotateX(Math.PI / 2);
  const innerRing = new THREE.Mesh(innerRingGeo, casinoBrassMat);
  innerRing.position.y = -0.35;
  chandelierGroup.add(innerRing);

  const crystalGeo = new THREE.OctahedronGeometry(0.11, 0);
  const crystalCount = 32;
  const crystals = new THREE.InstancedMesh(crystalGeo, sconceGlowMat, crystalCount);
  for (let i = 0; i < crystalCount; i++) {
    const isOuter = i < 20;
    const countInRing = isOuter ? 20 : 12;
    const idxInRing = isOuter ? i : i - 20;
    const r = isOuter ? 3.2 : 1.9;
    const y = isOuter ? -0.22 : -0.55;
    const a = (idxInRing / countInRing) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(0.8, 1.8, 0.8);
    dummy.updateMatrix();
    crystals.setMatrixAt(i, dummy.matrix);
  }
  crystals.instanceMatrix.needsUpdate = true;
  crystals.computeBoundingSphere();
  chandelierGroup.add(crystals);
  root.add(chandelierGroup);
  disposables.push(outerRingGeo, innerRingGeo, crystalGeo);

  // -------------------------------------------------------------------------
  // 7. Ambient Warm-Gold Casino Bokeh Light Motes in Background Perimeter
  // -------------------------------------------------------------------------
  const moteCount = 48;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const a = (i / moteCount) * Math.PI * 2 + (i % 3) * 0.21;
    const r = 7.4 + ((i * 29) % 52) * 0.11;
    const y = 1.2 + ((i * 43) % 70) * 0.1;
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = y;
    motePositions[i * 3 + 2] = Math.sin(a) * r;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const bokehTex = createBokehSpriteTexture();
  const moteMat = new THREE.PointsMaterial({
    map: bokehTex,
    size: 0.42,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffd680,
  });
  const bokehPoints = new THREE.Points(moteGeo, moteMat);
  root.add(bokehPoints);
  disposables.push(moteGeo, bokehTex, moteMat);

  let ambientPhase = 0;

  const stepAmbient = (dt: number) => {
    ambientPhase += dt;
    bokehPoints.rotation.y = ambientPhase * 0.025;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return {
    root,
    stepAmbient,
    dispose,
  };
}
