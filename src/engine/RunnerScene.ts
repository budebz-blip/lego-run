import * as THREE from 'three';
import { WORLD_THEMES } from '../core/curriculum';
import { getHazardPositionAt, PHYSICS_CONSTANTS } from '../core/physics';
import { getSceneryPropDef } from '../core/sceneryCatalog';
import type {
  LiquidKind,
  MinifigLoadout,
  PowerUpKind,
  RunnerHazard,
  RunnerState,
  RunnerStretch,
  SceneryInteraction,
} from '../core/types';
import {
  createBlueCoin,
  createCheckeredFlag,
  createEngravedCoin,
  createLayeredPlatform2D,
  createPipe2D,
  createSkyTexture,
  getCaveBackdropTexture,
  getLiquidBodyTexture,
  getLiquidGlowTexture,
  getLiquidWaveTexture,
  getPlasticMaterial,
  getPlusFiveTexture,
  getPlusTenTexture,
} from './BrickMaterials';
import { createMinifig, type MinifigController } from './MinifigBuilder';
import {
  createEnergyRingShaderMaterial,
  createLaserBoltShaderMaterial,
  createPowerOrbShaderMaterial,
} from './PowerUpShaders';

type ParticleKind = 'shard' | 'sparkle' | 'puff';

interface Particle {
  obj: THREE.Object3D;
  kind: ParticleKind;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  baseScale: number;
  spin: number;
  life: number;
  maxLife: number;
}

interface Shockwave {
  mesh: THREE.Mesh;
  maxScale: number;
  life: number;
  maxLife: number;
}

interface FlashSprite {
  sprite: THREE.Sprite;
  baseScale: number;
  life: number;
  maxLife: number;
}

interface FloatingBadge {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
}

const fxTexCache = new Map<string, THREE.CanvasTexture>();

function getGlowOrbTexture(): THREE.CanvasTexture {
  const cached = fxTexCache.get('glow');
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.28)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set('glow', tex);
  return tex;
}

function getSparkleStarTexture(): THREE.CanvasTexture {
  const cached = fxTexCache.get('star');
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 54);
    g.addColorStop(0.0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    // Crisp 4-point twinkling star rays
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(64, 6);
    ctx.quadraticCurveTo(68, 54, 122, 64);
    ctx.quadraticCurveTo(68, 74, 64, 122);
    ctx.quadraticCurveTo(60, 74, 6, 64);
    ctx.quadraticCurveTo(60, 54, 64, 6);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set('star', tex);
  return tex;
}

function getPuffTexture(): THREE.CanvasTexture {
  const cached = fxTexCache.get('puff');
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const blobs: [number, number, number][] = [
      [64, 66, 36],
      [44, 68, 26],
      [84, 68, 26],
      [56, 48, 24],
      [74, 50, 22],
    ];
    for (const [bx, by, br] of blobs) {
      const g = ctx.createRadialGradient(bx, by, 4, bx, by, br);
      g.addColorStop(0, 'rgba(255,255,255,0.85)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.45)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set('puff', tex);
  return tex;
}

function getRingGlowTexture(): THREE.CanvasTexture {
  const cached = fxTexCache.get('ring');
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 28, 64, 64, 62);
    g.addColorStop(0.0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, 'rgba(255,255,255,0)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.86, 'rgba(255,255,255,0.55)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set('ring', tex);
  return tex;
}

function getContactShadowTexture(): THREE.CanvasTexture {
  const cached = fxTexCache.get('shadow');
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(15, 23, 42, 0.52)');
    g.addColorStop(0.6, 'rgba(15, 23, 42, 0.22)');
    g.addColorStop(1.0, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set('shadow', tex);
  return tex;
}

function getPipeArrowTexture(): THREE.CanvasTexture {
  const cached = fxTexCache.get('pipe-arrow');
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    // Soft golden outer halo
    const g = ctx.createRadialGradient(64, 68, 8, 64, 68, 58);
    g.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    // Crisp 2D downward arrow matching Mario 2D pipe decor
    ctx.beginPath();
    ctx.moveTo(46, 20);
    ctx.lineTo(82, 20);
    ctx.lineTo(82, 62);
    ctx.lineTo(106, 62);
    ctx.lineTo(64, 112);
    ctx.lineTo(22, 62);
    ctx.lineTo(46, 62);
    ctx.closePath();

    const ag = ctx.createLinearGradient(0, 20, 0, 112);
    ag.addColorStop(0, '#fef08a');
    ag.addColorStop(0.55, '#facc15');
    ag.addColorStop(1, '#f59e0b');
    ctx.fillStyle = ag;
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  fxTexCache.set('pipe-arrow', tex);
  return tex;
}

function createStar3DGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const outerR = 0.44;
  const innerR = 0.21;
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createWing3DGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.18, 0.34, 0.48, 0.3);
  shape.quadraticCurveTo(0.36, 0.14, 0.44, 0.06);
  shape.quadraticCurveTo(0.32, -0.02, 0.36, -0.1);
  shape.quadraticCurveTo(0.18, -0.14, 0, -0.08);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -0.03);
  return geo;
}

const sharedPowerStarGeo = createStar3DGeo();
const sharedPowerWingGeo = createWing3DGeo();

