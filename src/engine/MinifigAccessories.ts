import * as THREE from 'three';
import {
  getBackpackTexture,
  getCapeTexture,
  getHatBadgeTexture,
  getJetpackPanelTexture,
  getScarfTexture,
  getShieldTexture,
  getSpiderDomeTexture,
  getWizardHatTexture,
} from './AccessoryTextures';
import { getPlasticMaterial } from './BrickMaterials';
import { createMaskedFaceDecalTexture } from './HeroTextures';

const maskCache = new Map<string, THREE.CanvasTexture>();
function getCachedMaskTex(style: string): THREE.CanvasTexture | null {
  if (maskCache.has(style)) return maskCache.get(style)!;
  const t = createMaskedFaceDecalTexture(style);
  if (t) maskCache.set(style, t);
  return t;
}

/** Builds a gracefully curved, softly pleated cloth mesh for capes (no flat stiff slabs!). */
function createDrapedCapeGeometry(scalloped: boolean): THREE.BufferGeometry {
  const segX = 24;
  const segY = 18;
  const topHalfW = 0.21;
  const botHalfW = scalloped ? 0.48 : 0.44;
  const topY = 0.255;
  const lengthY = 0.84;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const v = iy / segY; // 0 = neck, 1 = bottom hem
    const halfW = THREE.MathUtils.lerp(topHalfW, botHalfW, Math.pow(v, 0.88));
    // Gentle outward sweep so cape clears torso & swinging legs cleanly
    const baseZ = -0.172 - v * 0.16 - v * v * 0.06;

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX; // 0..1 left to right
      const s = u * 2 - 1; // -1..1
      const x = s * halfW;

      // Subtle wrap-around curve around the back + gentle vertical cloth pleats
      const wrapZ = (1 - s * s) * -0.025 * (1 - v * 0.4);
      const pleatZ = Math.sin(u * Math.PI * 6) * 0.018 * v;

      // Scalloped bat-wing bottom edge vs gently rounded royal hem
      let hemOffset = 0;
      if (scalloped) {
        const wave = Math.abs(Math.sin(u * Math.PI * 3));
        hemOffset = wave * 0.095 * v * v;
      } else {
        hemOffset = (1 - s * s) * -0.028 * v;
      }
      const y = topY - v * lengthY + hemOffset;
      const z = baseZ + wrapZ + pleatZ;

      positions.push(x, y, z);
      uvs.push(u, 1 - v);
    }
  }

  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const sharedClassicCapeGeo = createDrapedCapeGeometry(false);
const sharedBatCapeGeo = createDrapedCapeGeometry(true);

/** Builds a smoothly tapered swept tube along a curve (used for ponytail, wizard hat, plume, scarf). */
function createTaperedSweepGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  radiusFn: (t: number) => number,
  tubularSegs = 24,
  radialSegs = 18,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const r = Math.max(0.002, radiusFn(t));
    const n = frames.normals[i];
    const b = frames.binormals[i];
    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      positions.push(
        p.x + r * (cos * n.x + sin * b.x),
        p.y + r * (cos * n.y + sin * b.y),
        p.z + r * (cos * n.z + sin * b.z),
      );
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, b, c, c, b, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 5-point beveled star geometry for the magic wand tip. */
function createStarGeometry(outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.35,
    bevelSize: outerR * 0.08,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}
const sharedStarGeo = createStarGeometry(0.115, 0.052, 0.032);

/** Sculpted pointed medieval heater shield silhouette (outer rim + inner heraldic face). */
function createHeaterShieldGeometry(scale = 1, depth = 0.035): THREE.ExtrudeGeometry {
  const s = scale;
  const shape = new THREE.Shape();
  shape.moveTo(-0.22 * s, 0.27 * s);
  shape.quadraticCurveTo(0, 0.30 * s, 0.22 * s, 0.27 * s);
  shape.lineTo(0.22 * s, 0.02 * s);
  shape.quadraticCurveTo(0.20 * s, -0.18 * s, 0, -0.32 * s);
  shape.quadraticCurveTo(-0.20 * s, -0.18 * s, -0.22 * s, 0.02 * s);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  geo.center();
  // Normalize UVs cleanly to [0..1] for crisp heraldic texture mapping
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, (px / (0.46 * s)) + 0.5, (py + 0.33 * s) / (0.64 * s));
  }
  uv.needsUpdate = true;
  return geo;
}
const sharedShieldRimGeo = createHeaterShieldGeometry(1.06, 0.028);
const sharedShieldFaceGeo = createHeaterShieldGeometry(0.95, 0.022);

/** Sculpted double-edged LEGO broadsword blade geometry. */
function createSwordBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.044, 0);
  shape.lineTo(0.044, 0);
  shape.lineTo(0.036, 0.44);
  shape.lineTo(0, 0.56);
  shape.lineTo(-0.036, 0.44);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.008);
  return geo;
}
const sharedSwordBladeGeo = createSwordBladeGeometry();

/** Sculpted mechanic open-end spanner wrench silhouette. */
function createWrenchGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  // Handle shaft along Y, open C-jaw at top
  shape.moveTo(-0.028, -0.12);
  shape.lineTo(0.028, -0.12);
  shape.lineTo(0.030, 0.22);
  shape.lineTo(0.092, 0.26);
  shape.lineTo(0.095, 0.37);
  shape.lineTo(0.052, 0.39);
  shape.lineTo(0.044, 0.30);
  shape.lineTo(-0.044, 0.30);
  shape.lineTo(-0.052, 0.39);
  shape.lineTo(-0.095, 0.37);
  shape.lineTo(-0.092, 0.26);
  shape.lineTo(-0.030, 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.012);
  return geo;
}
const sharedWrenchGeo = createWrenchGeometry();

