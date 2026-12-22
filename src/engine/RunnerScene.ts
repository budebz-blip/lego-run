import * as THREE from 'three';
import { WORLD_THEMES } from '../core/curriculum';
import type { MinifigLoadout, RunnerState, RunnerStretch } from '../core/types';
import {
  createBrickBlock,
  createBrickPipe,
  createCheckeredFlag,
  createSkyTexture,
  getCoinGeometry,
  getPlasticMaterial,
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

export class RunnerScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 140);
  private readonly minifig: MinifigController;
  private readonly worldGroup = new THREE.Group();
  private readonly fxGroup = new THREE.Group();
  private readonly platformMeshes = new Map<string, THREE.Object3D>();
  private readonly studMeshes = new Map<string, THREE.Mesh>();
  private readonly slimeMeshes = new Map<string, THREE.Group>();
  private readonly particles: Particle[] = [];
  private endProp: THREE.Group | null = null;
  private currentStretch: RunnerStretch | null = null;
  private time = 0;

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
    this.studMeshes.clear();
    this.slimeMeshes.clear();
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }

    const theme = WORLD_THEMES[stretch.world];
    this.scene.background = createSkyTexture(theme.skyTop, theme.skyBottom);
    this.scene.fog = new THREE.Fog(theme.fogColor, 26, 75);

    // Distant parallax brick hills & clouds
    const hillMat = getPlasticMaterial(theme.platformColors[1], 0.55, 0.02);
    for (let i = -2; i < 16; i++) {
      const h = 4 + (i % 3) * 2.4;
      const hill = new THREE.Mesh(
        new THREE.BoxGeometry(8 + (i % 2) * 3, h, 3),
        hillMat,
      );
      hill.position.set(i * 9.5, -2.5 + h / 2, -11 - (i % 3) * 3);
      this.worldGroup.add(hill);
    }

    const cloudMat = getPlasticMaterial('#ffffff', 0.45, 0);
    for (let i = 0; i < 18; i++) {
      const cloud = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.9, 1.2), cloudMat);
      const puff = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.85, 1.1), cloudMat);
      puff.position.set(0, 0.72, 0);
      cloud.add(base, puff);
      cloud.position.set(i * 9 + (i % 2) * 2, 6.2 + (i % 3) * 1.3, -9 - (i % 2) * 4);
      this.worldGroup.add(cloud);
    }

    // Intro pipe (after exiting a puzzle room!)
    if (stretch.hasIntroPipe) {
      const introPipe = createBrickPipe('#facc15', 1.6, true);
      introPipe.position.set(-1.6, 0, 0);
      this.worldGroup.add(introPipe);
    }

    // Brick platforms
    for (const p of stretch.platforms) {
      let color = theme.platformColors[p.colorIndex % theme.platformColors.length];
      if (p.kind === 'spring') color = '#facc15';
      else if (p.kind === 'crumble') color = '#b45309';
      else if (p.kind === 'moving-y' || p.kind === 'moving-x') color = '#0ea5e9';

      const block = createBrickBlock(p.w, p.h, 2.8, color, true);
      if (p.kind === 'spring') {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(p.w * 0.72, 0.28, 1.9),
          getPlasticMaterial('#ef4444', 0.2, 0.08, '#f97316', 0.2),
        );
        pad.position.y = p.h / 2 + 0.2;
        block.add(pad);
      }
      block.position.set(p.x + p.w / 2, p.y + p.h / 2, 0);
      this.worldGroup.add(block);
      this.platformMeshes.set(p.id, block);
    }

    // Golden rotating studs
    const studMat = getPlasticMaterial('#facc15', 0.16, 0.55, '#f59e0b', 0.2);
    for (const stud of stretch.studs) {
      const coin = new THREE.Mesh(getCoinGeometry(), studMat);
      coin.rotation.x = Math.PI / 2;
      coin.position.set(stud.x, stud.y, 0);
      coin.castShadow = true;
      this.worldGroup.add(coin);
      this.studMeshes.set(stud.id, coin);
    }

    // Cute patrolling brick slimes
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
      sg.position.set(sl.x, sl.y, 0);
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

    // Platform transforms & crumble shake
    for (const p of this.currentStretch.platforms) {
      const ap = state.platforms[p.id];
      const obj = this.platformMeshes.get(p.id);
      if (!obj || !ap) continue;
      const shake = ap.crumbleState === 'shaking' ? Math.sin(this.time * 55) * 0.12 : 0;
      obj.position.set(ap.x + p.w / 2 + shake, ap.y + p.h / 2, 0);
    }

    // Stud spin & hide collected
    for (const stud of this.currentStretch.studs) {
      const mesh = this.studMeshes.get(stud.id);
      if (!mesh) continue;
      if (state.collectedStudIds.has(stud.id)) {
        mesh.visible = false;
      } else {
        mesh.visible = true;
        mesh.rotation.z = this.time * 2.8;
        mesh.position.y = stud.y + Math.sin(this.time * 3.5 + stud.x) * 0.12;
      }
    }

    // Slimes patrol / squish
    for (const s of state.slimes) {
      const mesh = this.slimeMeshes.get(s.id);
      if (!mesh) continue;
      mesh.position.set(s.x, s.y, 0);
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

    // Minifig position & pose
    if (pipeDiveProgress > 0 && this.currentStretch.endType === 'pipe') {
      const diveY = this.currentStretch.endY + 2.4 - pipeDiveProgress * 2.6;
      this.minifig.group.position.set(this.currentStretch.endX, diveY, 0);
      this.minifig.group.rotation.y = Math.PI * 0.2;
      this.minifig.setPose('pipe-in');
    } else {
      this.minifig.group.position.set(state.x, state.y, 0);
      this.minifig.group.rotation.y = Math.PI / 2;
      this.minifig.setPose(state.grounded ? 'run' : 'jump');
    }
    this.minifig.group.visible =
      state.invulnTimer <= 0 || Math.floor(state.invulnTimer * 16) % 2 === 0;
    this.minifig.update(dt);

    // Smooth look-ahead side-view 2.5D camera (skipped when dev view OrbitControls owns the camera)
    if (followCamera) {
      const targetCamX = state.x + 4.4;
      const targetCamY = Math.max(3.6, state.y + 3.0);
      this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 6);
      this.camera.position.y += (targetCamY - this.camera.position.y) * Math.min(1, dt * 4);
      this.camera.lookAt(this.camera.position.x + 0.6, this.camera.position.y - 2.3, 0);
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