export class RunnerScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 16 / 9, 1.0, 140);
  private readonly minifig: MinifigController;
  private readonly contactShadow: THREE.Mesh;
  private readonly worldGroup = new THREE.Group();
  private readonly fxGroup = new THREE.Group();
  private readonly bgTextureLoader = new THREE.TextureLoader();
  private readonly bgTextureCache = new Map<number, THREE.Texture>();
  private readonly propSheetCache = new Map<string, THREE.Texture>();
  private readonly bgBackdrop: THREE.Mesh;
  private readonly bgScrim: THREE.Mesh;
  private activeBgTex: THREE.Texture | null = null;
  private readonly platformMeshes = new Map<string, THREE.Object3D>();
  private readonly platformZ = new Map<string, number>();
  private readonly studMeshes = new Map<string, THREE.Object3D>();
  private readonly powerUpMeshes = new Map<string, THREE.Group>();
  private readonly propMeshes = new Map<string, THREE.Group>();
  private readonly propBounceTimers = new Map<string, number>();
  private readonly hazardMeshes = new Map<string, THREE.Group>();
  private readonly laserMeshes = new Map<number, THREE.Group>();
  private readonly slimeMeshes = new Map<string, THREE.Group>();
  private readonly particles: Particle[] = [];
  private readonly shockwaves: Shockwave[] = [];
  private readonly flashes: FlashSprite[] = [];
  private readonly badges: FloatingBadge[] = [];
  private readonly auraMesh: THREE.Mesh;
  private readonly laserGeo = new THREE.CapsuleGeometry(0.12, 0.62, 4, 8);
  private readonly laserMat = createLaserBoltShaderMaterial('#ffffff', '#ff2d55');
  private readonly laserOuterMat = new THREE.MeshBasicMaterial({
    color: '#ff3b30',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private powerShaderMats: THREE.ShaderMaterial[] = [];
  private invincTrailTimer = 0;
  private jetpackTrailTimer = 0;
  private isBrokenApart = false;
  private brokenParts: Array<{
    obj: THREE.Object3D;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
    rz: number;
    floorY: number;
  }> = [];
  private activeLiquid: LiquidKind | null = null;
  private lavaBackTex: THREE.Texture | null = null;
  private lavaFrontTex: THREE.Texture | null = null;
  private lavaBackMesh: THREE.Mesh | null = null;
  private lavaFrontMesh: THREE.Mesh | null = null;
  private lavaEmberTimer = 0;
  private footLiftY = 0.12;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private endProp: THREE.Group | null = null;
  private currentStretch: RunnerStretch | null = null;
  private time = 0;
  private wallSlidePuffTimer = 0;
  private wasGrounded = true;
  private squashY = 1;
  private readonly shardGeo = new THREE.OctahedronGeometry(0.14, 0);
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

    // Soft oval ground contact shadow that visually grounds the minifig onto platforms
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.34),
      new THREE.MeshBasicMaterial({
        map: getContactShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      }),
    );
    this.contactShadow.renderOrder = 220;
    this.contactShadow.visible = false;
    this.scene.add(this.contactShadow);

    this.auraMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 18, 14),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    this.auraMesh.visible = false;
    this.scene.add(this.auraMesh);
  }

  setLoadout(loadout: MinifigLoadout): void {
    this.minifig.setLoadout(loadout);
  }

  private loadPropCellTexture(sheetUrl: string, col: number, row: number, onReady: (tex: THREE.Texture) => void): void {
    const configureCell = (base: THREE.Texture) => {
      const cell = base.clone();
      cell.colorSpace = THREE.SRGBColorSpace;
      cell.repeat.set(1 / 5, 1 / 2);
      cell.offset.set(col / 5, 1 - (row + 1) / 2);
      cell.needsUpdate = true;
      onReady(cell);
    };
    const cached = this.propSheetCache.get(sheetUrl);
    if (cached) {
      configureCell(cached);
      return;
    }
    this.bgTextureLoader.load(sheetUrl, (loaded) => {
      loaded.colorSpace = THREE.SRGBColorSpace;
      this.propSheetCache.set(sheetUrl, loaded);
      configureCell(loaded);
    });
  }

  loadStretch(stretch: RunnerStretch): void {
    this.currentStretch = stretch;
    this.platformMeshes.clear();
    this.platformZ.clear();
    this.studMeshes.clear();
    this.powerUpMeshes.clear();
    for (const sm of this.powerShaderMats) sm.dispose();
    this.powerShaderMats = [];
    this.propMeshes.clear();
    this.propBounceTimers.clear();
    this.hazardMeshes.clear();
    for (const lm of this.laserMeshes.values()) this.fxGroup.remove(lm);
    this.laserMeshes.clear();
    this.slimeMeshes.clear();
    this.activeLiquid = null;
    this.lavaBackTex = null;
    this.lavaFrontTex = null;
    this.lavaBackMesh = null;
    this.lavaFrontMesh = null;
    this.lavaEmberTimer = 0;
    this.isBrokenApart = false;
    for (const bp of this.brokenParts) this.fxGroup.remove(bp.obj);
    this.brokenParts = [];
    this.footLiftY = 0.12;
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }

    const theme = WORLD_THEMES[stretch.world];
    const isFullCave = Boolean(stretch.isFullCave);
    const caveStyle = stretch.caveStyle ?? 'blue';

    if (isFullCave) {
      // 100% subterranean cavern atmosphere: dramatic obsidian-black OR classic crystal-blue rock backdrop
      if (caveStyle === 'obsidian') {
        this.scene.background = createSkyTexture('#05060a', '#131620');
        this.scene.fog = new THREE.Fog('#0b0d14', 36, 98);
      } else {
        this.scene.background = createSkyTexture('#071324', '#132a47');
        this.scene.fog = new THREE.Fog('#0b1a30', 36, 98);
      }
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

    // Intro pipe (2D Mario-style tube resting cleanly on top of the starting platform!)
    if (stretch.hasIntroPipe) {
      const introPipe = createPipe2D('#facc15', 1.6, true, 130);
      introPipe.position.set(-1.6, 1.0, 0.08);
      this.worldGroup.add(introPipe);
    }

    // Grounded crystalline or obsidian-black cavern backdrops (extend well past screen edges)
    const groundFloorY = -22;
    const caveCeilingTopY = 26;
    const caveTex = getCaveBackdropTexture(caveStyle);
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

    // 2D-plane grounded LEGO platforms with slightly rounded edges & tight Z layering:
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
      const isLedge = p.id.includes('-ledge-');
      const isGrounded = !isCeiling && !isLedge && (p.kind === 'solid' || p.kind === 'pipe-base');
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
        zLayer = -0.04 + (ceilIdx % 6) * 0.015;
        order = 150 + ceilIdx * 4;
        ceilIdx++;
      } else if (isLedge) {
        zLayer = -0.04;
        order = 135;
      } else if (isUpperTier) {
        const rank = upperRank.get(p.id) ?? 0;
        zLayer = -0.52 + (rank % 10) * 0.025;
        order = 10 + rank * 4;
      } else if (isWall) {
        zLayer = 0.02 + (wallIdx % 6) * 0.015;
        order = 180 + wallIdx * 4;
        wallIdx++;
      } else {
        zLayer = -0.2 + (mainIdx % 10) * 0.02;
        order = 80 + mainIdx * 4;
        mainIdx++;
      }

      const block = createLayeredPlatform2D(
        p.w,
        p.h,
        stretch.world,
        visualKind,
        isUpperTier && !isLedge,
        order,
        visualHeight,
        anchorMode,
        caveStyle,
      );
      if (p.kind === 'spring') {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(p.w * 0.72, 0.24, 0.45),
          getPlasticMaterial('#ef4444', 0.28, 0.04, '#f97316', 0.16),
        );
        pad.position.set(0, p.h / 2 + 0.16, 0.18);
        pad.renderOrder = order + 4;
        block.add(pad);
        const coilMat = getPlasticMaterial('#cbd5e1', 0.24, 0.65);
        for (const cx of [-p.w * 0.22, p.w * 0.22]) {
          const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.22, 12), coilMat);
          coil.position.set(cx, p.h / 2 + 0.04, 0.18);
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
      coin.position.set(stud.x, stud.y, 0.38);
      this.worldGroup.add(coin);
      this.studMeshes.set(stud.id, coin);
    }

    // Upgraded glossy crystal-bubble power-ups (3D Super Star, Sci-Fi Plasma Blaster, Flapping Angel Wings)
    for (const pu of stretch.powerUps ?? []) {
      const pg = new THREE.Group();
      const accent =
        pu.kind === 'invincibility' ? '#fde047' : pu.kind === 'lasers' ? '#fb7185' : '#38bdf8';
      const deepColor =
        pu.kind === 'invincibility' ? '#f59e0b' : pu.kind === 'lasers' ? '#dc2626' : '#0284c7';

      // Soft radiant additive aura glow behind the bubble
      const glowSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getGlowOrbTexture(),
          color: accent,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glowSprite.scale.set(2.25, 2.25, 1);
      glowSprite.name = 'pu-glow';
      pg.add(glowSprite);

      const secondary =
        pu.kind === 'invincibility' ? '#ec4899' : pu.kind === 'lasers' ? '#fef08a' : '#a78bfa';

      // Iridescent Fresnel GLSL containment orb (smooth & lightweight on mobile)
      const orbMat = createPowerOrbShaderMaterial(accent, secondary);
      this.powerShaderMats.push(orbMat);
      const bubble = new THREE.Mesh(
        new THREE.SphereGeometry(0.76, 18, 14),
        orbMat,
      );
      pg.add(bubble);

      // Animated pulsing GLSL energy orbital ring
      const ringMat = createEnergyRingShaderMaterial(accent);
      this.powerShaderMats.push(ringMat);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.81, 0.052, 8, 28),
        ringMat,
      );
      halo.rotation.x = Math.PI * 0.24;
      halo.name = 'pu-halo';
      pg.add(halo);

      // Twin twinkling sparkle orbiters
      const starTex = getSparkleStarTexture();
      for (let oi = 0; oi < 2; oi++) {
        const orb = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: starTex,
            color: oi === 0 ? '#ffffff' : accent,
            transparent: true,
            opacity: 0.95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        orb.scale.set(0.42, 0.42, 1);
        orb.name = `pu-orb-${oi}`;
        pg.add(orb);
      }

      // Sculpted 3D emblem rotating inside the crystal bubble
      const emblem = new THREE.Group();
      emblem.name = 'pu-emblem';
      if (pu.kind === 'invincibility') {
        const star = new THREE.Mesh(
          sharedPowerStarGeo,
          getPlasticMaterial('#fde047', 0.12, 0.55, '#f59e0b', 0.65),
        );
        const eyeMat = getPlasticMaterial('#0f172a', 0.15, 0);
        const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.13, 0.04), eyeMat);
        eyeL.position.set(-0.085, 0.04, 0.12);
        const eyeR = eyeL.clone();
        eyeR.position.x = 0.085;
        emblem.add(star, eyeL, eyeR);
      } else if (pu.kind === 'lasers') {
        const chassis = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.28, 0.26),
          getPlasticMaterial('#ef4444', 0.15, 0.35, deepColor, 0.4),
        );
        const topRail = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.1, 0.2),
          getPlasticMaterial('#f8fafc', 0.14, 0.25),
        );
        topRail.position.set(-0.02, 0.17, 0);
        const grip = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.32, 0.2),
          getPlasticMaterial('#1e293b', 0.25, 0.2),
        );
        grip.position.set(-0.2, -0.22, 0);
        grip.rotation.z = -0.26;
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.1, 0.36, 14),
          getPlasticMaterial('#cbd5e1', 0.14, 0.7),
        );
        barrel.rotation.z = Math.PI / 2;
        barrel.position.set(0.42, 0.04, 0);
        const muzzle = new THREE.Mesh(
          new THREE.TorusGeometry(0.11, 0.032, 8, 16),
          getPlasticMaterial('#fef08a', 0.1, 0.4, '#facc15', 0.9),
        );
        muzzle.rotation.y = Math.PI / 2;
        muzzle.position.set(0.58, 0.04, 0);
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 12, 10),
          getPlasticMaterial('#38bdf8', 0.08, 0.2, '#7dd3fc', 0.95),
        );
        core.position.set(0.08, 0.02, 0.11);
        emblem.add(chassis, topRail, grip, barrel, muzzle, core);
      } else {
        const wingMatL = getPlasticMaterial('#f0f9ff', 0.12, 0.15, '#38bdf8', 0.55);
        const wingL = new THREE.Mesh(sharedPowerWingGeo, wingMatL);
        wingL.position.set(-0.1, -0.02, 0);
        wingL.scale.x = -1;
        wingL.name = 'pu-wing-l';
        const wingR = new THREE.Mesh(sharedPowerWingGeo, wingMatL);
        wingR.position.set(0.1, -0.02, 0);
        wingR.name = 'pu-wing-r';
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.24, 0),
          getPlasticMaterial('#38bdf8', 0.08, 0.35, '#0ea5e9', 0.85),
        );
        const collar = new THREE.Mesh(
          new THREE.TorusGeometry(0.19, 0.04, 8, 16),
          getPlasticMaterial('#fde047', 0.14, 0.6, '#f59e0b', 0.5),
        );
        emblem.add(wingL, wingR, gem, collar);
      }
      pg.add(emblem);

      pg.position.set(pu.x, pu.y, 0.48);
      this.worldGroup.add(pg);
      this.powerUpMeshes.set(pu.id, pg);
    }

    // Interactive world-themed 2D scenery props loaded cleanly from batched 5x2 sprite sheets!
    for (const prop of stretch.sceneryProps ?? []) {
      const def = getSceneryPropDef(prop.typeId);
      if (!def) continue;
      const group = new THREE.Group();

      // Subtle glowing halo behind boost rings/lanterns/windmills/crests so kids spot them instantly
      if (prop.interaction === 'boost') {
        const bgGlow = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: getGlowOrbTexture(),
            color: prop.accentColor,
            transparent: true,
            opacity: 0.46,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        bgGlow.scale.set(prop.w * 1.35, prop.h * 1.35, 1);
        bgGlow.position.set(0, prop.h * 0.5, -0.04);
        bgGlow.renderOrder = 152;
        group.add(bgGlow);
      }

      const mat = new THREE.MeshBasicMaterial({
        transparent: true,
        alphaTest: 0.12,
        depthWrite: false,
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(prop.w, prop.h), mat);
      plane.position.set(0, prop.h * 0.5, 0);
      plane.renderOrder = prop.interaction === 'perch' || prop.interaction === 'bouncy' ? 155 : 165;
      plane.visible = false;
      group.add(plane);

      this.loadPropCellTexture(def.sheet, def.col, def.row, (cellTex) => {
        if (this.currentStretch !== stretch) return;
        mat.map = cellTex;
        mat.needsUpdate = true;
        plane.visible = true;
      });

      group.position.set(prop.x, prop.y, 0.16);
      this.worldGroup.add(group);
      this.propMeshes.set(prop.id, group);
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

    // End pipe (2D Mario-style tube matching the flat layered decor!) or Checkered Finish Flag
    if (stretch.endType === 'pipe') {
      this.endProp = createPipe2D(theme.pipeColor, 1.9, false, 230);
      this.endProp.position.set(stretch.endX, stretch.endY, 0.34);
      // Crisp glowing 2D downward chevron arrow bobbing above the pipe opening
      const arrowMat = new THREE.SpriteMaterial({
        map: getPipeArrowTexture(),
        transparent: true,
        depthWrite: false,
      });
      const arrow = new THREE.Sprite(arrowMat);
      arrow.scale.set(1.2, 1.2, 1);
      arrow.position.set(0, 3.45, 0.14);
      arrow.renderOrder = 240;
      arrow.name = 'pipe-arrow';
      this.endProp.add(arrow);
    } else {
      this.endProp = createCheckeredFlag(4.2);
      this.endProp.position.set(stretch.endX, stretch.endY, 0.25);
    }
    this.worldGroup.add(this.endProp);

    // Avoidable world hazards: floor spikes + 2 unique moving/bobbing/orbiting hazards per world!
    for (const h of stretch.hazards ?? []) {
      const hg = this.buildHazardMesh(h, stretch.world);
      hg.position.set(h.x, h.y, 0.44);
      this.worldGroup.add(hg);
      this.hazardMeshes.set(h.id, hg);
    }

    // Interactive liquid sea below the blocks (molten lava in World 5, sparkling turquoise water in beach/meadow/forest levels!)
    const liquid = stretch.liquid ?? (stretch.world === 5 ? 'lava' : undefined);
    if (liquid) {
      this.activeLiquid = liquid;
      const surfaceY = PHYSICS_CONSTANTS.lavaSurfaceY;
      const spanMinX = -18;
      const spanMaxX = stretch.endX + 26;
      const liquidW = spanMaxX - spanMinX;
      const centerX = (spanMinX + spanMaxX) * 0.5;
      const waveH = 1.15;
      const bodyDepth = 18;
      const bodyTopY = surfaceY - 0.34;
      const bodyTex = getLiquidBodyTexture(liquid);

      // 1) Deep solid liquid body below the wave strip (back + front translucent layer)
      const backBody = new THREE.Mesh(
        new THREE.PlaneGeometry(liquidW, bodyDepth),
        new THREE.MeshBasicMaterial({ map: bodyTex, transparent: liquid === 'water', opacity: liquid === 'water' ? 0.92 : 1, depthWrite: false }),
      );
      backBody.position.set(centerX, bodyTopY - bodyDepth / 2, 0.11);
      backBody.renderOrder = 208;
      this.worldGroup.add(backBody);

      const frontBody = new THREE.Mesh(
        new THREE.PlaneGeometry(liquidW, bodyDepth),
        new THREE.MeshBasicMaterial({
          map: bodyTex,
          transparent: true,
          opacity: liquid === 'water' ? 0.72 : 0.86,
          depthWrite: false,
        }),
      );
      frontBody.position.set(centerX, bodyTopY - 0.08 - bodyDepth / 2, 0.55);
      frontBody.renderOrder = 268;
      this.worldGroup.add(frontBody);

      // 2) Thin, crisp, gentle animated wave crest strips RIGHT at surfaceY (zero vertical stretching!)
      const backTex = getLiquidWaveTexture(liquid, 'back').clone();
      backTex.needsUpdate = true;
      backTex.repeat.set(Math.max(6, liquidW / 5.2), 1);
      this.lavaBackTex = backTex;
      const backWave = new THREE.Mesh(
        new THREE.PlaneGeometry(liquidW, waveH),
        new THREE.MeshBasicMaterial({ map: backTex, transparent: true, depthWrite: false }),
      );
      backWave.position.set(centerX, surfaceY - 0.14, 0.13);
      backWave.renderOrder = 211;
      this.worldGroup.add(backWave);
      this.lavaBackMesh = backWave;

      // 3) Subtle upward glow/shimmer flush right ON the wave crest (zero misalignment!)
      const glowH = liquid === 'lava' ? 1.15 : 0.75;
      const glowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(liquidW, glowH),
        new THREE.MeshBasicMaterial({
          map: getLiquidGlowTexture(liquid),
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          opacity: liquid === 'lava' ? 0.65 : 0.48,
        }),
      );
      glowMesh.position.set(centerX, surfaceY + glowH * 0.5 - 0.04, 0.19);
      glowMesh.renderOrder = 213;
      this.worldGroup.add(glowMesh);

      // 4) Front translucent wave crest in front of player Z=0.42 so player visibly splashes INTO the liquid!
      const frontTex = getLiquidWaveTexture(liquid, 'front').clone();
      frontTex.needsUpdate = true;
      frontTex.repeat.set(Math.max(6, liquidW / 4.4), 1);
      this.lavaFrontTex = frontTex;
      const frontWave = new THREE.Mesh(
        new THREE.PlaneGeometry(liquidW, waveH),
        new THREE.MeshBasicMaterial({
          map: frontTex,
          transparent: true,
          opacity: liquid === 'water' ? 0.84 : 0.92,
          depthWrite: false,
        }),
      );
      frontWave.position.set(centerX, surfaceY - 0.22, 0.57);
      frontWave.renderOrder = 271;
      this.worldGroup.add(frontWave);
      this.lavaFrontMesh = frontWave;
    }
  }

  private buildHazardMesh(h: RunnerHazard, _world: number): THREE.Group {
    const g = new THREE.Group();
    if (h.kind === 'spikes') {
      // Always high-contrast steel gray so spikes pop immediately against every world biome
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(h.w, 0.16, 0.48),
        getPlasticMaterial('#0f172a', 0.28, 0.45),
      );
      base.position.y = 0.08;
      g.add(base);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(h.w - 0.06, 0.045, 0.5),
        getPlasticMaterial('#475569', 0.22, 0.6),
      );
      trim.position.y = 0.16;
      g.add(trim);

      const coneGeo = new THREE.ConeGeometry(0.21, 0.62, 6);
      const coneMat = getPlasticMaterial('#cbd5e1', 0.12, 0.72, '#e2e8f0', 0.14);
      const tipGeo = new THREE.ConeGeometry(0.11, 0.28, 6);
      const tipMat = getPlasticMaterial('#f8fafc', 0.08, 0.82, '#ffffff', 0.22);
      for (const ox of [-0.42, 0, 0.42]) {
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(ox, 0.44, 0);
        g.add(cone);

        const tip = new THREE.Mesh(tipGeo, tipMat);
        tip.position.set(ox, 0.62, 0);
        g.add(tip);
      }
      return g;
    }

    if (h.kind === 'fireball' || h.kind === 'ghost-flame') {
      const isGhost = h.kind === 'ghost-flame';
      const coreCol = isGhost ? '#e0f2fe' : '#fef08a';
      const midCol = isGhost ? '#38bdf8' : '#f97316';
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getGlowOrbTexture(),
          color: midCol,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.scale.set(1.7, 1.7, 1);
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 16, 12),
        getPlasticMaterial(coreCol, 0.1, 0.1, midCol, 0.9),
      );
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.62, 8),
        getPlasticMaterial(midCol, 0.15, 0.05, midCol, 0.8),
      );
      tail.position.y = -0.34;
      tail.rotation.x = Math.PI;
      const eyeMat = getPlasticMaterial('#0f172a', 0.2, 0);
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.06), eyeMat);
      eyeL.position.set(-0.12, 0.08, 0.35);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.12;
      g.add(halo, core, tail, eyeL, eyeR);
      return g;
    }

    if (h.kind === 'firebar') {
      const pivot = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.46, 0.46),
        getPlasticMaterial('#334155', 0.3, 0.5),
      );
      g.add(pivot);
      const arm = new THREE.Group();
      arm.name = 'hz-arm';
      const range = h.range ?? 1.55;
      for (const f of [0.35, 0.68, 1.0]) {
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 12, 10),
          getPlasticMaterial('#fde047', 0.1, 0.1, '#f97316', 0.95),
        );
        orb.position.set(range * f, 0, 0);
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: getGlowOrbTexture(),
            color: '#fb923c',
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        sp.scale.set(0.95, 0.95, 1);
        sp.position.copy(orb.position);
        arm.add(orb, sp);
      }
      g.add(arm);
      return g;
    }

    if (h.kind === 'sawblade' || h.kind === 'thorn-saw') {
      const isThorn = h.kind === 'thorn-saw';
      const wheel = new THREE.Group();
      wheel.name = 'hz-spin';
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.44, 0.44, 0.14, 18),
        getPlasticMaterial(isThorn ? '#15803d' : '#cbd5e1', 0.18, isThorn ? 0.15 : 0.8),
      );
      disc.rotation.x = Math.PI / 2;
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.16, 0.2, 12),
        getPlasticMaterial(isThorn ? '#facc15' : '#dc2626', 0.2, 0.3),
      );
      hub.rotation.x = Math.PI / 2;
      wheel.add(disc, hub);
      const toothGeo = new THREE.ConeGeometry(0.12, 0.26, 4);
      const toothMat = getPlasticMaterial(isThorn ? '#dc2626' : '#f8fafc', 0.15, 0.65);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tooth = new THREE.Mesh(toothGeo, toothMat);
        tooth.position.set(Math.cos(a) * 0.48, Math.sin(a) * 0.48, 0);
        tooth.rotation.z = a - Math.PI / 2;
        wheel.add(tooth);
      }
      g.add(wheel);
      return g;
    }

    if (h.kind === 'spiky-bee') {
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 14, 12),
        getPlasticMaterial('#facc15', 0.18, 0.05),
      );
      body.scale.set(1.18, 0.92, 0.92);
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.34, 0.34, 0.18, 14),
        getPlasticMaterial('#0f172a', 0.25, 0),
      );
      stripe.rotation.z = Math.PI / 2;
      const stinger = new THREE.Mesh(
        new THREE.ConeGeometry(0.1, 0.3, 6),
        getPlasticMaterial('#1e293b', 0.2, 0.4),
      );
      stinger.rotation.z = Math.PI / 2;
      stinger.position.x = 0.5;
      const wingMat = getPlasticMaterial('#e0f2fe', 0.1, 0.1, '#ffffff', 0.35);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.34), wingMat);
      wingL.position.set(0, 0.38, 0.16);
      wingL.name = 'hz-wing-l';
      const wingR = wingL.clone();
      wingR.position.z = -0.16;
      wingR.name = 'hz-wing-r';
      g.add(body, stripe, stinger, wingL, wingR);
      return g;
    }

    if (h.kind === 'pufferfish' || h.kind === 'sea-urchin') {
      const isUrchin = h.kind === 'sea-urchin';
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 14, 12),
        getPlasticMaterial(isUrchin ? '#581c87' : '#fb923c', 0.2, 0.08),
      );
      const spikeGeo = new THREE.ConeGeometry(0.08, 0.26, 5);
      const spikeMat = getPlasticMaterial(isUrchin ? '#c084fc' : '#fef08a', 0.2, 0.15);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const sp = new THREE.Mesh(spikeGeo, spikeMat);
        sp.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
        sp.rotation.z = a - Math.PI / 2;
        g.add(sp);
      }
      const eyeMat = getPlasticMaterial('#ffffff', 0.15, 0);
      const pupilMat = getPlasticMaterial('#0f172a', 0.15, 0);
      for (const ex of [-0.14, 0.14]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), eyeMat);
        eye.position.set(ex, 0.1, 0.34);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), pupilMat);
        p.position.set(ex, 0.1, 0.41);
        g.add(eye, p);
      }
      g.add(body);
      return g;
    }

    if (h.kind === 'hawk') {
      const brownMat = getPlasticMaterial('#78350f', 0.24, 0.05);
      const darkBrownMat = getPlasticMaterial('#451a03', 0.26, 0.05);
      const creamMat = getPlasticMaterial('#fde68a', 0.22, 0.02);
      const beakMat = getPlasticMaterial('#f59e0b', 0.16, 0.15);
      const eyeWhiteMat = getPlasticMaterial('#f8fafc', 0.12, 0);
      const pupilMat = getPlasticMaterial('#0f172a', 0.12, 0);

      // Streamlined feathered torso facing left (-X, toward approaching player)
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), brownMat);
      body.scale.set(1.38, 0.86, 0.82);

      // Warm cream chest / belly
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), creamMat);
      belly.position.set(-0.04, -0.07, 0);
      belly.scale.set(1.22, 0.72, 0.76);

      // Rounded head + slight brow ridge
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), brownMat);
      head.position.set(-0.34, 0.14, 0);

      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 5), darkBrownMat);
      crest.position.set(-0.26, 0.34, 0);
      crest.rotation.z = -0.65;

      // Hooked golden beak pointing left
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.26, 6), beakMat);
      beak.position.set(-0.56, 0.11, 0);
      beak.rotation.z = Math.PI / 2 + 0.16;

      // Fierce little eyes on both sides
      for (const ez of [-0.14, 0.14]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), eyeWhiteMat);
        eye.position.set(-0.43, 0.18, ez);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), pupilMat);
        pupil.position.set(-0.47, 0.18, ez + (ez > 0 ? 0.02 : -0.02));
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.04), darkBrownMat);
        brow.position.set(-0.43, 0.23, ez * 1.12);
        brow.rotation.z = 0.28;
        g.add(eye, pupil, brow);
      }

      // Fanned tail feathers in back (+X)
      const tailGroup = new THREE.Group();
      tailGroup.position.set(0.34, 0.02, 0);
      for (const [ty, tz, ry] of [
        [0.03, -0.1, -0.22],
        [0.01, 0, 0],
        [0.03, 0.1, 0.22],
      ]) {
        const feather = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.12), darkBrownMat);
        feather.position.set(0.14, ty, tz);
        feather.rotation.y = ry;
        feather.rotation.z = 0.14;
        tailGroup.add(feather);
      }

      // Articulated flapping wings pivoted at the shoulders
      const makeWing = (side: 1 | -1): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(-0.02, 0.14, side * 0.16);
        const inner = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.42), brownMat);
        inner.position.set(0.02, 0.02, side * 0.22);
        inner.rotation.y = side * -0.12;
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.34), darkBrownMat);
        tip.position.set(0.1, 0.04, side * 0.5);
        tip.rotation.y = side * -0.28;
        pivot.add(inner, tip);
        pivot.name = side > 0 ? 'hz-hawk-wing-l' : 'hz-hawk-wing-r';
        return pivot;
      };

      // Tucked golden talons underneath
      for (const tz of [-0.09, 0.09]) {
        const talon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.06), beakMat);
        talon.position.set(0.06, -0.24, tz);
        g.add(talon);
      }

      g.add(body, belly, head, crest, beak, tailGroup, makeWing(1), makeWing(-1));
      return g;
    }

    if (h.kind === 'jumping-fish') {
      const bodyMat = getPlasticMaterial('#f97316', 0.16, 0.08);
      const bellyMat = getPlasticMaterial('#fef08a', 0.18, 0.04);
      const finMat = getPlasticMaterial('#ef4444', 0.18, 0.05);
      const eyeWhiteMat = getPlasticMaterial('#ffffff', 0.12, 0);
      const pupilMat = getPlasticMaterial('#0f172a', 0.12, 0);

      // Oriented nose-up (+Y) so rotation.z = pos.angle leaps upward and dives downward cleanly
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), bodyMat);
      body.scale.set(0.84, 1.38, 0.68);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bellyMat);
      belly.position.set(-0.1, -0.04, 0);
      belly.scale.set(0.68, 1.16, 0.62);

      // Snout / lips at top (+Y)
      const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.036, 6, 12), finMat);
      mouth.position.set(0, 0.42, 0);
      mouth.rotation.x = Math.PI / 2;

      // Dorsal fin on back (+X)
      const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), finMat);
      dorsal.position.set(0.28, -0.02, 0);
      dorsal.rotation.z = -Math.PI / 2 + 0.18;

      // Animated forked tail fin at bottom (-Y)
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, -0.38, 0);
      tailPivot.name = 'hz-fish-tail';
      const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.07), finMat);
      tailL.position.set(-0.11, -0.14, 0);
      tailL.rotation.z = 0.35;
      const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.07), finMat);
      tailR.position.set(0.11, -0.14, 0);
      tailR.rotation.z = -0.35;
      tailPivot.add(tailL, tailR);

      // Bright side fins
      for (const side of [-1, 1]) {
        const sideFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.18), bellyMat);
        sideFin.position.set(0.06, -0.04, side * 0.22);
        sideFin.rotation.x = side * 0.45;
        g.add(sideFin);
      }

      // Expressive eyes on both sides
      for (const ez of [-0.15, 0.15]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), eyeWhiteMat);
        eye.position.set(-0.08, 0.2, ez);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), pupilMat);
        pupil.position.set(-0.1, 0.22, ez + (ez > 0 ? 0.04 : -0.04));
        g.add(eye, pupil);
      }

      g.add(body, belly, mouth, dorsal, tailPivot);
      return g;
    }

    if (h.kind === 'thunder-spark' || h.kind === 'storm-cloud') {
      const isCloud = h.kind === 'storm-cloud';
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getGlowOrbTexture(),
          color: '#fde047',
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      halo.scale.set(1.5, 1.5, 1);
      g.add(halo);
      if (isCloud) {
        const cMat = getPlasticMaterial('#334155', 0.35, 0.05);
        for (const [cx, cy, cr] of [
          [-0.24, 0.06, 0.28],
          [0, 0.16, 0.34],
          [0.24, 0.06, 0.28],
        ]) {
          const puff = new THREE.Mesh(new THREE.SphereGeometry(cr, 12, 10), cMat);
          puff.position.set(cx, cy, 0);
          g.add(puff);
        }
        const bolt = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 0.48, 4),
          getPlasticMaterial('#fde047', 0.1, 0.2, '#facc15', 0.95),
        );
        bolt.rotation.x = Math.PI;
        bolt.position.y = -0.3;
        g.add(bolt);
      } else {
        const spark = new THREE.Mesh(
          sharedPowerStarGeo,
          getPlasticMaterial('#fde047', 0.1, 0.4, '#38bdf8', 0.9),
        );
        spark.name = 'hz-spin';
        g.add(spark);
      }
      return g;
    }

    // Default: 'poison-spore' (glowing toxic forest orb)
    const sporeHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowOrbTexture(),
        color: '#a3e635',
        transparent: true,
        opacity: 0.76,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sporeHalo.scale.set(1.6, 1.6, 1);
    const orb = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.38, 0),
      getPlasticMaterial('#a855f7', 0.2, 0.1, '#84cc16', 0.65),
    );
    orb.name = 'hz-spin';
    g.add(sporeHalo, orb);
    return g;
  }

  shake(intensity = 0.25, duration = 0.22): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnFlash(x: number, y: number, color: string, baseScale = 1.6, maxLife = 0.2, z = 0.68): void {
    const mat = new THREE.SpriteMaterial({
      map: getGlowOrbTexture(),
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(baseScale, baseScale, 1);
    sprite.renderOrder = 320;
    this.fxGroup.add(sprite);
    this.flashes.push({ sprite, baseScale, life: 0, maxLife });
  }

  private spawnRing(
    x: number,
    y: number,
    z: number,
    color: string,
    baseRadius = 0.55,
    maxScale = 2.8,
    maxLife = 0.4,
    tiltX = 0,
  ): void {
    const ring = new THREE.Mesh(
      new THREE.PlaneGeometry(baseRadius * 2, baseRadius * 2),
      new THREE.MeshBasicMaterial({
        map: getRingGlowTexture(),
        color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.position.set(x, y, z);
    ring.rotation.x = tiltX;
    ring.renderOrder = 310;
    this.fxGroup.add(ring);
    this.shockwaves.push({ mesh: ring, maxScale, life: 0, maxLife });
  }

  /** Twinkling 4-point star sparkles (additive luminous glow). */
  sparkleBurst(x: number, y: number, color: string, count = 8, speedScale = 1, scale = 0.55): void {
    const starTex = getSparkleStarTexture();
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: starTex,
        color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(x + (Math.random() - 0.5) * 0.25, y + (Math.random() - 0.5) * 0.25, 0.72);
      const s = scale * (0.7 + Math.random() * 0.65);
      sprite.scale.set(s, s, 1);
      sprite.renderOrder = 325;
      this.fxGroup.add(sprite);

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = (1.6 + Math.random() * 3.1) * speedScale;
      this.particles.push({
        obj: sprite,
        kind: 'sparkle',
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 1.1 * speedScale,
        vz: (Math.random() - 0.5) * 0.8,
        gravity: 3.4,
        baseScale: s,
        spin: (Math.random() - 0.5) * 8,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.24,
      });
    }
  }

  /** Soft painterly cloud/dust puffs that billow outward and dissolve gently. */
  puffBurst(x: number, y: number, color: string, count = 5, spread = 1.6, scale = 0.55): void {
    const puffTex = getPuffTexture();
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: puffTex,
        color,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(x + (Math.random() - 0.5) * 0.3, y + (Math.random() - 0.5) * 0.15, 0.64);
      const s = scale * (0.75 + Math.random() * 0.5);
      sprite.scale.set(s, s, 1);
      sprite.renderOrder = 305;
      this.fxGroup.add(sprite);

      const side = count > 1 ? (i / (count - 1) - 0.5) * 2 : (Math.random() - 0.5) * 2;
      this.particles.push({
        obj: sprite,
        kind: 'puff',
        vx: side * spread + (Math.random() - 0.5) * 0.6,
        vy: 0.5 + Math.random() * 1.1,
        vz: (Math.random() - 0.5) * 0.3,
        gravity: -0.6,
        baseScale: s,
        spin: (Math.random() - 0.5) * 2.5,
        life: 0,
        maxLife: 0.34 + Math.random() * 0.18,
      });
    }
  }

  /** Crisp golden coin pickup: warm luminous flash + twinkling stars + mini ring. */
  coinEffect(x: number, y: number): void {
    this.spawnFlash(x, y, '#fef08a', 1.35, 0.16);
    this.spawnRing(x, y, 0.62, '#fde047', 0.35, 2.2, 0.28);
    this.sparkleBurst(x, y, '#fef08a', 5, 0.85, 0.48);
    this.sparkleBurst(x, y, '#ffffff', 3, 0.65, 0.34);
  }

  /** Juicy stomp effect: expanding luminous shockwave + floating +5 badge + puffs, shards & stars. */
  stompEffect(x: number, y: number, color: string): void {
    this.spawnFlash(x, y + 0.1, '#fef08a', 2.0, 0.2);
    this.spawnRing(x, y - 0.05, 0.6, '#fef08a', 0.48, 3.1, 0.38);
    this.puffBurst(x, y + 0.05, '#f8fafc', 4, 2.0, 0.72);
    this.burst(x, y + 0.1, color, 8);
    this.sparkleBurst(x, y + 0.2, '#fde047', 7, 1.05, 0.52);
    this.shake(0.24, 0.2);

    const spriteMat = new THREE.SpriteMaterial({
      map: getPlusFiveTexture(),
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(x, y + 0.75, 0.85);
    sprite.scale.set(1.25, 0.75, 1);
    sprite.renderOrder = 350;
    this.fxGroup.add(sprite);
    this.badges.push({ sprite, life: 0, maxLife: 0.78 });
  }

  /** Juicy rare blue coin effect: diamond cyan flash + double ring + star burst + floating +10 badge. */
  blueCoinEffect(x: number, y: number): void {
    this.spawnFlash(x, y, '#7dd3fc', 2.2, 0.22);
    this.spawnRing(x, y, 0.64, '#38bdf8', 0.45, 3.3, 0.42);
    this.spawnRing(x, y, 0.65, '#e0f2fe', 0.28, 2.3, 0.32);
    this.sparkleBurst(x, y, '#38bdf8', 8, 1.05, 0.62);
    this.sparkleBurst(x, y + 0.1, '#ffffff', 5, 0.85, 0.44);
    this.shake(0.16, 0.14);

    const spriteMat = new THREE.SpriteMaterial({
      map: getPlusTenTexture(),
      transparent: true,
      depthTest: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.set(x, y + 0.7, 0.9);
    sprite.scale.set(1.45, 0.82, 1);
    sprite.renderOrder = 350;
    this.fxGroup.add(sprite);
    this.badges.push({ sprite, life: 0, maxLife: 0.88 });
  }

  /** Radiant power-up pickup burst matched to invincibility / lasers / infinite-jumps. */
  powerUpEffect(x: number, y: number, kind: PowerUpKind): void {
    if (kind === 'invincibility') {
      this.spawnFlash(x, y, '#facc15', 2.6, 0.28);
      this.spawnRing(x, y, 0.66, '#22c55e', 0.5, 3.6, 0.44);
      this.spawnRing(x, y, 0.67, '#ec4899', 0.34, 2.7, 0.34);
      this.sparkleBurst(x, y, '#22c55e', 6, 1.2, 0.62);
      this.sparkleBurst(x, y, '#facc15', 6, 1.1, 0.56);
      this.sparkleBurst(x, y, '#ec4899', 6, 1.0, 0.52);
    } else {
      const color = kind === 'lasers' ? '#fb7185' : '#38bdf8';
      this.spawnFlash(x, y, color, 2.6, 0.26);
      this.spawnRing(x, y, 0.66, color, 0.5, 3.6, 0.44);
      this.spawnRing(x, y, 0.67, '#ffffff', 0.3, 2.4, 0.3);
      this.sparkleBurst(x, y, color, 10, 1.2, 0.64);
      this.sparkleBurst(x, y, '#ffffff', 6, 0.9, 0.42);
    }
    this.shake(0.18, 0.15);
  }

  /** Crisp muzzle flash & blaster kickback when firing a laser bolt. */
  laserMuzzleFlash(x: number, y: number): void {
    this.minifig.triggerBlasterRecoil?.();
    this.spawnFlash(x, y, '#fef08a', 1.35, 0.14);
    this.sparkleBurst(x, y, '#fb7185', 4, 0.75, 0.28);
  }

  /** Explosive plasma blast when a laser bolt hits a mob (flash + shockwave + fiery shards + smoke). */
  laserExplosion(x: number, y: number): void {
    this.spawnFlash(x, y, '#ffffff', 2.8, 0.22, 0.76);
    this.spawnFlash(x, y, '#f97316', 3.4, 0.32, 0.74);
    this.spawnRing(x, y, 0.7, '#fde047', 0.48, 3.6, 0.38);
    this.spawnRing(x, y, 0.71, '#ef4444', 0.34, 2.8, 0.3);
    this.puffBurst(x, y, '#334155', 5, 2.1, 0.78);
    this.puffBurst(x, y + 0.1, '#fdba74', 4, 1.8, 0.58);
    this.sparkleBurst(x, y, '#fef08a', 8, 1.35, 0.52);

    let hotMat = this.particleMats.get('#ff4500');
    if (!hotMat) {
      hotMat = getPlasticMaterial('#ff4500', 0.12, 0.1, '#fef08a', 0.9);
      this.particleMats.set('#ff4500', hotMat);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = 4.2 + Math.random() * 5.2;
      const m = new THREE.Mesh(this.shardGeo, hotMat);
      m.position.set(x, y, 0.72);
      this.fxGroup.add(m);
      this.particles.push({
        obj: m,
        kind: 'shard',
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 1.8,
        vz: (Math.random() - 0.5) * 1.8,
        gravity: 13,
        baseScale: 1.05 + Math.random() * 0.6,
        spin: 8,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.24,
      });
    }
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getPlusTenTexture(),
        transparent: true,
        depthTest: false,
      }),
    );
    sprite.position.set(x, y + 0.75, 0.9);
    sprite.scale.set(1.45, 0.82, 1);
    sprite.renderOrder = 350;
    this.fxGroup.add(sprite);
    this.badges.push({ sprite, life: 0, maxLife: 0.88 });
    this.shake(0.24, 0.18);
  }

  /** Fiery thruster flare + billowing smoke burst from the temporary jetpack on jump. */
  jetpackBurst(x: number, y: number): void {
    this.minifig.triggerJetpackThrust?.(0.32);
    this.spawnFlash(x, y + 0.25, '#fb923c', 1.65, 0.18);
    this.puffBurst(x, y + 0.1, '#f1f5f9', 4, 1.5, 0.58);
    this.puffBurst(x, y + 0.05, '#94a3b8', 3, 1.2, 0.68);
    let fireMat = this.particleMats.get('#f97316');
    if (!fireMat) {
      fireMat = getPlasticMaterial('#f97316', 0.12, 0.08, '#fde047', 0.9);
      this.particleMats.set('#f97316', fireMat);
    }
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(this.shardGeo, fireMat);
      m.position.set(x + (Math.random() - 0.5) * 0.3, y + 0.25, 0.42);
      this.fxGroup.add(m);
      this.particles.push({
        obj: m,
        kind: 'shard',
        vx: (Math.random() - 0.5) * 2.4,
        vy: -3.2 - Math.random() * 2.8,
        vz: (Math.random() - 0.5) * 0.8,
        gravity: 4,
        baseScale: 0.65 + Math.random() * 0.35,
        spin: 7,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.14,
      });
    }
  }

  /** Juicy themed interaction VFX for bouncy mushrooms/drums, smashed crates/chests, and boost rings! */
  propInteractEffect(
    id: string,
    interaction: SceneryInteraction,
    x: number,
    y: number,
    color: string,
  ): void {
    if (interaction === 'bouncy') {
      this.propBounceTimers.set(id, 0.36);
      this.spawnFlash(x, y + 0.15, color, 1.85, 0.2);
      this.spawnRing(x, y + 0.08, 0.58, color, 0.45, 2.8, 0.36, -Math.PI * 0.35);
      this.sparkleBurst(x, y + 0.2, color, 7, 1.05, 0.5);
      this.puffBurst(x, y + 0.05, '#ffffff', 4, 1.6, 0.52);
      this.squashY = 1.24;
      this.shake(0.14, 0.12);
    } else if (interaction === 'boost') {
      this.spawnFlash(x, y, color, 2.35, 0.24);
      this.spawnRing(x, y, 0.62, color, 0.48, 3.4, 0.42);
      this.sparkleBurst(x, y, color, 10, 1.25, 0.58);
      this.sparkleBurst(x, y, '#ffffff', 5, 0.9, 0.4);
      this.squashY = 1.22;
      this.shake(0.14, 0.14);
    } else {
      // Smash pop (crates, barrels, beach balls, acorns, piñatas, crystals, royal chests!)
      this.spawnFlash(x, y, '#fef08a', 2.0, 0.2);
      this.spawnRing(x, y, 0.6, color, 0.42, 2.9, 0.36);
      this.puffBurst(x, y, '#f8fafc', 4, 1.9, 0.68);
      this.burst(x, y, color, 9);
      this.sparkleBurst(x, y + 0.15, '#fde047', 8, 1.15, 0.52);
      this.shake(0.18, 0.16);
    }
  }

  /** Molten lava splash fountain + steam clouds when falling into World 5 lava! */
  lavaSplashEffect(x: number, y: number): void {
    this.spawnFlash(x, y + 0.35, '#fb923c', 3.0, 0.28, 0.72);
    this.spawnRing(x, y + 0.15, 0.68, '#fef08a', 0.55, 3.4, 0.44, -Math.PI * 0.36);
    this.puffBurst(x, y + 0.4, '#fed7aa', 6, 2.2, 0.92);
    this.sparkleBurst(x, y + 0.45, '#fde047', 10, 1.35, 0.58);
    // Rising molten lava droplets arcing high out of the lava pool
    let mat = this.particleMats.get('#f97316');
    if (!mat) {
      mat = getPlasticMaterial('#f97316', 0.18, 0.1, '#fef08a', 0.8);
      this.particleMats.set('#f97316', mat);
    }
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(this.shardGeo, mat);
      m.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.15, 0.66);
      this.fxGroup.add(m);
      this.particles.push({
        obj: m,
        kind: 'shard',
        vx: (Math.random() - 0.5) * 6.5,
        vy: 5.5 + Math.random() * 5.2,
        vz: (Math.random() - 0.5) * 1.4,
        gravity: 16,
        baseScale: 1.0 + Math.random() * 0.65,
        spin: 6,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.28,
      });
    }
    this.shake(0.38, 0.28);
  }

  /** Sparkling turquoise water splash fountain when falling into beach/meadow/forest water! */
  waterSplashEffect(x: number, y: number): void {
    this.spawnFlash(x, y + 0.35, '#7dd3fc', 2.6, 0.26, 0.72);
    this.spawnRing(x, y + 0.12, 0.68, '#e0f2fe', 0.52, 3.2, 0.42, -Math.PI * 0.36);
    this.puffBurst(x, y + 0.35, '#e0f2fe', 6, 2.3, 0.85);
    this.sparkleBurst(x, y + 0.45, '#38bdf8', 10, 1.3, 0.54);
    let mat = this.particleMats.get('#38bdf8');
    if (!mat) {
      mat = getPlasticMaterial('#38bdf8', 0.12, 0.1, '#bae6fd', 0.55);
      this.particleMats.set('#38bdf8', mat);
    }
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(this.shardGeo, mat);
      m.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.15, 0.66);
      this.fxGroup.add(m);
      this.particles.push({
        obj: m,
        kind: 'shard',
        vx: (Math.random() - 0.5) * 6.2,
        vy: 5.2 + Math.random() * 4.8,
        vz: (Math.random() - 0.5) * 1.4,
        gravity: 16,
        baseScale: 0.9 + Math.random() * 0.6,
        spin: 6,
        life: 0,
        maxLife: 0.62 + Math.random() * 0.26,
      });
    }
    this.shake(0.26, 0.2);
  }

  doubleJumpEffect(x: number, y: number): void {
    this.puffBurst(x, y + 0.08, '#e0f2fe', 5, 2.1, 0.6);
    this.sparkleBurst(x, y + 0.12, '#7dd3fc', 5, 0.8, 0.4);
    this.spawnRing(x, y + 0.06, 0.56, '#bae6fd', 0.42, 2.4, 0.34, -Math.PI * 0.36);
    this.squashY = 1.2;
  }

  springEffect(x: number, y: number): void {
    this.spawnFlash(x, y + 0.18, '#fef08a', 1.85, 0.2);
    this.sparkleBurst(x, y + 0.2, '#fde047', 8, 1.1, 0.52);
    this.puffBurst(x, y + 0.08, '#fef9c3', 4, 1.8, 0.55);
    this.spawnRing(x, y + 0.12, 0.58, '#facc15', 0.45, 2.9, 0.38, -Math.PI * 0.35);
    this.shake(0.16, 0.15);
    this.squashY = 1.26;
  }

  /** Faceted gem shard burst (used for stomps, enemy hits, and celebration pops). */
  burst(x: number, y: number, color: string, count = 10): void {
    let mat = this.particleMats.get(color);
    if (!mat) {
      mat = getPlasticMaterial(color, 0.18, 0.18, color, 0.35);
      this.particleMats.set(color, mat);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.shardGeo, mat);
      m.position.set(x, y, 0.62);
      this.fxGroup.add(m);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.45;
      const speed = 2.4 + Math.random() * 4.2;
      const s = 0.75 + Math.random() * 0.65;
      m.scale.setScalar(s);
      this.particles.push({
        obj: m,
        kind: 'shard',
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 2.8,
        vz: (Math.random() - 0.5) * 1.6,
        gravity: 14,
        baseScale: s,
        spin: 5 + Math.random() * 4,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.24,
      });
    }
  }

  /** Classic LEGO death shatter: splits the actual character into tumbling head, torso, arms, and legs that bounce outward. */
  breakApartEffect(x: number, y: number): void {
    if (this.isBrokenApart) return;
    this.isBrokenApart = true;
    for (const bp of this.brokenParts) this.fxGroup.remove(bp.obj);
    this.brokenParts = [];

    // Ensure the break-apart happens in plain view even if dying in lava, water, or a gap
    const visibleY = Math.max(y, -0.8);
    const floorY = Math.min(visibleY - 0.15, Math.max(-1.6, visibleY - 1.2));

    this.minifig.group.visible = false;
    this.contactShadow.visible = false;

    const parts = this.minifig.cloneBodyPartsForShatter?.() ?? [];
    const baseZ = this.minifig.group.position.z;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const obj = part.object;
      obj.position.set(
        part.worldPos.x,
        Math.max(part.worldPos.y, visibleY + 0.15),
        baseZ + (Math.random() - 0.5) * 0.15,
      );
      obj.quaternion.copy(part.worldQuat);
      obj.scale.copy(part.worldScale);
      this.fxGroup.add(obj);

      // Give each piece a distinct, readable arc so the head, torso, arms, and legs pop apart cleanly
      let vx = (Math.random() - 0.5) * 7.2;
      let vy = 5.4 + Math.random() * 3.8;
      if (part.label === 'head') {
        vx = (Math.random() - 0.5) * 2.8;
        vy = 8.4 + Math.random() * 1.4;
      } else if (part.label === 'torso') {
        vx = (Math.random() - 0.5) * 2.2;
        vy = 5.6 + Math.random() * 1.2;
      } else if (part.label === 'arm-l') {
        vx = -4.2 - Math.random() * 2.2;
        vy = 6.2 + Math.random() * 1.8;
      } else if (part.label === 'arm-r') {
        vx = 4.2 + Math.random() * 2.2;
        vy = 6.2 + Math.random() * 1.8;
      } else if (part.label === 'leg-l') {
        vx = -2.6 - Math.random() * 1.6;
        vy = 4.4 + Math.random() * 1.5;
      } else if (part.label === 'leg-r') {
        vx = 2.6 + Math.random() * 1.6;
        vy = 4.4 + Math.random() * 1.5;
      }

      this.brokenParts.push({
        obj,
        vx,
        vy,
        vz: (Math.random() - 0.5) * 2.6 + 0.8,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 12,
        rz: (Math.random() - 0.5) * 16,
        floorY,
      });
    }

    // Add extra colorful LEGO stud & brick pop debris + comic flash + dust puffs
    const popColors = ['#facc15', '#ef4444', '#38bdf8', '#f8fafc', '#fb923c'];
    for (let i = 0; i < popColors.length; i++) {
      this.burst(x, visibleY + 0.75, popColors[i], 3);
    }
    this.spawnFlash(x, visibleY + 0.85, '#fef08a', 3.4, 0.28, 0.9);
    this.spawnRing(x, visibleY + 0.75, 0.82, '#ffffff', 0.55, 3.8, 0.42);
    this.puffBurst(x, visibleY + 0.7, '#f8fafc', 7, 2.6, 0.76);
    this.shake(0.45, 0.34);
  }

  /** Finds the nearest walkable platform or interactive perch directly beneath (x, y) to align feet & contact shadow. */
  private findSupportPlatform(
    state: RunnerState,
    x: number,
    y: number,
  ): { topY: number; z: number } | null {
    if (!this.currentStretch) return null;
    let bestTop = -Infinity;
    let bestZ = -0.12;
    for (const p of this.currentStretch.platforms) {
      if (p.tier === 'ceiling' || p.kind === 'wall') continue;
      const ap = state.platforms[p.id];
      if (!ap || ap.crumbleState === 'fallen') continue;
      if (x < ap.x - 0.35 || x > ap.x + p.w + 0.35) continue;
      const topY = ap.y + p.h;
      if (topY <= y + 0.25 && topY > bestTop) {
        bestTop = topY;
        bestZ = this.platformZ.get(p.id) ?? -0.12;
      }
    }
    for (const prop of this.currentStretch.sceneryProps ?? []) {
      if (prop.interaction !== 'perch' && prop.interaction !== 'bouncy') continue;
      if (x < prop.x - prop.hitW * 0.5 - 0.25 || x > prop.x + prop.hitW * 0.5 + 0.25) continue;
      const topY = prop.y + prop.hitH;
      if (topY <= y + 0.25 && topY > bestTop) {
        bestTop = topY;
        bestZ = 0.16;
      }
    }
    return bestTop > -Infinity ? { topY: bestTop, z: bestZ } : null;
  }

  /** Computes the exact perspective-compensated Y lift so feet at objZ sit flush on the 2D platform top at platZ. */
  private computeSurfaceLift(y: number, objZ: number, platZ: number): number {
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    const surfaceTop = y + 0.025;
    const parallax = ((camY - surfaceTop) * (objZ - platZ)) / Math.max(4, camZ - platZ);
    return Math.max(0.03, Math.min(0.28, 0.025 + parallax));
  }

  sync(state: RunnerState, dt: number, pipeDiveProgress = 0, followCamera = true): void {
    this.time += dt;
    if (!this.currentStretch) return;

    // 1) Update smooth look-ahead side-view 2.5D camera FIRST so surface projection has zero frame lag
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
        mesh.position.y = stud.y + Math.sin(this.time * 3.5 + stud.x) * 0.1;
        if (stud.kind === 'blue') {
          const halo = mesh.getObjectByName('blue-halo');
          if (halo) {
            const pulse = 0.94 + Math.sin(this.time * 6 + stud.x) * 0.14;
            halo.scale.set(pulse, pulse, 1);
          }
        }
      }
    }

    // Power-up crystal bubble bob, rotating 3D emblem, flapping wings & orbiting twinkle stars
    for (const pu of this.currentStretch.powerUps ?? []) {
      const pg = this.powerUpMeshes.get(pu.id);
      if (!pg) continue;
      if (state.collectedPowerUpIds.has(pu.id)) {
        pg.visible = false;
      } else {
        pg.visible = true;
        pg.position.y = pu.y + Math.sin(this.time * 3.4 + pu.x) * 0.18;
        const emblem = pg.getObjectByName('pu-emblem');
        if (emblem) {
          emblem.rotation.y = this.time * 2.2 + pu.x * 0.5;
          const wL = emblem.getObjectByName('pu-wing-l');
          const wR = emblem.getObjectByName('pu-wing-r');
          if (wL && wR) {
            const flap = Math.sin(this.time * 10 + pu.x) * 0.32;
            wL.rotation.z = -flap;
            wR.rotation.z = flap;
          }
        }
        const halo = pg.getObjectByName('pu-halo');
        if (halo) {
          halo.rotation.z = this.time * 1.4;
          const hs = 0.96 + Math.sin(this.time * 5.5) * 0.08;
          halo.scale.set(hs, hs, 1);
        }
        const glow = pg.getObjectByName('pu-glow');
        if (glow) {
          const gs = 2.1 + Math.sin(this.time * 5 + pu.x) * 0.25;
          glow.scale.set(gs, gs, 1);
        }
        for (let oi = 0; oi < 2; oi++) {
          const orb = pg.getObjectByName(`pu-orb-${oi}`);
          if (orb) {
            const a = this.time * 2.8 + oi * Math.PI + pu.x;
            orb.position.set(Math.cos(a) * 0.86, Math.sin(a * 1.3) * 0.42, Math.sin(a) * 0.35);
          }
        }
      }
    }

    // Interactive scenery props: bouncy squish pop, floating hover bob, & smashed/boosted fade-out
    for (const prop of this.currentStretch.sceneryProps ?? []) {
      const pg = this.propMeshes.get(prop.id);
      if (!pg) continue;
      if ((prop.interaction === 'smash' || prop.interaction === 'boost') && state.triggeredPropIds.has(prop.id)) {
        pg.visible = false;
        continue;
      }
      pg.visible = true;
      const hoverY = prop.floating ? Math.sin(this.time * 2.6 + prop.x * 0.7) * 0.16 : 0;
      pg.position.y = prop.y + hoverY;

      const bounceRem = this.propBounceTimers.get(prop.id) ?? 0;
      if (bounceRem > 0) {
        const nextRem = Math.max(0, bounceRem - dt);
        this.propBounceTimers.set(prop.id, nextRem);
        const t = 1 - nextRem / 0.36;
        const springWave = Math.sin(t * Math.PI * 2.5) * (1 - t);
        const sy = 1 - springWave * 0.32;
        const sx = 1 + springWave * 0.24;
        pg.scale.set(sx, sy, 1);
      } else if (prop.interaction === 'bouncy') {
        const breathe = Math.sin(this.time * 3.2 + prop.x) * 0.035;
        pg.scale.set(1 - breathe, 1 + breathe, 1);
      } else if (prop.interaction === 'boost') {
        const pulse = 1 + Math.sin(this.time * 4.5 + prop.x) * 0.055;
        pg.scale.set(pulse, pulse, 1);
      } else {
        pg.scale.set(1, 1, 1);
      }
    }

    // Active laser bolts with bright core + additive glowing plasma aura
    const activeIds = new Set<number>();
    for (const l of state.lasers) {
      activeIds.add(l.id);
      let lg = this.laserMeshes.get(l.id);
      if (!lg) {
        lg = new THREE.Group();
        const core = new THREE.Mesh(this.laserGeo, this.laserMat);
        core.rotation.z = Math.PI / 2;
        const outer = new THREE.Mesh(this.laserGeo, this.laserOuterMat);
        outer.rotation.z = Math.PI / 2;
        outer.scale.set(1.85, 1.35, 1.85);
        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: getGlowOrbTexture(),
            color: '#fb7185',
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        halo.scale.set(1.2, 0.75, 1);
        lg.add(outer, core, halo);
        this.fxGroup.add(lg);
        this.laserMeshes.set(l.id, lg);
      }
      lg.position.set(l.x, l.y + this.footLiftY, 0.52);
    }
    for (const [id, lg] of this.laserMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.fxGroup.remove(lg);
        this.laserMeshes.delete(id);
      }
    }

    // Liquid sea wave scrolling (gentle aligned crest strips!) + rising volcanic embers or water sparkles
    if (this.activeLiquid && this.lavaBackTex && this.lavaFrontTex) {
      const surfaceY = PHYSICS_CONSTANTS.lavaSurfaceY;
      const isWater = this.activeLiquid === 'water';
      this.lavaBackTex.offset.x = (this.lavaBackTex.offset.x + dt * (isWater ? 0.11 : 0.08)) % 1;
      this.lavaFrontTex.offset.x = (this.lavaFrontTex.offset.x - dt * (isWater ? 0.16 : 0.125) + 1) % 1;
      if (this.lavaBackMesh) {
        this.lavaBackMesh.position.y = surfaceY - 0.14 + Math.sin(this.time * 2.2) * 0.035;
      }
      if (this.lavaFrontMesh) {
        this.lavaFrontMesh.position.y = surfaceY - 0.22 + Math.cos(this.time * 2.8) * 0.03;
      }
      this.lavaEmberTimer -= dt;
      if (this.lavaEmberTimer <= 0) {
        this.lavaEmberTimer = isWater ? 0.22 : 0.15;
        const ex = this.camera.position.x + (Math.random() - 0.5) * 26;
        const mat = new THREE.SpriteMaterial({
          map: isWater ? getSparkleStarTexture() : getGlowOrbTexture(),
          color: isWater
            ? Math.random() < 0.5
              ? '#e0f2fe'
              : '#7dd3fc'
            : Math.random() < 0.5
              ? '#fde047'
              : '#fb923c',
          transparent: true,
          opacity: isWater ? 0.85 : 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ember = new THREE.Sprite(mat);
        const s = isWater ? 0.24 + Math.random() * 0.2 : 0.2 + Math.random() * 0.24;
        ember.scale.set(s, s, 1);
        ember.position.set(ex, surfaceY + (isWater ? 0.06 : 0.12), 0.34 + Math.random() * 0.2);
        ember.renderOrder = 265;
        this.fxGroup.add(ember);
        this.particles.push({
          obj: ember,
          kind: 'sparkle',
          vx: (Math.random() - 0.5) * (isWater ? 0.45 : 1.0),
          vy: isWater ? 0.55 + Math.random() * 0.7 : 1.5 + Math.random() * 1.8,
          vz: 0,
          gravity: isWater ? 0.3 : -0.25,
          baseScale: s,
          spin: isWater ? 3 : 0,
          life: 0,
          maxLife: isWater ? 0.7 + Math.random() * 0.45 : 0.85 + Math.random() * 0.7,
        });
      }
    }

    // Avoidable hazards animation (leaping fireballs, rotating firebars, spinning sawblades, spiky bees, spikes!)
    for (const h of this.currentStretch.hazards ?? []) {
      const hg = this.hazardMeshes.get(h.id);
      if (!hg) continue;
      if (state.smashedHazardIds.has(h.id)) {
        hg.visible = false;
        continue;
      }
      hg.visible = true;
      const pos = getHazardPositionAt(h, state.elapsed);
      if (h.kind === 'firebar') {
        hg.position.set(h.x, h.y, 0.44);
        const arm = hg.getObjectByName('hz-arm');
        if (arm) arm.rotation.z = pos.angle;
      } else if (h.motion === 'static') {
        const sup = this.findSupportPlatform(state, h.x, h.y);
        const lift = this.computeSurfaceLift(h.y, 0.42, sup?.z ?? -0.12);
        hg.position.set(h.x, h.y + lift - 0.02, 0.42);
      } else {
        hg.position.set(pos.x, pos.y, 0.44);
        if (h.kind === 'fireball' || h.kind === 'ghost-flame' || h.kind === 'jumping-fish') {
          hg.rotation.z = pos.angle;
        }
        const fishTail = hg.getObjectByName('hz-fish-tail');
        if (fishTail) {
          fishTail.rotation.z = Math.sin(this.time * 18 + h.x) * 0.28;
        }
        const spin = hg.getObjectByName('hz-spin');
        if (spin) spin.rotation.z = this.time * 6.5;
        const wL = hg.getObjectByName('hz-wing-l');
        const wR = hg.getObjectByName('hz-wing-r');
        if (wL && wR) {
          const flap = Math.sin(this.time * 26 + h.x) * 0.55;
          wL.rotation.x = flap;
          wR.rotation.x = -flap;
        }
        const hWL = hg.getObjectByName('hz-hawk-wing-l');
        const hWR = hg.getObjectByName('hz-hawk-wing-r');
        if (hWL && hWR) {
          const hawkFlap = Math.sin(this.time * 14 + h.x) * 0.62;
          hWL.rotation.x = hawkFlap;
          hWR.rotation.x = -hawkFlap;
          const vyDir = Math.cos(state.elapsed * (h.speed ?? 2.2) + (h.phase ?? 0));
          hg.rotation.z = -vyDir * 0.16;
        }
      }
    }

    // Enemies patrol / flap wings / squish — grounded enemies sit flush on their platform surface
    for (const s of state.slimes) {
      const mesh = this.slimeMeshes.get(s.id);
      if (!mesh) continue;
      const slimeZ = 0.36;
      const isFlying = Boolean(mesh.getObjectByName('wing-l'));
      let slimeLift = 0;
      if (!isFlying) {
        const sup = this.findSupportPlatform(state, s.x, s.y);
        slimeLift = this.computeSurfaceLift(s.y, slimeZ, sup?.z ?? -0.12);
      }
      mesh.position.set(s.x, s.y + slimeLift, slimeZ);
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

    // Bob 2D pipe arrow smoothly
    const arrow = this.endProp?.getObjectByName('pipe-arrow');
    if (arrow) {
      arrow.position.y = 3.45 + Math.sin(this.time * 4.5) * 0.28;
    }

    // Minifig position, exact perspective surface grounding, contact shadow, vault flip & pose
    const minifigZ = 0.42;
    const support = this.findSupportPlatform(state, state.x, state.y);
    const targetLift = this.computeSurfaceLift(state.y, minifigZ, support?.z ?? -0.12);
    this.footLiftY += (targetLift - this.footLiftY) * Math.min(1, dt * 18);

    if (pipeDiveProgress > 0 && this.currentStretch.endType === 'pipe') {
      // Place minifig well behind the 2D pipe front plane (z=0.34) so no 3D geometry pokes through while going down!
      const diveY = this.currentStretch.endY + 2.35 - pipeDiveProgress * 2.6;
      this.minifig.group.position.set(this.currentStretch.endX, diveY, -0.28);
      this.minifig.group.rotation.y = Math.PI * 0.15;
      this.minifig.group.rotation.z = 0;
      this.minifig.setPose('pipe-in');
      this.contactShadow.visible = false;
    } else {
      const renderY = state.y + this.footLiftY;
      this.minifig.group.position.set(state.x, renderY, minifigZ);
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

      // Soft ground contact shadow tucked right under feet on nearest platform below
      if (support && state.y - support.topY < 4.5 && !isWallSliding) {
        const heightAbove = Math.max(0, state.y - support.topY);
        const factor = Math.max(0, 1 - heightAbove / 4.5);
        const shadowLift = this.computeSurfaceLift(support.topY, 0.36, support.z);
        this.contactShadow.visible = true;
        this.contactShadow.position.set(state.x, support.topY + shadowLift - 0.02, 0.36);
        this.contactShadow.scale.set(0.65 + factor * 0.45, 0.55 + factor * 0.45, 1);
        (this.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.68 * factor;
      } else {
        this.contactShadow.visible = false;
      }

      // Soft painterly landing dust puff + playful squash-stretch on touchdown
      if (!this.wasGrounded && state.grounded && state.respawnFreezeTimer <= 0) {
        this.puffBurst(state.x, renderY + 0.04, '#f8fafc', 4, 1.5, 0.46);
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
          this.wallSlidePuffTimer = 0.095;
          this.puffBurst(state.x + state.wallSlideDir * 0.34, renderY + 0.85, '#e2e8f0', 2, 0.7, 0.4);
        }
      } else {
        this.wallSlidePuffTimer = 0;
      }
    }

    // Advance lightweight GLSL shader uniforms once per frame (smooth on mobile)
    this.laserMat.uniforms.uTime.value = this.time;
    for (const sm of this.powerShaderMats) {
      sm.uniforms.uTime.value = this.time;
    }

    // Drop the old invincibility bubble: character itself glows & flashes green/yellow/pink!
    this.auraMesh.visible = false;
    const isInvinc = state.invinciblePowerTimer > 0;
    const hasJetpack = state.infiniteJumpsPowerTimer > 0;
    const hasBlaster = state.lasersPowerTimer > 0;
    const isJetThrusting = hasJetpack && !state.grounded && state.vy > 0.2;
    this.minifig.setPowerEffects?.({
      invincible: isInvinc,
      jetpack: hasJetpack,
      blaster: hasBlaster,
      thrusting: isJetThrusting,
    });

    if (isInvinc) {
      this.invincTrailTimer -= dt;
      if (this.invincTrailTimer <= 0) {
        this.invincTrailTimer = 0.055;
        const flashColors = ['#22c55e', '#facc15', '#ec4899'];
        const col = flashColors[Math.floor(this.time * 9) % 3];
        this.sparkleBurst(
          this.minifig.group.position.x - state.facing * 0.25,
          this.minifig.group.position.y + state.h * (0.25 + Math.random() * 0.55),
          col,
          2,
          0.72,
          0.32,
        );
      }
    } else {
      this.invincTrailTimer = 0;
    }

    if (isJetThrusting) {
      this.jetpackTrailTimer -= dt;
      if (this.jetpackTrailTimer <= 0) {
        this.jetpackTrailTimer = 0.05;
        this.puffBurst(
          this.minifig.group.position.x - state.facing * 0.28,
          this.minifig.group.position.y + 0.42,
          Math.random() < 0.5 ? '#f1f5f9' : '#fed7aa',
          1,
          0.9,
          0.42,
        );
      }
    } else {
      this.jetpackTrailTimer = 0;
    }

    if (this.isBrokenApart) {
      this.minifig.group.visible = false;
      this.contactShadow.visible = false;
    } else {
      this.minifig.group.visible =
        state.respawnFreezeTimer > 0 ||
        state.invulnTimer <= 0 ||
        Math.floor(state.invulnTimer * 16) % 2 === 0;
      this.minifig.update(dt);
    }

    // Update broken-apart LEGO character pieces (tumbling arcs + ground bounces)
    for (const bp of this.brokenParts) {
      bp.vy -= 22.0 * dt;
      bp.obj.position.x += bp.vx * dt;
      bp.obj.position.y += bp.vy * dt;
      bp.obj.position.z += bp.vz * dt;
      bp.obj.rotation.x += bp.rx * dt;
      bp.obj.rotation.y += bp.ry * dt;
      bp.obj.rotation.z += bp.rz * dt;
      if (bp.obj.position.y <= bp.floorY && bp.vy < 0) {
        bp.obj.position.y = bp.floorY;
        bp.vy = -bp.vy * 0.42;
        bp.vx *= 0.72;
        bp.vz *= 0.72;
        bp.rx *= 0.65;
        bp.ry *= 0.65;
        bp.rz *= 0.65;
      }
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

    // Update luminous shockwave rings (snappy ease-out expansion)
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
      const eased = 1 - (1 - k) * (1 - k);
      const scale = 0.45 + eased * sw.maxScale;
      sw.mesh.scale.set(scale, scale, 1);
      (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.92;
    }

    // Update instant impact glow flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const fl = this.flashes[i];
      fl.life += dt;
      if (fl.life >= fl.maxLife) {
        this.fxGroup.remove(fl.sprite);
        (fl.sprite.material as THREE.Material).dispose();
        this.flashes.splice(i, 1);
        continue;
      }
      const k = fl.life / fl.maxLife;
      const s = fl.baseScale * (0.6 + k * 0.95);
      fl.sprite.scale.set(s, s, 1);
      (fl.sprite.material as THREE.SpriteMaterial).opacity = (1 - k) * (1 - k);
    }

    // Update floating +5 / +10 badges
    for (let i = this.badges.length - 1; i >= 0; i--) {
      const b = this.badges[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.fxGroup.remove(b.sprite);
        (b.sprite.material as THREE.Material).dispose();
        this.badges.splice(i, 1);
        continue;
      }
      const k = b.life / b.maxLife;
      b.sprite.position.y += 2.2 * dt * (1 - k * 0.45);
      (b.sprite.material as THREE.SpriteMaterial).opacity = k < 0.7 ? 1 : (1 - k) / 0.3;
    }

    // Update sparkles, cloud puffs, and faceted gem shards
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.fxGroup.remove(pt.obj);
        if (pt.kind !== 'shard') {
          ((pt.obj as THREE.Sprite).material as THREE.Material).dispose();
        }
        this.particles.splice(i, 1);
        continue;
      }
      const k = pt.life / pt.maxLife;
      pt.vy -= pt.gravity * dt;
      pt.obj.position.x += pt.vx * dt;
      pt.obj.position.y += pt.vy * dt;
      pt.obj.position.z += pt.vz * dt;

      if (pt.kind === 'sparkle') {
        const sp = pt.obj as THREE.Sprite;
        const twinkle = 0.75 + Math.sin(this.time * 28 + i) * 0.25;
        const s = pt.baseScale * (1 - k * 0.75) * twinkle;
        sp.scale.set(s, s, 1);
        (sp.material as THREE.SpriteMaterial).opacity = 1 - k * k;
        (sp.material as THREE.SpriteMaterial).rotation += pt.spin * dt;
      } else if (pt.kind === 'puff') {
        const sp = pt.obj as THREE.Sprite;
        const s = pt.baseScale * (0.75 + k * 1.05);
        sp.scale.set(s, s, 1);
        (sp.material as THREE.SpriteMaterial).opacity = (1 - k) * 0.65;
        (sp.material as THREE.SpriteMaterial).rotation += pt.spin * dt;
      } else {
        pt.obj.rotation.x += pt.spin * dt;
        pt.obj.rotation.y += pt.spin * 0.8 * dt;
        pt.obj.scale.setScalar(pt.baseScale * (1 - k));
      }
    }
  }
}
