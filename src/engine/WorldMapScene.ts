import * as THREE from 'three';
import { ALL_LEVELS } from '../core/levelGenerator';
import type { MinifigLoadout, SaveState, WorldId } from '../core/types';
import { createBrickBlock, createSkyTexture, getPlasticMaterial } from './BrickMaterials';
import { createMinifig, type MinifigController } from './MinifigBuilder';

interface IslandLayout {
  world: WorldId;
  pos: THREE.Vector3;
  radius: number;
  baseColor: string;
  topColor: string;
}

const ISLANDS: IslandLayout[] = [
  { world: 1, pos: new THREE.Vector3(-8.4, 0, 4.4), radius: 2.95, baseColor: '#92400e', topColor: '#22c55e' },
  { world: 2, pos: new THREE.Vector3(0.0, 0, 4.6), radius: 2.9, baseColor: '#ca8a04', topColor: '#fde047' },
  { world: 3, pos: new THREE.Vector3(8.4, 0.2, 4.2), radius: 2.95, baseColor: '#78350f', topColor: '#15803d' },
  { world: 4, pos: new THREE.Vector3(8.2, 0.9, -4.4), radius: 2.9, baseColor: '#cbd5e1', topColor: '#f8fafc' },
  { world: 5, pos: new THREE.Vector3(0.0, 0.3, -4.6), radius: 2.95, baseColor: '#292524', topColor: '#44403c' },
  { world: 6, pos: new THREE.Vector3(-8.2, 0.7, -4.2), radius: 3.15, baseColor: '#475569', topColor: '#64748b' },
];

interface IslandVisual {
  world: WorldId;
  baseY: number;
  dotCenter: THREE.Vector3;
  dotMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  lockGroup: THREE.Group;
  starMeshes: THREE.Mesh[];
  islandGroup: THREE.Group;
  badgeSprite: THREE.Sprite;
  wobbleTimer: number;
}