/** Curved razor-tapered metallic Wolverine claw blade. */
function createCurvedClawGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.012);
  shape.quadraticCurveTo(0.18, -0.010, 0.36, -0.038);
  shape.quadraticCurveTo(0.19, 0.026, 0, 0.016);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.004);
  return geo;
}
const sharedClawBladeGeo = createCurvedClawGeometry();

/** Swept curved Wolverine cowl side fin. */
function createWolverineFinGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.16, 0.14, 0.25, 0.34);
  shape.quadraticCurveTo(0.06, 0.22, -0.04, 0.09);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.012);
  return geo;
}
const sharedWolverineFinGeo = createWolverineFinGeometry();

// =========================================================================
// HEADGEAR / HAIR / HELMETS (Mounted on headPivot, head r = 0.214)
// =========================================================================

export function buildHairOrHat(style: string, color: string): THREE.Group {
  const g = new THREE.Group();
  if (style === 'none') return g;
  const mat = getPlasticMaterial(color, 0.4, 0.0);

  if (style === 'swoop') {
    // Classic contoured side-parted LEGO hair hugging the cylinder cleanly
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.242, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mat,
    );
    cap.position.set(0, 0.075, -0.012);
    cap.scale.set(1.01, 0.92, 1.04);
    cap.castShadow = true;

    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(0.236, 0.228, 0.24, 24, 1, false, Math.PI * 0.55, Math.PI * 0.9),
      mat,
    );
    back.position.set(0, -0.015, -0.012);

    // Swept sculpted bang wave curving across forehead
    const waveCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.20, 0.13, 0.09),
      new THREE.Vector3(-0.07, 0.20, 0.195),
      new THREE.Vector3(0.09, 0.225, 0.19),
      new THREE.Vector3(0.21, 0.145, 0.08),
    ]);
    const wave = new THREE.Mesh(
      createTaperedSweepGeometry(waveCurve, (t) => 0.05 + Math.sin(t * Math.PI) * 0.042, 18, 14),
      mat,
    );
    wave.castShadow = true;

    // Subtle sideburn locks framing the temples
    for (const dir of [-1, 1]) {
      const sb = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.085), mat);
      sb.position.set(dir * 0.212, 0.01, 0.04);
      g.add(sb);
    }
    g.add(cap, back, wave);
  } else if (style === 'bob') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.252, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.58),
      mat,
    );
    cap.position.set(0, 0.08, -0.015);
    cap.castShadow = true;

    // Smooth curved pageboy curtain flaring slightly at chin
    const curtainProfile = [
      new THREE.Vector2(0.248, 0.11),
      new THREE.Vector2(0.256, 0.02),
      new THREE.Vector2(0.272, -0.10),
      new THREE.Vector2(0.252, -0.17),
      new THREE.Vector2(0.225, -0.17),
    ];
    const curtainGeo = new THREE.LatheGeometry(curtainProfile, 26, Math.PI * 0.34, Math.PI * 1.32);
    const curtain = new THREE.Mesh(curtainGeo, mat);
    curtain.castShadow = true;

    // Curved fringe bangs
    const fringe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.232, 0.234, 0.075, 22, 1, false, -Math.PI * 0.35, Math.PI * 0.7),
      mat,
    );
    fringe.position.set(0, 0.155, 0.005);
    g.add(cap, curtain, fringe);
  } else if (style === 'spiky') {
    const base = new THREE.Mesh(
      new THREE.SphereGeometry(0.242, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
      mat,
    );
    base.position.set(0, 0.075, -0.01);
    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(0.232, 0.222, 0.18, 20, 1, false, Math.PI * 0.58, Math.PI * 0.84),
      mat,
    );
    back.position.set(0, 0.01, -0.01);
    g.add(base, back);

    // Sculpted curved hair tufts sweeping upward & forward
    const tufts: [THREE.Vector3, THREE.Vector3, THREE.Vector3, number][] = [
      [new THREE.Vector3(0, 0.22, 0.05), new THREE.Vector3(0.02, 0.35, 0.11), new THREE.Vector3(0.05, 0.44, 0.16), 0.085],
      [new THREE.Vector3(-0.13, 0.20, 0.02), new THREE.Vector3(-0.20, 0.32, 0.06), new THREE.Vector3(-0.24, 0.39, 0.08), 0.075],
      [new THREE.Vector3(0.13, 0.20, 0.02), new THREE.Vector3(0.20, 0.32, 0.06), new THREE.Vector3(0.24, 0.39, 0.08), 0.075],
      [new THREE.Vector3(-0.08, 0.22, -0.10), new THREE.Vector3(-0.13, 0.34, -0.16), new THREE.Vector3(-0.16, 0.40, -0.22), 0.075],
      [new THREE.Vector3(0.08, 0.22, -0.10), new THREE.Vector3(0.13, 0.34, -0.16), new THREE.Vector3(0.16, 0.40, -0.22), 0.075],
      [new THREE.Vector3(0, 0.18, 0.15), new THREE.Vector3(0.01, 0.25, 0.22), new THREE.Vector3(0.02, 0.29, 0.28), 0.065],
    ];
    for (const [p0, p1, p2, r0] of tufts) {
      const c = new THREE.CatmullRomCurve3([p0, p1, p2]);
      const tuft = new THREE.Mesh(
        createTaperedSweepGeometry(c, (t) => r0 * (1 - t * 0.92), 12, 10),
        mat,
      );
      tuft.castShadow = true;
      g.add(tuft);
    }
  } else if (style === 'ponytail') {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.244, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mat,
    );
    cap.position.set(0, 0.075, -0.01);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.026, 12, 20),
      getPlasticMaterial('#ec4899', 0.28, 0.04),
    );
    band.position.set(0, 0.145, -0.245);
    band.rotation.x = 0.35;

    // Graceful S-curved swept ponytail!
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.145, -0.23),
      new THREE.Vector3(0, 0.16, -0.34),
      new THREE.Vector3(0, 0.02, -0.39),
      new THREE.Vector3(0, -0.14, -0.34),
      new THREE.Vector3(0, -0.22, -0.38),
    ]);
    const tail = new THREE.Mesh(
      createTaperedSweepGeometry(tailCurve, (t) => 0.05 + Math.sin(t * Math.PI * 0.85) * 0.048 * (1 - t * 0.4), 20, 14),
      mat,
    );
    tail.castShadow = true;
    g.add(cap, band, tail);
  } else if (style === 'afro') {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.305, 24, 20), mat);
    core.position.set(0, 0.175, -0.025);
    core.scale.set(1.06, 0.94, 1.04);
    core.castShadow = true;
    g.add(core);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const ring = i % 2 === 0 ? 0.21 : 0.15;
      const y = i % 2 === 0 ? 0.165 : 0.275;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), mat);
      puff.position.set(Math.cos(a) * ring, y, -0.025 + Math.sin(a) * ring * 0.95);
      g.add(puff);
    }
  } else if (style === 'cap') {
    const capMat = getPlasticMaterial(color, 0.32, 0.02);
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(0.242, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
      capMat,
    );
    crown.position.set(0, 0.09, 0);
    crown.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.244, 0.244, 0.036, 26), capMat);
    band.position.y = 0.105;
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), getPlasticMaterial('#facc15'));
    button.position.set(0, 0.335, 0);
    // Curved sculpted front bill
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.255, 0.036, 24, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
      capMat,
    );
    visor.position.set(0, 0.115, 0.135);
    visor.scale.set(0.94, 1, 1.15);
    visor.rotation.x = 0.09;
    visor.castShadow = true;
    g.add(crown, band, button, visor);
  } else if (style === 'hardhat') {
    const hatMat = getPlasticMaterial(color, 0.28, 0.02);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
      hatMat,
    );
    dome.position.y = 0.105;
    dome.castShadow = true;
    // Contoured center reinforcing rib
    const ridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.14, -0.23),
      new THREE.Vector3(0, 0.355, -0.06),
      new THREE.Vector3(0, 0.355, 0.06),
      new THREE.Vector3(0, 0.15, 0.23),
    ]);
    const ridge = new THREE.Mesh(
      createTaperedSweepGeometry(ridgeCurve, () => 0.036, 16, 10),
      hatMat,
    );
    // Rolled safety brim with subtle front peak
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.262, 0.028, 12, 28), hatMat);
    brim.rotation.x = Math.PI / 2;
    brim.position.set(0, 0.11, 0.02);
    brim.scale.set(0.96, 1.12, 0.85);
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.11),
      new THREE.MeshBasicMaterial({ map: getHatBadgeTexture('hardhat'), transparent: true }),
    );
    badge.position.set(0, 0.23, 0.235);
    badge.rotation.x = -0.35;
    g.add(dome, ridge, brim, badge);
  } else if (style === 'firehat') {
    const hatMat = getPlasticMaterial(color, 0.26, 0.04);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
      hatMat,
    );
    dome.position.y = 0.11;
    dome.castShadow = true;

    // Sweeping ribbed top comb crest
    const combCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.16, -0.24),
      new THREE.Vector3(0, 0.375, -0.03),
      new THREE.Vector3(0, 0.365, 0.10),
      new THREE.Vector3(0, 0.24, 0.22),
    ]);
    const comb = new THREE.Mesh(createTaperedSweepGeometry(combCurve, () => 0.032, 16, 10), hatMat);

    // Classic duck-tail curved brim extending longer in the back
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.042, 28), hatMat);
    brim.position.set(0, 0.10, -0.055);
    brim.scale.set(0.95, 1, 1.24);
    brim.rotation.x = -0.08;
    brim.castShadow = true;

    // Raised front shield plate with crisp Maltese cross badge decal!
    const shieldBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.145, 0.165, 0.03),
      getPlasticMaterial('#991b1b', 0.3, 0.1),
    );
    shieldBack.position.set(0, 0.235, 0.228);
    shieldBack.rotation.x = -0.18;
    const shieldDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.16),
      new THREE.MeshBasicMaterial({ map: getHatBadgeTexture('fire'), transparent: true }),
    );
    shieldDecal.position.set(0, 0.238, 0.246);
    shieldDecal.rotation.x = -0.18;
    g.add(dome, comb, brim, shieldBack, shieldDecal);
  } else if (style === 'police') {
    const capMat = getPlasticMaterial(color, 0.32, 0.04);
    const blackGloss = getPlasticMaterial('#0f172a', 0.18, 0.15);
    const goldMat = getPlasticMaterial('#facc15', 0.2, 0.55);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.228, 0.14, 26), capMat);
    crown.position.y = 0.205;
    crown.rotation.x = -0.06;
    crown.castShadow = true;
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.025, 26), capMat);
    topCap.position.set(0, 0.278, -0.004);
    topCap.rotation.x = -0.06;

    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.232, 0.232, 0.062, 26), blackGloss);
    band.position.y = 0.135;

    // Braided gold cord resting across the glossy black bill
    const cord = new THREE.Mesh(
      new THREE.TorusGeometry(0.235, 0.013, 8, 22, Math.PI * 0.85),
      goldMat,
    );
    cord.rotation.x = Math.PI / 2;
    cord.rotation.z = Math.PI * 0.075;
    cord.position.set(0, 0.12, 0.015);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.238, 0.248, 0.032, 22, 1, false, -Math.PI * 0.4, Math.PI * 0.8),
      blackGloss,
    );
    visor.position.set(0, 0.106, 0.13);
    visor.rotation.x = 0.14;
    visor.castShadow = true;

    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.115, 0.115),
      new THREE.MeshBasicMaterial({ map: getHatBadgeTexture('police'), transparent: true }),
    );
    badge.position.set(0, 0.21, 0.258);
    badge.rotation.x = -0.14;
    g.add(crown, topCap, band, cord, visor, badge);
  } else if (style === 'pirate') {
    const hatMat = getPlasticMaterial(color, 0.36, 0.03);
    const goldMat = getPlasticMaterial('#facc15', 0.2, 0.55);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.238, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hatMat,
    );
    dome.position.y = 0.12;

    // Iconic wide flared bicorne/tricorne silhouette (curled up front & sides!)
    const brimShape = new THREE.Shape();
    brimShape.moveTo(-0.44, 0.0);
    brimShape.quadraticCurveTo(-0.28, 0.28, 0, 0.30);
    brimShape.quadraticCurveTo(0.28, 0.28, 0.44, 0.0);
    brimShape.quadraticCurveTo(0.26, -0.06, 0, -0.04);
    brimShape.quadraticCurveTo(-0.26, -0.06, -0.44, 0.0);
    brimShape.closePath();

    const frontFlap = new THREE.Mesh(
      new THREE.ExtrudeGeometry(brimShape, {
        depth: 0.045,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.01,
        bevelSegments: 2,
      }),
      hatMat,
    );
    frontFlap.position.set(0, 0.135, 0.18);
    frontFlap.rotation.x = -0.16;
    frontFlap.castShadow = true;

    const backFlap = frontFlap.clone();
    backFlap.position.set(0, 0.135, -0.21);
    backFlap.rotation.x = 0.16;

    // Gold braided trim arching over the front flap
    const trimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, 0.14, 0.22),
      new THREE.Vector3(-0.22, 0.36, 0.20),
      new THREE.Vector3(0, 0.43, 0.19),
      new THREE.Vector3(0.22, 0.36, 0.20),
      new THREE.Vector3(0.42, 0.14, 0.22),
    ]);
    const trim = new THREE.Mesh(createTaperedSweepGeometry(trimCurve, () => 0.018, 22, 10), goldMat);

    // Crisp Jolly-Roger emblem decal!
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.18),
      new THREE.MeshBasicMaterial({ map: getHatBadgeTexture('pirate'), transparent: true }),
    );
    badge.position.set(0, 0.275, 0.232);
    badge.rotation.x = -0.16;
    g.add(dome, frontFlap, backFlap, trim, badge);
  } else if (style === 'wizard') {
    const wizTex = getWizardHatTexture(color);
    const hatMat = new THREE.MeshPhysicalMaterial({
      map: wizTex,
      roughness: 0.48,
      metalness: 0.0,
      clearcoat: 0.12,
    });
    const goldMat = getPlasticMaterial('#facc15', 0.2, 0.55);

    // Broad slightly wavy wizard brim
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.46, 0.036, 32), hatMat);
    brim.position.y = 0.15;
    brim.castShadow = true;

    // Gold buckled hatband
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.252, 0.068, 26), goldMat);
    band.position.y = 0.195;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.082, 0.035), getPlasticMaterial('#fef08a', 0.18, 0.65));
    buckle.position.set(0, 0.195, 0.245);

    // Single welded curved bent wizard spire (zero disconnected tip cone!)
    const spireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.18, 0),
      new THREE.Vector3(0.01, 0.38, -0.01),
      new THREE.Vector3(0.06, 0.56, -0.04),
      new THREE.Vector3(0.18, 0.68, -0.10),
      new THREE.Vector3(0.26, 0.64, -0.14),
    ]);
    const spire = new THREE.Mesh(
      createTaperedSweepGeometry(spireCurve, (t) => 0.245 * Math.pow(1 - t, 1.12), 26, 20),
      hatMat,
    );
    spire.castShadow = true;
    g.add(brim, band, buckle, spire);
  } else if (style === 'knight') {
    const steelMat = getPlasticMaterial(color, 0.22, 0.68);
    const darkSteel = getPlasticMaterial('#475569', 0.26, 0.65);
    const goldMat = getPlasticMaterial('#facc15', 0.2, 0.6);

    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.34, 26), steelMat);
    shell.position.y = 0.06;
    shell.castShadow = true;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.245, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
      steelMat,
    );
    dome.position.y = 0.22;
    const browBand = new THREE.Mesh(new THREE.TorusGeometry(0.246, 0.018, 8, 26), goldMat);
    browBand.rotation.x = Math.PI / 2;
    browBand.position.y = 0.20;

    // Angled hinged visor with crisp eye slit & breather slots
    const visorUpper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.12), darkSteel);
    visorUpper.position.set(0, 0.08, 0.215);
    visorUpper.rotation.x = -0.16;
    const visorLower = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.13), steelMat);
    visorLower.position.set(0, -0.04, 0.215);
    visorLower.rotation.x = 0.18;
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.032, 0.04), getPlasticMaterial('#0f172a'));
    slit.position.set(0, 0.06, 0.278);

    // Side visor hinge rivets
    for (const dir of [-1, 1]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 12), goldMat);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(dir * 0.255, 0.05, 0.06);
      g.add(bolt);
    }

    // Lush arched crimson feather plume sweeping back from the crest!
    const plumeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.44, 0.04),
      new THREE.Vector3(0, 0.56, -0.06),
      new THREE.Vector3(0, 0.51, -0.24),
      new THREE.Vector3(0, 0.34, -0.35),
    ]);
    const plume = new THREE.Mesh(
      createTaperedSweepGeometry(plumeCurve, (t) => 0.035 + Math.sin(t * Math.PI) * 0.052, 20, 12),
      getPlasticMaterial('#e3000b', 0.42, 0.0),
    );
    plume.castShadow = true;
    g.add(shell, dome, browBand, visorUpper, visorLower, slit, plume);
  } else if (style === 'astro') {
    const shellMat = getPlasticMaterial(color, 0.22, 0.08);
    const trimMat = getPlasticMaterial('#94a3b8', 0.22, 0.55);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.285, 28, 22), shellMat);
    helmet.position.set(0, 0.04, 0);
    helmet.scale.set(1.02, 1.0, 1.05);
    helmet.castShadow = true;

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.032, 10, 24), trimMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -0.17;

    // Molded glossy metallic-gold/blue curved flip-visor with raised rim
    const visorGlass = new THREE.Mesh(
      new THREE.SphereGeometry(0.272, 24, 18, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.28, Math.PI * 0.42),
      getPlasticMaterial('#0ea5e9', 0.06, 0.78, '#0284c7', 0.14),
    );
    visorGlass.position.set(0, 0.035, 0.035);

    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.095, 0.18), shellMat);
    chinGuard.position.set(0, -0.155, 0.195);

    for (const dir of [-1, 1]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.065, 16), trimMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(dir * 0.285, 0.03, 0);
      g.add(pod);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.24, 8), trimMat);
    antenna.position.set(0.295, 0.18, -0.02);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), getPlasticMaterial('#ef4444', 0.2, 0.1, '#ef4444', 0.4));
    tip.position.set(0.295, 0.30, -0.02);
    g.add(helmet, collar, visorGlass, chinGuard, antenna, tip);
  } else if (style === 'crown') {
    const goldMat = getPlasticMaterial(color, 0.18, 0.68);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.232, 0.155, 28), goldMat);
    band.position.y = 0.23;
    band.castShadow = true;

    const rimBottom = new THREE.Mesh(new THREE.TorusGeometry(0.236, 0.02, 10, 28), goldMat);
    rimBottom.rotation.x = Math.PI / 2;
    rimBottom.position.y = 0.155;

    // Crimson velvet royal inner cap
    const velvet = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
      getPlasticMaterial('#9f1239', 0.72, 0.0),
    );
    velvet.position.y = 0.22;

    const gemColors = ['#e11d48', '#2563eb', '#16a34a', '#e11d48', '#2563eb', '#16a34a'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const point = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.20, 4), goldMat);
      point.position.set(Math.cos(a) * 0.218, 0.385, Math.sin(a) * 0.218);
      point.rotation.y = -a;
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), goldMat);
      pearl.position.set(Math.cos(a) * 0.218, 0.485, Math.sin(a) * 0.218);

      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.042),
        getPlasticMaterial(gemColors[i], 0.08, 0.25, gemColors[i], 0.22),
      );
      gem.position.set(Math.cos(a) * 0.254, 0.23, Math.sin(a) * 0.254);
      g.add(point, pearl, gem);
    }
    g.add(band, rimBottom, velvet);
  } else if (style === 'trooper') {
    const whiteMat = getPlasticMaterial(color, 0.22, 0.04);
    const blackMat = getPlasticMaterial('#0f172a', 0.3, 0.05);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.254, 28, 20), whiteMat);
    dome.position.set(0, 0.065, -0.008);
    dome.scale.set(1.02, 0.98, 1.04);
    dome.castShadow = true;

    const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.242, 0.282, 0.19, 26), whiteMat);
    jaw.position.set(0, -0.085, 0.01);

    // Molded black brow ridge & neck seal rim
    const brow = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.016, 8, 26, Math.PI * 0.9),
      blackMat,
    );
    brow.rotation.x = Math.PI / 2;
    brow.rotation.z = Math.PI * 0.05;
    brow.position.set(0, 0.095, 0.012);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.268, 0.022, 10, 26), blackMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.178;

    // Sculpted side ear caps
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 14), whiteMat);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(dir * 0.262, -0.03, 0.0);
      g.add(ear);
    }

    const tTex = getCachedMaskTex('trooper');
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
      helmetDecal.position.set(0, -0.005, 0.012);
      g.add(helmetDecal);
    }
    g.add(dome, jaw, brow, rim);
  } else if (style === 'spider') {
    // Seamless webbed dome texture matching the front mask decal!
    const domeMat = new THREE.MeshPhysicalMaterial({
      map: getSpiderDomeTexture(color),
      roughness: 0.34,
      metalness: 0.0,
      clearcoat: 0.2,
    });
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.217, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54),
      domeMat,
    );
    dome.position.y = 0.09;
    g.add(dome);
  } else if (style === 'bat') {
    const cowlMat = getPlasticMaterial(color, 0.32, 0.04);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.228, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
      cowlMat,
    );
    dome.position.y = 0.075;
    dome.castShadow = true;

    const back = new THREE.Mesh(
      new THREE.CylinderGeometry(0.226, 0.224, 0.27, 24, 1, false, Math.PI * 0.45, Math.PI * 1.1),
      cowlMat,
    );
    back.position.y = -0.015;

    // Sleek sculpted angular bat ears + cheek jawline frame
    const earGeo = new THREE.ConeGeometry(0.052, 0.29, 4);
    earGeo.rotateY(Math.PI / 4);
    for (const dir of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, cowlMat);
      ear.position.set(dir * 0.165, 0.325, 0.01);
      ear.rotation.z = -dir * 0.06;
      ear.scale.set(0.75, 1, 1.15);
      ear.castShadow = true;
      g.add(ear);
    }
    g.add(dome, back);
  } else if (style === 'wolverine') {
    const yellowMat = getPlasticMaterial(color, 0.32, 0.0);
    const blackMat = getPlasticMaterial('#0f172a', 0.3, 0.04);
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.225, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.55),
      yellowMat,
    );
    dome.position.y = 0.075;
    g.add(dome);

    // Swept sculpted curved black cowl blade-fins!
    for (const dir of [-1, 1]) {
      const fin = new THREE.Mesh(sharedWolverineFinGeo, blackMat);
      fin.position.set(dir * 0.185, 0.08, 0.03);
      fin.scale.x = dir;
      fin.rotation.y = -dir * 0.28;
      fin.castShadow = true;
      g.add(fin);
    }
  }
  return g;
}

