import * as THREE from 'three';
import type { MinifigLoadout, RunnerState, RunnerStretch, WorldId } from '../core/types';
import { applyStudioEnvironment } from './BrickMaterials';
import { PuzzleRoomScene } from './PuzzleRoomScene';
import { RunnerScene } from './RunnerScene';
import { StudioScene } from './StudioScene';
import { WorldMapScene } from './WorldMapScene';

export type ActiveSceneMode = 'runner' | 'puzzle' | 'studio' | 'title' | 'map';

export class SceneManager {
  private readonly renderer: THREE.WebGLRenderer;
  readonly runnerScene: RunnerScene;
  readonly puzzleRoomScene: PuzzleRoomScene;
  readonly studioScene: StudioScene;
  readonly worldMapScene: WorldMapScene;
  private mode: ActiveSceneMode = 'title';
  private irisEl: HTMLElement | null;

  constructor(canvas: HTMLCanvasElement, initialLoadout: MinifigLoadout) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.runnerScene = new RunnerScene(initialLoadout);
    this.puzzleRoomScene = new PuzzleRoomScene(initialLoadout);
    this.studioScene = new StudioScene(initialLoadout);
    this.worldMapScene = new WorldMapScene(initialLoadout);
    applyStudioEnvironment(this.renderer, this.runnerScene.scene);
    applyStudioEnvironment(this.renderer, this.puzzleRoomScene.scene);
    applyStudioEnvironment(this.renderer, this.studioScene.scene);
    applyStudioEnvironment(this.renderer, this.worldMapScene.scene);
    this.irisEl = document.getElementById('iris-overlay');

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  setMode(mode: ActiveSceneMode): void {
    this.mode = mode;
    if (mode === 'title') this.studioScene.setFraming('title');
    if (mode === 'studio') this.studioScene.setFraming('studio');
  }

  getMode(): ActiveSceneMode {
    return this.mode;
  }

  setLoadout(loadout: MinifigLoadout): void {
    this.runnerScene.setLoadout(loadout);
    this.puzzleRoomScene.setLoadout(loadout);
    this.studioScene.setLoadout(loadout);
    this.worldMapScene.setLoadout(loadout);
  }

  loadRunnerStretch(stretch: RunnerStretch): void {
    this.runnerScene.loadStretch(stretch);
  }

  loadPuzzleRoom(world: WorldId): void {
    this.puzzleRoomScene.loadWorld(world);
  }

  async playIrisTransition(onMidpoint: () => void): Promise<void> {
    if (!this.irisEl) {
      onMidpoint();
      return;
    }
    this.irisEl.classList.remove('opening', 'closing');
    void this.irisEl.offsetWidth;
    this.irisEl.classList.add('closing');
    await new Promise((r) => setTimeout(r, 420));
    onMidpoint();
    this.irisEl.classList.remove('closing');
    void this.irisEl.offsetWidth;
    this.irisEl.classList.add('opening');
    await new Promise((r) => setTimeout(r, 420));
    this.irisEl.classList.remove('opening');
  }

  resize(): void {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.runnerScene.camera.aspect = aspect;
    this.runnerScene.camera.updateProjectionMatrix();
    this.puzzleRoomScene.camera.aspect = aspect;
    this.puzzleRoomScene.camera.updateProjectionMatrix();
    this.studioScene.camera.aspect = aspect;
    this.studioScene.camera.updateProjectionMatrix();
    this.worldMapScene.camera.aspect = aspect;
    this.worldMapScene.camera.updateProjectionMatrix();
  }

  renderFrame(dt: number, runnerState: RunnerState | null, pipeDiveProgress = 0): void {
    if (this.mode === 'runner' && runnerState) {
      this.runnerScene.sync(runnerState, dt, pipeDiveProgress);
      this.renderer.render(this.runnerScene.scene, this.runnerScene.camera);
    } else if (this.mode === 'puzzle') {
      this.puzzleRoomScene.update(dt);
      this.renderer.render(this.puzzleRoomScene.scene, this.puzzleRoomScene.camera);
    } else if (this.mode === 'map') {
      this.worldMapScene.update(dt);
      this.renderer.render(this.worldMapScene.scene, this.worldMapScene.camera);
    } else {
      this.studioScene.update(dt);
      this.renderer.render(this.studioScene.scene, this.studioScene.camera);
    }
  }
}