export class WorldMapScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 140);
  private readonly worldGroup = new THREE.Group();
  private readonly minifig: MinifigController;
  private readonly islands = new Map<WorldId, IslandVisual>();
  private readonly bridgeMeshes: { from: WorldId; to: WorldId; meshes: THREE.Mesh[] }[] = [];
  private readonly bridgeCurves = new Map<string, THREE.CatmullRomCurve3>();
  private readonly foamRings: THREE.Mesh[] = [];
  private oceanTiles: THREE.InstancedMesh | null = null;
  private oceanBasePositions: { x: number; z: number }[] = [];
  private readonly oceanDummy = new THREE.Object3D();
  private readonly raycaster = new THREE.Raycaster();

  private unlockedWorlds = new Set<WorldId>([1]);
  private currentWorld: WorldId = 1;
  private travelQueue: WorldId[] = [];
  private travelSegment: {
    from: WorldId;
    to: WorldId;
    curve: THREE.CatmullRomCurve3;
    t: number;
  } | null = null;
  private enteringTimer = 0;
  private camFocus = new THREE.Vector3(-12, 0, 1);
  private manualPanX = 0;
  private manualPanZ = 0;
  private time = 0;
  private onArriveCb: ((world: WorldId) => void) | null = null;

  constructor(initialLoadout: MinifigLoadout) {
    this.scene.background = createSkyTexture('#0284c7', '#38bdf8');
    this.scene.fog = new THREE.Fog('#38bdf8', 36, 92);

    const hemi = new THREE.HemisphereLight('#ffffff', '#0369a1', 1.1);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight('#fffbeb', 1.35);
    sun.position.set(14, 28, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 85;
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -18;
    this.scene.add(sun);

    this.scene.add(this.worldGroup);
    this.buildOcean();
    this.buildIslandsAndBridges();

    this.minifig = createMinifig(initialLoadout);
    this.minifig.group.scale.setScalar(1.02);
    this.scene.add(this.minifig.group);
    this.snapToWorld(1);
  }

  private buildOcean(): void {
    const sea = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 90),
      getPlasticMaterial('#0ea5e9', 0.28, 0.08),
    );
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.55;
    sea.receiveShadow = true;
    this.worldGroup.add(sea);

    // Decorative lighter turquoise water plates scattered across ocean
    const tileMat = getPlasticMaterial('#38bdf8', 0.3, 0.04);
    const tileGeo = new THREE.BoxGeometry(2.6, 0.08, 1.4);
    const inst = new THREE.InstancedMesh(tileGeo, tileMat, 36);
    this.oceanBasePositions = [];
    for (let i = 0; i < 36; i++) {
      const x = -26 + (i % 9) * 6.5 + ((i * 7) % 3) * 0.9;
      const z = -16 + Math.floor(i / 9) * 9.5 + ((i * 5) % 4);
      this.oceanBasePositions.push({ x, z });
      this.oceanDummy.position.set(x, -0.52, z);
      this.oceanDummy.updateMatrix();
      inst.setMatrixAt(i, this.oceanDummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.oceanTiles = inst;
    this.worldGroup.add(inst);
  }

  private createWorldBadge(world: WorldId, accentColor: string): THREE.Sprite {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    // Bright circular badge with thick white border and subtle shadow
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.45)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 - 2, 46, 0, Math.PI * 2);
    ctx.fillStyle = accentColor;
    ctx.fill();
    ctx.restore();

    ctx.lineWidth = 8;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 - 2, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 6;
    ctx.strokeText(String(world), size / 2, size / 2 + 2);
    ctx.fillText(String(world), size / 2, size / 2 + 2);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.55, 1.55, 1);
    sprite.renderOrder = 20;
    return sprite;
  }

  private buildIslandProps(world: WorldId, g: THREE.Group, topY: number): void {
    if (world === 1) {
      // Brick oak trees & colorful wildflowers
      const trunkMat = getPlasticMaterial('#78350f', 0.45, 0);
      const leafMat = getPlasticMaterial('#16a34a', 0.38, 0);
      for (const [tx, tz, sc] of [
        [-1.6, -1.2, 1.0],
        [1.5, -1.5, 0.85],
        [-1.8, 0.9, 0.78],
      ]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.95 * sc, 10), trunkMat);
        trunk.position.set(tx, topY + 0.45 * sc, tz);
        trunk.castShadow = true;
        const crown = createBrickBlock(1.15 * sc, 0.85 * sc, 1.15 * sc, '#16a34a', true);
        crown.position.set(tx, topY + 1.15 * sc, tz);
        g.add(trunk, crown);
      }
      // Cute red & yellow flower studs
      const flowers: [number, number, string][] = [
        [1.4, 0.8, '#ef4444'],
        [1.8, 0.4, '#facc15'],
        [-0.8, -1.7, '#ec4899'],
      ];
      for (const [fx, fz, col] of flowers) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.25, 8), leafMat);
        stem.position.set(fx, topY + 0.12, fz);
        const bud = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 10), getPlasticMaterial(col));
        bud.position.set(fx, topY + 0.28, fz);
        g.add(stem, bud);
      }
    } else if (world === 2) {
      // Curved palm tree + red/white striped beach umbrella + bright starfish
      const trunkMat = getPlasticMaterial('#a16207', 0.45, 0);
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.015, 0.19 - i * 0.015, 0.42, 10), trunkMat);
        seg.position.set(-1.35 + i * 0.12, topY + 0.2 + i * 0.36, -1.2);
        seg.rotation.z = -0.18;
        seg.castShadow = true;
        g.add(seg);
      }
      const frondMat = getPlasticMaterial('#22c55e', 0.36, 0);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.32), frondMat);
        frond.position.set(-0.9 + Math.cos(a) * 0.48, topY + 1.65, -1.2 + Math.sin(a) * 0.48);
        frond.rotation.y = -a;
        frond.rotation.z = -0.35;
        g.add(frond);
      }
      // Beach umbrella
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8), getPlasticMaterial('#f8fafc'));
      pole.position.set(1.45, topY + 0.65, -1.1);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.42, 8), getPlasticMaterial('#ef4444'));
      canopy.position.set(1.45, topY + 1.35, -1.1);
      canopy.castShadow = true;
      g.add(pole, canopy);
    } else if (world === 3) {
      // Tiered brick pine trees + giant spotted mushroom!
      for (const [tx, tz, sc] of [
        [-1.55, -1.25, 1.05],
        [1.55, -1.3, 0.92],
        [-1.7, 0.85, 0.82],
      ]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.55 * sc, 10), getPlasticMaterial('#78350f'));
        trunk.position.set(tx, topY + 0.28 * sc, tz);
        const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.72 * sc, 0.85 * sc, 6), getPlasticMaterial('#166534'));
        c1.position.set(tx, topY + 0.85 * sc, tz);
        c1.castShadow = true;
        const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.54 * sc, 0.72 * sc, 6), getPlasticMaterial('#15803d'));
        c2.position.set(tx, topY + 1.38 * sc, tz);
        c2.castShadow = true;
        g.add(trunk, c1, c2);
      }
      // Giant red toadstool
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.65, 12), getPlasticMaterial('#fef3c7'));
      stalk.position.set(1.45, topY + 0.32, 0.85);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), getPlasticMaterial('#dc2626'));
      cap.position.set(1.45, topY + 0.58, 0.85);
      cap.castShadow = true;
      g.add(stalk, cap);
    } else if (world === 4) {
      // Fluffy cloud puffs + 5-color 3D brick rainbow arch!
      const puffMat = getPlasticMaterial('#ffffff', 0.4, 0);
      for (const [px, pz, r] of [
        [-1.9, -1.0, 0.75],
        [1.9, -1.1, 0.72],
        [-1.8, 1.0, 0.62],
        [1.8, 0.9, 0.65],
      ]) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), puffMat);
        puff.position.set(px, topY + 0.15, pz);
        g.add(puff);
      }
      const rainbowColors = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6'];
      rainbowColors.forEach((col, idx) => {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(1.75 - idx * 0.14, 0.08, 10, 26, Math.PI),
          getPlasticMaterial(col, 0.28, 0.05),
        );
        arc.position.set(0, topY + 0.1, -1.4);
        arc.castShadow = true;
        g.add(arc);
      });
    } else if (world === 5) {
      // Stepped brick volcano cone + glowing lava crater & crystal shards!
      const volBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.45, 1.35, 10), getPlasticMaterial('#292524', 0.6, 0));
      volBase.position.set(-1.1, topY + 0.65, -1.25);
      volBase.castShadow = true;
      const lava = new THREE.Mesh(
        new THREE.CylinderGeometry(0.68, 0.68, 0.18, 12),
        getPlasticMaterial('#f97316', 0.18, 0, '#ef4444', 0.95),
      );
      lava.position.set(-1.1, topY + 1.28, -1.25);
      g.add(volBase, lava);

      for (const [cx, cz, h] of [
        [1.4, -1.2, 0.85],
        [1.8, -0.7, 0.55],
        [-1.8, 0.8, 0.62],
      ]) {
        const crystal = new THREE.Mesh(
          new THREE.ConeGeometry(0.22, h, 5),
          getPlasticMaterial('#fb923c', 0.15, 0.2, '#f97316', 0.65),
        );
        crystal.position.set(cx, topY + h / 2, cz);
        g.add(crystal);
      }
    } else if (world === 6) {
      // Grand Royal Brick Castle keep + twin turrets + purple roofs + gold flags!
      const wallMat = getPlasticMaterial('#cbd5e1', 0.38, 0.05);
      const roofMat = getPlasticMaterial('#7c3aed', 0.3, 0.05);
      const goldMat = getPlasticMaterial('#facc15', 0.2, 0.6);

      const keep = createBrickBlock(1.8, 1.3, 1.2, '#cbd5e1', false);
      keep.position.set(0, topY + 0.65, -1.35);
      g.add(keep);

      for (const tx of [-1.25, 1.25]) {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 1.9, 12), wallMat);
        tower.position.set(tx, topY + 0.95, -1.3);
        tower.castShadow = true;
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.95, 12), roofMat);
        roof.position.set(tx, topY + 2.35, -1.3);
        roof.castShadow = true;
        const spire = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), goldMat);
        spire.position.set(tx, topY + 2.86, -1.3);
        g.add(tower, roof, spire);
      }
      const gate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.14), getPlasticMaterial('#78350f'));
      gate.position.set(0, topY + 0.36, -0.74);
      g.add(gate);
    }
  }

  private buildIslandsAndBridges(): void {
    const foamMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.7 });

    for (const cfg of ISLANDS) {
      const ig = new THREE.Group();
      ig.position.copy(cfg.pos);

      // Gentle sea foam halo ring around island waterline
      const foam = new THREE.Mesh(new THREE.RingGeometry(cfg.radius + 0.1, cfg.radius + 0.42, 28), foamMat);
      foam.rotation.x = -Math.PI / 2;
      foam.position.y = -0.52 - cfg.pos.y;
      ig.add(foam);
      this.foamRings.push(foam);

      // Chunky brick-layered circular/octagonal island base
      const lowerBase = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.radius, cfg.radius + 0.35, 0.9 + cfg.pos.y, 12),
        getPlasticMaterial(cfg.baseColor, 0.46, 0.0),
      );
      lowerBase.position.y = -0.45 - cfg.pos.y / 2;
      lowerBase.receiveShadow = true;
      lowerBase.castShadow = true;
      ig.add(lowerBase);

      const topPlate = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.radius - 0.1, cfg.radius + 0.04, 0.42, 12),
        getPlasticMaterial(cfg.topColor, 0.38, 0.0),
      );
      topPlate.position.y = 0.21;
      topPlate.receiveShadow = true;
      topPlate.castShadow = true;
      ig.add(topPlate);

      const topY = 0.42;
      this.buildIslandProps(cfg.world, ig, topY);

      // Prominent Mario-style World Node Dot pad right in front-center of the island!
      const dotLocal = new THREE.Vector3(0, topY + 0.08, 0.92);
      const dotMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.04, 0.2, 26),
        getPlasticMaterial('#22c55e', 0.25, 0.12),
      );
      dotMesh.position.copy(dotLocal);
      dotMesh.receiveShadow = true;
      dotMesh.castShadow = true;
      ig.add(dotMesh);

      const ringMesh = new THREE.Mesh(
        new THREE.TorusGeometry(1.12, 0.09, 10, 28),
        getPlasticMaterial('#fde047', 0.18, 0.35, '#facc15', 0.45),
      );
      ringMesh.rotation.x = Math.PI / 2;
      ringMesh.position.set(dotLocal.x, dotLocal.y + 0.05, dotLocal.z);
      ig.add(ringMesh);

      // 3 tiny star pips orbiting above the node showing 0..3 levels completed!
      const starMeshes: THREE.Mesh[] = [];
      for (let i = 0; i < 3; i++) {
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.22),
          getPlasticMaterial('#facc15', 0.18, 0.55, '#f59e0b', 0.25),
        );
        star.position.set((i - 1) * 0.62, topY + 0.65, 2.05);
        ig.add(star);
        starMeshes.push(star);
      }

      // 3D Padlock shown when the world is still locked
      const lockGroup = new THREE.Group();
      const lockBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.56, 0.26),
        getPlasticMaterial('#94a3b8', 0.35, 0.4),
      );
      lockBody.position.y = 0.3;
      const shackle = new THREE.Mesh(
        new THREE.TorusGeometry(0.22, 0.07, 8, 16, Math.PI),
        getPlasticMaterial('#cbd5e1', 0.25, 0.6),
      );
      shackle.position.y = 0.56;
      lockGroup.add(lockBody, shackle);
      lockGroup.position.set(dotLocal.x, dotLocal.y + 0.2, dotLocal.z);
      ig.add(lockGroup);

      // Generous invisible tap target covering the whole island & dot for easy phone taps
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(cfg.radius + 0.4, cfg.radius + 0.4, 3.0, 14),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hitMesh.position.set(0, 1.0, 0.2);
      hitMesh.userData.worldId = cfg.world;
      ig.add(hitMesh);

      // Crisp floating world number badge (1-6) so kids instantly see island order
      const badgeSprite = this.createWorldBadge(cfg.world, cfg.world === 4 ? '#38bdf8' : cfg.topColor);
      badgeSprite.position.set(0, topY + 2.85, -0.35);
      ig.add(badgeSprite);

      this.worldGroup.add(ig);
      const dotWorldPos = cfg.pos.clone().add(new THREE.Vector3(dotLocal.x, dotLocal.y + 0.1, dotLocal.z));
      this.islands.set(cfg.world, {
        world: cfg.world,
        baseY: cfg.pos.y,
        dotCenter: dotWorldPos,
        dotMesh,
        ringMesh,
        hitMesh,
        lockGroup,
        starMeshes,
        islandGroup: ig,
        badgeSprite,
        wobbleTimer: 0,
      });
    }

    // Build curved stepping-stone brick bridges connecting World i -> World i+1
    for (let i = 0; i < ISLANDS.length - 1; i++) {
      const fromW = ISLANDS[i].world;
      const toW = ISLANDS[i + 1].world;
      const p0 = this.islands.get(fromW)!.dotCenter;
      const p1 = this.islands.get(toW)!.dotCenter;
      const mid = p0.clone().lerp(p1, 0.5);
      mid.y = Math.max(p0.y, p1.y) + 0.28;
      mid.z += i % 2 === 0 ? 1.15 : -1.15;

      const curve = new THREE.CatmullRomCurve3([p0, mid, p1]);
      this.bridgeCurves.set(`${fromW}-${toW}`, curve);

      const steps: THREE.Mesh[] = [];
      const count = 7;
      for (let s = 1; s < count; s++) {
        const t = s / count;
        const pt = curve.getPointAt(t);
        const stone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.46, 0.52, 0.24, 10),
          getPlasticMaterial('#f59e0b', 0.34, 0.05),
        );
        stone.position.set(pt.x, pt.y - 0.14, pt.z);
        stone.receiveShadow = true;
        stone.castShadow = true;
        this.worldGroup.add(stone);
        steps.push(stone);
      }
      this.bridgeMeshes.push({ from: fromW, to: toW, meshes: steps });
    }
  }

  setLoadout(loadout: MinifigLoadout): void {
    this.minifig.setLoadout(loadout);
  }

  setOnArrive(cb: (world: WorldId) => void): void {
    this.onArriveCb = cb;
  }

  getSelectedWorld(): WorldId {
    return this.currentWorld;
  }

  isTraveling(): boolean {
    return this.travelSegment !== null || this.travelQueue.length > 0;
  }

  /** Syncs unlocked worlds, completion star pips, and active bridge colors from SaveState. */
  syncProgress(save: SaveState, unlockAllPreview = false): void {
    this.unlockedWorlds.clear();
    for (const cfg of ISLANDS) {
      const worldLevels = ALL_LEVELS.filter((l) => l.world === cfg.world);
      const isUnlocked =
        unlockAllPreview ||
        worldLevels.some((l) => save.unlockedLevelIds.includes(l.id));
      if (isUnlocked) this.unlockedWorlds.add(cfg.world);

      const completedCount = worldLevels.filter((l) => save.completedLevelIds.includes(l.id)).length;
      const vis = this.islands.get(cfg.world)!;
      vis.lockGroup.visible = !isUnlocked;

      if (!isUnlocked) {
        vis.dotMesh.material = getPlasticMaterial('#64748b', 0.55, 0.05);
      } else if (completedCount === 3) {
        vis.dotMesh.material = getPlasticMaterial('#facc15', 0.2, 0.45, '#f59e0b', 0.2);
      } else {
        vis.dotMesh.material = getPlasticMaterial('#22c55e', 0.24, 0.08, '#16a34a', 0.18);
      }

      vis.starMeshes.forEach((star, idx) => {
        star.visible = isUnlocked;
        const earned = idx < completedCount;
        star.material = earned
          ? getPlasticMaterial('#facc15', 0.16, 0.6, '#f59e0b', 0.35)
          : getPlasticMaterial('#cbd5e1', 0.5, 0.05);
      });
    }

    for (const b of this.bridgeMeshes) {
      const open = this.unlockedWorlds.has(b.to);
      const mat = open
        ? getPlasticMaterial('#f59e0b', 0.32, 0.06)
        : getPlasticMaterial('#475569', 0.65, 0.0);
      for (const m of b.meshes) m.material = mat;
    }
  }

  snapToWorld(world: WorldId): void {
    this.currentWorld = world;
    this.travelQueue = [];
    this.travelSegment = null;
    this.enteringTimer = 0;
    this.manualPanX = 0;
    this.manualPanZ = 0;
    const vis = this.islands.get(world)!;
    this.minifig.group.position.copy(vis.dotCenter);
    this.minifig.group.rotation.y = 0;
    this.minifig.setPose('idle');
    this.camFocus.copy(vis.dotCenter);
  }

  /**
   * Moves step-by-step along connected islands to `target`.
   * Returns `'enter'` if already standing on `target`, `'moving'` if walking there, or `'locked'`.
   */
  interactWorld(target: WorldId): 'enter' | 'moving' | 'locked' {
    if (!this.unlockedWorlds.has(target)) {
      const vis = this.islands.get(target);
      if (vis) vis.wobbleTimer = 0.45;
      return 'locked';
    }
    if (target === this.currentWorld && !this.isTraveling()) {
      this.enteringTimer = 0.42;
      this.minifig.setPose('cheer');
      return 'enter';
    }

    // Build sequential path of islands from current position -> target
    const start = this.travelSegment ? this.travelSegment.to : this.currentWorld;
    this.travelQueue = [];
    if (target > start) {
      for (let w = start + 1; w <= target; w++) this.travelQueue.push(w as WorldId);
    } else if (target < start) {
      for (let w = start - 1; w >= target; w--) this.travelQueue.push(w as WorldId);
    }
    this.manualPanX = 0;
    this.manualPanZ = 0;
    if (!this.travelSegment) this.startNextSegment();
    return 'moving';
  }

  private startNextSegment(): void {
    const next = this.travelQueue.shift();
    if (!next) {
      this.travelSegment = null;
      this.minifig.setPose('idle');
      this.minifig.group.rotation.y = 0;
      this.onArriveCb?.(this.currentWorld);
      return;
    }
    const forwardKey = `${this.currentWorld}-${next}`;
    const reverseKey = `${next}-${this.currentWorld}`;
    const existing = this.bridgeCurves.get(forwardKey);
    let curve: THREE.CatmullRomCurve3;
    if (existing) {
      curve = existing;
    } else {
      const rev = this.bridgeCurves.get(reverseKey)!;
      curve = new THREE.CatmullRomCurve3([...rev.points].reverse());
    }
    this.travelSegment = { from: this.currentWorld, to: next, curve, t: 0 };
    this.minifig.setPose('run');
  }

  /** Raycasts a pointer click on the canvas and returns the clicked WorldId (or null). */
  pickWorldAt(clientX: number, clientY: number, canvasRect: DOMRect): WorldId | null {
    const ndc = new THREE.Vector2(
      ((clientX - canvasRect.left) / canvasRect.width) * 2 - 1,
      -((clientY - canvasRect.top) / canvasRect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(
      [...this.islands.values()].map((v) => v.hitMesh),
      false,
    );
    if (hits.length === 0) return null;
    return (hits[0].object.userData.worldId as WorldId) ?? null;
  }

  panBy(dx: number, dy: number): void {
    this.manualPanX = THREE.MathUtils.clamp(this.manualPanX - dx * 0.032, -16, 16);
    this.manualPanZ = THREE.MathUtils.clamp(this.manualPanZ - dy * 0.025, -5, 5);
  }

  update(dt: number): void {
    this.time += dt;

    // Animate sea foam pulse
    for (let i = 0; i < this.foamRings.length; i++) {
      const s = 1 + Math.sin(this.time * 2.1 + i) * 0.035;
      this.foamRings[i].scale.set(s, s, 1);
    }

    // Subtle ocean plate wave shimmer
    if (this.oceanTiles) {
      for (let i = 0; i < this.oceanBasePositions.length; i++) {
        const base = this.oceanBasePositions[i];
        const wave = Math.sin(this.time * 1.5 + i * 0.7) * 0.035;
        this.oceanDummy.position.set(base.x, -0.52 + wave, base.z);
        this.oceanDummy.updateMatrix();
        this.oceanTiles.setMatrixAt(i, this.oceanDummy.matrix);
      }
      this.oceanTiles.instanceMatrix.needsUpdate = true;
    }

    // Animate islands' floating bob, glowing active rings, badges, orbiting stars, and locked wobble
    let currentBob = 0;
    for (const [wId, vis] of this.islands.entries()) {
      const isSelected = wId === this.currentWorld && !this.isTraveling();
      const bob = Math.sin(this.time * 1.55 + wId * 1.15) * 0.09;
      vis.islandGroup.position.y = vis.baseY + bob;
      if (wId === this.currentWorld) currentBob = bob;

      vis.badgeSprite.position.y = 3.27 + Math.sin(this.time * 2.4 + wId) * 0.1;
      const badgeScale = isSelected ? 1.72 + Math.sin(this.time * 4.5) * 0.08 : 1.48;
      vis.badgeSprite.scale.set(badgeScale, badgeScale, 1);
      vis.badgeSprite.material.opacity = this.unlockedWorlds.has(wId) ? 1.0 : 0.55;

      vis.ringMesh.visible = this.unlockedWorlds.has(wId);
      if (isSelected) {
        const pulse = 1.06 + Math.sin(this.time * 5.2) * 0.1;
        vis.ringMesh.scale.set(pulse, pulse, 1);
      } else {
        vis.ringMesh.scale.set(0.92, 0.92, 1);
      }
      vis.starMeshes.forEach((star, idx) => {
        star.rotation.y = this.time * 2.2 + idx;
        star.position.y = 1.08 + Math.sin(this.time * 3 + idx) * 0.08;
      });
      if (vis.wobbleTimer > 0) {
        vis.wobbleTimer = Math.max(0, vis.wobbleTimer - dt);
        vis.islandGroup.rotation.z = Math.sin(vis.wobbleTimer * 44) * 0.08;
      } else {
        vis.islandGroup.rotation.z = 0;
      }
    }

    // Step character along bridge curve when moving island-to-island!
    if (this.travelSegment) {
      this.travelSegment.t += dt * 1.45;
      if (this.travelSegment.t >= 1) {
        this.currentWorld = this.travelSegment.to;
        const dest = this.islands.get(this.currentWorld)!.dotCenter;
        this.minifig.group.position.copy(dest);
        this.startNextSegment();
      } else {
        const t = this.travelSegment.t;
        const pos = this.travelSegment.curve.getPointAt(t);
        const hop = Math.abs(Math.sin(t * Math.PI * 3)) * 0.34;
        this.minifig.group.position.set(pos.x, pos.y + hop, pos.z);
        const tan = this.travelSegment.curve.getTangentAt(t);
        this.minifig.group.rotation.y = Math.atan2(tan.x, tan.z);
      }
    } else {
      const stand = this.islands.get(this.currentWorld)!;
      this.minifig.group.position.y = stand.dotCenter.y + currentBob;
      if (this.enteringTimer > 0) {
        this.enteringTimer = Math.max(0, this.enteringTimer - dt);
      }
    }

    this.minifig.update(dt);

    // Frame all 6 islands simultaneously without requiring side-scrolling!
    const desiredFocus = new THREE.Vector3(
      THREE.MathUtils.clamp(this.manualPanX * 0.45, -3.5, 3.5),
      0.3,
      THREE.MathUtils.clamp(this.manualPanZ * 0.45 + 0.35, -2.5, 3.0),
    );
    this.camFocus.lerp(desiredFocus, Math.min(1, dt * 5.2));

    const portrait = this.camera.aspect < 0.85;
    this.camera.position.set(
      this.camFocus.x,
      portrait ? 28.0 : 21.5,
      this.camFocus.z + (portrait ? 29.0 : 20.5),
    );
    this.camera.lookAt(this.camFocus.x, 0.2, this.camFocus.z - 0.2);
  }
}
