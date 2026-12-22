import * as THREE from 'three';

const materialCache = new Map<string, THREE.MeshStandardMaterial>();
const sharedStudGeo = new THREE.CylinderGeometry(0.24, 0.25, 0.14, 14);
const sharedCoinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.12, 18);

export function getPlasticMaterial(
  color: string,
  roughness = 0.26,
  metalness = 0.06,
  emissive = '#000000',
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  const key = `${color}-${roughness}-${metalness}-${emissive}-${emissiveIntensity}`;
  const existing = materialCache.get(key);
  if (existing) return existing;
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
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
): THREE.Group {
  const group = new THREE.Group();
  const mat = getPlasticMaterial(color, 0.25, 0.04);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Subtle rim highlight strips so bricks read crisply like real glossy plastic
  const trimMat = getPlasticMaterial(color, 0.16, 0.08);
  const topPlate = new THREE.Mesh(new THREE.BoxGeometry(w - 0.04, 0.08, d - 0.04), trimMat);
  topPlate.position.y = h / 2 - 0.02;
  group.add(topPlate);

  if (includeStuds) {
    const cols = Math.max(1, Math.floor(w / 0.85));
    const rows = Math.max(1, Math.floor(d / 0.85));
    const total = cols * rows;
    const studs = new THREE.InstancedMesh(sharedStudGeo, trimMat, total);
    studs.receiveShadow = true;
    const dummy = new THREE.Object3D();
    let idx = 0;
    const spacingX = w / cols;
    const spacingZ = d / rows;
    for (let cx = 0; cx < cols; cx++) {
      for (let rz = 0; rz < rows; rz++) {
        dummy.position.set(
          -w / 2 + spacingX * (cx + 0.5),
          h / 2 + 0.07,
          -d / 2 + spacingZ * (rz + 0.5),
        );
        dummy.updateMatrix();
        studs.setMatrixAt(idx++, dummy.matrix);
      }
    }
    studs.instanceMatrix.needsUpdate = true;
    group.add(studs);
  }

  return group;
}

export function createBrickPipe(
  color: string,
  height = 2.0,
  golden = false,
): THREE.Group {
  const group = new THREE.Group();
  const mainMat = golden
    ? getPlasticMaterial('#facc15', 0.18, 0.45, '#f59e0b', 0.18)
    : getPlasticMaterial(color, 0.22, 0.08);
  const darkMat = getPlasticMaterial('#0f172a', 0.85, 0);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, height, 20), mainMat);
  shaft.position.y = height / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.45, 20), mainMat);
  rim.position.y = height + 0.12;
  rim.castShadow = true;
  rim.receiveShadow = true;
  group.add(rim);

  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.12, 18), darkMat);
  hole.position.y = height + 0.31;
  group.add(hole);

  // Studs around the pipe collar for authentic brick-pipe charm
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
  const poleMat = getPlasticMaterial('#f8fafc', 0.2, 0.3);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, height, 10), poleMat);
  pole.position.y = height / 2;
  pole.castShadow = true;
  group.add(pole);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 14, 12),
    getPlasticMaterial('#facc15', 0.18, 0.45),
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
        const dark = ((x / size) + (y / size)) % 2 === 0;
        ctx.fillStyle = dark ? '#0f172a' : '#ffffff';
        ctx.fillRect(x, y, size, size);
      }
    }
  }
  const flagTex = new THREE.CanvasTexture(flagCanvas);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.05, 0.08),
    new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.35 }),
  );
  flag.position.set(0.9, height - 0.65, 0);
  flag.castShadow = true;
  group.add(flag);

  return group;
}

export function createShirtTexture(style: string, baseColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, 128, 128);

    if (style === 'stripes') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let y = 18; y < 128; y += 26) {
        ctx.fillRect(0, y, 128, 10);
      }
    } else if (style === 'star') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 34 : 15;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = 64 + Math.cos(a) * r;
        const py = 62 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (style === 'overalls') {
      ctx.fillStyle = '#1d4ed8';
      ctx.fillRect(16, 48, 96, 80);
      ctx.fillRect(24, 0, 18, 56);
      ctx.fillRect(86, 0, 18, 56);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(33, 52, 6, 0, Math.PI * 2);
      ctx.arc(95, 52, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'explorer') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, 96, 128, 14);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(18, 28, 36, 30);
      ctx.fillRect(74, 28, 36, 30);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(54, 93, 20, 20);
    } else if (style === 'hero') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(64, 22);
      ctx.lineTo(100, 48);
      ctx.lineTo(64, 92);
      ctx.lineTo(28, 48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(64, 34);
      ctx.lineTo(86, 50);
      ctx.lineTo(64, 78);
      ctx.lineTo(42, 50);
      ctx.closePath();
      ctx.fill();
    } else if (style === 'knight') {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(14, 14, 100, 100);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(54, 14, 20, 100);
      ctx.fillRect(14, 52, 100, 20);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFaceTexture(skinColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, 128, 128);

    // Friendly classic toy eyes + smile centered on front face (u = 0.25 -> wait Box front face uses full UV!)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(46, 52, 8, 0, Math.PI * 2);
    ctx.arc(82, 52, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(49, 49, 2.8, 0, Math.PI * 2);
    ctx.arc(85, 49, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    ctx.beginPath();
    ctx.ellipse(34, 70, 9, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(94, 70, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Happy smile
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(64, 64, 24, 0.2 * Math.PI, 0.8 * Math.PI);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
