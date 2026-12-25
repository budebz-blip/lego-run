import * as THREE from 'three';
import {
  createFieryTextShaderMaterial,
  createRuneCircleShaderMaterial,
  createSpellBeamShaderMaterial,
  createTorchFlameShaderMaterial,
} from './MagicShaders';

interface SpellProjectile {
  group: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  duration: number;
  fromPlayer: boolean;
  shaderMat: THREE.ShaderMaterial;
  onImpact: () => void;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  baseScale: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface FloatingDmg {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
}

function createGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,240,200,0.65)');
  g.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function createFloorStoneTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1e2238';
  ctx.fillRect(0, 0, 512, 512);

  // Radial flagstones
  const cx = 256;
  const cy = 256;
  for (let r = 248; r >= 36; r -= 42) {
    const segs = Math.max(8, Math.floor((Math.PI * 2 * r) / 56));
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + (r % 84 === 0 ? 0.1 : 0);
      const a1 = ((i + 1) / segs) * Math.PI * 2 - 0.018;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.arc(cx, cy, Math.max(8, r - 38), a1, a0, true);
      ctx.closePath();
      const shade = 26 + ((i * 17 + r * 3) % 16);
      ctx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 22})`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(10, 12, 24, 0.72)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMinusOneTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 100;
  const ctx = c.getContext('2d')!;
  ctx.font = '700 68px "Fredoka", "Nunito", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText('-1', 80, 52);
  ctx.fillStyle = color;
  ctx.fillText('-1', 80, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function buildWizardMesh(opts: {
  robeColor: string;
  trimColor: string;
  hatColor: string;
  orbColor: string;
  skinColor: string;
  beardColor?: string;
}): { group: THREE.Group; staffPivot: THREE.Group; bodyMesh: THREE.Mesh; orbMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();

  const robeMat = new THREE.MeshStandardMaterial({
    color: opts.robeColor,
    roughness: 0.48,
    metalness: 0.12,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: opts.trimColor,
    roughness: 0.25,
    metalness: 0.55,
    emissive: opts.trimColor,
    emissiveIntensity: 0.18,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: opts.hatColor,
    roughness: 0.42,
    metalness: 0.15,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor,
    roughness: 0.4,
  });

  // Layered flowing robe cone
  const bodyMesh = new THREE.Mesh(new THREE.ConeGeometry(0.76, 1.95, 16), robeMat);
  bodyMesh.position.y = 0.98;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Decorative hem ring & belt
  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.075, 8, 22), trimMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.1;
  group.add(hem);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 8, 20), trimMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.88;
  group.add(belt);

  // Shoulders mantle
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.56, 0.34, 14), trimMat);
  mantle.position.y = 1.62;
  group.add(mantle);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 14), skinMat);
  head.position.y = 2.02;
  head.castShadow = true;
  group.add(head);

  // Eyes facing +Z (front of wizard)
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  for (const ex of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), eyeMat);
    eye.position.set(ex, 2.06, 0.29);
    group.add(eye);
  }

  // Optional wizard beard
  if (opts.beardColor) {
    const beardMat = new THREE.MeshStandardMaterial({ color: opts.beardColor, roughness: 0.65 });
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 10), beardMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 1.72, 0.2);
    group.add(beard);
  }

  // Classic tall pointed wizard hat with brim & golden band
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.09, 22), hatMat);
  brim.position.y = 2.28;
  brim.castShadow = true;
  group.add(brim);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.39, 0.13, 18), trimMat);
  hatBand.position.y = 2.36;
  group.add(hatBand);

  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.18, 16), hatMat);
  hatCone.position.set(0, 2.9, -0.06);
  hatCone.rotation.x = -0.14;
  hatCone.castShadow = true;
  group.add(hatCone);

  const hatStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), trimMat);
  hatStar.position.set(0, 3.45, -0.14);
  group.add(hatStar);

  // Articulated right arm & glowing magic staff
  const staffPivot = new THREE.Group();
  staffPivot.position.set(0.58, 1.38, 0.18);

  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.68 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.2, 8), woodMat);
  shaft.position.set(0, 0.22, 0.28);
  shaft.rotation.x = 0.25;
  staffPivot.add(shaft);

  const orbMat = new THREE.MeshStandardMaterial({
    color: opts.orbColor,
    emissive: opts.orbColor,
    emissiveIntensity: 1.15,
    roughness: 0.1,
    metalness: 0.1,
  });
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), orbMat);
  orb.position.set(0, 1.32, 0.56);
  staffPivot.add(orb);

  const orbHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowTexture(),
      color: opts.orbColor,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  orbHalo.scale.set(1.3, 1.3, 1);
  orbHalo.position.copy(orb.position);
  staffPivot.add(orbHalo);

  group.add(staffPivot);

  return { group, staffPivot, bodyMesh, orbMat };
}

export class MagicDuelScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly runeMat: THREE.ShaderMaterial;
  private readonly torchMats: THREE.ShaderMaterial[] = [];

  private readonly playerWizard: ReturnType<typeof buildWizardMesh>;
  private readonly enemyWizard: ReturnType<typeof buildWizardMesh>;
  private readonly playerBasePos = new THREE.Vector3(0, 0, 5.1);
  private readonly enemyBasePos = new THREE.Vector3(0, 0, -5.0);

  private readonly challengeCanvas: HTMLCanvasElement;
  private readonly challengeTex: THREE.CanvasTexture;
  private readonly challengeMat: THREE.ShaderMaterial;
  private readonly challengeMesh: THREE.Mesh;

  private readonly embers: THREE.Points;
  private readonly emberPhases: Float32Array;
  private readonly fxGroup = new THREE.Group();
  private readonly shardGeo = new THREE.OctahedronGeometry(0.14, 0);
  private readonly glowTex = createGlowTexture();

  private projectiles: SpellProjectile[] = [];
  private particles: BurstParticle[] = [];
  private rings: ShockRing[] = [];
  private floats: FloatingDmg[] = [];

  private time = 0;
  private runePulse = 0;
  private textBoost = 0;
  private playerCastAnim = 0;
  private enemyCastAnim = 0;
  private playerHurtAnim = 0;
  private enemyHurtAnim = 0;
  private shakeIntensity = 0;
  private shakeTimer = 0;
  private mode: 'duel' | 'victory' | 'defeat' = 'duel';

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c0e1f');
    this.scene.fog = new THREE.FogExp2('#0c0e1f', 0.022);

    // Almost top-down view with a slight dramatic tilt!
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 90);
    this.camera.position.set(0, 14.5, 11.4);
    this.camera.lookAt(0, 0.4, -0.3);

    // Rich nocturnal arena lighting
    const hemi = new THREE.HemisphereLight('#a5b4fc', '#1e1b4b', 0.72);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fef3c7', 1.45);
    key.position.set(6, 16, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 36;
    const d = 10;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    this.scene.add(key);

    const rimTop = new THREE.PointLight('#fb7185', 2.4, 18);
    rimTop.position.set(0, 4.2, -5.5);
    this.scene.add(rimTop);

    const rimBot = new THREE.PointLight('#38bdf8', 2.2, 18);
    rimBot.position.set(0, 4.0, 5.5);
    this.scene.add(rimBot);

    // Outer arcane dark floor
    const voidFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: '#0f1328', roughness: 0.92 }),
    );
    voidFloor.rotation.x = -Math.PI / 2;
    voidFloor.position.y = -0.38;
    voidFloor.receiveShadow = true;
    this.scene.add(voidFloor);

    // Carved circular dueling arena dais
    const arenaTex = createFloorStoneTexture();
    const dais = new THREE.Mesh(
      new THREE.CylinderGeometry(7.8, 8.4, 0.38, 40),
      new THREE.MeshStandardMaterial({ map: arenaTex, roughness: 0.74, metalness: 0.12 }),
    );
    dais.position.y = -0.19;
    dais.receiveShadow = true;
    this.scene.add(dais);

    const daisRim = new THREE.Mesh(
      new THREE.TorusGeometry(7.82, 0.18, 10, 48),
      new THREE.MeshStandardMaterial({
        color: '#6366f1',
        emissive: '#4338ca',
        emissiveIntensity: 0.38,
        roughness: 0.3,
        metalness: 0.55,
      }),
    );
    daisRim.rotation.x = Math.PI / 2;
    daisRim.position.y = 0.02;
    this.scene.add(daisRim);

    // Rotating GLSL arcane rune circle in the center of the arena
    this.runeMat = createRuneCircleShaderMaterial();
    const runePlane = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 9.6), this.runeMat);
    runePlane.rotation.x = -Math.PI / 2;
    runePlane.position.y = 0.03;
    this.scene.add(runePlane);

    // 4 stone braziers with flickering GLSL flames around the arena rim
    const brazierPositions = [
      [-5.9, -4.1],
      [5.9, -4.1],
      [-5.9, 4.1],
      [5.9, 4.1],
    ];
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.85 });
    const coalMat = new THREE.MeshStandardMaterial({
      color: '#7c2d12',
      emissive: '#ea580c',
      emissiveIntensity: 0.8,
    });
    brazierPositions.forEach(([bx, bz], i) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 1.3, 8), stoneMat);
      stand.position.set(bx, 0.65, bz);
      stand.castShadow = true;
      this.scene.add(stand);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.36, 0.36, 10), stoneMat);
      bowl.position.set(bx, 1.42, bz);
      this.scene.add(bowl);

      const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 10), coalMat);
      coals.position.set(bx, 1.56, bz);
      this.scene.add(coals);

      const tMat = createTorchFlameShaderMaterial();
      tMat.uniforms.uSeed.value = i * 1.7;
      this.torchMats.push(tMat);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.25, 10, 1, true), tMat);
      flame.position.set(bx, 2.15, bz);
      this.scene.add(flame);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: '#fb923c',
          transparent: true,
          opacity: 0.52,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.scale.set(2.4, 2.4, 1);
      glow.position.set(bx, 2.05, bz);
      this.scene.add(glow);
    });

    // Opposing Crimson/Violet Wizard (TOP)
    this.enemyWizard = buildWizardMesh({
      robeColor: '#9f1239',
      trimColor: '#fb7185',
      hatColor: '#4c1d95',
      orbColor: '#ff2d55',
      skinColor: '#fde68a',
      beardColor: '#e2e8f0',
    });
    this.enemyWizard.group.position.copy(this.enemyBasePos);
    this.enemyWizard.group.rotation.y = 0; // faces +Z (toward player!)
    this.scene.add(this.enemyWizard.group);

    // Player Royal Blue/Gold Wizard (BOTTOM)
    this.playerWizard = buildWizardMesh({
      robeColor: '#1d4ed8',
      trimColor: '#facc15',
      hatColor: '#1e3a8a',
      orbColor: '#38bdf8',
      skinColor: '#fde68a',
    });
    this.playerWizard.group.position.copy(this.playerBasePos);
    this.playerWizard.group.rotation.y = Math.PI; // faces -Z (toward enemy!)
    this.scene.add(this.playerWizard.group);

    // Glowing fiery floating math challenge text in the center of the arena
    this.challengeCanvas = document.createElement('canvas');
    this.challengeCanvas.width = 768;
    this.challengeCanvas.height = 256;
    this.challengeTex = new THREE.CanvasTexture(this.challengeCanvas);
    this.challengeTex.colorSpace = THREE.SRGBColorSpace;
    this.challengeMat = createFieryTextShaderMaterial(this.challengeTex);
    this.challengeMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.4), this.challengeMat);
    this.challengeMesh.position.set(0, 2.55, -0.35);
    this.challengeMesh.rotation.x = -0.68; // tilted gently toward camera
    this.scene.add(this.challengeMesh);

    // Ambient floating fireflies / arcane embers
    const emberCount = 56;
    const positions = new Float32Array(emberCount * 3);
    this.emberPhases = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.5 + Math.random() * 7.2;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.5 + Math.random() * 4.5;
      positions[i * 3 + 2] = Math.sin(a) * r * 0.85;
      this.emberPhases[i] = Math.random() * Math.PI * 2;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const emberMat = new THREE.PointsMaterial({
      color: '#fde047',
      size: 0.24,
      map: this.glowTex,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.embers = new THREE.Points(emberGeo, emberMat);
    this.scene.add(this.embers);

    this.scene.add(this.fxGroup);
    this.setChallengeText('3 + 4 = ?');
    this.resize();
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    // Adapt camera smoothly for portrait phones so both wizards and fiery equation fit comfortably!
    if (aspect < 0.85) {
      this.camera.fov = 52;
      this.camera.position.set(0, 15.8, 12.2);
      this.camera.lookAt(0, 0.1, -0.1);
      this.challengeMesh.scale.setScalar(0.84);
    } else if (aspect < 1.15) {
      this.camera.fov = 46;
      this.camera.position.set(0, 15.0, 11.4);
      this.camera.lookAt(0, 0.2, -0.2);
      this.challengeMesh.scale.setScalar(0.95);
    } else {
      this.camera.fov = 40;
      this.camera.position.set(0, 14.0, 11.0);
      this.camera.lookAt(0, 0.3, -0.35);
      this.challengeMesh.scale.setScalar(1.0);
    }
    this.camera.updateProjectionMatrix();
  }

  setChallengeText(text: string): void {
    const ctx = this.challengeCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, this.challengeCanvas.width, this.challengeCanvas.height);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 128px "Fredoka", "Nunito", Arial, sans-serif';

    // Outer fiery glow layers
    ctx.save();
    ctx.shadowColor = '#ff4500';
    ctx.shadowBlur = 34;
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(234, 88, 12, 0.85)';
    ctx.strokeText(text, 384, 130);
    ctx.restore();

    ctx.save();
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#7c2d12';
    ctx.strokeText(text, 384, 130);
    ctx.restore();

    // Hot white-gold inner gradient fill
    const grad = ctx.createLinearGradient(0, 56, 0, 198);
    grad.addColorStop(0, '#fffbeb');
    grad.addColorStop(0.45, '#fde047');
    grad.addColorStop(0.85, '#fb923c');
    grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = grad;
    ctx.fillText(text, 384, 130);

    this.challengeTex.needsUpdate = true;
    this.textBoost = 1.0;
  }

  setDuelMode(mode: 'duel' | 'victory' | 'defeat'): void {
    this.mode = mode;
    if (mode === 'victory') {
      this.spawnExplosion(this.enemyBasePos.x, 1.8, this.enemyBasePos.z, '#facc15', '#38bdf8', 28);
      this.spawnExplosion(this.enemyBasePos.x - 1.4, 2.2, this.enemyBasePos.z + 0.4, '#ec4899', '#fde047', 16);
      this.spawnExplosion(this.enemyBasePos.x + 1.4, 2.2, this.enemyBasePos.z + 0.4, '#22c55e', '#38bdf8', 16);
      this.shake(0.32, 0.28);
    } else if (mode === 'defeat') {
      this.spawnExplosion(this.playerBasePos.x, 1.5, this.playerBasePos.z, '#ef4444', '#a855f7', 22);
      this.shake(0.35, 0.3);
    }
  }

  castPlayerSpell(onImpact?: () => void): void {
    this.playerCastAnim = 0.45;
    this.runePulse = 1.0;
    const start = new THREE.Vector3(0.4, 2.4, 4.4);
    const end = new THREE.Vector3(0, 1.9, -4.6);
    this.spawnProjectile(start, end, '#ffffff', '#38bdf8', true, () => {
      this.enemyHurtAnim = 0.55;
      this.spawnExplosion(end.x, end.y, end.z, '#38bdf8', '#facc15', 22);
      this.spawnFloatingDmg(end.x, end.y + 1.35, end.z, '#fef08a');
      this.shake(0.28, 0.22);
      onImpact?.();
    });
  }

  castEnemySpell(onImpact?: () => void): void {
    this.enemyCastAnim = 0.45;
    this.runePulse = 0.85;
    const start = new THREE.Vector3(-0.3, 2.4, -4.3);
    const end = new THREE.Vector3(0, 1.8, 4.6);
    this.spawnProjectile(start, end, '#fda4af', '#a855f7', false, () => {
      this.playerHurtAnim = 0.55;
      this.spawnExplosion(end.x, end.y, end.z, '#ef4444', '#a855f7', 20);
      this.spawnFloatingDmg(end.x, end.y + 1.35, end.z, '#fb7185');
      this.shake(0.34, 0.24);
      onImpact?.();
    });
  }

  triggerFizzle(): void {
    this.spawnExplosion(0, 1.6, 3.6, '#94a3b8', '#64748b', 8);
  }

  private spawnProjectile(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorA: string,
    colorB: string,
    fromPlayer: boolean,
    onImpact: () => void,
  ): void {
    const group = new THREE.Group();
    const shaderMat = createSpellBeamShaderMaterial(colorA, colorB);
    const bolt = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.15, 6, 12), shaderMat);
    bolt.rotation.x = Math.PI / 2;
    group.add(bolt);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: colorB,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.set(2.3, 2.3, 1);
    group.add(halo);

    group.position.copy(start);
    this.fxGroup.add(group);
    this.projectiles.push({
      group,
      start: start.clone(),
      end: end.clone(),
      progress: 0,
      duration: 0.42,
      fromPlayer,
      shaderMat,
      onImpact,
    });
  }

  private spawnExplosion(
    x: number,
    y: number,
    z: number,
    colorA: string,
    colorB: string,
    count: number,
  ): void {
    const ringGeo = new THREE.RingGeometry(0.45, 0.72, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: colorA,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.14, z);
    this.fxGroup.add(ring);
    this.rings.push({ mesh: ring, life: 0, maxLife: 0.48, maxScale: 4.5 });

    const matA = new THREE.MeshBasicMaterial({ color: colorA });
    const matB = new THREE.MeshBasicMaterial({ color: colorB });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.shardGeo, i % 2 === 0 ? matA : matB);
      m.position.set(x, y, z);
      const s = 0.8 + Math.random() * 0.9;
      m.scale.setScalar(s);
      this.fxGroup.add(m);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 5.2;
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: 2.5 + Math.random() * 5.2,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
        gravity: 11,
        baseScale: s,
      });
    }
  }

  private spawnFloatingDmg(x: number, y: number, z: number, color: string): void {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createMinusOneTexture(color),
        transparent: true,
        depthTest: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(1.65, 1.05, 1);
    sprite.renderOrder = 100;
    this.fxGroup.add(sprite);
    this.floats.push({ sprite, life: 0, maxLife: 0.95 });
  }

  private shake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  update(dt: number): void {
    const cdt = Math.min(dt, 0.05);
    this.time += cdt;

    // Update shaders
    this.runePulse = Math.max(0, this.runePulse - cdt * 1.8);
    this.textBoost = Math.max(0, this.textBoost - cdt * 2.2);
    this.runeMat.uniforms.uTime.value = this.time;
    this.runeMat.uniforms.uPulse.value = this.runePulse;
    this.challengeMat.uniforms.uTime.value = this.time;
    this.challengeMat.uniforms.uBoost.value = this.textBoost;
    for (const tm of this.torchMats) {
      tm.uniforms.uTime.value = this.time;
    }

    // Gentle hover on fiery math question
    this.challengeMesh.position.y = 2.55 + Math.sin(this.time * 2.2) * 0.14;

    // Ambient embers rising gently
    const posAttr = this.embers.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + cdt * (0.45 + (i % 5) * 0.08);
      if (y > 5.4) y = 0.4;
      const x = posAttr.getX(i) + Math.sin(this.time * 1.2 + this.emberPhases[i]) * cdt * 0.25;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    // Wizard idle bob, cast raise, and hurt recoil
    this.playerCastAnim = Math.max(0, this.playerCastAnim - cdt);
    this.enemyCastAnim = Math.max(0, this.enemyCastAnim - cdt);
    this.playerHurtAnim = Math.max(0, this.playerHurtAnim - cdt);
    this.enemyHurtAnim = Math.max(0, this.enemyHurtAnim - cdt);

    const pBob = Math.sin(this.time * 2.8) * 0.08;
    const eBob = Math.sin(this.time * 2.5 + 1.4) * 0.08;
    const pRecoilZ = this.playerHurtAnim > 0 ? Math.sin(this.playerHurtAnim * 18) * 0.35 : 0;
    const eRecoilZ = this.enemyHurtAnim > 0 ? -Math.sin(this.enemyHurtAnim * 18) * 0.35 : 0;

    this.playerWizard.group.position.set(
      this.playerBasePos.x,
      this.playerBasePos.y + pBob + (this.mode === 'victory' ? Math.abs(Math.sin(this.time * 6)) * 0.4 : 0),
      this.playerBasePos.z + pRecoilZ,
    );
    this.playerWizard.staffPivot.rotation.x =
      -0.12 - (this.playerCastAnim > 0 ? Math.sin((this.playerCastAnim / 0.45) * Math.PI) * 0.9 : 0);
    this.playerWizard.group.visible = this.mode !== 'defeat' || Math.floor(this.time * 6) % 2 === 0;

    this.enemyWizard.group.position.set(
      this.enemyBasePos.x,
      this.enemyBasePos.y + eBob,
      this.enemyBasePos.z + eRecoilZ,
    );
    this.enemyWizard.staffPivot.rotation.x =
      -0.12 - (this.enemyCastAnim > 0 ? Math.sin((this.enemyCastAnim / 0.45) * Math.PI) * 0.9 : 0);
    this.enemyWizard.group.scale.setScalar(this.mode === 'victory' ? 0.65 : 1.0);
    this.enemyWizard.group.rotation.z = this.mode === 'victory' ? 0.45 : 0;

    // Update spell projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.progress += cdt / p.duration;
      p.shaderMat.uniforms.uTime.value = this.time;
      if (p.progress >= 1) {
        this.fxGroup.remove(p.group);
        p.shaderMat.dispose();
        this.projectiles.splice(i, 1);
        p.onImpact();
        continue;
      }
      const t = p.progress;
      p.group.position.lerpVectors(p.start, p.end, t);
      p.group.position.y += Math.sin(t * Math.PI) * 1.45;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += cdt;
      if (pt.life >= pt.maxLife) {
        this.fxGroup.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= pt.gravity * cdt;
      pt.mesh.position.x += pt.vx * cdt;
      pt.mesh.position.y += pt.vy * cdt;
      pt.mesh.position.z += pt.vz * cdt;
      pt.mesh.rotation.x += cdt * 6;
      pt.mesh.rotation.y += cdt * 5;
      const k = 1 - pt.life / pt.maxLife;
      pt.mesh.scale.setScalar(pt.baseScale * k);
    }

    // Update shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += cdt;
      if (r.life >= r.maxLife) {
        this.fxGroup.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const k = r.life / r.maxLife;
      r.mesh.scale.setScalar(0.5 + k * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
    }

    // Update floating -1 damage badges
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life += cdt;
      if (f.life >= f.maxLife) {
        this.fxGroup.remove(f.sprite);
        (f.sprite.material as THREE.Material).dispose();
        this.floats.splice(i, 1);
        continue;
      }
      const k = f.life / f.maxLife;
      f.sprite.position.y += cdt * 1.6;
      (f.sprite.material as THREE.SpriteMaterial).opacity = k < 0.65 ? 1 : (1 - k) / 0.35;
    }

    // Subtle camera shake on spell impact
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - cdt);
      const mag = this.shakeIntensity * (this.shakeTimer / 0.25);
      this.scene.position.set(
        (Math.random() - 0.5) * mag,
        (Math.random() - 0.5) * mag * 0.6,
        0,
      );
    } else {
      this.scene.position.set(0, 0, 0);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