// =========================================================================
// HEAD, BODY, AND HAND-GRIPPED ACCESSORIES
// =========================================================================

export function buildHeadAccessory(style: string, color: string): THREE.Group {
  const g = new THREE.Group();
  if (style === 'glasses') {
    const frameMat = getPlasticMaterial(color === '#0f172a' ? '#0f172a' : color, 0.2, 0.25);
    const lensMat = getPlasticMaterial('#0ea5e9', 0.06, 0.72, '#0284c7', 0.12);

    // Sleek rounded aviator frames sitting snugly at eye level (y = 0.042, z = 0.222)
    for (const dir of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.013, 12, 22), frameMat);
      rim.position.set(dir * 0.082, 0.042, 0.218);
      rim.rotation.y = dir * 0.24;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.056, 20), lensMat);
      lens.position.set(dir * 0.083, 0.042, 0.222);
      lens.rotation.y = dir * 0.24;

      // Proper wrap-around side temples hugging the cylinder sides!
      const templeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 0.145, 0.048, 0.20),
        new THREE.Vector3(dir * 0.222, 0.048, 0.08),
        new THREE.Vector3(dir * 0.222, 0.042, -0.05),
      ]);
      const temple = new THREE.Mesh(createTaperedSweepGeometry(templeCurve, () => 0.012, 12, 8), frameMat);
      g.add(rim, lens, temple);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.018), frameMat);
    bridge.position.set(0, 0.052, 0.224);
    g.add(bridge);
  } else if (style === 'headphones') {
    const shellMat = getPlasticMaterial(color, 0.26, 0.08);
    const cushionMat = getPlasticMaterial('#1e293b', 0.65, 0.0);
    const metalMat = getPlasticMaterial('#cbd5e1', 0.2, 0.7);

    // Cushioned arched headband hugging smoothly over the top of the head
    const bandCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.245, 0.04, 0),
      new THREE.Vector3(-0.23, 0.24, 0),
      new THREE.Vector3(0, 0.305, 0),
      new THREE.Vector3(0.23, 0.24, 0),
      new THREE.Vector3(0.245, 0.04, 0),
    ]);
    const band = new THREE.Mesh(createTaperedSweepGeometry(bandCurve, () => 0.028, 24, 12), shellMat);
    band.castShadow = true;
    g.add(band);

    for (const dir of [-1, 1]) {
      const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.032, 12, 20), cushionMat);
      cushion.rotation.y = Math.PI / 2;
      cushion.position.set(dir * 0.226, 0.02, 0);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.082, 0.058, 22), shellMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(dir * 0.262, 0.02, 0);
      cup.castShadow = true;

      const trim = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.064, 18), metalMat);
      trim.rotation.z = Math.PI / 2;
      trim.position.set(dir * 0.265, 0.02, 0);
      g.add(cushion, cup, trim);
    }
  }
  return g;
}

