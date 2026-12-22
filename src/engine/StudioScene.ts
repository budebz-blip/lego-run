import * as THREE from 'three';
import type { MinifigLoadout } from '../core/types';
import { createBrickBlock, createSkyTexture, getPlasticMaterial } from './BrickMaterials';
import { createMinifig, type MinifigController } from './MinifigBuilder';

export class StudioScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 40);
  private readonly turntable = new THREE.Group();
  private readonly minifig: MinifigController;
  private targetYaw = 0.35;
  private currentYaw = 0.35;
  private offsetX = -1.2;
  private popTimer = 0;

  constructor(initialLoadout: MinifigLoadout) {
    this.scene.background = createSkyTexture('#3b82f6', '#dbeafe');

    const hemi = new THREE.HemisphereLight('#ffffff', '#94a3b8', 1.25);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight('#fff7ed', 1.35);
    key.position.set(4, 7, 6);
    key.castShadow = true;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight('#93c5fd', 0.65);
    rim.position.set(-5, 3, -4);
    this.scene.add(rim);

    const floor = createBrickBlock(16, 0.8, 12, '#e2e8f0', true);
    floor.position.set(0, -0.9, 0);
    this.scene.add(floor);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.3, 0.45, 24),
      getPlasticMaterial('#facc15', 0.22, 0.2),
    );
    pedestal.position.y = -0.22;
    pedestal.receiveShadow = true;
    this.turntable.add(pedestal);

    this.minifig = createMinifig(initialLoadout);
    this.minifig.group.scale.setScalar(1.38);
    this.turntable.add(this.minifig.group);
    this.turntable.position.set(this.offsetX, 0, 0);
    this.scene.add(this.turntable);

    this.camera.position.set(0, 1.55, 5.4);
    this.camera.lookAt(0, 1.0, 0);
  }

  /** Position minifigure above UI controls in portrait, or left in landscape. */
  setFraming(mode: 'title' | 'studio', portrait = false): void {
    if (portrait) {
      this.offsetX = 0;
      this.turntable.position.set(0, mode === 'studio' ? 0.9 : 0.3, 0);
      this.camera.position.set(0, mode === 'studio' ? 1.25 : 1.4, mode === 'studio' ? 5.6 : 5.4);
      this.camera.lookAt(0, mode === 'studio' ? 0.95 : 0.85, 0);
    } else {
      this.offsetX = mode === 'title' ? -1.45 : -1.55;
      this.turntable.position.set(this.offsetX, 0, 0);
      this.camera.position.set(0, 1.55, 5.4);
      this.camera.lookAt(0, 1.0, 0);
    }
  }

  setLoadout(loadout: MinifigLoadout): void {
    this.minifig.setLoadout(loadout);
    this.minifig.setPose('idle');
    this.popTimer = 0.18;
  }

  rotateBy(deltaX: number): void {
    this.targetYaw += deltaX * 0.012;
  }

  update(dt: number): void {
    this.currentYaw += (this.targetYaw - this.currentYaw) * Math.min(1, dt * 10);
    this.turntable.rotation.y = this.currentYaw;
    if (this.popTimer > 0) {
      this.popTimer = Math.max(0, this.popTimer - dt);
      const bump = 1 + Math.sin((this.popTimer / 0.18) * Math.PI) * 0.06;
      this.minifig.group.scale.setScalar(1.38 * bump);
    } else {
      this.minifig.group.scale.setScalar(1.38);
    }
    this.minifig.update(dt);
  }
}
