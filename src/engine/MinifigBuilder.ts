import * as THREE from 'three';
import { getPartById } from '../core/catalog';
import type { MinifigLoadout } from '../core/types';
import { createMinifigFaceDecalTexture, createShirtTexture, getPlasticMaterial } from './BrickMaterials';
import { createMaskedFaceDecalTexture } from './HeroTextures';

export type MinifigPose = 'idle' | 'run' | 'jump' | 'pipe-in' | 'pipe-out' | 'cheer' | 'tilt';

export interface MinifigController {
  group: THREE.Group;
  setLoadout: (loadout: MinifigLoadout) => void;
  setPose: (pose: MinifigPose) => void;
  update: (dt: number) => void;
}

// ===== Shared authentic minifigure geometries (created once!) =====

/** Classic rounded cylindrical minifigure head profile matching reference (slightly taller than wide, broad smooth bevels). */
const HEAD_PROFILE = [
  new THREE.Vector2(0.0, -0.195),
  new THREE.Vector2(0.145, -0.195),
  new THREE.Vector2(0.185, -0.180),
  new THREE.Vector2(0.208, -0.145),
  new THREE.Vector2(0.214, -0.105),
  new THREE.Vector2(0.214, 0.105),
  new THREE.Vector2(0.208, 0.145),
  new THREE.Vector2(0.185, 0.180),
  new THREE.Vector2(0.145, 0.195),
  new THREE.Vector2(0.0, 0.195),
];
const sharedHeadGeo = new THREE.LatheGeometry(HEAD_PROFILE, 36);
const sharedFaceDecalGeo = new THREE.CylinderGeometry(
  0.2158,
  0.2158,
  0.22,
  28,
  1,
  true,
  -Math.PI / 3,
  (2 * Math.PI) / 3,
);
const sharedFaceDecalTex = createMinifigFaceDecalTexture();
const maskedTexCache = new Map<string, THREE.CanvasTexture>();
function getMaskTexture(style: string): THREE.CanvasTexture | null {
  if (maskedTexCache.has(style)) return maskedTexCache.get(style)!;
  const tex = createMaskedFaceDecalTexture(style);
  if (tex) maskedTexCache.set(style, tex);
  return tex;
}

const sharedNeckGeo = new THREE.CylinderGeometry(0.132, 0.136, 0.095, 24);
const sharedHeadStudGeo = new THREE.CylinderGeometry(0.108, 0.112, 0.092, 24);

/** Iconic beveled trapezoid minifigure torso shape matching reference (exact hip width at bottom, crisp slope to shoulders) */
function createTorsoGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.312, 0);
  shape.lineTo(0.312, 0);
  shape.lineTo(0.236, 0.50);
  shape.quadraticCurveTo(0.232, 0.518, 0.212, 0.518);
  shape.lineTo(-0.212, 0.518);
  shape.quadraticCurveTo(-0.232, 0.518, -0.236, 0.50);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.296,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  geo.center();
  return geo;
}
const sharedTorsoGeo = createTorsoGeometry();

