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
// 2D-PLANE MULTI-BRICK LEGO PLATFORM TEXTURES & BUILDER (MIX OF 2D & 3D)
// ============================================================================

interface WorldBrickPalette {
  cap: string[];
  body: string[];
  mortar: string;
  accent: string;
  hasTufts: boolean;
}

const WORLD_BRICK_PALETTES: Record<number, WorldBrickPalette> = {
  1: {
    // Prairies: lush green LEGO grass over warm terracotta/earth bricks
    cap: ['#22c55e', '#4ade80', '#16a34a', '#34d399'],
    body: ['#b45309', '#92400e', '#c26d1f', '#a16207', '#78350f'],
    mortar: '#3b1f0b',
    accent: '#86efac',
    hasTufts: true,
  },
  2: {
    // Beach: golden sand cap over sandstone/coral bricks
    cap: ['#facc15', '#fde047', '#eab308', '#fef08a'],
    body: ['#d97706', '#f59e0b', '#c2410c', '#b45309', '#ea580c'],
    mortar: '#451a03',
    accent: '#fef9c3',
    hasTufts: false,
  },
  3: {
    // Forest: deep moss canopy over dark timber/bark bricks
    cap: ['#16a34a', '#15803d', '#22c55e', '#4ade80'],
    body: ['#78350f', '#5c2d0e', '#92400e', '#6b3410', '#854d0e'],
    mortar: '#271104',
    accent: '#86efac',
    hasTufts: true,
  },
  4: {
    // Sky Clouds: fluffy white/ice cloud cap over sky-blue & lavender bricks
    cap: ['#f8fafc', '#e0f2fe', '#ffffff', '#bae6fd'],
    body: ['#60a5fa', '#3b82f6', '#818cf8', '#93c5fd', '#6366f1'],
    mortar: '#1e3a8a',
    accent: '#ffffff',
    hasTufts: true,
  },
  5: {
    // Lava Cave: ember crust over dark charcoal basalt with glowing mortar
    cap: ['#f97316', '#ef4444', '#fb923c', '#facc15'],
    body: ['#44403c', '#292524', '#57534e', '#3f3f46', '#1c1917'],
    mortar: '#ea580c',
    accent: '#fde047',
    hasTufts: false,
  },
  6: {
    // Royal Castle: crisp marble/gold cap over slate & royal purple stone bricks
    cap: ['#f8fafc', '#fef08a', '#e2e8f0', '#facc15'],
    body: ['#64748b', '#475569', '#7c3aed', '#5b21b6', '#334155'],
    mortar: '#1e1b4b',
    accent: '#fef08a',
    hasTufts: false,
  },
};

function pseudoRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const bodyTexCache = new Map<string, THREE.CanvasTexture>();
const capTexCache = new Map<string, THREE.CanvasTexture>();

