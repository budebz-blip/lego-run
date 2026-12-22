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
  private time = 0;
  private readonly confetti: Confetti[] = [];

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
    this.minifig.setPose(pose);
    this.reactionTimer = duration;
  }

  unlockExitWithConfetti(): void {
    this.exitUnlocked = true;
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
    if (this.reactionTimer > 0) {
      this.reactionTimer -= dt;
      if (this.reactionTimer <= 0 && !this.exitUnlocked) {
        this.minifig.setPose('idle');
      }
    }
    this.minifig.update(dt);

    // Subtle alive camera framing: zoomed out to reveal the full room, pipes, lanterns & minifigure
    const portrait = this.camera.aspect < 0.85;
    if (portrait) {
      this.minifig.group.position.set(-1.65, 0, 1.3);
      this.minifig.group.rotation.y = 0.28;
      // Look lower than the floor so the minifigure & room sit cleanly in the TOP ~40% above the bottom puzzle card
      this.camera.position.set(0.2 + Math.sin(this.time * 0.5) * 0.12, 1.4, 16.5);
      this.camera.lookAt(0.2, -1.9, 0);
    } else {
      this.minifig.group.position.set(-4.1, 0, 0.8);
      this.minifig.group.rotation.y = 0.55;
      this.camera.position.set(0.6 + Math.sin(this.time * 0.5) * 0.16, 3.2, 12.8);
      this.camera.lookAt(0.2, 2.0, 0);
    }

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