/** Flat front/back decal plane matching the exact tapered trapezoid silhouette */
function createTorsoDecalGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const vertices = new Float32Array([
    -0.304, -0.254, 0, // bl
     0.304, -0.254, 0, // br
     0.230,  0.250, 0, // tr
    -0.230,  0.250, 0, // tl
  ]);
  const uvs = new Float32Array([
    0, 0,
    1, 0,
    1, 1,
    0, 1,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  return geo;
}
const sharedTorsoDecalGeo = createTorsoDecalGeometry();

/** Authentic thick flat-sided extruded C-clamp minifigure hand (open gap pointing straight down!) */
function createClassicHandGeometry(): THREE.ExtrudeGeometry {
  const outerR = 0.095;
  const innerR = 0.055;
  const halfGap = 0.62; // ~71° opening matching classic clutch C-shape
  // Start right of bottom gap (-PI/2 + halfGap), sweep CCW around top to left of gap (-PI/2 - halfGap)
  const startA = -Math.PI / 2 + halfGap;
  const endA = Math.PI * 1.5 - halfGap;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, startA, endA, false);
  shape.absarc(0, 0, innerR, endA, startA, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.092,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}
const sharedHandGeo = createClassicHandGeometry();

/**
 * Single continuous, vertex-welded minifigure arm sleeve swept smoothly along a CatmullRomCurve3:
 * smooth hemispherical shoulder dome -> gently tapering curve -> crisp flat beveled cuff.
 * Uses parallel-transport frames (zero twisting, zero primitive seams!).
 */
function createWeldedArmData(side: -1 | 1): {
  geo: THREE.BufferGeometry;
  cuffPoint: THREE.Vector3;
  cuffTangent: THREE.Vector3;
} {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.028, -0.02, 0.0),
    new THREE.Vector3(side * 0.036, -0.085, 0.006),
    new THREE.Vector3(side * 0.072, -0.20, 0.024),
    new THREE.Vector3(side * 0.098, -0.295, 0.056),
    new THREE.Vector3(side * 0.120, -0.39, 0.098),
  ]);

  const tubularSegs = 28;
  const radialSegs = 28;
  const shoulderDomeEnd = 0.22; // first 22% forms smooth welded shoulder dome

  const points: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    points.push(curve.getPointAt(t));
    tangents.push(curve.getTangentAt(t).normalize());
  }

  // Parallel-transport frame avoids Frenet flips along gentle curves
  const ref = Math.abs(tangents[0].z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  let n = new THREE.Vector3().crossVectors(tangents[0], ref).normalize();
  let b = new THREE.Vector3().crossVectors(tangents[0], n).normalize();
  normals.push(n.clone());
  binormals.push(b.clone());

  for (let i = 1; i <= tubularSegs; i++) {
    const axis = new THREE.Vector3().crossVectors(tangents[i - 1], tangents[i]);
    if (axis.lengthSq() > 1e-10) {
      axis.normalize();
      const dot = THREE.MathUtils.clamp(tangents[i - 1].dot(tangents[i]), -1, 1);
      const angle = Math.acos(dot);
      n = n.clone().applyAxisAngle(axis, angle).normalize();
    } else {
      n = n.clone();
    }
    b = new THREE.Vector3().crossVectors(tangents[i], n).normalize();
    normals.push(n);
    binormals.push(b);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Radius function: smooth rounded shoulder dome -> gentle taper down to sleeve cuff
  const radiusAt = (t: number): number => {
    const baseR = 0.098;
    if (t < shoulderDomeEnd) {
      const k = t / shoulderDomeEnd; // 0..1
      return Math.max(0.004, baseR * Math.sin(k * Math.PI * 0.5));
    }
    const s = (t - shoulderDomeEnd) / (1 - shoulderDomeEnd);
    return THREE.MathUtils.lerp(baseR, 0.086, s * s * 0.3 + s * 0.7);
  };

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = points[i];
    const r = radiusAt(t);
    const ni = normals[i];
    const bi = binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(v);
      const sin = Math.sin(v);
      positions.push(
        p.x + r * (cos * ni.x + sin * bi.x),
        p.y + r * (cos * ni.y + sin * bi.y),
        p.z + r * (cos * ni.z + sin * bi.z),
      );
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const c = (i + 1) * stride + j;
      const d = (i + 1) * stride + (j + 1);
      const e = i * stride + (j + 1);
      indices.push(a, e, c, c, e, d);
    }
  }

  // Flat end-cap closing the sleeve cuff cleanly around the wrist stem
  const cuffCenterIdx = positions.length / 3;
  const lastP = points[tubularSegs];
  positions.push(lastP.x, lastP.y, lastP.z);
  uvs.push(0.5, 1);

  const ringStartIdx = positions.length / 3;
  const lastR = radiusAt(1);
  const lastN = normals[tubularSegs];
  const lastB = binormals[tubularSegs];
  for (let j = 0; j <= radialSegs; j++) {
    const v = (j / radialSegs) * Math.PI * 2;
    const cos = Math.cos(v);
    const sin = Math.sin(v);
    positions.push(
      lastP.x + lastR * (cos * lastN.x + sin * lastB.x),
      lastP.y + lastR * (cos * lastN.y + sin * lastB.y),
      lastP.z + lastR * (cos * lastN.z + sin * lastB.z),
    );
    uvs.push(0.5 + 0.5 * cos, 0.5 + 0.5 * sin);
  }
  for (let j = 0; j < radialSegs; j++) {
    indices.push(cuffCenterIdx, ringStartIdx + j, ringStartIdx + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return {
    geo,
    cuffPoint: lastP.clone(),
    cuffTangent: tangents[tubularSegs].clone(),
  };
}

const leftArmData = createWeldedArmData(-1);
const rightArmData = createWeldedArmData(1);

function buildMinifigArm(shirtMat: THREE.Material, skinMat: THREE.Material, side: -1 | 1): THREE.Group {
  const armGroup = new THREE.Group();
  const data = side === -1 ? leftArmData : rightArmData;

  const sleeve = new THREE.Mesh(data.geo, shirtMat);
  sleeve.castShadow = true;
  sleeve.receiveShadow = true;
  armGroup.add(sleeve);

  // Align wrist stem and C-claw coaxially along the exact sleeve cuff tangent!
  const upVec = new THREE.Vector3(0, -1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(upVec, data.cuffTangent);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.11, 20), skinMat);
  wrist.position.copy(data.cuffPoint).addScaledVector(data.cuffTangent, 0.03);
  wrist.quaternion.copy(quat);
  wrist.castShadow = true;
  armGroup.add(wrist);

  // Use the exact forearm cuff quaternion so the C-claw continues the forearm axis with zero kink!
  const claw = new THREE.Mesh(sharedHandGeo, skinMat);
  claw.position.copy(data.cuffPoint).addScaledVector(data.cuffTangent, 0.115);
  claw.quaternion.copy(quat);
  claw.castShadow = true;
  armGroup.add(claw);

  return armGroup;
}