function getLegoBrickBodyTexture(
  world: number,
  kind: 'solid' | 'spring' | 'moving-x' | 'moving-y' | 'crumble' | 'pipe-base' | 'wall',
): THREE.CanvasTexture {
  const key = `${world}-${kind}`;
  const cached = bodyTexCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const pal = WORLD_BRICK_PALETTES[world] ?? WORLD_BRICK_PALETTES[1];
    let colors = pal.body;
    let mortar = pal.mortar;
    if (kind === 'wall') {
      colors = ['#475569', '#334155', '#64748b', '#3f4f63', '#2d3b4e'];
      mortar = '#0f172a';
    } else if (kind === 'spring') {
      colors = ['#facc15', '#eab308', '#f59e0b', '#fde047'];
      mortar = '#713f12';
    } else if (kind === 'moving-x' || kind === 'moving-y') {
      colors = ['#0284c7', '#0ea5e9', '#38bdf8', '#0369a1'];
      mortar = '#0c4a6e';
    } else if (kind === 'crumble') {
      colors = ['#a16207', '#92400e', '#78350f', '#b45309'];
      mortar = '#291506';
    } else if (kind === 'pipe-base') {
      colors = ['#eab308', '#ca8a04', '#d97706', '#facc15'];
      mortar = '#451a03';
    }

    // Fill dark mortar seams
    ctx.fillStyle = mortar;
    ctx.fillRect(0, 0, size, size);

    // Draw 8 rows × 4 columns (staggered) + occasional split mini-bricks = ~40-50 crisp LEGO bricks per tile!
    const rows = 8;
    const cols = 4;
    const rowH = size / rows;
    const colW = size / cols;
    const gap = 3;

    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = r % 2 === 1 ? -colW * 0.5 : 0;
      for (let c = -1; c <= cols; c++) {
        const baseX = c * colW + offset;
        // Split ~45% of slots into two smaller 1×1-style LEGO bricks for rich detail
        const split = pseudoRand(r * 17 + c * 31 + world * 7) > 0.55;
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

          // Base plastic brick face
          ctx.fillStyle = colHex;
          ctx.fillRect(x, yy, w, h);

          // Crisp top & left specular bevel highlight
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.fillRect(x, yy, w, 4);
          ctx.fillRect(x, yy, 3, h);

          // Crisp bottom & right plastic shadow bevel
          ctx.fillStyle = 'rgba(0,0,0,0.24)';
          ctx.fillRect(x, yy + h - 4, w, 4);
          ctx.fillRect(x + w - 3, yy, 3, h);

          // Tiny subtle LEGO pin/rivet dot on some bricks
          if (pseudoRand(r * 23 + c * 7 + s * 5) > 0.62) {
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            ctx.beginPath();
            ctx.arc(x + w * 0.5, yy + h * 0.5, 4.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.14)';
            ctx.beginPath();
            ctx.arc(x + w * 0.5 + 1, yy + h * 0.5 + 1, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Extra visual signifiers per special platform type
    if (kind === 'crumble') {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(40, 0);
      ctx.lineTo(68, 52);
      ctx.lineTo(54, 108);
      ctx.lineTo(84, 170);
      ctx.lineTo(64, 256);
      ctx.moveTo(190, 0);
      ctx.lineTo(168, 70);
      ctx.lineTo(205, 145);
      ctx.lineTo(175, 256);
      ctx.stroke();
    } else if (kind === 'wall') {
      // Subtle icy-blue crystal flecks matching the cave reference look
      for (let i = 0; i < 10; i++) {
        const cx = pseudoRand(i * 17 + 3) * size;
        const cy = pseudoRand(i * 29 + 9) * size;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6);
        ctx.lineTo(cx + 6, cy + 2);
        ctx.lineTo(cx - 2, cy + 8);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 'spring') {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      for (let i = -size; i < size * 2; i += 64) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 26, 0);
        ctx.lineTo(i + 26 - size, size);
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

  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    const pal = WORLD_BRICK_PALETTES[world] ?? WORLD_BRICK_PALETTES[1];
    let colors = pal.cap;
    let hasTufts = pal.hasTufts;
    if (kind === 'wall') {
      colors = ['#94a3b8', '#cbd5e1', '#64748b'];
      hasTufts = false;
    } else if (kind === 'spring') {
      colors = ['#ef4444', '#f87171', '#dc2626'];
      hasTufts = false;
    } else if (kind === 'moving-x' || kind === 'moving-y') {
      colors = ['#e0f2fe', '#bae6fd', '#7dd3fc'];
      hasTufts = false;
    } else if (kind === 'crumble') {
      colors = ['#d97706', '#b45309', '#f59e0b'];
      hasTufts = false;
    } else if (kind === 'pipe-base') {
      colors = ['#fde047', '#facc15', '#fef08a'];
      hasTufts = false;
    }

    // Small crisp top LEGO cap bricks with little round stud domes above
    const count = 8;
    const brickW = w / count;
    const topBarY = 12;
    const topBarH = 28;

    for (let i = 0; i < count; i++) {
      const x = i * brickW;
      const cHex = colors[i % colors.length];

      // Little LEGO stud bump rising from top edge
      ctx.fillStyle = cHex;
      ctx.fillRect(x + 7, 3, brickW - 14, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(x + 7, 3, brickW - 14, 3);

      // Main cap brick
      ctx.fillStyle = cHex;
      ctx.fillRect(x + 1, topBarY, brickW - 2, topBarH);
      ctx.fillStyle = 'rgba(255,255,255,0.32)';
      ctx.fillRect(x + 1, topBarY, brickW - 2, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x + 1, topBarY + topBarH - 5, brickW - 2, 5);

      // Hanging grass / cloud / moss LEGO teeth overhang!
      if (hasTufts) {
        const dropH = i % 2 === 0 ? 18 : 11;
        ctx.fillStyle = cHex;
        ctx.fillRect(x + 2, topBarY + topBarH - 2, brickW - 4, dropH);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x + 2, topBarY + topBarH - 2 + dropH - 4, brickW - 4, 4);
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

/**
 * Reworked 2D-plane LEGO brick platform (mix of 2D layered facades and crisp 3D depth!).
 * Many small world-themed bricks with overhanging grass/sand/cloud/lava LEGO caps.
 * Upper-tier platforms render slightly darkened & recessed in Z so the player clearly jumps
 * in front of them like in Super Mario Run / New Super Mario Bros.
 */
export function createLayeredPlatform2D(
  w: number,
  h: number,
  world: number,
  kind: 'solid' | 'spring' | 'moving-x' | 'moving-y' | 'crumble' | 'pipe-base' | 'wall' = 'solid',
  isUpperTier = false,
  baseRenderOrder = 0,
): THREE.Group {
  const group = new THREE.Group();

  // Upper-tier platforms get a subtle recessed stone skirt descending slightly behind the lane
  // so they read as elevated hills/walls behind the runner rather than thin floating bars!
  if (isUpperTier && kind === 'solid') {
    const skirtH = 2.6;
    const skirtTex = getLegoBrickBodyTexture(world, kind).clone();
    skirtTex.needsUpdate = true;
    skirtTex.repeat.set(Math.max(1, w / 2.2), skirtH / 2.2);
    const skirtMat = new THREE.MeshBasicMaterial({
      map: skirtTex,
      color: '#64748b',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const skirt = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.16, skirtH), skirtMat);
    skirt.position.set(0, -h / 2 - skirtH / 2, -0.018);
    skirt.renderOrder = baseRenderOrder;
    group.add(skirt);
  }

  // Subtle thin 2.5D border frame / bevel backing (NOT a deep chunky 3D slab)
  const rimThickness = 0.08;
  const edgeMat = new THREE.MeshBasicMaterial({
    color: kind === 'wall' ? '#1e293b' : isUpperTier ? '#334155' : '#0f172a',
  });
  const backOutline = new THREE.Mesh(
    new THREE.PlaneGeometry(w + rimThickness, h + rimThickness),
    edgeMat,
  );
  backOutline.position.z = -0.008;
  backOutline.renderOrder = baseRenderOrder + 1;
  group.add(backOutline);

  // Clone repeating texture wrapper per platform so UVs stay crisp uniform LEGO scale
  const bodyTex = getLegoBrickBodyTexture(world, kind).clone();
  bodyTex.needsUpdate = true;
  bodyTex.repeat.set(Math.max(1, w / 2.2), Math.max(0.5, h / 2.2));

  const bodyMat = new THREE.MeshBasicMaterial({
    map: bodyTex,
    color: isUpperTier ? '#cbd5e1' : '#ffffff',
  });

  // Main flat 2D LEGO brick plane facing +Z
  const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bodyMat);
  frontPlane.position.z = 0;
  frontPlane.renderOrder = baseRenderOrder + 2;
  group.add(frontPlane);

  // Overhanging world-themed grass / sand / snow / lava / cap LEGO trim plane at top edge
  const capTex = getLegoTopCapTexture(world, kind).clone();
  capTex.needsUpdate = true;
  capTex.repeat.set(Math.max(1, w / 2.2), 1);

  const capH = 0.52;
  const capMat = new THREE.MeshBasicMaterial({
    map: capTex,
    transparent: true,
    alphaTest: 0.2,
    color: isUpperTier ? '#e2e8f0' : '#ffffff',
  });
  const capPlane = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.06, capH), capMat);
  capPlane.position.set(0, h / 2 - capH * 0.24, 0.012);
  capPlane.renderOrder = baseRenderOrder + 3;
  group.add(capPlane);

  return group;
}
