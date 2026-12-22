import * as THREE from 'three';
import { getPartById } from '../core/catalog';
import type { MinifigLoadout } from '../core/types';
import { createFaceTexture, createShirtTexture, getPlasticMaterial } from './BrickMaterials';

export type MinifigPose = 'idle' | 'run' | 'jump' | 'pipe-in' | 'pipe-out' | 'cheer' | 'tilt';

export interface MinifigController {
  group: THREE.Group;
  setLoadout: (loadout: MinifigLoadout) => void;
  setPose: (pose: MinifigPose) => void;
  update: (dt: number) => void;
}

function buildHairMesh(style: string, color: string): THREE.Group {
  const g = new THREE.Group();
  const mat = getPlasticMaterial(color, 0.3, 0.05);

  if (style === 'swoop') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), mat);
    cap.position.y = 0.28;
    const wave = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.28), mat);
    wave.position.set(0.08, 0.36, 0.16);
    wave.rotation.z = -0.18;
    g.add(cap, wave);
  } else if (style === 'bob') {
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.18, 0.58), mat);
    top.position.y = 0.26;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.42, 0.22), mat);
    back.position.set(0, 0.08, -0.2);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.44), mat);
    l.position.set(-0.26, 0.08, 0);
    const r = l.clone();
    r.position.x = 0.26;
    g.add(top, back, l, r);
  } else if (style === 'spiky') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.54), mat);
    base.position.y = 0.26;
    g.add(base);
    for (let i = -1; i <= 1; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 6), mat);
      spike.position.set(i * 0.16, 0.42, 0.04);
      spike.rotation.z = -i * 0.2;
      g.add(spike);
    }
  } else if (style === 'ponytail') {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.56), mat);
    cap.position.y = 0.27;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.42, 8), mat);
    tail.position.set(0, 0.08, -0.34);
    tail.rotation.x = 0.45;
    g.add(cap, tail);
  } else if (style === 'afro') {
    const puffs = [
      [0, 0.32, 0, 0.32],
      [-0.22, 0.26, -0.05, 0.2],
      [0.22, 0.26, -0.05, 0.2],
      [0, 0.26, -0.22, 0.22],
      [-0.14, 0.38, 0.12, 0.18],
      [0.14, 0.38, 0.12, 0.18],
    ];
    for (const [x, y, z, r] of puffs) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
      s.position.set(x, y, z);
      g.add(s);
    }
  } else if (style === 'cap') {
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.56), mat);
    dome.position.y = 0.28;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.32), mat);
    brim.position.set(0, 0.19, 0.36);
    g.add(dome, brim);
  } else if (style === 'pirate') {
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.24, 0.62),
      getPlasticMaterial(color, 0.35, 0.05),
    );
    band.position.y = 0.28;
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.70, 0.06, 0.64),
      getPlasticMaterial('#facc15', 0.22, 0.35),
    );
    trim.position.y = 0.38;
    g.add(band, trim);
  } else if (style === 'wizard') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 16), mat);
    brim.position.y = 0.24;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.64, 12), mat);
    cone.position.y = 0.56;
    cone.rotation.z = -0.1;
    g.add(brim, cone);
  } else if (style === 'astro') {
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(0.66, 0.62, 0.64),
      getPlasticMaterial(color, 0.18, 0.15),
    );
    shell.position.y = 0.05;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.28, 0.1),
      getPlasticMaterial('#38bdf8', 0.08, 0.65),
    );
    visor.position.set(0, 0.08, 0.31);
    g.add(shell, visor);
  } else if (style === 'crown') {
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.26, 0.18, 12),
      getPlasticMaterial(color, 0.16, 0.55),
    );
    band.position.y = 0.31;
    g.add(band);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.18, 4),
        getPlasticMaterial(color, 0.16, 0.55),
      );
      tip.position.set(Math.cos(a) * 0.22, 0.44, Math.sin(a) * 0.22);
      g.add(tip);
    }
  }
  return g;
}