function buildHairOrHat(style: string, color: string): THREE.Group {
  const g = new THREE.Group();
  if (style === 'none') return g;
  const mat = getPlasticMaterial(color, 0.42, 0.0);

  if (style === 'swoop') {
    // Sculpted classic rounded hair dome with thick swept bangs
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.258, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mat,
    );
    dome.position.set(0, 0.06, -0.02);
    dome.scale.set(1.02, 0.92, 1.06);
    dome.castShadow = true;

    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.248, 0.238, 0.22, 20, 1, false, Math.PI * 0.65, Math.PI * 0.7), mat);
    back.position.set(0, 0.0, -0.02);

    const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.22, 8, 14), mat);
    bang.position.set(0.04, 0.22, 0.15);
    bang.rotation.z = Math.PI / 2 - 0.16;
    bang.rotation.y = 0.22;
    bang.castShadow = true;

    const crest = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.16, 8, 12), mat);
    crest.position.set(0.11, 0.28, 0.11);
    crest.rotation.z = -0.7;

    g.add(dome, back, bang, crest);
  } else if (style === 'bob') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.275, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), mat);
    dome.position.set(0, 0.06, -0.02);
    const curtain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.295, 0.34, 22, 1, false, Math.PI * 0.34, Math.PI * 1.32),
      mat,
    );
    curtain.position.set(0, -0.03, -0.02);
    curtain.castShadow = true;
    const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.085, 0.1), mat);
    bangs.position.set(0, 0.18, 0.2);
    g.add(dome, curtain, bangs);
  } else if (style === 'spiky') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.255, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), mat);
    dome.position.set(0, 0.06, -0.02);
    g.add(dome);
    const spikeConfigs = [
      [0, 0.31, 0.08, -0.15, 0.18],
      [-0.14, 0.29, 0.05, 0.3, 0.15],
      [0.14, 0.29, 0.05, -0.35, 0.15],
      [-0.08, 0.30, -0.1, 0.2, 0.14],
      [0.09, 0.30, -0.1, -0.2, 0.14],
      [0, 0.25, 0.18, -0.5, 0.12],
    ];
    for (const [x, y, z, rz, h] of spikeConfigs) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.088, h + 0.12, 10), mat);
      cone.position.set(x, y, z);
      cone.rotation.z = rz;
      cone.rotation.x = z > 0.1 ? 0.35 : -0.1;
      cone.castShadow = true;
      g.add(cone);
    }
  } else if (style === 'ponytail') {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.26, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), mat);
    dome.position.set(0, 0.06, -0.01);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.025, 10, 16),
      getPlasticMaterial('#ec4899', 0.2, 0.05),
    );
    band.position.set(0, 0.16, -0.26);
    band.rotation.x = 0.4;
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 10, 14), mat);
    tail.position.set(0, 0.04, -0.35);
    tail.rotation.x = 0.55;
    tail.castShadow = true;
    g.add(dome, band, tail);
  } else if (style === 'afro') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.32, 22, 18), mat);
    core.position.set(0, 0.16, -0.03);
    core.scale.set(1.06, 0.96, 1.04);
    core.castShadow = true;
    g.add(core);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), mat);
      puff.position.set(Math.cos(a) * 0.22, 0.19 + (i % 2) * 0.06, -0.02 + Math.sin(a) * 0.2);
      g.add(puff);
    }
  } else if (style === 'cap') {
    const capMat = getPlasticMaterial(color, 0.22, 0.05);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.255, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), capMat);
    crown.position.set(0, 0.09, 0);
    crown.castShadow = true;
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), getPlasticMaterial('#facc15'));
    button.position.set(0, 0.34, 0);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.28, 0.045, 20, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      capMat,
    );
    visor.position.set(0, 0.115, 0.14);
    visor.scale.set(0.95, 1, 1.18);
    visor.rotation.x = 0.08;
    visor.castShadow = true;
    g.add(crown, button, visor);
  } else if (style === 'pirate') {
    // Authentic sweeping pirate tricorne with gold rim & skull medallion
    const hatMat = getPlasticMaterial(color, 0.28, 0.06);
    const goldMat = getPlasticMaterial('#facc15', 0.16, 0.55);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.18, 20), hatMat);
    crown.position.y = 0.22;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.16, 3), hatMat);
    brim.position.set(0, 0.22, 0.04);
    brim.rotation.y = Math.PI;
    brim.castShadow = true;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.025, 8, 24), goldMat);
    trim.position.set(0, 0.24, 0.03);
    trim.rotation.x = Math.PI / 2 - 0.12;
    const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), getPlasticMaterial('#f8fafc'));
    emblem.position.set(0, 0.24, 0.27);
    g.add(crown, brim, trim, emblem);
  } else if (style === 'wizard') {
    const hatMat = getPlasticMaterial(color, 0.24, 0.08);
    const goldMat = getPlasticMaterial('#facc15', 0.16, 0.55);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.05, 28), hatMat);
    brim.position.y = 0.16;
    brim.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.265, 0.065, 22), goldMat);
    band.position.y = 0.20;
    const lowerCone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 20), hatMat);
    lowerCone.position.y = 0.40;
    lowerCone.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.30, 14), hatMat);
    tip.position.set(0.09, 0.62, -0.05);
    tip.rotation.z = -0.6;
    tip.rotation.x = -0.35;
    g.add(brim, band, lowerCone, tip);
  } else if (style === 'astro') {
    // Sleek classic rounded minifigure astronaut helmet with open recessed dark visor
    const shellMat = getPlasticMaterial(color, 0.15, 0.12);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.305, 26, 22), shellMat);
    helmet.position.set(0, 0.04, 0);
    helmet.scale.set(1.02, 1.0, 1.06);
    helmet.castShadow = true;
    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.22), shellMat);
    chinGuard.position.set(0, -0.17, 0.20);
    const visorFrame = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.23, 0.24, 22, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
      getPlasticMaterial('#0ea5e9', 0.06, 0.78, '#0284c7', 0.15),
    );
    visorFrame.position.set(0, 0.05, 0.095);
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 14), getPlasticMaterial('#94a3b8', 0.2, 0.4));
    earL.rotation.z = Math.PI / 2;
    earL.position.set(-0.30, 0.04, 0);
    const earR = earL.clone();
    earR.position.x = 0.30;
    g.add(helmet, chinGuard, visorFrame, earL, earR);
  } else if (style === 'crown') {
    const goldMat = getPlasticMaterial(color, 0.14, 0.65);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.17, 24), goldMat);
    band.position.y = 0.24;
    band.castShadow = true;
    const gemColors = ['#e11d48', '#2563eb', '#16a34a', '#e11d48', '#2563eb'];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.078, 0.22, 4), goldMat);
      point.position.set(Math.cos(a) * 0.215, 0.41, Math.sin(a) * 0.215);
      point.rotation.y = -a;
      g.add(point);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.044),
        getPlasticMaterial(gemColors[i], 0.08, 0.25, gemColors[i], 0.2),
      );
      gem.position.set(Math.cos(a) * 0.265, 0.24, Math.sin(a) * 0.265);
      g.add(gem);
    }
    g.add(band);
  } else if (style === 'hardhat') {
    const hatMat = getPlasticMaterial(color, 0.3, 0.02);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.245, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hatMat);
    dome.position.y = 0.11;
    dome.castShadow = true;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.44), hatMat);
    ridge.position.y = 0.33;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.31, 0.04, 24), hatMat);
    brim.position.set(0, 0.125, 0.03);
    brim.scale.set(0.95, 1, 1.12);
    g.add(dome, ridge, brim);
  } else if (style === 'firehat') {
    const hatMat = getPlasticMaterial(color, 0.28, 0.04);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.25, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hatMat);
    dome.position.y = 0.11;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.05, 24), hatMat);
    brim.position.set(0, 0.11, -0.05);
    brim.scale.set(0.94, 1, 1.24);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.04), getPlasticMaterial('#e3000b', 0.26, 0.1));
    shield.position.set(0, 0.24, 0.22);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), getPlasticMaterial('#facc15', 0.2, 0.5));
    dot.position.set(0, 0.24, 0.245);
    g.add(dome, brim, shield, dot);
  } else if (style === 'police') {
    const capMat = getPlasticMaterial(color, 0.32, 0.05);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.235, 0.15, 22), capMat);
    crown.position.y = 0.20;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.242, 0.06, 22), getPlasticMaterial('#0f172a'));
    band.position.y = 0.135;
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.26, 0.036, 20, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
      getPlasticMaterial('#0f172a', 0.22, 0.15),
    );
    visor.position.set(0, 0.11, 0.13);
    visor.rotation.x = 0.12;
    const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.052), getPlasticMaterial('#facc15', 0.18, 0.6));
    badge.position.set(0, 0.21, 0.255);
    g.add(crown, band, visor, badge);
  } else if (style === 'knight') {
    const steelMat = getPlasticMaterial(color, 0.22, 0.65);
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.262, 0.36, 22), steelMat);
    shell.position.y = 0.07;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.258, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), steelMat);
    dome.position.y = 0.24;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.15, 0.12), getPlasticMaterial('#64748b', 0.2, 0.6));
    visor.position.set(0, 0.05, 0.22);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.04), getPlasticMaterial('#0f172a'));
    slit.position.set(0, 0.06, 0.285);
    // Red plume crest!
    const plume = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.26, 8, 12), getPlasticMaterial('#e3000b', 0.4));
    plume.position.set(0, 0.44, -0.04);
    plume.rotation.x = 0.65;
    g.add(shell, dome, visor, slit, plume);
  } else if (style === 'trooper') {
    // Classic rounded white trooper helmet with outer front-mounted visor/vent decal!
    const whiteMat = getPlasticMaterial(color, 0.24, 0.04);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.258, 24, 18), whiteMat);
    dome.position.set(0, 0.06, -0.01);
    dome.scale.set(1.02, 0.98, 1.02);
    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.285, 0.18, 22), whiteMat);
    jaw.position.set(0, -0.09, 0.01);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.024, 8, 24), getPlasticMaterial('#0f172a'));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.175;
    const tTex = getMaskTexture('trooper');
    if (tTex) {
      const helmetDecal = new THREE.Mesh(
        new THREE.CylinderGeometry(0.268, 0.268, 0.23, 28, 1, true, -Math.PI / 3, (2 * Math.PI) / 3),
        new THREE.MeshPhysicalMaterial({
          map: tTex,
          transparent: true,
          depthWrite: false,
          roughness: 0.24,
          clearcoat: 0.22,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        }),
      );
      helmetDecal.position.set(0, 0.0, 0.012);
      g.add(helmetDecal);
    }
    g.add(dome, jaw, rim);
  } else if (style === 'spider') {
    // Full red dome cap seamlessly blending into the webbed spider mask decal
    const redMat = getPlasticMaterial(color, 0.34, 0.0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.218, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), redMat);
    dome.position.y = 0.095;
    g.add(dome);
  } else if (style === 'bat') {
    // Iconic dark cowl with twin pointed ears!
    const cowlMat = getPlasticMaterial(color, 0.32, 0.05);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.232, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), cowlMat);
    dome.position.y = 0.07;
    const earGeo = new THREE.ConeGeometry(0.055, 0.26, 6);
    const earL = new THREE.Mesh(earGeo, cowlMat);
    earL.position.set(-0.155, 0.31, 0.01);
    earL.rotation.z = 0.08;
    const earR = earL.clone();
    earR.position.x = 0.155;
    earR.rotation.z = -0.08;
    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(0.228, 0.225, 0.26, 22, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      cowlMat,
    );
    back.position.y = -0.01;
    g.add(dome, earL, earR, back);
  } else if (style === 'wolverine') {
    // Iconic yellow cowl with bold sweeping curved black side fins!
    const yellowMat = getPlasticMaterial(color, 0.32, 0.0);
    const blackMat = getPlasticMaterial('#0f172a', 0.3, 0.04);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.225, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), yellowMat);
    dome.position.y = 0.07;
    g.add(dome);
    for (const dir of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.38, 4), blackMat);
      fin.position.set(dir * 0.23, 0.24, 0.04);
      fin.rotation.z = dir * -0.58;
      fin.rotation.x = 0.18;
      fin.scale.set(0.65, 1, 1.35);
      g.add(fin);
    }
  }
  return g;
}

