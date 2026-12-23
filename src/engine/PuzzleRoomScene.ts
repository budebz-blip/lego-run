import * as THREE from 'three';
import { WORLD_THEMES } from '../core/curriculum';
import type { MinifigLoadout, WorldId } from '../core/types';
import { createBrickBlock, createBrickPipe, getPlasticMaterial } from './BrickMaterials';
import { createMinifig, type MinifigController, type MinifigPose } from './MinifigBuilder';

interface Confetti {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface TearDrop {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

export class PuzzleRoomScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60);
  private readonly roomGroup = new THREE.Group();
  private readonly fxGroup = new THREE.Group();
  private readonly minifig: MinifigController;
  private exitPipe: THREE.Group | null = null;
  private exitGlow: THREE.Mesh | null = null;
  private exitUnlocked = false;
  private reactionTimer = 0;
  private cryTimer = 0;
  private tearTimer = 0;
  private time = 0;
  private readonly confetti: Confetti[] = [];
  private readonly tearDrops: TearDrop[] = [];
  private readonly tearGeo = new THREE.SphereGeometry(0.085, 10, 8);
  private readonly tearMat = getPlasticMaterial('#38bdf8', 0.06, 0.05, '#bae6fd', 0.4);
  private readonly camLook = new THREE.Vector3(0.2, 2.0, 0);

  constructor(initialLoadout: MinifigLoadout) {
    this.camera.position.set(0.6, 2.9, 10.6);
    this.camera.lookAt(0.2, 2.0, 0);

    const hemi = new THREE.HemisphereLight('#ffffff', '#334155', 1.2);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff7ed', 1.25);
    key.position.set(4, 10, 8);
    key.castShadow = true;
    this.scene.add(key);

    this.scene.add(this.roomGroup);
    this.scene.add(this.fxGroup);

    this.minifig = createMinifig(initialLoadout);
    // Stand on the left side of the puzzle room facing slightly toward camera & board
    this.minifig.group.position.set(-4.1, 0, 0.8);
    this.minifig.group.rotation.y = 0.55;
    this.minifig.group.scale.setScalar(1.22);
    this.scene.add(this.minifig.group);
  }

  setLoadout(loadout: MinifigLoadout): void {
    this.minifig.setLoadout(loadout);
  }

