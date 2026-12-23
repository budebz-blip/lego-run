import * as THREE from 'three';
import { getPartById } from '../core/catalog';
import type { MinifigLoadout } from '../core/types';
import { getLegDecalTexture } from './AccessoryTextures';
import {
  createMinifigCryingFaceDecalTexture,
  createMinifigFaceDecalTexture,
  createShirtTexture,
  getPlasticMaterial,
} from './BrickMaterials';
import { createMaskedFaceDecalTexture } from './HeroTextures';
import {
  buildBodyAccessory,
  buildHairOrHat,
  buildHandheldAccessory,
  buildHeadAccessory,
} from './MinifigAccessories';

export type MinifigPose = 'idle' | 'run' | 'jump' | 'wall-slide' | 'pipe-in' | 'pipe-out' | 'cheer' | 'tilt' | 'cry';

export interface MinifigController {
  group: THREE.Group;
  setLoadout: (loadout: MinifigLoadout) => void;
  setPose: (pose: MinifigPose) => void;
  update: (dt: number) => void;
}

// ===== Shared authentic minifigure geometries (approved base model — untouched!) =====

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
const sharedCryingFaceTex = createMinifigCryingFaceDecalTexture();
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
  const halfGap = 0.62;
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
  const shoulderDomeEnd = 0.22;

  const points: THREE.Vector3[] = [];
  const tangents: THREE.Vector3[] = [];
  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    points.push(curve.getPointAt(t));
    tangents.push(curve.getTangentAt(t).normalize());
  }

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

  const radiusAt = (t: number): number => {
    const baseR = 0.098;
    if (t < shoulderDomeEnd) {
      const k = t / shoulderDomeEnd;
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

function buildMinifigArm(
  shirtMat: THREE.Material,
  skinMat: THREE.Material,
  side: -1 | 1,
): { armGroup: THREE.Group; gripAnchor: THREE.Group } {
  const armGroup = new THREE.Group();
  const data = side === -1 ? leftArmData : rightArmData;

  const sleeve = new THREE.Mesh(data.geo, shirtMat);
  sleeve.castShadow = true;
  sleeve.receiveShadow = true;
  armGroup.add(sleeve);

  const upVec = new THREE.Vector3(0, -1, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(upVec, data.cuffTangent);

  const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.046, 0.11, 20), skinMat);
  wrist.position.copy(data.cuffPoint).addScaledVector(data.cuffTangent, 0.03);
  wrist.quaternion.copy(quat);
  wrist.castShadow = true;
  armGroup.add(wrist);

  const claw = new THREE.Mesh(sharedHandGeo, skinMat);
  claw.position.copy(data.cuffPoint).addScaledVector(data.cuffTangent, 0.115);
  claw.quaternion.copy(quat);
  claw.castShadow = true;
  armGroup.add(claw);

  // Exact hand-grip anchor seated right inside the C-claw clutch hollow!
  const gripAnchor = new THREE.Group();
  gripAnchor.position.copy(claw.position);
  gripAnchor.quaternion.copy(claw.quaternion);
  armGroup.add(gripAnchor);

  return { armGroup, gripAnchor };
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
  let faceDecalMat: THREE.MeshPhysicalMaterial | null = null;
  let defaultFaceTex: THREE.Texture = sharedFaceDecalTex;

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

    // Crisp 1:1 undistorted transparent face decal (or hero mask decal)
    const maskTex = getMaskTexture(hairPart?.style ?? '');
    defaultFaceTex = maskTex ?? sharedFaceDecalTex;
    faceDecalMat = new THREE.MeshPhysicalMaterial({
      map: pose === 'cry' ? sharedCryingFaceTex : defaultFaceTex,
      transparent: true,
      depthWrite: false,
      roughness: 0.32,
      metalness: 0.0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.3,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const faceDecal = new THREE.Mesh(sharedFaceDecalGeo, faceDecalMat);
    headPivot.add(faceDecal);

    // Solid classic top stud
    const headStud = new THREE.Mesh(sharedHeadStudGeo, skinMat);
    headStud.position.y = 0.232;
    headStud.castShadow = true;
    headPivot.add(headStud);

    headPivot.add(buildHairOrHat(hairPart?.style ?? 'none', loadout.hairColor));
    if (accPart) {
      headPivot.add(buildHeadAccessory(accPart.style, loadout.accessoryColor));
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
      torsoPivot.add(buildBodyAccessory(accPart.style, loadout.accessoryColor));
    }

    // Welded curved arms & C-claw hands with exact coaxial grip anchors
    const leftArm = buildMinifigArm(shirtMat, skinMat, -1);
    const rightArm = buildMinifigArm(shirtMat, skinMat, 1);
    leftArmPivot.add(leftArm.armGroup);
    rightArmPivot.add(rightArm.armGroup);

    if (accPart) {
      const rightProp = buildHandheldAccessory(accPart.style, loadout.accessoryColor);
      if (rightProp.children.length > 0) {
        rightArm.gripAnchor.add(rightProp);
      }
      if (accPart.style === 'claws') {
        const leftClaws = buildHandheldAccessory('claws', loadout.accessoryColor);
        leftArm.gripAnchor.add(leftClaws);
      }
    }

    // Authentic hips with center divider + crisp cylindrical hinge ridge & stepped feet
    const pantsMat = getPlasticMaterial(loadout.pantsColor, 0.36, 0.0);
    const legStyle = pantsPart?.style ?? 'plain';
    const legDecalTex = getLegDecalTexture(legStyle, loadout.pantsColor, loadout.pantsId);
    const legFrontDecalMat = legDecalTex
      ? new THREE.MeshPhysicalMaterial({
          map: legDecalTex,
          roughness: 0.36,
          metalness: legStyle === 'armor' ? 0.35 : 0.0,
          clearcoat: 0.2,
          polygonOffset: true,
          polygonOffsetFactor: -1,
        })
      : null;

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
      } else if (legStyle === 'boots' && !legFrontDecalMat) {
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
      } else if (legStyle === 'wolverine') {
        const blueBootMat = getPlasticMaterial('#0055bf', 0.36, 0.0);
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.21, 0.315), pantsMat);
        upper.position.y = -0.105;
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.19, 0.318), blueBootMat);
        lower.position.y = -0.305;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.115, 0.38), blueBootMat);
        foot.position.set(0, -0.442, 0.04);
        legPivot.add(upper, lower, foot);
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
        const plateMat = getPlasticMaterial(loadout.pantsColor, 0.28, loadout.pantsId === 'pants-trooper' ? 0.06 : 0.45);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.38, 0.318), plateMat);
        leg.position.y = -0.21;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.294, 0.115, 0.38), plateMat);
        foot.position.set(0, -0.442, 0.04);
        legPivot.add(leg, foot);
      } else {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.38, 0.315), pantsMat);
        leg.position.y = -0.21;
        leg.castShadow = true;
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.115, 0.375), pantsMat);
        foot.position.set(0, -0.442, 0.038);
        foot.castShadow = true;
        legPivot.add(leg, foot);
      }

      if (legFrontDecalMat) {
        const frontPrint = new THREE.Mesh(new THREE.PlaneGeometry(0.282, 0.385), legFrontDecalMat);
        frontPrint.position.set(0, -0.21, 0.161);
        legPivot.add(frontPrint);
      }
    }
  }

  function setPose(next: MinifigPose): void {
    pose = next;
    poseTimer = 0;
    if (faceDecalMat) {
      const targetTex = next === 'cry' ? sharedCryingFaceTex : defaultFaceTex;
      if (faceDecalMat.map !== targetTex) {
        faceDecalMat.map = targetTex;
        faceDecalMat.needsUpdate = true;
      }
    }
  }

  function update(dt: number): void {
    time += dt;
    poseTimer += dt;

    bodyRoot.position.y *= 0.85;
    headPivot.rotation.z *= 0.85;
    headPivot.rotation.y *= 0.85;
    headPivot.rotation.x *= 0.85;
    leftArmPivot.rotation.z *= 0.85;
    rightArmPivot.rotation.z *= 0.85;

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
    } else if (pose === 'wall-slide') {
      leftLegPivot.rotation.x = 0.55;
      rightLegPivot.rotation.x = -0.18;
      leftArmPivot.rotation.x = -1.75;
      rightArmPivot.rotation.x = -0.65;
      headPivot.rotation.z = 0.08;
    } else if (pose === 'cheer') {
      const hop = Math.abs(Math.sin(poseTimer * 10));
      bodyRoot.position.y = hop * 0.32;
      leftArmPivot.rotation.x = -2.45 + Math.sin(time * 16) * 0.22;
      rightArmPivot.rotation.x = -2.45 - Math.sin(time * 16) * 0.22;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    } else if (pose === 'cry') {
      // Slump down low, tremble head in sadness, and rub both eyes alternately!
      const sob = Math.abs(Math.sin(time * 9.5));
      bodyRoot.position.y = -0.14 + sob * 0.045;
      headPivot.rotation.x = 0.22 + sob * 0.06;
      headPivot.rotation.z = Math.sin(time * 7.5) * 0.09;
      headPivot.rotation.y = Math.sin(time * 5.0) * 0.08;
      leftArmPivot.rotation.x = -2.32 + Math.sin(time * 12) * 0.2;
      rightArmPivot.rotation.x = -2.32 - Math.sin(time * 12) * 0.2;
      leftArmPivot.rotation.z = -0.46 + Math.sin(time * 12) * 0.1;
      rightArmPivot.rotation.z = 0.46 - Math.sin(time * 12) * 0.1;
      leftLegPivot.rotation.x = -0.18;
      rightLegPivot.rotation.x = 0.18;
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