export function buildBodyAccessory(style: string, color: string): THREE.Group {
  const g = new THREE.Group();

  if (style === 'scarf') {
    const scarfMat = new THREE.MeshPhysicalMaterial({
      map: getScarfTexture(color),
      roughness: 0.78,
      metalness: 0.0,
    });
    // Knit wrap snugly encircling the neck collar (y = 0.268)
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.172, 0.052, 16, 28), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.268, 0.005);
    collar.castShadow = true;

    // Softly draped knitted front tail with curved flow & fringe tips
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.09, 0.25, 0.145),
      new THREE.Vector3(0.125, 0.14, 0.195),
      new THREE.Vector3(0.14, -0.01, 0.205),
      new THREE.Vector3(0.16, -0.14, 0.215),
    ]);
    const tail = new THREE.Mesh(createTaperedSweepGeometry(tailCurve, () => 0.048, 16, 12), scarfMat);
    tail.scale.set(1.3, 1, 0.55);
    tail.castShadow = true;

    // Fringe tassels at the tip
    const fringeMat = getPlasticMaterial('#facc15', 0.75, 0.0);
    for (const fx of [-0.032, 0, 0.032]) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.065, 8), fringeMat);
      f.position.set(0.16 + fx, -0.175, 0.215);
      g.add(f);
    }
    g.add(collar, tail);
  } else if (style === 'backpack') {
    const packMat = getPlasticMaterial(color, 0.42, 0.0);
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: getBackpackTexture(color),
      roughness: 0.48,
      metalness: 0.0,
    });
    const strapMat = getPlasticMaterial('#451a03', 0.55, 0.0);

    // Contoured beveled pack sitting flush against the tapered torso back (z = -0.165)
    const packShape = new THREE.Shape();
    packShape.moveTo(-0.18, -0.20);
    packShape.lineTo(0.18, -0.20);
    packShape.quadraticCurveTo(0.21, -0.20, 0.21, -0.16);
    packShape.lineTo(0.20, 0.16);
    packShape.quadraticCurveTo(0.19, 0.22, 0.13, 0.22);
    packShape.lineTo(-0.13, 0.22);
    packShape.quadraticCurveTo(-0.19, 0.22, -0.20, 0.16);
    packShape.lineTo(-0.21, -0.16);
    packShape.quadraticCurveTo(-0.21, -0.20, -0.18, -0.20);
    packShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(packShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 3,
    });
    bodyGeo.center();
    const body = new THREE.Mesh(bodyGeo, packMat);
    body.position.set(0, 0.01, -0.275);
    body.castShadow = true;

    // Textured stitched canvas back panel facing -Z
    const backPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.39), frontMat);
    backPanel.rotation.y = Math.PI;
    backPanel.position.set(0, 0.01, -0.392);

    // Top carry loop
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 16, Math.PI), strapMat);
    loop.position.set(0, 0.24, -0.26);

    // Curved shoulder straps wrapping cleanly over the shoulders!
    for (const dir of [-1, 1]) {
      const sCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(dir * 0.155, 0.18, -0.18),
        new THREE.Vector3(dir * 0.165, 0.272, 0.0),
        new THREE.Vector3(dir * 0.175, 0.14, 0.168),
        new THREE.Vector3(dir * 0.195, -0.14, 0.168),
      ]);
      const strap = new THREE.Mesh(createTaperedSweepGeometry(sCurve, () => 0.024, 16, 8), strapMat);
      strap.scale.set(1.2, 1, 0.45);
      g.add(strap);
    }
    g.add(body, backPanel, loop);
  } else if (style === 'cape' || style === 'batcape') {
    const isBat = style === 'batcape';
    const capeMat = new THREE.MeshPhysicalMaterial({
      map: getCapeTexture(color, isBat ? 'batcape' : 'cape'),
      roughness: 0.72,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const cape = new THREE.Mesh(isBat ? sharedBatCapeGeo : sharedClassicCapeGeo, capeMat);
    cape.castShadow = true;
    cape.receiveShadow = true;

    // Clean flat neck collar ring tucked under the chin
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.022, 10, 24),
      getPlasticMaterial(color, 0.65, 0.0),
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 0.258, 0);
    g.add(cape, collar);
  } else if (style === 'jetpack') {
    const hullMat = getPlasticMaterial(color, 0.28, 0.45);
    const panelMat = new THREE.MeshPhysicalMaterial({
      map: getJetpackPanelTexture(color),
      roughness: 0.28,
      metalness: 0.42,
    });
    const steelMat = getPlasticMaterial('#cbd5e1', 0.2, 0.72);
    const darkMat = getPlasticMaterial('#0f172a', 0.35, 0.25);

    // Central manifold box flush against torso back
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.38, 0.14), hullMat);
    hull.position.set(0, 0.04, -0.23);
    hull.castShadow = true;

    const gaugePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), panelMat);
    gaugePanel.rotation.y = Math.PI;
    gaugePanel.position.set(0, 0.04, -0.302);

    // Angled stabilizer wing fins
    for (const dir of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.028), hullMat);
      fin.position.set(dir * 0.29, 0.06, -0.27);
      fin.rotation.z = -dir * 0.32;
      fin.rotation.y = dir * 0.22;
      g.add(fin);

      // Twin contoured rocket thrusters with cooling collars & flared bells
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.42, 20), steelMat);
      tank.position.set(dir * 0.165, 0.03, -0.29);
      tank.castShadow = true;

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), darkMat);
      cap.position.set(dir * 0.165, 0.24, -0.29);

      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.015, 8, 18), darkMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(dir * 0.165, 0.08, -0.29);

      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.095, 0.10, 18), darkMat);
      bell.position.set(dir * 0.165, -0.22, -0.29);

      // Layered glowing outer orange + inner cyan plasma flame cones!
      const outerFlame = new THREE.Mesh(
        new THREE.ConeGeometry(0.072, 0.26, 14),
        new THREE.MeshBasicMaterial({ color: '#f97316', transparent: true, opacity: 0.78 }),
      );
      outerFlame.position.set(dir * 0.165, -0.39, -0.29);
      outerFlame.rotation.x = Math.PI;

      const innerCore = new THREE.Mesh(
        new THREE.ConeGeometry(0.04, 0.17, 12),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.92 }),
      );
      innerCore.position.set(dir * 0.165, -0.34, -0.29);
      innerCore.rotation.x = Math.PI;

      g.add(tank, cap, ring, bell, outerFlame, innerCore);
    }
    g.add(hull, gaugePanel);
  }
  return g;
}