function buildAccessory(style: string, color: string, target: 'head' | 'body' | 'arm'): THREE.Group {
  const g = new THREE.Group();
  const mat = getPlasticMaterial(color, 0.2, 0.12);

  if (target === 'head' && style === 'glasses') {
    const frameMat = getPlasticMaterial('#0f172a', 0.18, 0.35);
    const lensMat = getPlasticMaterial('#0ea5e9', 0.06, 0.72);
    for (const sx of [-0.088, 0.088]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.015, 10, 18), frameMat);
      rim.position.set(sx, 0.03, 0.228);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.058, 16), lensMat);
      lens.position.set(sx, 0.03, 0.232);
      g.add(rim, lens);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.02), frameMat);
    bridge.position.set(0, 0.035, 0.232);
    g.add(bridge);
  } else if (target === 'head' && style === 'headphones') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.03, 12, 24, Math.PI), mat);
    band.position.y = 0.08;
    const cupGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.075, 18);
    const lCup = new THREE.Mesh(cupGeo, mat);
    lCup.rotation.z = Math.PI / 2;
    lCup.position.set(-0.258, 0.02, 0);
    const rCup = lCup.clone();
    rCup.position.x = 0.258;
    g.add(band, lCup, rCup);
  } else if (target === 'body' && style === 'scarf') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.065, 12, 24), mat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.265;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.055), mat);
    tail.position.set(0.12, 0.11, 0.19);
    tail.rotation.z = -0.14;
    tail.rotation.x = -0.15;
    tail.castShadow = true;
    g.add(ring, tail);
  } else if (target === 'body' && style === 'backpack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.22), mat);
    pack.position.set(0, 0.02, -0.25);
    pack.castShadow = true;
    const flap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 16), mat);
    flap.rotation.z = Math.PI / 2;
    flap.position.set(0, 0.22, -0.24);
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), getPlasticMaterial('#facc15', 0.22, 0.08));
    pocket.position.set(0, -0.05, -0.37);
    g.add(pack, flap, pocket);
  } else if (target === 'body' && style === 'cape') {
    // Classic flared trapezoid fabric-look minifigure cape draped over neck stud
    const shape = new THREE.Shape();
    shape.moveTo(-0.20, 0.26);
    shape.lineTo(0.20, 0.26);
    shape.lineTo(0.42, -0.58);
    shape.lineTo(-0.42, -0.58);
    shape.closePath();
    const capeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false });
    const cape = new THREE.Mesh(capeGeo, getPlasticMaterial(color, 0.65, 0.0));
    cape.position.set(0, 0, -0.18);
    cape.rotation.x = 0.24;
    cape.castShadow = true;
    g.add(cape);
  } else if (target === 'body' && style === 'batcape') {
    // Scalloped dark bat cape!
    const shape = new THREE.Shape();
    shape.moveTo(-0.22, 0.26);
    shape.lineTo(0.22, 0.26);
    shape.lineTo(0.46, -0.58);
    shape.quadraticCurveTo(0.24, -0.44, 0.08, -0.60);
    shape.quadraticCurveTo(0, -0.46, -0.08, -0.60);
    shape.quadraticCurveTo(-0.24, -0.44, -0.46, -0.58);
    shape.closePath();
    const capeGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false });
    const cape = new THREE.Mesh(capeGeo, getPlasticMaterial(color, 0.65, 0.0));
    cape.position.set(0, 0, -0.18);
    cape.rotation.x = 0.24;
    cape.castShadow = true;
    g.add(cape);
  } else if (target === 'arm' && style === 'wrench') {
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.032), getPlasticMaterial(color, 0.26, 0.55));
    shaft.position.set(0.145, -0.42, 0.28);
    shaft.rotation.x = Math.PI / 2 - 0.35;
    const head = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.028, 8, 12, Math.PI * 1.35), getPlasticMaterial(color, 0.26, 0.55));
    head.position.set(0.145, -0.35, 0.48);
    head.rotation.y = Math.PI / 2;
    g.add(shaft, head);
  } else if (target === 'arm' && style === 'hose') {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.058, 0.46, 12), getPlasticMaterial('#94a3b8', 0.24, 0.55));
    nozzle.position.set(0.145, -0.40, 0.32);
    nozzle.rotation.x = Math.PI / 2 - 0.25;
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.34, 12), getPlasticMaterial('#38bdf8', 0.15, 0, '#0ea5e9', 0.45));
    jet.position.set(0.145, -0.33, 0.62);
    jet.rotation.x = Math.PI / 2 - 0.25;
    g.add(nozzle, jet);
  } else if (target === 'arm' && style === 'baton') {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.48, 10), getPlasticMaterial(color, 0.3, 0.2));
    b.position.set(0.145, -0.40, 0.30);
    b.rotation.x = Math.PI / 2 - 0.4;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), getPlasticMaterial('#38bdf8', 0.2, 0.1, '#0ea5e9', 0.4));
    tip.position.set(0.145, -0.31, 0.50);
    g.add(b, tip);
  } else if (target === 'arm' && style === 'sword') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.68, 0.095), getPlasticMaterial(color, 0.18, 0.72));
    blade.position.set(0.145, -0.26, 0.46);
    blade.rotation.x = Math.PI / 2 - 0.9;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.075), getPlasticMaterial('#facc15', 0.22, 0.6));
    guard.position.set(0.145, -0.40, 0.26);
    guard.rotation.x = Math.PI / 2 - 0.9;
    g.add(blade, guard);
  } else if (target === 'arm' && style === 'claws') {
    // Triple silver adamantium-style claws! (Mounted on right hand + mirrored left hand in setLoadout)
    const clawMat = getPlasticMaterial(color, 0.14, 0.82);
    for (const dx of [-0.042, 0, 0.042]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.38), clawMat);
      blade.position.set(0.145 + dx, -0.44, 0.34);
      blade.rotation.x = -0.18;
      g.add(blade);
    }
  } else if (target === 'body' && style === 'jetpack') {
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.36, 0.16), mat);
    hull.position.set(0, 0.04, -0.22);
    const tankMat = getPlasticMaterial('#94a3b8', 0.18, 0.55);
    const ringMat = getPlasticMaterial('#0f172a', 0.25, 0.3);
    const flameMat = getPlasticMaterial('#f97316', 0.15, 0, '#facc15', 0.85);
    for (const sx of [-0.15, 0.15]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.48, 16), tankMat);
      tank.position.set(sx, 0.0, -0.30);
      tank.castShadow = true;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10), ringMat);
      cap.position.set(sx, 0.24, -0.30);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 12), flameMat);
      flame.position.set(sx, -0.33, -0.30);
      flame.rotation.x = Math.PI;
      g.add(tank, cap, flame);
    }
    g.add(hull);
  } else if (target === 'arm' && style === 'wand') {
    // Positioned neatly inside right C-claw grip!
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.62, 10),
      getPlasticMaterial('#78350f', 0.32, 0.05),
    );
    stick.position.set(0.155, -0.45, 0.34);
    stick.rotation.x = Math.PI / 2 - 0.35;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.115),
      getPlasticMaterial(color, 0.16, 0.35, color, 0.55),
    );
    star.position.set(0.155, -0.33, 0.62);
    g.add(stick, star);
  } else if (target === 'arm' && style === 'shield') {
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.30, 0.30, 0.065, 22),
      getPlasticMaterial('#facc15', 0.22, 0.55),
    );
    rim.rotation.z = Math.PI / 2;
    rim.position.set(0.28, -0.42, 0.19);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 22), mat);
    face.rotation.z = Math.PI / 2;
    face.position.set(0.29, -0.42, 0.19);
    const boss = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 14, 12),
      getPlasticMaterial('#facc15', 0.22, 0.6),
    );
    boss.position.set(0.33, -0.42, 0.19);
    g.add(rim, face, boss);
  }
  return g;
}