  loadWorld(world: WorldId): void {
    this.exitUnlocked = false;
    this.cryTimer = 0;
    this.tearTimer = 0;
    for (const td of this.tearDrops) this.fxGroup.remove(td.mesh);
    this.tearDrops.length = 0;
    while (this.roomGroup.children.length > 0) {
      this.roomGroup.remove(this.roomGroup.children[0]);
    }
    const theme = WORLD_THEMES[world];
    this.scene.background = new THREE.Color(theme.roomWallColor);
    this.scene.fog = new THREE.Fog(theme.roomWallColor, 14, 30);

    // Glossy brick floor plate
    const floor = createBrickBlock(18, 1, 8, theme.roomFloorColor, true);
    floor.position.set(0, -0.5, 0);
    this.roomGroup.add(floor);

    // Back decorative brick wall panels (staggered)
    const wallBrickMat = getPlasticMaterial(theme.roomWallColor, 0.45, 0.04);
    const accentMat = getPlasticMaterial(theme.roomAccentColor, 0.3, 0.08, theme.roomAccentColor, 0.08);
    for (let row = 0; row < 5; row++) {
      for (let col = -4; col <= 4; col++) {
        const offset = row % 2 === 0 ? 0 : 1.0;
        const isAccent = (row === 1 || row === 3) && (col === -3 || col === 3);
        const brick = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 1.15, 0.6),
          isAccent ? accentMat : wallBrickMat,
        );
        brick.position.set(col * 2.2 + offset, 0.6 + row * 1.25, -3.5);
        brick.receiveShadow = true;
        this.roomGroup.add(brick);
      }
    }

    // Glowing brick wall lanterns on left & right
    const glowMat = getPlasticMaterial(theme.roomLightColor, 0.2, 0, theme.roomLightColor, 0.9);
    for (const lx of [-5.8, 5.8]) {
      const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 0.6), glowMat);
      lantern.position.set(lx, 4.1, -2.7);
      this.roomGroup.add(lantern);
    }

    // Overhead Mario-style entry pipe (top left)
    const entryPipe = createBrickPipe(theme.pipeColor, 2.0, false);
    entryPipe.rotation.x = Math.PI;
    entryPipe.position.set(-4.1, 6.2, 0.4);
    this.roomGroup.add(entryPipe);

    // Locked Golden exit pipe (right side — unlocks with sparkle when puzzle solved)
    this.exitPipe = createBrickPipe('#eab308', 1.5, true);
    this.exitPipe.position.set(5.3, 0, -0.4);
    this.roomGroup.add(this.exitPipe);

    this.exitGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1.35, 24),
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.0,
      }),
    );
    this.exitGlow.rotation.x = -Math.PI / 2;
    this.exitGlow.position.set(5.3, 1.95, -0.4);
    this.roomGroup.add(this.exitGlow);

    this.minifig.group.position.set(-4.1, 0, 0.8);
    this.minifig.setPose('idle');
  }

  react(pose: MinifigPose, duration = 0.85): void {
    if (this.cryTimer > 0) return;
    this.minifig.setPose(pose);
    this.reactionTimer = duration;
  }

  cry(duration = 5.0): void {
    this.cryTimer = duration;
    this.reactionTimer = 0;
    this.tearTimer = 0.08;
    this.minifig.setPose('cry');
  }

  unlockExitWithConfetti(): void {
    this.exitUnlocked = true;
    this.cryTimer = 0;
    this.react('cheer', 3.0);
    const colors = ['#facc15', '#e11d48', '#22c55e', '#38bdf8', '#f97316', '#a855f7'];
    const geo = new THREE.BoxGeometry(0.22, 0.14, 0.06);
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(
        geo,
        getPlasticMaterial(colors[i % colors.length], 0.25, 0.1, colors[i % colors.length], 0.2),
      );
      m.position.set(-2 + Math.random() * 6, 3.2 + Math.random() * 1.5, 1.2 + Math.random() * 1.5);
      this.fxGroup.add(m);
      this.confetti.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 5.2,
        vy: 3.5 + Math.random() * 4.2,
        vz: (Math.random() - 0.5) * 2.5,
        life: 0,
      });
    }
  }

  update(dt: number): void {
    this.time += dt;
    const isCrying = this.cryTimer > 0;
    if (isCrying) {
      this.cryTimer = Math.max(0, this.cryTimer - dt);
      if (this.cryTimer <= 0 && !this.exitUnlocked) {
        this.minifig.setPose('idle');
      }
      // Spawn glossy falling blue teardrops from both sides of the character's eyes
      this.tearTimer -= dt;
      if (this.tearTimer <= 0) {
        this.tearTimer = 0.17;
        for (const side of [-1, 1]) {
          const drop = new THREE.Mesh(this.tearGeo, this.tearMat);
          drop.scale.set(0.85, 1.28, 0.85);
          drop.position.set(
            this.minifig.group.position.x + side * 0.22,
            this.minifig.group.position.y + 1.58,
            this.minifig.group.position.z + 0.34,
          );
          this.fxGroup.add(drop);
          this.tearDrops.push({
            mesh: drop,
            vx: side * (0.95 + Math.random() * 0.75),
            vy: 0.7 + Math.random() * 0.85,
            vz: 0.35 + Math.random() * 0.35,
            life: 0,
          });
        }
      }
    } else if (this.reactionTimer > 0) {
      this.reactionTimer -= dt;
      if (this.reactionTimer <= 0 && !this.exitUnlocked) {
        this.minifig.setPose('idle');
      }
    }
    this.minifig.update(dt);

    // Smooth camera & minifig framing: walk right up close to camera while crying!
    const portrait = this.camera.aspect < 0.85;
    const lerpSpeed = Math.min(1, dt * (isCrying ? 6.5 : 5.0));

    let targetFigX: number;
    let targetFigY: number;
    let targetFigZ: number;
    let targetFigRotY: number;
    let targetFigScale: number;
    let targetCamX: number;
    let targetCamY: number;
    let targetCamZ: number;
    let targetLookX: number;
    let targetLookY: number;

    if (isCrying) {
      // Come right up next to the camera centered on screen so the sad crying face & rubbing hands shine!
      targetFigX = 0;
      targetFigY = -0.1;
      targetFigZ = 2.4;
      targetFigRotY = Math.sin(this.time * 4.5) * 0.08;
      targetFigScale = 1.48;
      targetCamX = Math.sin(this.time * 1.4) * 0.06;
      targetCamY = 1.65;
      targetCamZ = portrait ? 7.9 : 6.6;
      targetLookX = 0;
      targetLookY = 1.3;
    } else if (portrait) {
      targetFigX = -1.65;
      targetFigY = 0;
      targetFigZ = 1.3;
      targetFigRotY = 0.28;
      targetFigScale = 1.22;
      targetCamX = 0.2 + Math.sin(this.time * 0.5) * 0.12;
      targetCamY = 1.4;
      targetCamZ = 16.5;
      targetLookX = 0.2;
      targetLookY = -1.9;
    } else {
      targetFigX = -4.1;
      targetFigY = 0;
      targetFigZ = 0.8;
      targetFigRotY = 0.55;
      targetFigScale = 1.22;
      targetCamX = 0.6 + Math.sin(this.time * 0.5) * 0.16;
      targetCamY = 3.2;
      targetCamZ = 12.8;
      targetLookX = 0.2;
      targetLookY = 2.0;
    }

    this.minifig.group.position.x += (targetFigX - this.minifig.group.position.x) * lerpSpeed;
    this.minifig.group.position.y += (targetFigY - this.minifig.group.position.y) * lerpSpeed;
    this.minifig.group.position.z += (targetFigZ - this.minifig.group.position.z) * lerpSpeed;
    this.minifig.group.rotation.y += (targetFigRotY - this.minifig.group.rotation.y) * lerpSpeed;
    const s = this.minifig.group.scale.x + (targetFigScale - this.minifig.group.scale.x) * lerpSpeed;
    this.minifig.group.scale.setScalar(s);

    this.camera.position.x += (targetCamX - this.camera.position.x) * lerpSpeed;
    this.camera.position.y += (targetCamY - this.camera.position.y) * lerpSpeed;
    this.camera.position.z += (targetCamZ - this.camera.position.z) * lerpSpeed;
    this.camLook.x += (targetLookX - this.camLook.x) * lerpSpeed;
    this.camLook.y += (targetLookY - this.camLook.y) * lerpSpeed;
    this.camera.lookAt(this.camLook.x, this.camLook.y, 0);

    if (this.exitPipe && this.exitGlow) {
      const mat = this.exitGlow.material as THREE.MeshBasicMaterial;
      if (this.exitUnlocked) {
        mat.opacity = 0.45 + Math.sin(this.time * 6) * 0.3;
        this.exitPipe.scale.y = 1 + Math.sin(this.time * 6) * 0.05;
      } else {
        mat.opacity = 0;
        this.exitPipe.scale.y = 1;
      }
    }

    for (let i = this.tearDrops.length - 1; i >= 0; i--) {
      const td = this.tearDrops[i];
      td.life += dt;
      if (td.life > 0.95) {
        this.fxGroup.remove(td.mesh);
        this.tearDrops.splice(i, 1);
        continue;
      }
      td.vy -= 8.8 * dt;
      td.mesh.position.x += td.vx * dt;
      td.mesh.position.y += td.vy * dt;
      td.mesh.position.z += td.vz * dt;
      const fade = 1 - td.life / 0.95;
      td.mesh.scale.set(0.85 * fade, 1.28 * fade, 0.85 * fade);
    }

    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life += dt;
      if (c.life > 2.4) {
        this.fxGroup.remove(c.mesh);
        this.confetti.splice(i, 1);
        continue;
      }
      c.vy -= 9.5 * dt;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y += c.vy * dt;
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += 6 * dt;
      c.mesh.rotation.z += 5 * dt;
    }
  }
}
