import * as THREE from 'three';
import { WORLD_THEMES } from '../core/curriculum';
import type { MinifigLoadout, RunnerState, RunnerStretch } from '../core/types';
import {
  createBlueCoin,
  createBrickPipe,
  createCheckeredFlag,
  createEngravedCoin,
  createLayeredPlatform2D,
  createSkyTexture,
  getCaveBackdropTexture,
  getPlasticMaterial,
  getPlusFiveTexture,
  getPlusTenTexture,
} from './BrickMaterials';
import { createMinifig, type MinifigController } from './MinifigBuilder';

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface Shockwave {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface FloatingBadge {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
}

export class RunnerScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 1.0, 140);
  private readonly minifig: MinifigController;
  private readonly worldGroup = new THREE.Group();
  private readonly fxGroup = new THREE.Group();
  private readonly bgTextureLoader = new THREE.TextureLoader();
  private readonly bgTextureCache = new Map<number, THREE.Texture>();
  private readonly bgBackdrop: THREE.Mesh;
  private readonly bgScrim: THREE.Mesh;
  private activeBgTex: THREE.Texture | null = null;
  private readonly platformMeshes = new Map<string, THREE.Object3D>();
  private readonly platformZ = new Map<string, number>();
  private readonly studMeshes = new Map<string, THREE.Object3D>();
  private readonly powerUpMeshes = new Map<string, THREE.Group>();
  private readonly laserMeshes = new Map<number, THREE.Mesh>();
  private readonly slimeMeshes = new Map<string, THREE.Group>();
  private readonly particles: Particle[] = [];
  private readonly shockwaves: Shockwave[] = [];
  private readonly badges: FloatingBadge[] = [];
  private readonly auraMesh: THREE.Mesh;
  private readonly laserGeo = new THREE.CapsuleGeometry(0.11, 0.56, 4, 8);
  private readonly laserMat = new THREE.MeshBasicMaterial({ color: '#ff3b30' });
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private endProp: THREE.Group | null = null;
  private currentStretch: RunnerStretch | null = null;
  private time = 0;
  private wallSlidePuffTimer = 0;
  private wasGrounded = true;
  private squashY = 1;
  private readonly particleGeo = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  private readonly particleMats = new Map<string, THREE.MeshStandardMaterial>();

  constructor(initialLoadout: MinifigLoadout) {
    this.camera.position.set(4, 5.2, 16.5);
    this.camera.lookAt(4, 2.2, 0);

    const hemi = new THREE.HemisphereLight('#ffffff', '#64748b', 1.15);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fff7ed', 1.35);
    sun.position.set(12, 22, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 65;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -10;
    this.scene.add(sun);

    this.scene.add(this.worldGroup);
    this.scene.add(this.fxGroup);

    // Wide parallax backdrop plane + subtle atmospheric scrim sized dynamically to always fill 100% of the viewport
    this.bgBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: '#ffffff', depthWrite: false, depthTest: false, fog: false }),
    );
    this.bgBackdrop.renderOrder = -1000;
    this.bgBackdrop.frustumCulled = false;
    this.bgBackdrop.visible = false;
    this.scene.add(this.bgBackdrop);

    this.bgScrim = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.1,
        depthWrite: false,
        depthTest: false,
        fog: false,
      }),
    );
    this.bgScrim.renderOrder = -999;
    this.bgScrim.frustumCulled = false;
    this.bgScrim.visible = false;
    this.scene.add(this.bgScrim);

    this.minifig = createMinifig(initialLoadout);
    // Face +X (right along the side-scroll track)
    this.minifig.group.rotation.y = Math.PI / 2;
    this.scene.add(this.minifig.group);

    this.auraMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 18, 14),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    this.auraMesh.visible = false;
    this.scene.add(this.auraMesh);
  }

  setLoadout(loadout: MinifigLoadout): void {
    this.minifig.setLoadout(loadout);
  }

  loadStretch(stretch: RunnerStretch): void {
    this.currentStretch = stretch;
    this.platformMeshes.clear();
    this.platformZ.clear();
    this.studMeshes.clear();
    this.powerUpMeshes.clear();
    for (const lm of this.laserMeshes.values()) this.fxGroup.remove(lm);
    this.laserMeshes.clear();
    this.slimeMeshes.clear();
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }

    const theme = WORLD_THEMES[stretch.world];
    const isFullCave = Boolean(stretch.isFullCave);

    if (isFullCave) {
      // 100% subterranean cavern atmosphere: deep crystal-blue rock backdrop instead of outdoor sky
      this.scene.background = createSkyTexture('#071324', '#132a47');
      this.scene.fog = new THREE.Fog('#0b1a30', 36, 98);
      this.bgBackdrop.visible = false;
      this.bgScrim.visible = false;
    } else {
      this.scene.background = createSkyTexture(theme.skyTop, theme.skyBottom);
      this.scene.fog = new THREE.Fog(theme.fogColor, 34, 95);

      // Load world-specific Nano Banana panoramic backdrop with gentle haze scrim
      (this.bgScrim.material as THREE.MeshBasicMaterial).color.set(theme.fogColor);
      const applyBgTex = (tex: THREE.Texture): void => {
        if (this.currentStretch?.world !== stretch.world || this.currentStretch?.isFullCave) return;
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.MirroredRepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.repeat.set(1, 1);
        const mat = this.bgBackdrop.material as THREE.MeshBasicMaterial;
        mat.map = tex;
        mat.needsUpdate = true;
        this.activeBgTex = tex;
        this.bgBackdrop.visible = true;
        this.bgScrim.visible = true;
      };

      const cachedBg = this.bgTextureCache.get(stretch.world);
      if (cachedBg) {
        applyBgTex(cachedBg);
      } else {
        this.bgBackdrop.visible = false;
        this.bgScrim.visible = false;
        this.bgTextureLoader.load(
          `./images/backgrounds/world-${stretch.world}.jpg`,
          (loaded) => {
            this.bgTextureCache.set(stretch.world, loaded);
            applyBgTex(loaded);
          },
          undefined,
          () => {
            // Keep clean sky gradient fallback if image not present
          },
        );
      }
    }

    // Intro pipe (after exiting a puzzle room!)
    if (stretch.hasIntroPipe) {
      const introPipe = createBrickPipe('#facc15', 1.6, true);
      introPipe.position.set(-1.6, 0, 0.25);
      this.worldGroup.add(introPipe);
    }

    // Grounded crystalline cavern backdrops (deep enough to extend well past portrait/landscape screen edges)
    const groundFloorY = -22;
    const caveCeilingTopY = 26;
    const caveTex = getCaveBackdropTexture();
    if (isFullCave) {
      const spanMinX = -12;
      const spanMaxX = stretch.endX + 24;
      const fullW = spanMaxX - spanMinX;
      const fullH = caveCeilingTopY - groundFloorY;
      const tex = caveTex.clone();
      tex.needsUpdate = true;
      tex.repeat.set(Math.max(1, fullW / 6), Math.max(1, fullH / 6));
      const fullBack = new THREE.Mesh(
        new THREE.PlaneGeometry(fullW, fullH),
        new THREE.MeshBasicMaterial({ map: tex }),
      );
      fullBack.position.set((spanMinX + spanMaxX) / 2, (groundFloorY + caveCeilingTopY) / 2, -2.15);
      fullBack.renderOrder = -20;
      this.worldGroup.add(fullBack);
    } else if (stretch.caveZones) {
      for (const cz of stretch.caveZones) {
        const caveTop = cz.y + cz.h;
        const fullH = Math.max(cz.h, caveTop - groundFloorY);
        const tex = caveTex.clone();
        tex.needsUpdate = true;
        tex.repeat.set(Math.max(1, cz.w / 5), Math.max(1, fullH / 5));
        const back = new THREE.Mesh(
          new THREE.PlaneGeometry(cz.w + 0.4, fullH),
          new THREE.MeshBasicMaterial({ map: tex }),
        );
        back.position.set(cz.x + cz.w / 2, caveTop - fullH / 2, -2.05);
        back.renderOrder = -15;
        this.worldGroup.add(back);
      }
    }

    // 2D-plane grounded LEGO platforms:
    // - Upper tiers sit recessed behind main terrain (tallest furthest back so pyramids mesh naturally!)
    // - Solid & pipe-base platforms extend cleanly down to y=-8 as grounded hills/cliffs
    // - Overhead cave ceilings extend upward to y=+18
    // - Floating pieces (spring, moving, crumble) stay compact so they read as suspended blocks
    const upperSorted = stretch.platforms
      .filter((p) => p.tier === 'upper')
      .sort((a, b) => b.y - a.y);
    const upperRank = new Map<string, number>();
    upperSorted.forEach((p, idx) => upperRank.set(p.id, idx));

    let mainIdx = 0;
    let wallIdx = 0;
    let ceilIdx = 0;
    for (const p of stretch.platforms) {
      const isUpperTier = p.tier === 'upper';
      const isCeiling = p.tier === 'ceiling';
      const isWall = p.kind === 'wall';
      const isGrounded = !isCeiling && (p.kind === 'solid' || p.kind === 'pipe-base');
      const visualHeight = isCeiling
        ? Math.max(p.h, caveCeilingTopY - p.y)
        : isGrounded
          ? Math.max(p.h, p.y + p.h - groundFloorY)
          : p.h;
      const visualKind = (isFullCave && p.kind === 'solid') || isCeiling ? 'wall' : p.kind;
      const anchorMode = isCeiling ? 'up' : 'down';

      let zLayer: number;
      let order: number;
      if (isCeiling) {
        zLayer = -0.15 + (ceilIdx % 6) * 0.04;
        order = 150 + ceilIdx * 4;
        ceilIdx++;
      } else if (isUpperTier) {
        const rank = upperRank.get(p.id) ?? 0;
        zLayer = -1.65 + (rank % 12) * 0.05;
        order = 10 + rank * 4;
      } else if (isWall) {
        zLayer = 0.12 + (wallIdx % 6) * 0.05;
        order = 180 + wallIdx * 4;
        wallIdx++;
      } else {
        zLayer = -0.65 + (mainIdx % 14) * 0.05;
        order = 80 + mainIdx * 4;
        mainIdx++;
      }

      const block = createLayeredPlatform2D(
        p.w,
        p.h,
        stretch.world,
        visualKind,
        isUpperTier,
        order,
        visualHeight,
        anchorMode,
      );
      if (p.kind === 'spring') {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(p.w * 0.72, 0.24, 0.45),
          getPlasticMaterial('#ef4444', 0.28, 0.04, '#f97316', 0.16),
        );
        pad.position.set(0, p.h / 2 + 0.22, 0.18);
        pad.renderOrder = order + 4;
        block.add(pad);
        const coilMat = getPlasticMaterial('#cbd5e1', 0.24, 0.65);
        for (const cx of [-p.w * 0.22, p.w * 0.22]) {
          const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.22, 12), coilMat);
          coil.position.set(cx, p.h / 2 + 0.08, 0.18);
          coil.renderOrder = order + 4;
          block.add(coil);
        }
      } else if (p.kind === 'wall') {
        // Subtle glowing cyan chevron signifiers along the front face of the climbable cave wall
        const chevMat = getPlasticMaterial('#38bdf8', 0.25, 0.1, '#0ea5e9', 0.45);
        const steps = Math.max(2, Math.floor(p.h / 2.2));
        for (let i = 0; i < steps; i++) {
          const cy = -p.h / 2 + 1.1 + i * ((p.h - 2.2) / Math.max(1, steps - 1));
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.46, 4), chevMat);
          cone.position.set(0, cy, 0.14);
          cone.renderOrder = order + 4;
          block.add(cone);
        }
      }
      block.position.set(p.x + p.w / 2, p.y + p.h / 2, zLayer);
      this.worldGroup.add(block);
      this.platformMeshes.set(p.id, block);
      this.platformZ.set(p.id, zLayer);
    }

    // Engraved golden coins (1) & rare glowing blue coins (10) on the foreground plane
    for (const stud of stretch.studs) {
      const coin = stud.kind === 'blue' ? createBlueCoin() : createEngravedCoin();
      coin.position.set(stud.x, stud.y, 0.48);
      this.worldGroup.add(coin);
      this.studMeshes.set(stud.id, coin);
    }

    // Glowing random power-up pickups (invincibility star, laser blaster, infinite-jump wing gem)
    for (const pu of stretch.powerUps ?? []) {
      const pg = new THREE.Group();
      const haloColor =
        pu.kind === 'invincibility' ? '#fde047' : pu.kind === 'lasers' ? '#f87171' : '#38bdf8';
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.68, 0.08, 10, 24),
        new THREE.MeshBasicMaterial({ color: haloColor, transparent: true, opacity: 0.78 }),
      );
      halo.name = 'pu-halo';
      pg.add(halo);

      if (pu.kind === 'invincibility') {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.46),
          getPlasticMaterial('#facc15', 0.14, 0.6, '#f59e0b', 0.75),
        );
        pg.add(star);
      } else if (pu.kind === 'lasers') {
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.66, 0.34, 0.32),
          getPlasticMaterial('#ef4444', 0.18, 0.3, '#dc2626', 0.5),
        );
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.34, 10),
          getPlasticMaterial('#fef08a', 0.12, 0.5, '#facc15', 0.8),
        );
        barrel.rotation.z = Math.PI / 2;
        barrel.position.x = 0.44;
        pg.add(body, barrel);
      } else {
        const wingL = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.2, 0.14),
          getPlasticMaterial('#38bdf8', 0.14, 0.2, '#0ea5e9', 0.7),
        );
        wingL.position.set(-0.26, 0.08, 0);
        wingL.rotation.z = 0.42;
        const wingR = wingL.clone();
        wingR.position.x = 0.26;
        wingR.rotation.z = -0.42;
        const core = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.28),
          getPlasticMaterial('#e0f2fe', 0.1, 0.15, '#38bdf8', 0.8),
        );
        pg.add(wingL, wingR, core);
      }

      pg.position.set(pu.x, pu.y, 0.56);
      this.worldGroup.add(pg);
      this.powerUpMeshes.set(pu.id, pg);
    }

    // Distinct LEGO enemy types:
    // - small: cute compact brick critter (run into it to somersault vault over!)
    // - big: chunky crimson/slate brute with angry brows & horns (hurts on side!)
    // - flying: vivid winged brick bot with flapping wings (bobbing mid-air!)
    const smallMat = getPlasticMaterial(theme.slimeColor, 0.2, 0.05);
    const bigMat = getPlasticMaterial('#dc2626', 0.22, 0.08, '#991b1b', 0.14);
    const bigTrimMat = getPlasticMaterial('#1e293b', 0.35, 0.25);
    const flyMat = getPlasticMaterial('#6366f1', 0.2, 0.12, '#4338ca', 0.18);
    const wingMat = getPlasticMaterial('#f8fafc', 0.18, 0.02, '#bae6fd', 0.25);
    const eyeMat = getPlasticMaterial('#ffffff', 0.2, 0);
    const pupilMat = getPlasticMaterial('#0f172a', 0.2, 0);

    for (const sl of stretch.slimes) {
      const kind = sl.kind ?? 'small';
      const sg = new THREE.Group();
      if (kind === 'big') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.96, 0.98), bigMat);
        body.position.y = 0.48;
        body.castShadow = true;
        const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), bigTrimMat);
        hornL.position.set(-0.34, 1.08, 0);
        const hornR = hornL.clone();
        hornR.position.x = 0.34;
        const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.09), eyeMat);
        eyeL.position.set(-0.24, 0.58, 0.5);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.24;
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.1), pupilMat);
        pL.position.set(-0.26, 0.55, 0.52);
        const pR = pL.clone();
        pR.position.x = 0.22;
        const browL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.1), bigTrimMat);
        browL.position.set(-0.24, 0.72, 0.52);
        browL.rotation.z = -0.28;
        const browR = browL.clone();
        browR.position.x = 0.24;
        browR.rotation.z = 0.28;
        sg.add(body, hornL, hornR, eyeL, eyeR, pL, pR, browL, browR);
      } else if (kind === 'flying') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.58, 0.72), flyMat);
        body.position.y = 0.32;
        const crest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.42), getPlasticMaterial('#facc15', 0.2, 0.1));
        crest.position.y = 0.68;
        const wingGeo = new THREE.BoxGeometry(0.54, 0.16, 0.32);
        const wingL = new THREE.Mesh(wingGeo, wingMat);
        wingL.position.set(-0.56, 0.42, 0);
        wingL.name = 'wing-l';
        const wingR = new THREE.Mesh(wingGeo, wingMat);
        wingR.position.set(0.56, 0.42, 0);
        wingR.name = 'wing-r';
        const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.08), eyeMat);
        eyeL.position.set(-0.18, 0.36, 0.37);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.18;
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.09), pupilMat);
        pL.position.set(-0.2, 0.34, 0.39);
        const pR = pL.clone();
        pR.position.x = 0.16;
        sg.add(body, crest, wingL, wingR, eyeL, eyeR, pL, pR);
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.76), smallMat);
        body.position.y = 0.27;
        body.castShadow = true;
        const knob = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.48), smallMat);
        knob.position.y = 0.61;
        const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.08), eyeMat);
        eyeL.position.set(-0.18, 0.34, 0.39);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.18;
        const pL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.09), pupilMat);
        pL.position.set(-0.2, 0.32, 0.4);
        const pR = pL.clone();
        pR.position.x = 0.16;
        sg.add(body, knob, eyeL, eyeR, pL, pR);
      }
      sg.position.set(sl.x, sl.y, 0.42);
      this.worldGroup.add(sg);
      this.slimeMeshes.set(sl.id, sg);
    }

    // End pipe (Mario-style!) or Checkered Finish Flag
    if (stretch.endType === 'pipe') {
      this.endProp = createBrickPipe(theme.pipeColor, 1.9, false);
      this.endProp.position.set(stretch.endX, stretch.endY, 0.25);
      // Floating glowing chevron marker above the pipe
      const arrow = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 0.75, 4),
        getPlasticMaterial('#facc15', 0.2, 0.35, '#f59e0b', 0.35),
      );
      arrow.rotation.x = Math.PI;
      arrow.position.y = 3.5;
      arrow.name = 'pipe-arrow';
      this.endProp.add(arrow);
    } else {
      this.endProp = createCheckeredFlag(4.2);
      this.endProp.position.set(stretch.endX, stretch.endY, 0.25);
    }
    this.worldGroup.add(this.endProp);
  }

  shake(intensity = 0.25, duration = 0.22): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  /** Juicy stomp effect: expanding shockwave ring + floating +5 coin badge + brick burst + camera shake. */
  stompEffect(x: number, y: number, color: string): void {
    this.burst(x, y, color, 14);
    this.burst(x, y + 0.2, '#facc15', 8);
    this.shake(0.28, 0.22);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.48, 28),
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      }),
    );
    ring.position.set(x, y - 0.15, 0.4);
    this.fxGroup.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0, maxLife: 0.42 });

    const spriteMat = new THREE.SpriteMaterial({
      map: getPlusFiveTexture(),
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(x, y + 0.7, 0.8);
    sprite.scale.set(1.25, 0.75, 1);
    this.fxGroup.add(sprite);
    this.badges.push({ sprite, life: 0, maxLife: 0.78 });
  }

  /** Juicy rare blue coin effect: cyan sparkle burst + shockwave ring + floating +10 badge. */
  blueCoinEffect(x: number, y: number): void {
    this.burst(x, y, '#38bdf8', 12);
    this.burst(x, y + 0.15, '#e0f2fe', 6);
    this.shake(0.18, 0.16);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.54, 28),
      new THREE.MeshBasicMaterial({
        color: '#7dd3fc',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      }),
    );
    ring.position.set(x, y, 0.55);
    this.fxGroup.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0, maxLife: 0.45 });

    const spriteMat = new THREE.SpriteMaterial({
      map: getPlusTenTexture(),
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(x, y + 0.65, 0.9);
    sprite.scale.set(1.45, 0.82, 1);
    this.fxGroup.add(sprite);
    this.badges.push({ sprite, life: 0, maxLife: 0.88 });
  }

  private spawnRing(x: number, y: number, z: number, color: string, innerR = 0.25, outerR = 0.48, maxLife = 0.42): void {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(innerR, outerR, 28),
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    ring.position.set(x, y, z);
    ring.rotation.x = -Math.PI * 0.35;
    this.fxGroup.add(ring);
    this.shockwaves.push({ mesh: ring, life: 0, maxLife });
  }

  doubleJumpEffect(x: number, y: number): void {
    this.burst(x, y + 0.08, '#bae6fd', 7);
    this.spawnRing(x, y + 0.08, 0.56, '#e0f2fe', 0.18, 0.36, 0.34);
    this.squashY = 1.2;
  }

  springEffect(x: number, y: number): void {
    this.burst(x, y + 0.12, '#fde047', 10);
    this.spawnRing(x, y + 0.1, 0.56, '#facc15', 0.22, 0.45, 0.4);
    this.shake(0.16, 0.15);
    this.squashY = 1.26;
  }

  burst(x: number, y: number, color: string, count = 10): void {
    let mat = this.particleMats.get(color);
    if (!mat) {
      mat = getPlasticMaterial(color, 0.22, 0.15, color, 0.2);
      this.particleMats.set(color, mat);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, 0.6);
      this.fxGroup.add(m);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const speed = 2.5 + Math.random() * 4.5;
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 2.8,
        vz: (Math.random() - 0.5) * 2.5,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.25,
      });
    }
  }

  sync(state: RunnerState, dt: number, pipeDiveProgress = 0, followCamera = true): void {
    this.time += dt;
    if (!this.currentStretch) return;

    // Platform transforms & crumble shake (preserving foreground/recessed Z layers!)
    for (const p of this.currentStretch.platforms) {
      const ap = state.platforms[p.id];
      const obj = this.platformMeshes.get(p.id);
      if (!obj || !ap) continue;
      const shake = ap.crumbleState === 'shaking' ? Math.sin(this.time * 55) * 0.12 : 0;
      const zLayer = this.platformZ.get(p.id) ?? 0;
      obj.position.set(ap.x + p.w / 2 + shake, ap.y + p.h / 2, zLayer);
    }

    // Coin spin, gentle bob & glowing blue halo pulse
    for (const stud of this.currentStretch.studs) {
      const mesh = this.studMeshes.get(stud.id);
      if (!mesh) continue;
      if (state.collectedStudIds.has(stud.id)) {
        mesh.visible = false;
      } else {
        mesh.visible = true;
        mesh.rotation.y = this.time * (stud.kind === 'blue' ? 3.2 : 2.6) + stud.x * 0.4;
        mesh.position.y = stud.y + Math.sin(this.time * 3.5 + stud.x) * 0.12;
        if (stud.kind === 'blue') {
          const halo = mesh.getObjectByName('blue-halo');
          if (halo) {
            const pulse = 0.94 + Math.sin(this.time * 6 + stud.x) * 0.14;
            halo.scale.set(pulse, pulse, 1);
          }
        }
      }
    }

    // Power-up spin, bob & halo pulse
    for (const pu of this.currentStretch.powerUps ?? []) {
      const pg = this.powerUpMeshes.get(pu.id);
      if (!pg) continue;
      if (state.collectedPowerUpIds.has(pu.id)) {
        pg.visible = false;
      } else {
        pg.visible = true;
        pg.rotation.y = this.time * 2.4 + pu.x * 0.5;
        pg.position.y = pu.y + Math.sin(this.time * 3.8 + pu.x) * 0.2;
        const halo = pg.getObjectByName('pu-halo');
        if (halo) {
          const hs = 0.94 + Math.sin(this.time * 6.5) * 0.12;
          halo.scale.set(hs, hs, 1);
        }
      }
    }

    // Active laser bolts flying forward/backward
    const activeIds = new Set<number>();
    for (const l of state.lasers) {
      activeIds.add(l.id);
      let lm = this.laserMeshes.get(l.id);
      if (!lm) {
        lm = new THREE.Mesh(this.laserGeo, this.laserMat);
        lm.rotation.z = Math.PI / 2;
        this.fxGroup.add(lm);
        this.laserMeshes.set(l.id, lm);
      }
      lm.position.set(l.x, l.y, 0.58);
    }
    for (const [id, lm] of this.laserMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(lm);
        this.laserMeshes.delete(id);
      }
    }

    // Glowing golden shield aura around the minifig during invincibility power-up
    if (state.invinciblePowerTimer > 0) {
      this.auraMesh.visible = true;
      this.auraMesh.position.set(state.x, state.y + state.h * 0.5, 0.55);
      const pulse = 1.0 + Math.sin(this.time * 14) * 0.1;
      this.auraMesh.scale.setScalar(pulse);
    } else {
      this.auraMesh.visible = false;
    }

    // Enemies patrol / flap wings / squish
    for (const s of state.slimes) {
      const mesh = this.slimeMeshes.get(s.id);
      if (!mesh) continue;
      mesh.position.set(s.x, s.y, 0.42);
      if (s.squished) {
        mesh.scale.set(1.35, 0.2, 1.35);
        mesh.visible = s.squishTimer < 0.35;
      } else {
        mesh.scale.set(1, 1 + Math.sin(this.time * 8 + s.x) * 0.08, 1);
        const wingL = mesh.getObjectByName('wing-l');
        const wingR = mesh.getObjectByName('wing-r');
        if (wingL && wingR) {
          const flap = Math.sin(this.time * 18 + s.x) * 0.55;
          wingL.rotation.z = flap;
          wingR.rotation.z = -flap;
        }
        mesh.visible = true;
      }
    }

    // Bob pipe arrow
    const arrow = this.endProp?.getObjectByName('pipe-arrow');
    if (arrow) {
      arrow.position.y = 3.55 + Math.sin(this.time * 4.5) * 0.35;
      arrow.rotation.y = this.time * 2;
    }

    // Minifig position, vault somersault flip, & pose (clearly in front of recessed 2D upper-tier platforms!)
    if (pipeDiveProgress > 0 && this.currentStretch.endType === 'pipe') {
      const diveY = this.currentStretch.endY + 2.4 - pipeDiveProgress * 2.6;
      this.minifig.group.position.set(this.currentStretch.endX, diveY, 0.25);
      this.minifig.group.rotation.y = Math.PI * 0.2;
      this.minifig.group.rotation.z = 0;
      this.minifig.setPose('pipe-in');
    } else {
      this.minifig.group.position.set(state.x, state.y, 0.56);
      const isWallSliding = state.wallSlideDir !== 0 && !state.grounded;
      this.minifig.group.rotation.y =
        state.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
      if (state.respawnFreezeTimer > 0) {
        this.minifig.group.rotation.z = 0;
      } else if (state.vaultTimer > 0) {
        const progress = 1 - state.vaultTimer / 0.42;
        this.minifig.group.rotation.z = -state.facing * progress * Math.PI * 2;
      } else {
        this.minifig.group.rotation.z = 0;
      }

      // Soft landing dust puff + playful squash-stretch on touchdown
      if (!this.wasGrounded && state.grounded && state.respawnFreezeTimer <= 0) {
        this.burst(state.x, state.y + 0.08, '#f1f5f9', 4);
        this.squashY = 0.84;
      }
      this.wasGrounded = state.grounded;

      // Ease squash-and-stretch smoothly back to 1.0
      this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);
      const invXZ = 1 / Math.sqrt(Math.max(0.5, this.squashY));
      this.minifig.group.scale.set(invXZ, this.squashY, invXZ);
      this.minifig.setPose(
        state.respawnFreezeTimer > 0
          ? 'idle'
          : isWallSliding
            ? 'wall-slide'
            : state.grounded
              ? 'run'
              : 'jump',
      );
      if (isWallSliding) {
        this.wallSlidePuffTimer -= dt;
        if (this.wallSlidePuffTimer <= 0) {
          this.wallSlidePuffTimer = 0.085;
          this.burst(state.x + state.wallSlideDir * 0.34, state.y + 0.9, '#e2e8f0', 2);
        }
      } else {
        this.wallSlidePuffTimer = 0;
      }
    }
    this.minifig.group.visible =
      state.respawnFreezeTimer > 0 ||
      state.invulnTimer <= 0 ||
      Math.floor(state.invulnTimer * 16) % 2 === 0;
    this.minifig.update(dt);

    // Smooth look-ahead side-view 2.5D camera: zoomed out so more world is visible,
    // and smoothly centers + tracks higher during vertical cave wall-jump climbs.
    if (followCamera) {
      const portrait = this.camera.aspect < 0.85;
      const inVerticalClimb = state.wallSlideDir !== 0 || state.y > 4.2;
      const targetCamZ = portrait ? (inVerticalClimb ? 31.5 : 29.0) : inVerticalClimb ? 24.5 : 22.0;
      const lookAhead = inVerticalClimb ? (portrait ? 1.5 : 1.8) : portrait ? 4.2 : 5.2;
      const targetCamX = state.x + lookAhead;
      const lookOffset = portrait ? 5.0 : 3.2;
      const verticalGain = inVerticalClimb ? 0.72 : 0.45;
      const targetLookY = lookOffset + Math.max(0, state.y - 1.0) * verticalGain;
      const targetCamY = targetLookY + 1.4;
      this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 6);
      this.camera.position.y += (targetCamY - this.camera.position.y) * Math.min(1, dt * 4);
      this.camera.position.z += (targetCamZ - this.camera.position.z) * Math.min(1, dt * 4);
      let sx = 0;
      let sy = 0;
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - dt);
        const mag = this.shakeIntensity * (this.shakeTimer / 0.22);
        sx = (Math.random() - 0.5) * mag;
        sy = (Math.random() - 0.5) * mag;
      }
      this.camera.lookAt(
        this.camera.position.x + (portrait ? 1.4 : 0.8) + sx,
        this.camera.position.y - 1.4 + sy,
        0,
      );
    }

    // Place parallax backdrop perpendicular to camera filling 100% of viewport (cover mode, zero gap under/above!)
    const bgDist = 60;
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    const frustumH = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * bgDist;
    const frustumW = frustumH * this.camera.aspect;
    const imgAspect = 16 / 9;
    let planeW = frustumW * 1.04;
    let planeH = frustumH * 1.04;
    if (planeW / planeH < imgAspect) {
      planeW = planeH * imgAspect;
    } else {
      planeH = planeW / imgAspect;
    }

    this.bgBackdrop.position.copy(this.camera.position).addScaledVector(camDir, bgDist);
    this.bgBackdrop.quaternion.copy(this.camera.quaternion);
    this.bgBackdrop.scale.set(planeW, planeH, 1);

    this.bgScrim.position.copy(this.camera.position).addScaledVector(camDir, bgDist - 0.5);
    this.bgScrim.quaternion.copy(this.camera.quaternion);
    this.bgScrim.scale.set(planeW * 1.05, planeH * 1.05, 1);

    if (this.activeBgTex) {
      this.activeBgTex.offset.x = this.camera.position.x * 0.0055;
    }

    // Update stomp shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.maxLife) {
        this.fxGroup.remove(sw.mesh);
        (sw.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const k = sw.life / sw.maxLife;
      const scale = 0.7 + k * 3.2;
      sw.mesh.scale.set(scale, scale, 1);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
    }

    // Update floating +5 badges
    for (let i = this.badges.length - 1; i >= 0; i--) {
      const b = this.badges[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.fxGroup.remove(b.sprite);
        this.badges.splice(i, 1);
        continue;
      }
      const k = b.life / b.maxLife;
      b.sprite.position.y += 2.2 * dt * (1 - k * 0.45);
      (b.sprite.material as THREE.SpriteMaterial).opacity = k < 0.7 ? 1 : (1 - k) / 0.3;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.fxGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 14 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.rotation.x += 5 * dt;
      pt.mesh.rotation.y += 4 * dt;
      const scale = 1 - pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(scale);
    }
  }
}