export function createMinifig(initialLoadout: MinifigLoadout): MinifigController {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(0.95);
  group.add(bodyRoot);

  const headPivot = new THREE.Group();
  headPivot.position.y = 1.34;
  bodyRoot.add(headPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.87;
  bodyRoot.add(torsoPivot);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.235, 1.05, 0);
  bodyRoot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.235, 1.05, 0);
  bodyRoot.add(rightArmPivot);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.155, 0.50, 0);
  bodyRoot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.155, 0.50, 0);
  bodyRoot.add(rightLegPivot);

  let pose: MinifigPose = 'idle';
  let time = 0;
  let poseTimer = 0;

  function clearGroup(target: THREE.Group): void {
    while (target.children.length > 0) {
      target.remove(target.children[0]);
    }
  }

  function setLoadout(loadout: MinifigLoadout): void {
    clearGroup(headPivot);
    clearGroup(torsoPivot);
    clearGroup(leftArmPivot);
    clearGroup(rightArmPivot);
    clearGroup(leftLegPivot);
    clearGroup(rightLegPivot);
    bodyRoot.remove(...bodyRoot.children.filter((c) => c.userData.isHip));

    const hairPart = getPartById(loadout.hairId);
    const shirtPart = getPartById(loadout.shirtId);
    const pantsPart = getPartById(loadout.pantsId);
    const accPart = getPartById(loadout.accessoryId);

    const skinMat = getPlasticMaterial(loadout.skinColor, 0.34, 0.0);

    // Neck cylinder
    const neck = new THREE.Mesh(sharedNeckGeo, skinMat);
    neck.position.y = -0.195;
    headPivot.add(neck);

    // Solid seamless rounded cylindrical minifigure head
    const head = new THREE.Mesh(sharedHeadGeo, skinMat);
    head.castShadow = true;
    head.receiveShadow = true;
    headPivot.add(head);

    // Crisp 1:1 undistorted transparent face decal (or hero mask decal for spider/bat/wolverine/trooper!)
    const maskTex = getMaskTexture(hairPart?.style ?? '');
    const faceDecal = new THREE.Mesh(
      sharedFaceDecalGeo,
      new THREE.MeshPhysicalMaterial({
        map: maskTex ?? sharedFaceDecalTex,
        transparent: true,
        depthWrite: false,
        roughness: 0.32,
        metalness: 0.0,
        clearcoat: 0.18,
        clearcoatRoughness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    headPivot.add(faceDecal);

    // Solid classic yellow top stud (no dark hole!)
    const headStud = new THREE.Mesh(sharedHeadStudGeo, skinMat);
    headStud.position.y = 0.232;
    headStud.castShadow = true;
    headPivot.add(headStud);

    headPivot.add(buildHairOrHat(hairPart?.style ?? 'swoop', loadout.hairColor));
    if (accPart) {
      headPivot.add(buildAccessory(accPart.style, loadout.accessoryColor, 'head'));
    }

    // Tapered beveled trapezoid torso + crisp 512px front & back printed decals
    const shirtMat = getPlasticMaterial(loadout.shirtColor, 0.36, 0.0);
    const torso = new THREE.Mesh(sharedTorsoGeo, shirtMat);
    torso.castShadow = true;
    torso.receiveShadow = true;
    torsoPivot.add(torso);

    const frontTex = createShirtTexture(shirtPart?.style ?? 'plain', loadout.shirtColor, 'front');
    const backTex = createShirtTexture(shirtPart?.style ?? 'plain', loadout.shirtColor, 'back');
    const frontDecal = new THREE.Mesh(
      sharedTorsoDecalGeo,
      new THREE.MeshPhysicalMaterial({
        map: frontTex,
        roughness: 0.36,
        metalness: 0.0,
        clearcoat: 0.22,
        clearcoatRoughness: 0.28,
      }),
    );
    frontDecal.position.z = 0.165;
    const backDecal = new THREE.Mesh(
      sharedTorsoDecalGeo,
      new THREE.MeshPhysicalMaterial({
        map: backTex,
        roughness: 0.36,
        metalness: 0.0,
        clearcoat: 0.22,
        clearcoatRoughness: 0.28,
      }),
    );
    backDecal.rotation.y = Math.PI;
    backDecal.position.z = -0.165;
    torsoPivot.add(frontDecal, backDecal);

    if (accPart) {
      torsoPivot.add(buildAccessory(accPart.style, loadout.accessoryColor, 'body'));
    }

    // Authentic curved arms & C-claw hands
    leftArmPivot.add(buildMinifigArm(shirtMat, skinMat, -1));
    rightArmPivot.add(buildMinifigArm(shirtMat, skinMat, 1));
    if (accPart) {
      rightArmPivot.add(buildAccessory(accPart.style, loadout.accessoryColor, 'arm'));
      // Mirror Wolverine claws onto BOTH hands!
      if (accPart.style === 'claws') {
        const leftClaws = buildAccessory('claws', loadout.accessoryColor, 'arm');
        leftClaws.scale.x = -1;
        leftArmPivot.add(leftClaws);
      }
    }

    // Authentic hips with center divider + crisp cylindrical hinge ridge & stepped feet
    const pantsMat = getPlasticMaterial(loadout.pantsColor, 0.36, 0.0);
    const legStyle = pantsPart?.style ?? 'plain';
    const hipGroup = new THREE.Group();
    hipGroup.userData.isHip = true;

    const beltPlate = new THREE.Mesh(new THREE.BoxGeometry(0.625, 0.105, 0.322), pantsMat);
    beltPlate.position.y = 0.57;
    beltPlate.castShadow = true;
    const centerTab = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.305), pantsMat);
    centerTab.position.y = 0.445;
    hipGroup.add(beltPlate, centerTab);
    bodyRoot.add(hipGroup);

    const legGeoHinge = new THREE.CylinderGeometry(0.16, 0.16, 0.285, 22);
    legGeoHinge.rotateZ(Math.PI / 2);

    for (const legPivot of [leftLegPivot, rightLegPivot]) {
      const hinge = new THREE.Mesh(legGeoHinge, pantsMat);
      hinge.position.y = -0.025;
      hinge.castShadow = true;
      legPivot.add(hinge);

      if (legStyle === 'shorts') {
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.19, 0.315), pantsMat);
        upper.position.y = -0.11;
        const calf = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.21, 0.275), skinMat);
        calf.position.y = -0.30;
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.115, 0.375), getPlasticMaterial('#f8fafc', 0.45, 0.0));
        shoe.position.set(0, -0.442, 0.038);
        legPivot.add(upper, calf, shoe);
      } else if (legStyle === 'boots') {
        const bootMat = getPlasticMaterial('#451a03', 0.45, 0.0);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.22, 0.315), pantsMat);
        upper.position.y = -0.12;
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.325), bootMat);
        cuff.position.y = -0.23;
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.16, 0.315), bootMat);
        lower.position.y = -0.33;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.115, 0.38), bootMat);
        foot.position.set(0, -0.442, 0.04);
        legPivot.add(upper, cuff, lower, foot);
      } else if (legStyle === 'stripes') {
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.18, 0.315), pantsMat);
        upper.position.y = -0.11;
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.296, 0.09, 0.32), getPlasticMaterial('#f8fafc'));
        stripe.position.y = -0.24;
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.14, 0.315), pantsMat);
        lower.position.y = -0.34;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.115, 0.375), pantsMat);
        foot.position.set(0, -0.442, 0.038);
        legPivot.add(upper, stripe, lower, foot);
      } else if (legStyle === 'spider') {
        const redBootMat = getPlasticMaterial('#e3000b', 0.36, 0.0);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.24, 0.315), pantsMat);
        upper.position.y = -0.12;
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.16, 0.318), redBootMat);
        lower.position.y = -0.32;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.115, 0.38), redBootMat);
        foot.position.set(0, -0.442, 0.04);
        legPivot.add(upper, lower, foot);
      } else if (legStyle === 'armor') {
        const plateMat = getPlasticMaterial(loadout.pantsColor, 0.28, 0.45);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.38, 0.318), plateMat);
        leg.position.y = -0.21;
        const knee = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.05), getPlasticMaterial('#facc15', 0.28, 0.45));
        knee.position.set(0, -0.22, 0.16);
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.115, 0.38), plateMat);
        foot.position.set(0, -0.442, 0.04);
        legPivot.add(leg, knee, foot);
      } else {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.38, 0.315), pantsMat);
        leg.position.y = -0.21;
        leg.castShadow = true;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.115, 0.375), pantsMat);
        foot.position.set(0, -0.442, 0.038);
        foot.castShadow = true;
        legPivot.add(leg, foot);
      }
    }
  }

  function setPose(next: MinifigPose): void {
    pose = next;
    poseTimer = 0;
  }

  function update(dt: number): void {
    time += dt;
    poseTimer += dt;

    bodyRoot.position.y *= 0.85;
    headPivot.rotation.z *= 0.85;
    headPivot.rotation.y *= 0.85;

    if (pose === 'run') {
      const s = Math.sin(time * 14);
      leftLegPivot.rotation.x = s * 0.68;
      rightLegPivot.rotation.x = -s * 0.68;
      leftArmPivot.rotation.x = -s * 0.62;
      rightArmPivot.rotation.x = s * 0.62;
      bodyRoot.position.y = Math.abs(Math.sin(time * 14)) * 0.085;
    } else if (pose === 'jump') {
      leftLegPivot.rotation.x = 0.42;
      rightLegPivot.rotation.x = -0.48;
      leftArmPivot.rotation.x = -2.1;
      rightArmPivot.rotation.x = -2.1;
    } else if (pose === 'cheer') {
      const hop = Math.abs(Math.sin(poseTimer * 10));
      bodyRoot.position.y = hop * 0.32;
      leftArmPivot.rotation.x = -2.45 + Math.sin(time * 16) * 0.22;
      rightArmPivot.rotation.x = -2.45 - Math.sin(time * 16) * 0.22;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    } else if (pose === 'tilt') {
      headPivot.rotation.z = Math.sin(Math.min(poseTimer * 8, Math.PI)) * 0.38;
      headPivot.rotation.y = Math.sin(Math.min(poseTimer * 6, Math.PI)) * 0.18;
      leftArmPivot.rotation.x = -0.25;
      rightArmPivot.rotation.x = 0.1;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    } else if (pose === 'pipe-in') {
      leftArmPivot.rotation.x = -2.25;
      rightArmPivot.rotation.x = -2.25;
      leftLegPivot.rotation.x = 0.2;
      rightLegPivot.rotation.x = 0.2;
    } else if (pose === 'pipe-out') {
      leftArmPivot.rotation.x = -2.5;
      rightArmPivot.rotation.x = -2.5;
    } else {
      bodyRoot.position.y = Math.sin(time * 2.8) * 0.025;
      leftArmPivot.rotation.x = Math.sin(time * 2.1) * 0.06;
      rightArmPivot.rotation.x = -Math.sin(time * 2.1) * 0.06;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    }
  }

  setLoadout(initialLoadout);

  return { group, setLoadout, setPose, update };
}