/**
 * Handheld arm accessory mounted inside a gripGroup centered at (0, 0, 0) right inside the
 * C-claw hollow! Local +Z points straight through the C-claw hole (classic LEGO bar grip axis).
 */
export function buildHandheldAccessory(style: string, color: string): THREE.Group {
  const g = new THREE.Group();
  const handleMat = getPlasticMaterial('#1e293b', 0.45, 0.05);

  if (style === 'wrench') {
    const steelMat = getPlasticMaterial(color, 0.24, 0.72);
    const wrench = new THREE.Mesh(sharedWrenchGeo, steelMat);
    // Align shaft along local +Z so the C-claw wraps cleanly around y = 0 of the handle!
    wrench.rotation.x = Math.PI / 2;
    wrench.rotation.z = Math.PI / 2;
    wrench.castShadow = true;
    g.add(wrench);
  } else if (style === 'hose') {
    const steelMat = getPlasticMaterial('#cbd5e1', 0.22, 0.68);
    const brassMat = getPlasticMaterial('#facc15', 0.22, 0.6);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.042, 0.18, 16), handleMat);
    grip.rotation.x = Math.PI / 2;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.054, 0.24, 16), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.18;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.045, 16), getPlasticMaterial(color, 0.3, 0.05));
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 0.09;
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.08, 0.10), brassMat);
    lever.position.set(0, 0.06, 0.05);
    lever.rotation.x = -0.35;

    // Dynamic translucent water spray cone + droplets!
    const jet = new THREE.Mesh(
      new THREE.ConeGeometry(0.088, 0.40, 14),
      new THREE.MeshPhysicalMaterial({
        color: '#38bdf8',
        roughness: 0.1,
        transparent: true,
        opacity: 0.68,
        emissive: '#0ea5e9',
        emissiveIntensity: 0.35,
      }),
    );
    jet.rotation.x = -Math.PI / 2;
    jet.position.z = 0.49;

    const foam = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.28, 12),
      new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.8 }),
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.z = 0.42;

    g.add(grip, barrel, collar, lever, jet, foam);
  } else if (style === 'baton') {
    const bodyMat = getPlasticMaterial(color, 0.3, 0.18);
    const steelMat = getPlasticMaterial('#cbd5e1', 0.2, 0.65);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.48, 16), bodyMat);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.15;
    shaft.castShadow = true;

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 16), steelMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 0.08;

    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 14, 12),
      getPlasticMaterial('#38bdf8', 0.12, 0.1, '#0ea5e9', 0.65),
    );
    beacon.position.z = 0.40;
    g.add(shaft, collar, beacon);
  } else if (style === 'sword') {
    const bladeMat = getPlasticMaterial(color, 0.16, 0.78);
    const goldMat = getPlasticMaterial('#facc15', 0.2, 0.62);

    // Exact bar grip centered right inside the C-claw (z = 0)!
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 16), handleMat);
    grip.rotation.x = Math.PI / 2;

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052), goldMat);
    pommel.position.z = -0.095;

    // Winged medieval crossguard
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.042, 0.052), goldMat);
    guard.position.z = 0.095;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.034),
      getPlasticMaterial('#e11d48', 0.1, 0.2, '#e11d48', 0.3),
    );
    gem.position.set(0, 0.02, 0.095);

    // Sculpted beveled double-edged broadsword blade extending forward (+Z)!
    const blade = new THREE.Mesh(sharedSwordBladeGeo, bladeMat);
    blade.rotation.x = Math.PI / 2;
    blade.position.z = 0.11;
    blade.castShadow = true;

    g.add(grip, pommel, guard, gem, blade);
  } else if (style === 'wand') {
    // Turned wooden wand (LatheGeometry) gripped cleanly inside C-claw
    const wandProfile = [
      new THREE.Vector2(0.0, -0.10),
      new THREE.Vector2(0.042, -0.09),
      new THREE.Vector2(0.036, -0.02),
      new THREE.Vector2(0.044, 0.06),
      new THREE.Vector2(0.032, 0.08),
      new THREE.Vector2(0.018, 0.44),
      new THREE.Vector2(0.0, 0.44),
    ];
    const wandGeo = new THREE.LatheGeometry(wandProfile, 16);
    wandGeo.rotateX(Math.PI / 2);
    const stick = new THREE.Mesh(wandGeo, getPlasticMaterial('#78350f', 0.36, 0.04));
    stick.castShadow = true;

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 8, 16), getPlasticMaterial('#facc15', 0.2, 0.6));
    goldRing.position.z = 0.06;

    // Glowing beveled 3D 5-point star!
    const star = new THREE.Mesh(
      sharedStarGeo,
      getPlasticMaterial(color, 0.14, 0.3, color, 0.65),
    );
    star.position.z = 0.48;
    star.rotation.y = Math.PI / 4;

    // Tiny magical orbiting sparkle gems
    const sparkMat = getPlasticMaterial('#fef08a', 0.1, 0.2, '#fde047', 0.8);
    for (const [sx, sy, sz] of [
      [0.09, 0.07, 0.44],
      [-0.08, -0.06, 0.52],
    ]) {
      const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.024), sparkMat);
      sp.position.set(sx, sy, sz);
      g.add(sp);
    }
    g.add(stick, goldRing, star);
  } else if (style === 'shield') {
    // Classic medieval heater shield with real rear grip bar held straight inside the C-claw!
    const rimMat = getPlasticMaterial('#cbd5e1', 0.22, 0.68);
    const faceMat = new THREE.MeshPhysicalMaterial({
      map: getShieldTexture(color),
      roughness: 0.28,
      metalness: 0.25,
      clearcoat: 0.28,
    });

    const gripBar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 14), handleMat);
    gripBar.rotation.x = Math.PI / 2;

    const mount = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.08), rimMat);
    mount.position.set(0.06, 0, 0.02);

    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(0.11, 0.04, 0.04);
    shieldGroup.rotation.y = Math.PI / 2;

    const rim = new THREE.Mesh(sharedShieldRimGeo, rimMat);
    rim.castShadow = true;
    const face = new THREE.Mesh(sharedShieldFaceGeo, faceMat);
    face.position.z = 0.012;
    shieldGroup.add(rim, face);

    g.add(gripBar, mount, shieldGroup);
  } else if (style === 'claws') {
    // Sculpted knuckle-plate mount over the hand + 3 curved razor-beveled metallic claws!
    const clawMat = getPlasticMaterial(color, 0.14, 0.85);
    const mountMat = getPlasticMaterial('#1e293b', 0.35, 0.45);

    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.042, 0.07), mountMat);
    knuckle.position.set(0, 0.06, 0.04);
    g.add(knuckle);

    for (const dx of [-0.042, 0, 0.042]) {
      const blade = new THREE.Mesh(sharedClawBladeGeo, clawMat);
      blade.rotation.y = -Math.PI / 2;
      blade.position.set(dx, 0.062, 0.055);
      blade.castShadow = true;
      g.add(blade);
    }
  }

  return g;
}
