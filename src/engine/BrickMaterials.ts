import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createHeroShirtTexture } from './HeroTextures';

const materialCache = new Map<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>();
const sharedStudGeo = new THREE.CylinderGeometry(0.24, 0.25, 0.14, 16);
const sharedCoinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.12, 20);
let sharedCoinFaceMat: THREE.MeshPhysicalMaterial | null = null;
let sharedCoinEdgeMat: THREE.MeshPhysicalMaterial | null = null;
let sharedPlusFiveTex: THREE.CanvasTexture | null = null;

let sharedEnvTex: THREE.Texture | null = null;

/** Attaches a soft studio PMREM environment for gentle satin ABS plastic shading (reused across all scenes for mobile GPU efficiency). */
export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): void {
  try {
    if (!sharedEnvTex) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      sharedEnvTex = pmrem.fromScene(new RoomEnvironment(), 0.08).texture;
      pmrem.dispose();
    }
    scene.environment = sharedEnvTex;
    if ('environmentIntensity' in scene) {
      (scene as THREE.Scene & { environmentIntensity: number }).environmentIntensity = 0.34;
    }
  } catch {
    // Gracefully skip PMREM on GPUs that reject float cubemaps
  }
}

export function getPlasticMaterial(
  color: string,
  roughness = 0.36,
  metalness = 0.0,
  emissive = '#000000',
  emissiveIntensity = 0,
): THREE.MeshPhysicalMaterial {
  const key = `satin2-${color}-${roughness}-${metalness}-${emissive}-${emissiveIntensity}`;
  const existing = materialCache.get(key) as THREE.MeshPhysicalMaterial | undefined;
  if (existing) return existing;
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: metalness > 0.2 ? 0.42 : 0.24,
    clearcoatRoughness: 0.28,
    reflectivity: 0.4,
    emissive,
    emissiveIntensity,
  });
  materialCache.set(key, mat);
  return mat;
}

export function getStudGeometry(): THREE.CylinderGeometry {
  return sharedStudGeo;
}

export function getCoinGeometry(): THREE.CylinderGeometry {
  return sharedCoinGeo;
}

/** Creates an engraved glossy gold coin with raised rim & embossed star relief on both faces. */
export function createEngravedCoin(): THREE.Group {
  if (!sharedCoinFaceMat || !sharedCoinEdgeMat) {
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 256;
    faceCanvas.height = 256;
    const ctx = faceCanvas.getContext('2d')!;

    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = 256;
    bumpCanvas.height = 256;
    const btx = bumpCanvas.getContext('2d')!;

    // Rich radial gold face
    const grad = ctx.createRadialGradient(110, 100, 16, 128, 128, 128);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.7, '#facc15');
    grad.addColorStop(1, '#ca8a04');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    btx.fillStyle = '#555555';
    btx.fillRect(0, 0, 256, 256);

    // Outer recessed coin ring
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(128, 128, 104, 0, Math.PI * 2);
    ctx.stroke();

    btx.strokeStyle = '#ffffff';
    btx.lineWidth = 18;
    btx.beginPath();
    btx.arc(128, 128, 108, 0, Math.PI * 2);
    btx.stroke();

    // Engraved crisp 5-point star + center stud highlight
    const drawStar = (c: CanvasRenderingContext2D, rOut: number, rIn: number): void => {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? rOut : rIn;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const x = 128 + Math.cos(a) * r;
        const y = 128 + Math.sin(a) * r;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.closePath();
    };

    drawStar(ctx, 74, 34);
    ctx.fillStyle = '#eab308';
    ctx.fill();
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 8;
    ctx.stroke();

    drawStar(btx, 74, 34);
    btx.fillStyle = '#e5e5e5';
    btx.fill();
    btx.strokeStyle = '#111111';
    btx.lineWidth = 10;
    btx.stroke();

    // Inner bright stud gleam
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(128, 128, 14, 0, Math.PI * 2);
    ctx.fill();

    const map = new THREE.CanvasTexture(faceCanvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(bumpCanvas);

    sharedCoinFaceMat = new THREE.MeshPhysicalMaterial({
      map,
      bumpMap,
      bumpScale: 0.04,
      roughness: 0.24,
      metalness: 0.72,
      clearcoat: 0.35,
      emissive: '#d97706',
      emissiveIntensity: 0.14,
    });
    sharedCoinEdgeMat = new THREE.MeshPhysicalMaterial({
      color: '#eab308',
      roughness: 0.28,
      metalness: 0.78,
      emissive: '#b45309',
      emissiveIntensity: 0.12,
    });
  }

  const group = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.11, 24),
    [sharedCoinEdgeMat, sharedCoinFaceMat, sharedCoinFaceMat],
  );
  disc.rotation.x = Math.PI / 2;
  disc.castShadow = true;
  group.add(disc);

  // Raised golden rim torus around both edges for genuine sculpted silhouette
  const rimGeo = new THREE.TorusGeometry(0.34, 0.032, 10, 24);
  const rimFront = new THREE.Mesh(rimGeo, sharedCoinEdgeMat);
  rimFront.position.z = 0.048;
  const rimBack = new THREE.Mesh(rimGeo, sharedCoinEdgeMat);
  rimBack.position.z = -0.048;
  group.add(rimFront, rimBack);
  return group;
}

export function getPlusFiveTexture(): THREE.CanvasTexture {
  if (sharedPlusFiveTex) return sharedPlusFiveTex;
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '900 68px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#78350f';
  ctx.strokeText('+5', 80, 52);
  ctx.fillStyle = '#fde047';
  ctx.fillText('+5', 80, 52);
  sharedPlusFiveTex = new THREE.CanvasTexture(canvas);
  sharedPlusFiveTex.colorSpace = THREE.SRGBColorSpace;
  return sharedPlusFiveTex;
}

let sharedBlueCoinFaceMat: THREE.MeshPhysicalMaterial | null = null;
let sharedBlueCoinEdgeMat: THREE.MeshPhysicalMaterial | null = null;
let sharedPlusTenTex: THREE.CanvasTexture | null = null;