function buildAccessory(style: string, color: string, target: 'head' | 'body' | 'arm'): THREE.Group {
  const g = new THREE.Group();
  const mat = getPlasticMaterial(color, 0.25, 0.1);

  if (target === 'head' && style === 'glasses') {
    const lensMat = getPlasticMaterial('#0f172a', 0.1, 0.4);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.05), lensMat);
    l.position.set(-0.11, 0.04, 0.27);
    const r = l.clone();
    r.position.x = 0.11;
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.04), mat);
    bridge.position.set(0, 0.05, 0.27);
    g.add(l, r, bridge);
  } else if (target === 'head' && style === 'headphones') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.04, 8, 16, Math.PI), mat);
    band.position.y = 0.16;
    const lCup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 12), mat);
    lCup.rotation.z = Math.PI / 2;
    lCup.position.set(-0.29, 0.04, 0);
    const rCup = lCup.clone();
    rCup.position.x = 0.29;
    g.add(band, lCup, rCup);
  } else if (target === 'body' && style === 'scarf') {
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.42), mat);
    wrap.position.y = 0.26;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.08), mat);
    tail.position.set(0.14, 0.08, 0.22);
    g.add(wrap, tail);
  } else if (target === 'body' && style === 'backpack') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.22), mat);
    pack.position.set(0, 0.02, -0.26);
    g.add(pack);
  } else if (target === 'body' && style === 'cape') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.72, 0.06), mat);
    cape.position.set(0, -0.06, -0.26);
    cape.rotation.x = 0.2;
    g.add(cape);
  } else if (target === 'body' && style === 'jetpack') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.44, 0.18), mat);
    base.position.set(0, 0.04, -0.24);
    const tL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 10), mat);
    tL.position.set(-0.16, 0, -0.3);
    const tR = tL.clone();
    tR.position.x = 0.16;
    const flameMat = getPlasticMaterial('#f97316', 0.2, 0, '#facc15', 0.7);
    const fL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 8), flameMat);
    fL.position.set(-0.16, -0.32, -0.3);
    fL.rotation.x = Math.PI;
    const fR = fL.clone();
    fR.position.x = 0.16;
    g.add(base, tL, tR, fL, fR);
  } else if (target === 'arm' && style === 'wand') {
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, 0.58, 8),
      getPlasticMaterial('#78350f', 0.4, 0),
    );
    stick.position.set(0, -0.34, 0.22);
    stick.rotation.x = Math.PI / 2 - 0.3;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11),
      getPlasticMaterial(color, 0.15, 0.3, color, 0.45),
    );
    star.position.set(0, -0.26, 0.5);
    g.add(stick, star);
  } else if (target === 'arm' && style === 'shield') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 14), mat);
    disc.rotation.z = Math.PI / 2;
    disc.position.set(0.16, -0.24, 0.1);
    const boss = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 8),
      getPlasticMaterial('#facc15', 0.2, 0.45),
    );
    boss.position.set(0.2, -0.24, 0.1);
    g.add(disc, boss);
  }
  return g;
}

