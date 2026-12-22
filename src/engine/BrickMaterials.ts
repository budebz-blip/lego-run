import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const materialCache = new Map<string, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>();
const sharedStudGeo = new THREE.CylinderGeometry(0.24, 0.25, 0.14, 16);
const sharedCoinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.12, 20);

/** Attaches a bright studio PMREM environment so glossy ABS plastic reflects highlights like Sketchfab renders. */
export function applyStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
): void {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();
}

export function getPlasticMaterial(
  color: string,
  roughness = 0.22,
  metalness = 0.04,
  emissive = '#000000',
  emissiveIntensity = 0,
): THREE.MeshPhysicalMaterial {
  const key = `p-${color}-${roughness}-${metalness}-${emissive}-${emissiveIntensity}`;
  const existing = materialCache.get(key) as THREE.MeshPhysicalMaterial | undefined;
  if (existing) return existing;
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness,
    clearcoat: 0.75,
    clearcoatRoughness: 0.14,
    reflectivity: 0.65,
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
  const mat = getPlasticMaterial(color, 0.22, 0.04);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const trimMat = getPlasticMaterial(color, 0.15, 0.06);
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

/** High-resolution 512×512 wrap-around cylindrical minifigure face texture (front centered at u = 0.5). */
export function createMinifigFaceTexture(skinColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle warm chin contour shading
    const grad = ctx.createLinearGradient(0, 180, 0, 256);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(120,53,15,0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 180, 512, 76);

    // Centered at x = 256 (which maps to +Z front on LatheGeometry rotated -Math.PI/2)
    const cx = 256;

    // Expressive eyebrows
    ctx.strokeStyle = '#3b1d0a';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 56, 84);
    ctx.quadraticCurveTo(cx - 38, 70, cx - 20, 82);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx + 20, 82);
    ctx.quadraticCurveTo(cx + 38, 70, cx + 56, 84);
    ctx.stroke();

    // Classic glossy black dot eyes with bright specular twinkle
    for (const ex of [cx - 36, cx + 36]) {
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.ellipse(ex, 114, 13, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 4, 108, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ex + 4, 119, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft rosy cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx - 60, 146, 16, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 60, 146, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Joyful classic open smile with crisp white teeth & pink tongue
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, 138, 40, 0.14 * Math.PI, 0.86 * Math.PI, false);
    ctx.quadraticCurveTo(cx, 152, cx - 36, 155);
    ctx.closePath();
    ctx.fillStyle = '#7f1d1d';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#111827';
    ctx.stroke();
    ctx.clip();

    // White teeth strip
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 42, 144, 84, 18);
    // Warm tongue
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.ellipse(cx, 180, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
      if (side === 'front') {
        // Clean printed crew collar, zipper seam & pocket
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.ellipse(256, 22, 108, 56, 0, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 6;
        ctx.stroke();

        // Subtle torso folds
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(96, 390);
        ctx.quadraticCurveTo(155, 372, 212, 390);
        ctx.moveTo(300, 390);
        ctx.quadraticCurveTo(356, 372, 416, 390);
        ctx.stroke();

        // Small printed pocket badge
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(306, 152, 82, 88, 12);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(118, 410);
        ctx.quadraticCurveTo(256, 382, 394, 410);
        ctx.stroke();
      }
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