/** Rare glowing sapphire-cyan LEGO coin worth 10 studs. */
export function createBlueCoin(): THREE.Group {
  if (!sharedBlueCoinFaceMat || !sharedBlueCoinEdgeMat) {
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 256;
    faceCanvas.height = 256;
    const ctx = faceCanvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
    grad.addColorStop(0, '#e0f2fe');
    grad.addColorStop(0.55, '#38bdf8');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp embossed "10" / diamond center
    ctx.font = '900 108px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#0c4a6e';
    ctx.strokeText('10', 128, 134);
    ctx.fillStyle = '#f0f9ff';
    ctx.fillText('10', 128, 134);

    const map = new THREE.CanvasTexture(faceCanvas);
    map.colorSpace = THREE.SRGBColorSpace;

    sharedBlueCoinFaceMat = new THREE.MeshPhysicalMaterial({
      map,
      roughness: 0.14,
      metalness: 0.65,
      clearcoat: 0.85,
      emissive: '#0ea5e9',
      emissiveIntensity: 0.65,
    });
    sharedBlueCoinEdgeMat = new THREE.MeshPhysicalMaterial({
      color: '#38bdf8',
      roughness: 0.16,
      metalness: 0.72,
      emissive: '#0284c7',
      emissiveIntensity: 0.55,
    });
  }

  const group = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 0.13, 28),
    [sharedBlueCoinEdgeMat, sharedBlueCoinFaceMat, sharedBlueCoinFaceMat],
  );
  disc.rotation.x = Math.PI / 2;
  group.add(disc);

  const rimGeo = new THREE.TorusGeometry(0.44, 0.04, 10, 28);
  const rimFront = new THREE.Mesh(rimGeo, sharedBlueCoinEdgeMat);
  rimFront.position.z = 0.056;
  const rimBack = new THREE.Mesh(rimGeo, sharedBlueCoinEdgeMat);
  rimBack.position.z = -0.056;

  // Soft glowing halo aura around the rare blue coin
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.49, 0.68, 28),
    new THREE.MeshBasicMaterial({
      color: '#7dd3fc',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  halo.name = 'blue-halo';

  group.add(rimFront, rimBack, halo);
  return group;
}

export function getPlusTenTexture(): THREE.CanvasTexture {
  if (sharedPlusTenTex) return sharedPlusTenTex;
  const canvas = document.createElement('canvas');
  canvas.width = 180;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '900 66px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#0c4a6e';
  ctx.strokeText('+10', 90, 52);
  ctx.fillStyle = '#7dd3fc';
  ctx.fillText('+10', 90, 52);
  sharedPlusTenTex = new THREE.CanvasTexture(canvas);
  sharedPlusTenTex.colorSpace = THREE.SRGBColorSpace;
  return sharedPlusTenTex;
}

export function createSkyTexture(topHex: string, bottomHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, topHex);
    grad.addColorStop(1, bottomHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 2, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBrickBlock(
  w: number,
  h: number,
  d: number,
  color: string,
  includeStuds = true,
  kind: 'solid' | 'spring' | 'moving-x' | 'moving-y' | 'crumble' | 'pipe-base' | 'wall' = 'solid',
): THREE.Group {
  const group = new THREE.Group();

  // Dark recessed mortar core so stacked bricks show real crisp seams!
  const core = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.05, h - 0.04, d - 0.05),
    getPlasticMaterial('#1e293b', 0.85, 0.0),
  );
  core.receiveShadow = true;
  group.add(core);

  // Build platform surface out of MANY smaller staggered bricks via ONE InstancedMesh!
  const baseColor = new THREE.Color(color);
  const brickH = h / 2;
  const brickW = 1.05;
  const gap = 0.045;
  const rows = 2;

  const brickMatrices: THREE.Matrix4[] = [];
  const brickColors: THREE.Color[] = [];
  const dummy = new THREE.Object3D();

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? brickW * 0.5 : 0;
    let x = -w / 2;
    let col = 0;
    while (x < w / 2 - 0.01) {
      const targetW = col === 0 && offset > 0 ? offset : brickW;
      const bw = Math.min(targetW, w / 2 - x);
      const centerX = x + bw / 2;
      const centerY = -h / 2 + brickH * (r + 0.5);

      // Front row & back row bricks for depth detail (leaving side plates clean!)
      const usableW = Math.max(0.12, bw - gap);
      const usableH = Math.max(0.12, brickH - gap);
      dummy.position.set(centerX, centerY, 0);
      dummy.scale.set(usableW, usableH, d);
      dummy.updateMatrix();
      brickMatrices.push(dummy.matrix.clone());

      // Subtle per-brick color shade variation for rich hand-built LEGO feel
      const shade = baseColor.clone();
      const delta = ((r * 7 + col * 13) % 5 - 2) * 0.032;
      shade.offsetHSL(0, kind === 'crumble' ? -0.1 : 0.02, delta);
      brickColors.push(shade);

      x += bw;
      col++;
    }
  }

  // White/matte base material multiplied by per-instance brick tint
  const unitBrickGeo = new THREE.BoxGeometry(1, 1, 1);
  const brickMat = getPlasticMaterial('#ffffff', kind === 'crumble' ? 0.65 : 0.36, 0.0);
  const instBricks = new THREE.InstancedMesh(unitBrickGeo, brickMat, brickMatrices.length);
  instBricks.castShadow = true;
  instBricks.receiveShadow = true;
  brickMatrices.forEach((m, i) => {
    instBricks.setMatrixAt(i, m);
    instBricks.setColorAt(i, brickColors[i]);
  });
  instBricks.instanceMatrix.needsUpdate = true;
  if (instBricks.instanceColor) instBricks.instanceColor.needsUpdate = true;
  group.add(instBricks);

  // Subtle top cap plate & underside ledge lip for extra architectural detail
  const trimColor = kind === 'pipe-base' ? '#facc15' : baseColor.clone().offsetHSL(0, 0, 0.06).getStyle();
  const trimMat = getPlasticMaterial(trimColor, 0.32, 0.02);
  const topLip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.10, d + 0.06), trimMat);
  topLip.position.y = h / 2 - 0.04;
  topLip.castShadow = true;
  topLip.receiveShadow = true;
  group.add(topLip);

  const bottomLip = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.12, 0.09, d - 0.12),
    getPlasticMaterial(baseColor.clone().offsetHSL(0, 0, -0.14).getStyle(), 0.45, 0.0),
  );
  bottomLip.position.y = -h / 2 - 0.03;
  group.add(bottomLip);

  // Accent details per special platform type
  if (kind === 'moving-x' || kind === 'moving-y') {
    const capMat = getPlasticMaterial('#f8fafc', 0.28, 0.4);
    for (const sx of [-w / 2 - 0.04, w / 2 + 0.04]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.14, h * 0.85, d + 0.1), capMat);
      cap.position.set(sx, 0, 0);
      group.add(cap);
    }
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.9, 0.12, d + 0.12),
      getPlasticMaterial('#38bdf8', 0.2, 0.1, '#0ea5e9', 0.35),
    );
    strip.position.y = 0;
    group.add(strip);
  } else if (kind === 'pipe-base') {
    // Checkered yellow/dark accent strip along front edge
    const darkMat = getPlasticMaterial('#1e293b', 0.45, 0.05);
    const count = Math.floor(w / 0.8);
    for (let i = 0; i < count; i += 2) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.08), darkMat);
      dash.position.set(-w / 2 + (i + 0.6) * (w / count), h / 2 - 0.04, d / 2 + 0.05);
      group.add(dash);
    }
  } else if (kind === 'crumble') {
    // Diagonal dark fracture lines hinting this brick crumbles
    const crackMat = getPlasticMaterial('#451a03', 0.9, 0.0);
    for (const cx of [-w * 0.25, 0, w * 0.25]) {
      const crack = new THREE.Mesh(new THREE.BoxGeometry(0.08, h * 0.65, d + 0.05), crackMat);
      crack.position.set(cx, 0, 0);
      crack.rotation.z = cx === 0 ? 0.3 : -0.25;
      group.add(crack);
    }
  }

  if (includeStuds) {
    const cols = Math.max(1, Math.floor(w / 0.82));
    const zRows = Math.max(1, Math.floor(d / 0.85));
    const total = cols * zRows;
    const studs = new THREE.InstancedMesh(sharedStudGeo, trimMat, total);
    studs.receiveShadow = true;
    let idx = 0;
    const spacingX = w / cols;
    const spacingZ = d / zRows;
    for (let cx = 0; cx < cols; cx++) {
      for (let rz = 0; rz < zRows; rz++) {
        dummy.position.set(
          -w / 2 + spacingX * (cx + 0.5),
          h / 2 + 0.06,
          -d / 2 + spacingZ * (rz + 0.5),
        );
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        studs.setMatrixAt(idx++, dummy.matrix);
      }
    }
    studs.instanceMatrix.needsUpdate = true;
    group.add(studs);
  }

  return group;
}