export function createMinifig(initialLoadout: MinifigLoadout): MinifigController {
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const headPivot = new THREE.Group();
  headPivot.position.y = 1.12;
  bodyRoot.add(headPivot);

  const torsoPivot = new THREE.Group();
  torsoPivot.position.y = 0.68;
  bodyRoot.add(torsoPivot);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.37, 0.88, 0);
  bodyRoot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.37, 0.88, 0);
  bodyRoot.add(rightArmPivot);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.14, 0.44, 0);
  bodyRoot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.14, 0.44, 0);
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

    const hairPart = getPartById(loadout.hairId);
    const shirtPart = getPartById(loadout.shirtId);
    const pantsPart = getPartById(loadout.pantsId);
    const accPart = getPartById(loadout.accessoryId);

    const skinMat = getPlasticMaterial(loadout.skinColor, 0.25, 0.04);
    const faceTex = createFaceTexture(loadout.skinColor);
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.25 });

    // Chunky head cube with friendly painted front face
    const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.48), headMats);
    head.position.y = 0.06;
    head.castShadow = true;
    headPivot.add(head);

    const studTop = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 12), skinMat);
    studTop.position.y = 0.32;
    headPivot.add(studTop);

    headPivot.add(buildHairMesh(hairPart?.style ?? 'swoop', loadout.hairColor));
    if (accPart) {
      headPivot.add(buildAccessory(accPart.style, loadout.accessoryColor, 'head'));
    }

    // Torso
    const shirtTex = createShirtTexture(shirtPart?.style ?? 'plain', loadout.shirtColor);
    const shirtSideMat = getPlasticMaterial(loadout.shirtColor, 0.26, 0.04);
    const shirtFrontMat = new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.25 });
    const torsoMats = [
      shirtSideMat,
      shirtSideMat,
      shirtSideMat,
      shirtSideMat,
      shirtFrontMat,
      shirtFrontMat,
    ];
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 0.34), torsoMats);
    torso.castShadow = true;
    torsoPivot.add(torso);
    if (accPart) {
      torsoPivot.add(buildAccessory(accPart.style, loadout.accessoryColor, 'body'));
    }

    // Arms & blocky hands
    for (const armPivot of [leftArmPivot, rightArmPivot]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.2), shirtSideMat);
      arm.position.y = -0.14;
      arm.castShadow = true;
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.15), skinMat);
      hand.position.y = -0.34;
      armPivot.add(arm, hand);
    }
    if (accPart) {
      rightArmPivot.add(buildAccessory(accPart.style, loadout.accessoryColor, 'arm'));
    }

    // Legs / pants
    const pantsMat = getPlasticMaterial(loadout.pantsColor, 0.28, 0.05);
    const legStyle = pantsPart?.style ?? 'plain';
    const hip = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.32), pantsMat);
    hip.position.y = 0.44;
    bodyRoot.remove(...bodyRoot.children.filter((c) => c.userData.isHip));
    hip.userData.isHip = true;
    bodyRoot.add(hip);

    for (const legPivot of [leftLegPivot, rightLegPivot]) {
      if (legStyle === 'shorts') {
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.26), pantsMat);
        upper.position.y = -0.12;
        const calf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.2), skinMat);
        calf.position.y = -0.33;
        legPivot.add(upper, calf);
      } else if (legStyle === 'boots') {
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.26), pantsMat);
        upper.position.y = -0.12;
        const boot = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.22, 0.31),
          getPlasticMaterial('#451a03', 0.35, 0.05),
        );
        boot.position.set(0, -0.33, 0.03);
        legPivot.add(upper, boot);
      } else if (legStyle === 'stripes') {
        const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.26), pantsMat);
        upper.position.y = -0.11;
        const band = new THREE.Mesh(
          new THREE.BoxGeometry(0.23, 0.09, 0.27),
          getPlasticMaterial('#f8fafc', 0.28, 0.05),
        );
        band.position.y = -0.24;
        const lower = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.26), pantsMat);
        lower.position.y = -0.36;
        legPivot.add(upper, band, lower);
      } else if (legStyle === 'armor') {
        const plate = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.42, 0.28),
          getPlasticMaterial(loadout.pantsColor, 0.18, 0.55),
        );
        plate.position.y = -0.22;
        legPivot.add(plate);
      } else {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.26), pantsMat);
        leg.position.y = -0.22;
        leg.castShadow = true;
        legPivot.add(leg);
      }
      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.32), legStyle === 'boots' ? getPlasticMaterial('#451a03', 0.35, 0.05) : pantsMat);
      shoe.position.set(0, -0.4, 0.03);
      legPivot.add(shoe);
    }
  }

  function setPose(next: MinifigPose): void {
    pose = next;
    poseTimer = 0;
  }

  function update(dt: number): void {
    time += dt;
    poseTimer += dt;

    // Smooth resets
    bodyRoot.position.y *= 0.85;
    headPivot.rotation.z *= 0.85;
    headPivot.rotation.y *= 0.85;

    if (pose === 'run') {
      const s = Math.sin(time * 14);
      leftLegPivot.rotation.x = s * 0.72;
      rightLegPivot.rotation.x = -s * 0.72;
      leftArmPivot.rotation.x = -s * 0.65;
      rightArmPivot.rotation.x = s * 0.65;
      bodyRoot.position.y = Math.abs(Math.sin(time * 14)) * 0.09;
    } else if (pose === 'jump') {
      leftLegPivot.rotation.x = 0.45;
      rightLegPivot.rotation.x = -0.45;
      leftArmPivot.rotation.x = -2.2;
      rightArmPivot.rotation.x = -2.2;
    } else if (pose === 'cheer') {
      const hop = Math.abs(Math.sin(poseTimer * 10));
      bodyRoot.position.y = hop * 0.34;
      leftArmPivot.rotation.x = -2.55 + Math.sin(time * 16) * 0.25;
      rightArmPivot.rotation.x = -2.55 - Math.sin(time * 16) * 0.25;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    } else if (pose === 'tilt') {
      headPivot.rotation.z = Math.sin(Math.min(poseTimer * 8, Math.PI)) * 0.42;
      headPivot.rotation.y = Math.sin(Math.min(poseTimer * 6, Math.PI)) * 0.2;
      leftArmPivot.rotation.x = -0.25;
      rightArmPivot.rotation.x = 0.1;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    } else if (pose === 'pipe-in') {
      leftArmPivot.rotation.x = -2.3;
      rightArmPivot.rotation.x = -2.3;
      leftLegPivot.rotation.x = 0.2;
      rightLegPivot.rotation.x = 0.2;
    } else if (pose === 'pipe-out') {
      leftArmPivot.rotation.x = -2.6;
      rightArmPivot.rotation.x = -2.6;
    } else {
      // Idle gentle breathe
      bodyRoot.position.y = Math.sin(time * 2.8) * 0.03;
      leftArmPivot.rotation.x = Math.sin(time * 2.2) * 0.08;
      rightArmPivot.rotation.x = -Math.sin(time * 2.2) * 0.08;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    }
  }

  setLoadout(initialLoadout);

  return { group, setLoadout, setPose, update };
}
