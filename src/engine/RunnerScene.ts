import * as THREE from 'three';
import { WORLD_THEMES } from '../core/curriculum';
import type { MinifigLoadout, RunnerState, RunnerStretch } from '../core/types';
import {
  createBrickPipe,
  createCheckeredFlag,
  createEngravedCoin,
  createLayeredPlatform2D,
  createSkyTexture,
  getPlasticMaterial,
  getPlusFiveTexture,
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
  private readonly slimeMeshes = new Map<string, THREE.Group>();
  private readonly particles: Particle[] = [];
  private readonly shockwaves: Shockwave[] = [];
  private readonly badges: FloatingBadge[] = [];
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private endProp: THREE.Group | null = null;
  private currentStretch: RunnerStretch | null = null;
  private time = 0;
  private wallSlidePuffTimer = 0;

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
  }

  setLoadout(loadout: MinifigLoadout): void {
    this.minifig.setLoadout(loadout);
  }

  loadStretch(stretch: RunnerStretch): void {
    this.currentStretch = stretch;
    this.platformMeshes.clear();
    this.platformZ.clear();
    this.studMeshes.clear();
    this.slimeMeshes.clear();
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }

    const theme = WORLD_THEMES[stretch.world];
    this.scene.background = createSkyTexture(theme.skyTop, theme.skyBottom);
    this.scene.fog = new THREE.Fog(theme.fogColor, 34, 95);

    // Load world-specific Nano Banana panoramic backdrop with gentle haze scrim
    (this.bgScrim.material as THREE.MeshBasicMaterial).color.set(theme.fogColor);
    const applyBgTex = (tex: THREE.Texture): void => {
      if (this.currentStretch?.world !== stretch.world) return;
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

    // Intro pipe (after exiting a puzzle room!)
    if (stretch.hasIntroPipe) {
      const introPipe = createBrickPipe('#facc15', 1.6, true);
      introPipe.position.set(-1.6, 0, 0);
      this.worldGroup.add(introPipe);
    }

    // Cave backdrops behind vertical wall-jump chimneys
    if (stretch.caveZones) {
      const caveMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
      const rimMat = getPlasticMaterial('#334155', 0.65, 0.08);
      for (const cz of stretch.caveZones) {
        const back = new THREE.Mesh(new THREE.BoxGeometry(cz.w, cz.h, 0.4), caveMat);
        back.position.set(cz.x + cz.w / 2, cz.y + cz.h / 2, -2.1);
        back.renderOrder = -15;
        this.worldGroup.add(back);

        // Subtle stone frame rails along the back of the chimney
        const rail = new THREE.Mesh(new THREE.BoxGeometry(cz.w + 0.5, 0.35, 0.5), rimMat);
        rail.position.set(cz.x + cz.w / 2, cz.y + cz.h + 0.1, -2.0);
        rail.renderOrder = -14;
        this.worldGroup.add(rail);
      }
    }

    // World-themed decorative 2D LEGO scenic silhouettes far behind the playfield (zero z-fighting!)
    const maxMainX = Math.max(...stretch.platforms.map((p) => p.x + p.w), 40);
    const propGroup = new THREE.Group();
    const buildPropColor = (hex: string) =>
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.58, depthWrite: false });
    const propZ = -2.6;
    for (let px = 4; px < maxMainX - 2; px += 11 + ((Math.round(px) * 7) % 5)) {
      const hScale = 0.8 + ((Math.round(px) * 13) % 5) * 0.14;
      if (stretch.world === 1 || stretch.world === 3) {
        // Stylized LEGO pixel-stepped tree
        const trunk = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 3.6 * hScale), buildPropColor('#78350f'));
        trunk.position.set(px, 1.8 * hScale - 0.8, propZ);
        const leaf1 = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2 * hScale, 1.4),
          buildPropColor(stretch.world === 1 ? '#16a34a' : '#14532d'),
        );
        leaf1.position.set(px, 3.6 * hScale - 0.8, propZ + 0.02);
        const leaf2 = new THREE.Mesh(
          new THREE.PlaneGeometry(2.0 * hScale, 1.1),
          buildPropColor(stretch.world === 1 ? '#22c55e' : '#15803d'),
        );
        leaf2.position.set(px, 4.7 * hScale - 0.8, propZ + 0.04);
        propGroup.add(trunk, leaf1, leaf2);
      } else if (stretch.world === 2) {
        // Beach boardwalk pillar / umbrella silhouette
        const pole = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 4.2 * hScale), buildPropColor('#b45309'));
        pole.position.set(px, 2.0 * hScale - 0.6, propZ);
        const top = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), buildPropColor('#f43f5e'));
        top.position.set(px, 4.2 * hScale - 0.6, propZ + 0.02);
        propGroup.add(pole, top);
      } else if (stretch.world === 4) {
        // Fluffy layered cloud brick banks floating in the sky
        const c1 = new THREE.Mesh(new THREE.PlaneGeometry(4.4 * hScale, 1.1), buildPropColor('#ffffff'));
        c1.position.set(px, 3.2 + (px % 4) * 0.6, propZ);
        const c2 = new THREE.Mesh(new THREE.PlaneGeometry(2.4 * hScale, 0.9), buildPropColor('#e0f2fe'));
        c2.position.set(px, 4.1 + (px % 4) * 0.6, propZ + 0.02);
        propGroup.add(c1, c2);
      } else if (stretch.world === 5) {
        // Volcanic basalt spire / ember vent
        const spire = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 5.2 * hScale), buildPropColor('#292524'));
        spire.position.set(px, 2.1 * hScale - 1.4, propZ);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.45), buildPropColor('#f97316'));
        glow.position.set(px, 4.8 * hScale - 1.4, propZ + 0.02);
        propGroup.add(spire, glow);
      } else {
        // Royal castle crenellated battlement tower
        const tower = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 5.8 * hScale), buildPropColor('#475569'));
        tower.position.set(px, 2.4 * hScale - 1.2, propZ);
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), buildPropColor('#7c3aed'));
        banner.position.set(px, 5.9 * hScale - 1.2, propZ + 0.02);
        propGroup.add(tower, banner);
      }
    }
    this.worldGroup.add(propGroup);

    // 2D-plane LEGO brick platforms with unique Z stride & renderOrder so zero planes ever z-fight!
    let upperIdx = 0;
    let mainIdx = 0;
    let wallIdx = 0;
    for (const p of stretch.platforms) {
      const isUpperTier = p.tier === 'upper';
      const isWall = p.kind === 'wall';
      let zLayer: number;
      let order: number;
      if (isUpperTier) {
        zLayer = -1.45 + (upperIdx % 10) * 0.05;
        order = 10 + upperIdx * 4;
        upperIdx++;
      } else if (isWall) {
        zLayer = 0.1 + (wallIdx % 6) * 0.05;
        order = 180 + wallIdx * 4;
        wallIdx++;
      } else {
        zLayer = -0.65 + (mainIdx % 14) * 0.05;
        order = 80 + mainIdx * 4;
        mainIdx++;
      }

      const block = createLayeredPlatform2D(p.w, p.h, stretch.world, p.kind, isUpperTier, order);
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
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 4), chevMat);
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

    // Engraved rotating golden coins cleanly on the foreground plane
    for (const stud of stretch.studs) {
      const coin = createEngravedCoin();
      coin.position.set(stud.x, stud.y, 0.48);
      this.worldGroup.add(coin);
      this.studMeshes.set(stud.id, coin);
    }

    // Cute patrolling brick slimes on the foreground plane
    const slimeMat = getPlasticMaterial(theme.slimeColor, 0.2, 0.05);
    const eyeMat = getPlasticMaterial('#ffffff', 0.2, 0);
    const pupilMat = getPlasticMaterial('#0f172a', 0.2, 0);
    for (const sl of stretch.slimes) {
      const sg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.62, 0.84), slimeMat);
      body.position.y = 0.31;
      body.castShadow = true;
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.2, 0.54), slimeMat);
      knob.position.y = 0.7;
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.08), eyeMat);
      eyeL.position.set(-0.2, 0.38, 0.43);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.2;
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.09), pupilMat);
      pL.position.set(-0.22, 0.36, 0.44);
      const pR = pL.clone();
      pR.position.x = 0.18;
      sg.add(body, knob, eyeL, eyeR, pL, pR);
      sg.position.set(sl.x, sl.y, 0.42);
      this.worldGroup.add(sg);
      this.slimeMeshes.set(sl.id, sg);
    }

    // End pipe (Mario-style!) or Checkered Finish Flag
    if (stretch.endType === 'pipe') {
      this.endProp = createBrickPipe(theme.pipeColor, 1.9, false);
      this.endProp.position.set(stretch.endX, stretch.endY, 0);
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
      this.endProp.position.set(stretch.endX, stretch.endY, 0);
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

  burst(x: number, y: number, color: string, count = 10): void {
    const mat = getPlasticMaterial(color, 0.22, 0.15, color, 0.2);
    const geo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, 0.2);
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

    // Coin spin & gentle bob
    for (const stud of this.currentStretch.studs) {
      const mesh = this.studMeshes.get(stud.id);
      if (!mesh) continue;
      if (state.collectedStudIds.has(stud.id)) {
        mesh.visible = false;
      } else {
        mesh.visible = true;
        mesh.rotation.y = this.time * 2.6 + stud.x * 0.4;
        mesh.position.y = stud.y + Math.sin(this.time * 3.5 + stud.x) * 0.12;
      }
    }

    // Slimes patrol / squish
    for (const s of state.slimes) {
      const mesh = this.slimeMeshes.get(s.id);
      if (!mesh) continue;
      mesh.position.set(s.x, s.y, 0.42);
      if (s.squished) {
        mesh.scale.set(1.35, 0.2, 1.35);
        mesh.visible = s.squishTimer < 0.35;
      } else {
        mesh.scale.set(1, 1 + Math.sin(this.time * 8 + s.x) * 0.08, 1);
        mesh.visible = true;
      }
    }

    // Bob pipe arrow
    const arrow = this.endProp?.getObjectByName('pipe-arrow');
    if (arrow) {
      arrow.position.y = 3.55 + Math.sin(this.time * 4.5) * 0.35;
      arrow.rotation.y = this.time * 2;
    }

    // Minifig position & pose (clearly in front of recessed 2D upper-tier platforms!)
    if (pipeDiveProgress > 0 && this.currentStretch.endType === 'pipe') {
      const diveY = this.currentStretch.endY + 2.4 - pipeDiveProgress * 2.6;
      this.minifig.group.position.set(this.currentStretch.endX, diveY, 0.25);
      this.minifig.group.rotation.y = Math.PI * 0.2;
      this.minifig.setPose('pipe-in');
    } else {
      this.minifig.group.position.set(state.x, state.y, 0.56);
      const isWallSliding = state.wallSlideDir !== 0 && !state.grounded;
      this.minifig.group.rotation.y =
        state.facing === 1 ? Math.PI / 2 : -Math.PI / 2;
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