export function createBrickPipe(color: string, height = 2.0, golden = false): THREE.Group {
  const group = new THREE.Group();
  const mainMat = golden
    ? getPlasticMaterial('#facc15', 0.14, 0.55, '#f59e0b', 0.18)
    : getPlasticMaterial(color, 0.18, 0.06);
  const darkMat = getPlasticMaterial('#0f172a', 0.85, 0);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, height, 24), mainMat);
  shaft.position.y = height / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.45, 24), mainMat);
  rim.position.y = height + 0.12;
  rim.castShadow = true;
  rim.receiveShadow = true;
  group.add(rim);

  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.12, 20), darkMat);
  hole.position.y = height + 0.31;
  group.add(hole);

  const studs = new THREE.InstancedMesh(sharedStudGeo, mainMat, 6);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 1.01, height + 0.38, Math.sin(a) * 1.01);
    dummy.scale.set(0.65, 0.65, 0.65);
    dummy.updateMatrix();
    studs.setMatrixAt(i, dummy.matrix);
  }
  studs.instanceMatrix.needsUpdate = true;
  group.add(studs);

  return group;
}

export function createCheckeredFlag(height = 4.2): THREE.Group {
  const group = new THREE.Group();
  const poleMat = getPlasticMaterial('#f8fafc', 0.16, 0.35);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, height, 12), poleMat);
  pole.position.y = height / 2;
  pole.castShadow = true;
  group.add(pole);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 14),
    getPlasticMaterial('#facc15', 0.14, 0.55),
  );
  finial.position.y = height + 0.14;
  group.add(finial);

  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 128;
  flagCanvas.height = 80;
  const ctx = flagCanvas.getContext('2d');
  if (ctx) {
    const size = 16;
    for (let y = 0; y < 80; y += size) {
      for (let x = 0; x < 128; x += size) {
        const dark = (x / size + y / size) % 2 === 0;
        ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
        ctx.fillRect(x, y, size, size);
      }
    }
  }
  const flagTex = new THREE.CanvasTexture(flagCanvas);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.05, 0.08),
    new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.3 }),
  );
  flag.position.set(0.9, height - 0.65, 0);
  flag.castShadow = true;
  group.add(flag);

  return group;
}

/**
 * Exact 1:1-pixel-ratio transparent face decal wrapped onto a 120° front cylinder arc
 * (physical arc width 0.451 × height 0.22 ≈ 2.05:1 → canvas 512 × 250).
 */
export function createMinifigFaceDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 250;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 250);
    const cx = 256;

    // Two perfectly round classic black dot eyes with clean breathing room
    ctx.fillStyle = '#141414';
    for (const ex of [cx - 58, cx + 58]) {
      ctx.beginPath();
      ctx.arc(ex, 78, 20, 0, Math.PI * 2);
      ctx.fill();
    }

    // Classic gentle curved smile arc spaced clearly beneath the eyes
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, 118, 62, 0.25 * Math.PI, 0.75 * Math.PI, false);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Expressive sad/crying face decal matching the exact 512×250 front head arc. */
export function createMinifigCryingFaceDecalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 250;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 512, 250);
    const cx = 256;

    // Glossy streaming tear bands beneath both eyes
    for (const tx of [cx - 58, cx + 58]) {
      const grad = ctx.createLinearGradient(0, 88, 0, 224);
      grad.addColorStop(0, 'rgba(125, 211, 252, 0.95)');
      grad.addColorStop(0.65, 'rgba(56, 189, 248, 0.88)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(tx - 16, 90, 32, 130, 16);
      ctx.fill();

      // White specular highlight inside tear stream
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.roundRect(tx - 8, 98, 7, 72, 4);
      ctx.fill();
    }

    // Sad angled eyebrows
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 88, 56);
    ctx.lineTo(cx - 34, 42);
    ctx.moveTo(cx + 88, 56);
    ctx.lineTo(cx + 34, 42);
    ctx.stroke();

    // Squeezed teary sad eyes (downward arched shut eyes)
    ctx.lineWidth = 12;
    for (const ex of [cx - 58, cx + 58]) {
      ctx.beginPath();
      ctx.arc(ex, 92, 22, 1.15 * Math.PI, 1.85 * Math.PI, false);
      ctx.stroke();
    }

    // Big trembling sad frown mouth
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(cx, 206, 56, 1.24 * Math.PI, 1.76 * Math.PI, false);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** High-resolution 512×512 printed torso decal with authentic LEGO-style linework & highlights. */
export function createShirtTexture(
  style: string,
  baseColor: string,
  side: 'front' | 'back' = 'front',
): THREE.CanvasTexture {
  const heroTex = createHeroShirtTexture(style, baseColor, side);
  if (heroTex) return heroTex;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle plastic panel shading + side seams
    const sheen = ctx.createLinearGradient(0, 0, 512, 512);
    sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, 512, 512);

    if (style === 'plain') {
      // Classic solid satin molded torso — clean iconic silhouette without noisy decals
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, 512, 512);
    } else if (style === 'stripes') {
      ctx.fillStyle = '#ffffff';
      for (let y = 52; y < 512; y += 84) {
        ctx.fillRect(0, y, 512, 34);
        ctx.fillStyle = 'rgba(15,23,42,0.16)';
        ctx.fillRect(0, y + 34, 512, 4);
        ctx.fillStyle = '#ffffff';
      }
      if (side === 'front') {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.ellipse(256, 18, 102, 46, 0, 0, Math.PI);
        ctx.stroke();
      }
    } else if (style === 'star') {
      // Sporty racing stripes + shiny gold star emblem
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 370, 512, 28);
      ctx.fillRect(0, 414, 512, 16);
      if (side === 'front') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 10;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 128 : 54;
          const a = (i * Math.PI) / 5 - Math.PI / 2;
          const px = 256 + Math.cos(a) * r;
          const py = 225 + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (style === 'overalls') {
      // Denim bib overalls over shirt with yellow buttons & stitched pockets
      ctx.fillStyle = '#1d4ed8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 8;
      ctx.fillRect(58, 186, 396, 326);
      ctx.strokeRect(58, 186, 396, 326);
      ctx.fillRect(92, 0, 74, 210);
      ctx.strokeRect(92, 0, 74, 210);
      ctx.fillRect(346, 0, 74, 210);
      ctx.strokeRect(346, 0, 74, 210);

      // Dashed yellow stitching
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 5;
      ctx.setLineDash([12, 10]);
      ctx.strokeRect(78, 206, 356, 286);
      ctx.setLineDash([]);

      if (side === 'front') {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 7;
        for (const bx of [129, 383]) {
          ctx.beginPath();
          ctx.arc(bx, 206, 22, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        // Center bib pocket + wrench accent
        ctx.fillStyle = '#1e40af';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 5;
        ctx.strokeRect(188, 250, 136, 110);
      }
    } else if (style === 'explorer') {
      // Classic adventure jacket with collar, leather belt, buckles, stitched pockets & zipper
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(156, 0);
      ctx.lineTo(256, 130);
      ctx.lineTo(356, 0);
      ctx.stroke();

      if (side === 'front') {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(176, 0);
        ctx.lineTo(256, 120);
        ctx.lineTo(336, 0);
        ctx.closePath();
        ctx.fill();

        // Center seam & buttons
        ctx.strokeStyle = '#451a03';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(256, 120);
        ctx.lineTo(256, 400);
        ctx.stroke();

        // Chest pockets with flaps
        for (const px of [78, 294]) {
          ctx.fillStyle = '#b45309';
          ctx.strokeStyle = '#451a03';
          ctx.lineWidth = 7;
          ctx.fillRect(px, 168, 138, 126);
          ctx.strokeRect(px, 168, 138, 126);
          ctx.fillStyle = '#92400e';
          ctx.fillRect(px - 6, 162, 150, 40);
          ctx.strokeRect(px - 6, 162, 150, 40);
          ctx.fillStyle = '#facc15';
          ctx.beginPath();
          ctx.arc(px + 69, 200, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Leather belt + gold buckle
      ctx.fillStyle = '#451a03';
      ctx.fillRect(0, 396, 512, 74);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 8;
      if (side === 'front') {
        ctx.fillRect(204, 386, 104, 92);
        ctx.strokeRect(204, 386, 104, 92);
        ctx.fillStyle = '#451a03';
        ctx.fillRect(228, 410, 56, 44);
      }
    } else if (style === 'hero') {
      // Dynamic paneled superhero suit (Spider/Iron-inspired geometric paneling)
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 398, 512, 56);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(0, 120);
      ctx.lineTo(130, 190);
      ctx.lineTo(100, 398);
      ctx.moveTo(512, 120);
      ctx.lineTo(382, 190);
      ctx.lineTo(412, 398);
      ctx.stroke();

      if (side === 'front') {
        // Glowing arc emblem / diamond crest
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(256, 94);
        ctx.lineTo(386, 194);
        ctx.lineTo(256, 358);
        ctx.lineTo(126, 194);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(256, 134);
        ctx.lineTo(334, 196);
        ctx.lineTo(256, 300);
        ctx.lineTo(178, 196);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#facc15';
      ctx.fillRect(216, 392, 80, 68);
    } else if (style === 'knight') {
      // Layered metallic breastplate with rivets & crimson crest
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(28, 28, 456, 456);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 12;
      ctx.strokeRect(28, 28, 456, 456);

      // Steel bevel highlights
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(42, 42, 180, 428);

      // Crimson cross emblem
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(214, 42, 84, 428);
      ctx.fillRect(42, 196, 428, 78);

      // Gold trim & rivets
      ctx.fillStyle = '#facc15';
      for (const [rx, ry] of [
        [68, 68],
        [444, 68],
        [68, 444],
        [444, 444],
        [256, 235],
      ]) {
        ctx.beginPath();
        ctx.arc(rx, ry, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ============================================================================
// 2D-PLANE STORYBOOK LEGO PLATFORM TEXTURES & GROUNDED HILL BUILDER
// ============================================================================

interface WorldBrickPalette {
  cap: string[];
  capDark: string;
  body: string[];
  mortar: string;
  border: string;
  upperTint: string;
  capStyle: 'grass' | 'sand' | 'moss' | 'cloud' | 'lava' | 'castle';
}

const WORLD_BRICK_PALETTES: Record<number, WorldBrickPalette> = {
  1: {
    // Prairies: sunlit meadow green LEGO grass over warm honey-terracotta earth bricks
    cap: ['#67c95e', '#52b84a', '#7cd66e', '#46a840'],
    capDark: '#2f7a2c',
    body: ['#d7a067', '#c98e54', '#e0ad74', '#be8249', '#cfa06b'],
    mortar: '#8f5d32',
    border: '#7a4d27',
    upperTint: '#b8c9d9',
    capStyle: 'grass',
  },
  2: {
    // Beach: warm pastel golden sand over sunlit coral-sandstone LEGO bricks
    cap: ['#fae18c', '#f5d26e', '#fceaa4', '#ecc45b'],
    capDark: '#c49635',
    body: ['#e6b177', '#da9e62', '#edc08b', '#cf8f54', '#e0a970'],
    mortar: '#a16938',
    border: '#8c582c',
    upperTint: '#cbd5e1',
    capStyle: 'sand',
  },
  3: {
    // Forest: misty sage-emerald moss over warm cedar timber LEGO bricks
    cap: ['#5ec278', '#48ab63', '#72cf89', '#3d9655'],
    capDark: '#26693a',
    body: ['#b37c54', '#a16b45', '#bf8a62', '#915d39', '#aa744d'],
    mortar: '#633c22',
    border: '#52301a',
    upperTint: '#b6d1c6',
    capStyle: 'moss',
  },
  4: {
    // Sky Clouds: fluffy white-ice clouds over pastel storybook castle bricks
    cap: ['#ffffff', '#f0f8ff', '#e3f2fd', '#f8fbff'],
    capDark: '#9bc4e2',
    body: ['#a7c7f7', '#f2b8d4', '#fce29f', '#b5e3c8', '#c6b8f5'],
    mortar: '#7c94bd',
    border: '#687ea8',
    upperTint: '#d6e3f5',
    capStyle: 'cloud',
  },
  5: {
    // Lava Cave: warm apricot-ember rim over dusty violet-charcoal volcanic basalt
    cap: ['#f79256', '#ed723b', '#fbad6e', '#e05a2b'],
    capDark: '#9c3616',
    body: ['#786a7a', '#665969', '#87788a', '#594d5c', '#706273'],
    mortar: '#433447',
    border: '#36273a',
    upperTint: '#a696ad',
    capStyle: 'lava',
  },
  6: {
    // Royal Castle: ivory marble & butter-gold battlements over pastel lavender stone
    cap: ['#fcf6e8', '#f5dd86', '#f2ead8', '#edd070'],
    capDark: '#b89a4d',
    body: ['#b4a5cc', '#a292bd', '#c4b6d9', '#9483b0', '#baa9d1'],
    mortar: '#6c5c87',
    border: '#5a4b73',
    upperTint: '#c6bed9',
    capStyle: 'castle',
  },
};

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const bodyTexCache = new Map<string, THREE.CanvasTexture>();
const capTexCache = new Map<string, THREE.CanvasTexture>();

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w * 0.4, h * 0.4);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function getLegoBrickBodyTexture(
  world: number,
  kind: 'solid' | 'spring' | 'moving-x' | 'moving-y' | 'crumble' | 'pipe-base' | 'wall',
): THREE.CanvasTexture {
  const key = `${world}-${kind}`;
  const cached = bodyTexCache.get(key);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const pal = WORLD_BRICK_PALETTES[world] ?? WORLD_BRICK_PALETTES[1];
    let colors = pal.body;
    let mortar = pal.mortar;
    if (kind === 'wall') {
      // Crisp Mario-Run-inspired icy slate-blue LEGO cavern masonry
      colors = ['#647d99', '#566f8a', '#748da8', '#4c637d', '#6b84a0'];
      mortar = '#2c3d52';
    } else if (kind === 'spring') {
      colors = ['#facc15', '#f5bd1f', '#fde047', '#eab308'];
      mortar = '#9a6b0c';
    } else if (kind === 'moving-x' || kind === 'moving-y') {
      colors = ['#38bdf8', '#22a7e5', '#5cc8fa', '#0ea5e9'];
      mortar = '#0e628c';
    } else if (kind === 'crumble') {
      colors = ['#c78b4e', '#b5783d', '#d49a5d', '#a66b35'];
      mortar = '#593617';
    } else if (kind === 'pipe-base') {
      colors = ['#f7d358', '#ecc240', '#fae078', '#e0b332'];
      mortar = '#8c6712';
    }

    // Soft palette-matched mortar base
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, size, size);

    // 8 rows × 4 staggered brick slots, with ~50% subdivided into smaller 1×1 LEGO bricks
    const rows = 8;
    const cols = 4;
    const rowH = size / rows;
    const colW = size / cols;
    const gap = 4.5;

    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = r % 2 === 1 ? -colW * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const baseX = c * colW + offset;
        const split = pseudoRand(r * 17 + c * 31 + world * 7) > 0.52;
        const subCount = split ? 2 : 1;
        const subW = colW / subCount;

        for (let s = 0; s < subCount; s++) {
          const x = baseX + s * subW + gap * 0.5;
          const yy = y + gap * 0.5;
          const w = subW - gap;
          const h = rowH - gap;
          const pick = Math.floor(
            pseudoRand(r * 41 + c * 19 + s * 11 + world * 13) * colors.length,
          );
          const colHex = colors[pick % colors.length];

          // Softly rounded molded LEGO plastic brick
          drawRoundedRect(ctx, x, yy, w, h, 5);
          ctx.fillStyle = colHex;
          ctx.fill();

          // Subtle plastic top-to-bottom sheen gradient
          const grad = ctx.createLinearGradient(x, yy, x, yy + h);
          grad.addColorStop(0, 'rgba(255,255,255,0.24)');
          grad.addColorStop(0.28, 'rgba(255,255,255,0.04)');
          grad.addColorStop(0.75, 'rgba(0,0,0,0.03)');
          grad.addColorStop(1, 'rgba(0,0,0,0.20)');
          ctx.fillStyle = grad;
          ctx.fill();

          // Crisp soft inner rim highlight
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Subtle embossed LEGO stud ring on ~40% of bricks
          if (pseudoRand(r * 23 + c * 7 + s * 5) > 0.6) {
            const cx = x + w * 0.5;
            const cy = yy + h * 0.5;
            ctx.fillStyle = 'rgba(0,0,0,0.08)';
            ctx.beginPath();
            ctx.arc(cx + 1.5, cy + 2, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.beginPath();
            ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Subtle special-platform signifiers
    if (kind === 'crumble') {
      ctx.strokeStyle = 'rgba(69, 36, 12, 0.65)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(85, 0);
      ctx.lineTo(132, 96);
      ctx.lineTo(106, 210);
      ctx.lineTo(162, 340);
      ctx.lineTo(124, 512);
      ctx.moveTo(380, 0);
      ctx.lineTo(340, 140);
      ctx.lineTo(405, 290);
      ctx.lineTo(352, 512);
      ctx.stroke();
    } else if (kind === 'wall') {
      // Faceted crystalline ice/mineral glints inside the cave wall
      for (let i = 0; i < 12; i++) {
        const cx = pseudoRand(i * 17 + 3) * size;
        const cy = pseudoRand(i * 29 + 9) * size;
        const r = 10 + pseudoRand(i * 11) * 14;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r * 0.75, cy);
        ctx.lineTo(cx, cy + r * 0.85);
        ctx.lineTo(cx - r * 0.7, cy + r * 0.1);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 'spring') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
      for (let i = -size; i < size * 2; i += 128) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 48, 0);
        ctx.lineTo(i + 48 - size, size);
        ctx.lineTo(i - size, size);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  bodyTexCache.set(key, tex);
  return tex;
}

function getLegoTopCapTexture(
  world: number,
  kind: 'solid' | 'spring' | 'moving-x' | 'moving-y' | 'crumble' | 'pipe-base' | 'wall',
): THREE.CanvasTexture {
  const key = `${world}-${kind}`;
  const cached = capTexCache.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    const pal = WORLD_BRICK_PALETTES[world] ?? WORLD_BRICK_PALETTES[1];
    let colors = pal.cap;
    let capDark = pal.capDark;
    let style: WorldBrickPalette['capStyle'] | 'flat' = pal.capStyle;

    if (kind === 'wall') {
      colors = ['#94b4d1', '#b0cce3', '#7ea0bf'];
      capDark = '#4a647d';
      style = 'flat';
    } else if (kind === 'spring') {
      colors = ['#f87171', '#ef4444', '#fca5a5'];
      capDark = '#b91c1c';
      style = 'flat';
    } else if (kind === 'moving-x' || kind === 'moving-y') {
      colors = ['#e0f2fe', '#bae6fd', '#f0f9ff'];
      capDark = '#0284c7';
      style = 'flat';
    } else if (kind === 'crumble') {
      colors = ['#e0a15e', '#cc8b47', '#eab172'];
      capDark = '#7c4a1a';
      style = 'flat';
    } else if (kind === 'pipe-base') {
      colors = ['#fde047', '#facc15', '#fef08a'];
      capDark = '#a16207';
      style = 'flat';
    }

    const count = 8;
    const brickW = w / count;
    const topBarY = 22;
    const topBarH = 44;

    // 1) Soft cast ambient shadow under the cap onto the brick cliff below
    const shadowGrad = ctx.createLinearGradient(0, topBarY + topBarH - 4, 0, h - 8);
    shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.34)');
    shadowGrad.addColorStop(0.55, 'rgba(15, 23, 42, 0.14)');
    shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(0, topBarY + topBarH - 4, w, h - (topBarY + topBarH));

    // 2) Draw 8 sculpted LEGO top cap bricks with cute rounded top studs + world overhang
    for (let i = 0; i < count; i++) {
      const x = i * brickW;
      const cHex = colors[i % colors.length];

      // Cute LEGO stud bump on top
      drawRoundedRect(ctx, x + 16, 6, brickW - 32, 18, 5);
      ctx.fillStyle = cHex;
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(x + 20, 8, brickW - 40, 5);

      // Main sculpted cap plate
      drawRoundedRect(ctx, x + 2, topBarY, brickW - 4, topBarH, 8);
      ctx.fillStyle = cHex;
      ctx.fill();

      // Sunlit top gloss & soft underside rim
      const sheen = ctx.createLinearGradient(0, topBarY, 0, topBarY + topBarH);
      sheen.addColorStop(0, 'rgba(255,255,255,0.38)');
      sheen.addColorStop(0.45, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
      ctx.fillStyle = sheen;
      ctx.fill();

      // World-specific overhanging LEGO detail
      if (style === 'grass' || style === 'moss') {
        const dropH = i % 2 === 0 ? 30 : 18;
        drawRoundedRect(ctx, x + 6, topBarY + topBarH - 12, brickW - 12, dropH + 12, 10);
        ctx.fillStyle = cHex;
        ctx.fill();
        ctx.fillStyle = capDark;
        ctx.globalAlpha = 0.25;
        drawRoundedRect(ctx, x + 8, topBarY + topBarH + dropH - 10, brickW - 16, 9, 4);
        ctx.fill();
        ctx.globalAlpha = 1;
      } else if (style === 'cloud') {
        const puffR = i % 2 === 0 ? 24 : 18;
        ctx.fillStyle = cHex;
        ctx.beginPath();
        ctx.arc(x + brickW * 0.5, topBarY + topBarH - 4, puffR, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'sand') {
        const waveH = i % 2 === 0 ? 18 : 11;
        drawRoundedRect(ctx, x + 4, topBarY + topBarH - 10, brickW - 8, waveH + 10, 12);
        ctx.fillStyle = cHex;
        ctx.fill();
      } else if (style === 'lava') {
        const dripH = i % 3 === 0 ? 28 : 12;
        drawRoundedRect(ctx, x + 12, topBarY + topBarH - 8, brickW - 24, dripH + 8, 9);
        ctx.fillStyle = '#fb923c';
        ctx.fill();
      } else if (style === 'castle') {
        // Subtle gold fillet trim under the marble parapet
        ctx.fillStyle = capDark;
        ctx.fillRect(x + 2, topBarY + topBarH - 6, brickW - 4, 6);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  capTexCache.set(key, tex);
  return tex;
}

const caveBgTexByStyle = new Map<string, THREE.CanvasTexture>();

/** Rich dark cavern backdrop texture supporting classic crystal-blue or pitch-obsidian black styling. */
export function getCaveBackdropTexture(style: 'blue' | 'obsidian' = 'blue'): THREE.CanvasTexture {
  const cached = caveBgTexByStyle.get(style);
  if (cached) return cached;

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, size, 0);
    if (style === 'obsidian') {
      bg.addColorStop(0, '#07080c');
      bg.addColorStop(0.25, '#11131a');
      bg.addColorStop(0.5, '#171923');
      bg.addColorStop(0.75, '#11131a');
      bg.addColorStop(1, '#07080c');
    } else {
      bg.addColorStop(0, '#0b1829');
      bg.addColorStop(0.25, '#132742');
      bg.addColorStop(0.5, '#183254');
      bg.addColorStop(0.75, '#132742');
      bg.addColorStop(1, '#0b1829');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    // Subtle vertical carved stone strata
    for (let i = 0; i < 10; i++) {
      const sx = (i / 10) * size + pseudoRand(i * 13) * 20;
      ctx.fillStyle =
        style === 'obsidian'
          ? i % 2 === 0
            ? 'rgba(255, 255, 255, 0.025)'
            : 'rgba(0, 0, 0, 0.34)'
          : i % 2 === 0
            ? 'rgba(56, 189, 248, 0.04)'
            : 'rgba(2, 6, 23, 0.22)';
      ctx.fillRect(sx, 0, 26 + pseudoRand(i * 7) * 28, size);
    }

    // Soft glowing cavern mineral sparkles (warm amber-gold in obsidian caves, icy cyan in blue caves)
    for (let i = 0; i < 24; i++) {
      const x = pseudoRand(i * 19 + 5) * size;
      const y = pseudoRand(i * 37 + 11) * size;
      const r = 2 + pseudoRand(i * 7) * 3.5;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.5);
      if (style === 'obsidian') {
        g.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
        g.addColorStop(1, 'rgba(249, 115, 22, 0)');
      } else {
        g.addColorStop(0, 'rgba(186, 230, 253, 0.65)');
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  caveBgTexByStyle.set(style, tex);
  return tex;
}

const terrainTexLoader = new THREE.TextureLoader();
const terrainTexCache = new Map<string, THREE.Texture>();
const terrainTexPending = new Map<string, ((tex: THREE.Texture) => void)[]>();

const WORLD_TERRAIN_FILES: Record<number, string> = {
  1: './images/textures/world-1-earth.jpg',
  2: './images/textures/world-2-sand.jpg',
  3: './images/textures/world-1-earth.jpg',
  4: './images/textures/world-4-cloud.jpg',
  5: './images/textures/world-5-lava.jpg',
  6: './images/textures/world-6-castle.jpg',
};

function applyTerrainTextureWhenReady(
  url: string,
  repeatX: number,
  repeatY: number,
  mat: THREE.MeshBasicMaterial,
): void {
  const apply = (base: THREE.Texture) => {
    const t = base.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    t.repeat.set(repeatX, repeatY);
    t.needsUpdate = true;
    mat.map = t;
    mat.needsUpdate = true;
  };

  const cached = terrainTexCache.get(url);
  if (cached) {
    apply(cached);
    return;
  }

  let listeners = terrainTexPending.get(url);
  if (listeners) {
    listeners.push(apply);
    return;
  }
  listeners = [apply];
  terrainTexPending.set(url, listeners);
  terrainTexLoader.load(
    url,
    (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.wrapS = THREE.RepeatWrapping;
      loaded.wrapT = THREE.RepeatWrapping;
      terrainTexCache.set(url, loaded);
      const waiting = terrainTexPending.get(url) ?? [];
      terrainTexPending.delete(url);
      waiting.forEach((fn) => fn(loaded));
    },
    undefined,
    () => {
      terrainTexPending.delete(url);
    },
  );
}

/** Creates a flat 2D plane with very slightly rounded corners and normalized [0..1] UVs for seamless tiling. */
function createRoundedPlaneGeometry(w: number, h: number, rTop: number, rBot: number): THREE.ShapeGeometry {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rt = Math.max(0, Math.min(rTop, hw * 0.45, hh * 0.45));
  const rb = Math.max(0, Math.min(rBot, hw * 0.45, hh * 0.45));

  const shape = new THREE.Shape();
  shape.moveTo(-hw + rb, -hh);
  shape.lineTo(hw - rb, -hh);
  if (rb > 0.001) shape.quadraticCurveTo(hw, -hh, hw, -hh + rb);
  shape.lineTo(hw, hh - rt);
  if (rt > 0.001) shape.quadraticCurveTo(hw, hh, hw - rt, hh);
  shape.lineTo(-hw + rt, hh);
  if (rt > 0.001) shape.quadraticCurveTo(-hw, hh, -hw, hh - rt);
  shape.lineTo(-hw, -hh + rb);
  if (rb > 0.001) shape.quadraticCurveTo(-hw, -hh, -hw + rb, -hh);

  const geo = new THREE.ShapeGeometry(shape, 5);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + hw) / Math.max(0.001, w);
    uvs[i * 2 + 1] = (pos.getY(i) + hh) / Math.max(0.001, h);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Reworked 2D-plane platform combining:
 * - Gorgeous repeating Nano Banana Mario-style terrain textures (earth, sand, cave rock, lava basalt, castle stone, sky clouds)
 *   with very slightly rounded outer edges so platforms look soft and organic!
 * - Playful LEGO brick textures kept for interactive/special platforms (spring, moving, crumble, pipe-base).
 * - Optional obsidian-black cave rock styling for dark volcanic/castle caverns.
 */
export function createLayeredPlatform2D(
  w: number,
  h: number,
  world: number,
  kind: 'solid' | 'spring' | 'moving-x' | 'moving-y' | 'crumble' | 'pipe-base' | 'wall' = 'solid',
  isUpperTier = false,
  baseRenderOrder = 0,
  visualHeight = h,
  anchorMode: 'down' | 'up' = 'down',
  caveStyle: 'blue' | 'obsidian' = 'blue',
): THREE.Group {
  const group = new THREE.Group();
  const pal = WORLD_BRICK_PALETTES[world] ?? WORLD_BRICK_PALETTES[1];
  const isObsidianWall = kind === 'wall' && caveStyle === 'obsidian';

  // Center of the visual mesh shifts downward for grounded hills or upward for cavern ceilings
  const extra = Math.max(0, visualHeight - h);
  const bodyCenterY = anchorMode === 'up' ? extra / 2 : -extra / 2;

  // Very slightly rounded edges: top corners on grounded hills, bottom corners on ceilings, all 4 on floating blocks
  const baseRadius = Math.min(0.24, w * 0.14, h * 0.34);
  const rTop = anchorMode === 'up' ? 0 : baseRadius;
  const rBot = anchorMode === 'up' ? baseRadius : extra > 0.2 ? 0 : baseRadius;

  // Soft palette-matched border frame (never harsh black except intentional obsidian rock!)
  const rimThickness = 0.09;
  const edgeMat = new THREE.MeshBasicMaterial({
    color: isObsidianWall ? '#0c0e14' : kind === 'wall' ? '#24354a' : pal.border,
  });
  const backOutline = new THREE.Mesh(
    createRoundedPlaneGeometry(
      w + rimThickness,
      visualHeight + rimThickness * 0.5,
      rTop > 0 ? rTop + 0.03 : 0,
      rBot > 0 ? rBot + 0.03 : 0,
    ),
    edgeMat,
  );
  backOutline.position.set(0, bodyCenterY - (anchorMode === 'down' ? rimThickness * 0.2 : 0), -0.008);
  backOutline.renderOrder = baseRenderOrder + 1;
  group.add(backOutline);

  // Use procedural LEGO brick texture immediately as fallback (and permanently on special brick platforms!)
  const bodyTex = getLegoBrickBodyTexture(world, kind).clone();
  bodyTex.needsUpdate = true;
  bodyTex.repeat.set(Math.max(1, w / 2.6), Math.max(0.5, visualHeight / 2.6));

  const bodyTint = isObsidianWall
    ? isUpperTier
      ? '#4a4e5c'
      : '#5b6070'
    : isUpperTier
      ? pal.upperTint
      : '#ffffff';

  const bodyMat = new THREE.MeshBasicMaterial({
    map: bodyTex,
    color: bodyTint,
  });

  // Grounded natural terrain & cave walls upgrade seamlessly to Nano Banana Mario-style textures
  const useNaturalTerrain = kind === 'solid' || kind === 'wall';
  if (useNaturalTerrain) {
    const texUrl =
      kind === 'wall'
        ? isObsidianWall
          ? './images/textures/world-5-lava.jpg'
          : './images/textures/cave-rock.jpg'
        : (WORLD_TERRAIN_FILES[world] ?? WORLD_TERRAIN_FILES[1]);
    const tileScale = kind === 'wall' ? 4.4 : 5.0;
    applyTerrainTextureWhenReady(
      texUrl,
      Math.max(0.6, w / tileScale),
      Math.max(0.5, visualHeight / tileScale),
      bodyMat,
    );
  }

  const frontPlane = new THREE.Mesh(
    createRoundedPlaneGeometry(w, visualHeight, rTop, rBot),
    bodyMat,
  );
  frontPlane.position.set(0, bodyCenterY, 0);
  frontPlane.renderOrder = baseRenderOrder + 2;
  group.add(frontPlane);

  // Overhanging world-themed cap aligned cleanly with the walkable physics surface at y = h/2
  if (anchorMode === 'down') {
    const capTex = getLegoTopCapTexture(world, kind).clone();
    capTex.needsUpdate = true;
    capTex.repeat.set(Math.max(1, w / 2.6), 1);

    const capH = 0.72;
    const capMat = new THREE.MeshBasicMaterial({
      map: capTex,
      transparent: true,
      depthWrite: false,
      color: isObsidianWall ? '#474c5c' : isUpperTier ? '#dce6f2' : '#ffffff',
    });
    const capPlane = new THREE.Mesh(
      createRoundedPlaneGeometry(w + 0.08, capH, 0.14, 0.06),
      capMat,
    );
    capPlane.position.set(0, h / 2 - capH * 0.39, 0.012);
    capPlane.renderOrder = baseRenderOrder + 3;
    group.add(capPlane);
  }

  return group;
}

const pipe2DTexCache = new Map<string, THREE.CanvasTexture>();

function getPipe2DTexture(color: string, golden: boolean): THREE.CanvasTexture {
  const key = `${color}-${golden ? 'gold' : 'std'}`;
  const cached = pipe2DTexCache.get(key);
  if (cached) return cached;

  const w = 256;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    const base = new THREE.Color(golden ? '#facc15' : color);
    const light = base.clone().lerp(new THREE.Color('#ffffff'), golden ? 0.58 : 0.48);
    const mid = base.clone();
    const dark = base.clone().lerp(new THREE.Color('#0f172a'), 0.44);
    const outline = base.clone().lerp(new THREE.Color('#0f172a'), 0.72);
    const css = (c: THREE.Color) => `#${c.getHexString()}`;

    const rimX = 16;
    const rimW = w - 32;
    const rimY = 26;
    const rimH = 66;
    const shaftX = 36;
    const shaftW = w - 72;
    const shaftY = rimY + rimH - 2;
    const shaftH = h - shaftY;

    // Subtle dark 2D pipe opening oval peeking at the top of the lip
    ctx.save();
    ctx.fillStyle = '#0b1324';
    ctx.beginPath();
    ctx.ellipse(w / 2, rimY + 4, rimW * 0.41, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = css(outline);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    // Helper for Mario-style 2D cylindrical sheen gradient
    const makePipeGrad = (x0: number, width: number) => {
      const g = ctx.createLinearGradient(x0, 0, x0 + width, 0);
      g.addColorStop(0.0, css(dark));
      g.addColorStop(0.14, css(mid));
      g.addColorStop(0.28, css(light));
      g.addColorStop(0.38, '#ffffff');
      g.addColorStop(0.46, css(light));
      g.addColorStop(0.62, css(mid));
      g.addColorStop(0.84, css(dark));
      g.addColorStop(1.0, css(outline));
      return g;
    };

    // Pipe shaft
    ctx.fillStyle = makePipeGrad(shaftX, shaftW);
    ctx.fillRect(shaftX, shaftY, shaftW, shaftH);

    // Subtle LEGO brick-band seam accents on shaft for charm
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(shaftX + shaftW * 0.27, shaftY, shaftW * 0.08, shaftH);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(shaftX + shaftW * 0.74, shaftY, shaftW * 0.11, shaftH);

    // Soft cast shadow directly beneath the overhanging rim
    const underShadow = ctx.createLinearGradient(0, shaftY, 0, shaftY + 26);
    underShadow.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
    underShadow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = underShadow;
    ctx.fillRect(shaftX, shaftY, shaftW, 26);

    // Clean shaft side borders (matches 2D platform rim style)
    ctx.strokeStyle = css(outline);
    ctx.lineWidth = 7;
    ctx.strokeRect(shaftX + 3, shaftY, shaftW - 6, shaftH + 4);

    // Pipe top rim / collar (rounded Mario lip)
    ctx.save();
    drawRoundedRect(ctx, rimX, rimY, rimW, rimH, 12);
    ctx.fillStyle = makePipeGrad(rimX, rimW);
    ctx.fill();

    // Crisp sunlit top bevel along rim
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    drawRoundedRect(ctx, rimX + 8, rimY + 6, rimW - 16, 11, 5);
    ctx.fill();

    // Crisp rim outline
    drawRoundedRect(ctx, rimX + 3, rimY + 3, rimW - 6, rimH - 6, 10);
    ctx.strokeStyle = css(outline);
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.restore();

    // Subtle decorative studs along front lip face
    const studCenters = [w * 0.25, w * 0.5, w * 0.75];
    for (const sx of studCenters) {
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(sx, rimY + rimH * 0.56, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(15,23,42,0.28)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  pipe2DTexCache.set(key, tex);
  return tex;
}

/**
 * Flat 2D-plane Mario-style pipe matching the 2D-layered platform decor.
 * Uses alphaTest cutout + depthWrite so the player cleanly disappears behind the pipe when diving in!
 */
export function createPipe2D(
  color: string,
  height = 2.0,
  golden = false,
  baseRenderOrder = 140,
): THREE.Group {
  const group = new THREE.Group();
  const totalH = height + 0.55;
  const pipeW = 2.38;

  // Dark inner opening backdrop pushed well behind the front plane so the diving 3D minifig sits cleanly between them
  const holeMat = new THREE.MeshBasicMaterial({
    color: '#090f1d',
    transparent: true,
    opacity: 0.92,
  });
  const holePlane = new THREE.Mesh(new THREE.PlaneGeometry(pipeW * 0.74, 0.34), holeMat);
  holePlane.position.set(0, totalH - 0.22, -0.78);
  holePlane.renderOrder = baseRenderOrder - 1;
  group.add(holePlane);

  // Main illustrated 2D front pipe plane (opaque alpha-cutout so depth buffer cleanly hides the 3D character behind it!)
  const pipeMat = new THREE.MeshBasicMaterial({
    map: getPipe2DTexture(color, golden),
    transparent: false,
    alphaTest: 0.5,
    depthWrite: true,
  });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(pipeW, totalH), pipeMat);
  front.position.set(0, totalH / 2, 0);
  front.renderOrder = baseRenderOrder;
  group.add(front);

  return group;
}

const liquidTexCache = new Map<string, THREE.CanvasTexture>();

/**
 * Seamless tiling 2D liquid wave CREST strip (designed for a crisp ~1.15-unit tall strip right at the liquid surface
 * so waves stay gentle and well-proportioned instead of stretched across the full ocean depth!).
 */
export function getLiquidWaveTexture(
  kind: 'lava' | 'water',
  layer: 'back' | 'front',
): THREE.CanvasTexture {
  const key = `${kind}-wave-${layer}`;
  const cached = liquidTexCache.get(key);
  if (cached) return cached;

  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    // Gentle, crisp Mario-style waves (~±10px on 128px strip → ~±0.09 world units!)
    const waveY = (x: number) => {
      const a = (x / w) * Math.PI * 2;
      if (kind === 'water') {
        return layer === 'front'
          ? 28 + Math.sin(a * 3) * 8 + Math.cos(a * 6 + 0.6) * 3
          : 24 + Math.sin(a * 3 + 1.6) * 7 + Math.cos(a * 5) * 3;
      }
      return layer === 'front'
        ? 30 + Math.sin(a * 2) * 9 + Math.cos(a * 4 + 0.8) * 3
        : 26 + Math.sin(a * 2 + 1.9) * 8 + Math.cos(a * 3) * 3;
    };

    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) {
      ctx.lineTo(x, waveY(x));
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 20, 0, h);
    if (kind === 'water') {
      if (layer === 'front') {
        grad.addColorStop(0.0, 'rgba(125, 211, 252, 0.92)');
        grad.addColorStop(0.32, 'rgba(14, 165, 233, 0.88)');
        grad.addColorStop(1.0, 'rgba(2, 132, 199, 0.92)');
      } else {
        grad.addColorStop(0.0, '#38bdf8');
        grad.addColorStop(0.4, '#0284c7');
        grad.addColorStop(1.0, '#0369a1');
      }
    } else if (layer === 'front') {
      grad.addColorStop(0.0, '#fef08a');
      grad.addColorStop(0.24, '#fb923c');
      grad.addColorStop(0.68, '#ea580c');
      grad.addColorStop(1.0, '#dc2626');
    } else {
      grad.addColorStop(0.0, '#fde047');
      grad.addColorStop(0.3, '#f97316');
      grad.addColorStop(1.0, '#b91c1c');
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Crisp foam (water) or incandescent crust (lava) highlight along the wave top
    ctx.save();
    ctx.clip();
    ctx.strokeStyle =
      kind === 'water'
        ? layer === 'front'
          ? 'rgba(255, 255, 255, 0.92)'
          : 'rgba(224, 242, 254, 0.78)'
        : layer === 'front'
          ? '#fffbeb'
          : '#fef08a';
    ctx.lineWidth = layer === 'front' ? 8 : 6;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 4) {
      const y = waveY(x) + 3;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Subtle secondary caustic / molten shimmer ribbon right under crest
    ctx.strokeStyle =
      kind === 'water' ? 'rgba(186, 230, 253, 0.42)' : 'rgba(254, 240, 138, 0.48)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 8) {
      const a = (x / w) * Math.PI * 2;
      const y = 76 + Math.sin(a * 3 + (layer === 'front' ? 0.5 : 2.1)) * 6;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  liquidTexCache.set(key, tex);
  return tex;
}

/** Deep vertical fill gradient below the liquid wave crest strip. */
export function getLiquidBodyTexture(kind: 'lava' | 'water'): THREE.CanvasTexture {
  const key = `${kind}-body`;
  const cached = liquidTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    if (kind === 'water') {
      g.addColorStop(0.0, '#0284c7');
      g.addColorStop(0.3, '#0369a1');
      g.addColorStop(0.75, '#075985');
      g.addColorStop(1.0, '#0c4a6e');
    } else {
      g.addColorStop(0.0, '#dc2626');
      g.addColorStop(0.28, '#b91c1c');
      g.addColorStop(0.7, '#991b1b');
      g.addColorStop(1.0, '#450a0a');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  liquidTexCache.set(key, tex);
  return tex;
}

/** Soft upward glow strip aligned directly with the liquid crest (warm molten glow for lava, gentle mist shimmer for water). */
export function getLiquidGlowTexture(kind: 'lava' | 'water'): THREE.CanvasTexture {
  const key = `${kind}-glow`;
  const cached = liquidTexCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    if (kind === 'water') {
      g.addColorStop(0.0, 'rgba(186, 230, 253, 0)');
      g.addColorStop(0.65, 'rgba(125, 211, 252, 0.14)');
      g.addColorStop(1.0, 'rgba(224, 242, 254, 0.34)');
    } else {
      g.addColorStop(0.0, 'rgba(251, 146, 60, 0)');
      g.addColorStop(0.5, 'rgba(251, 146, 60, 0.22)');
      g.addColorStop(0.86, 'rgba(253, 224, 71, 0.48)');
      g.addColorStop(1.0, 'rgba(254, 240, 138, 0.62)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  liquidTexCache.set(key, tex);
  return tex;
}
