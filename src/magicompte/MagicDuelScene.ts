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
  ctrl1: THREE.Vector3;
  ctrl2: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  duration: number;
  colorA: string;
  colorB: string;
  shaderMat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  ring2: THREE.Mesh;
  trailTimer: number;
  targetMonster?: ForestMonster | null;
  onImpact: () => void;
}

interface DodgeFireball {
  group: THREE.Group;
  x: number;
  vx: number;
  z: number;
  speed: number;
  hitChecked: boolean;
  shaderMat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  trailTimer: number;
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

interface FlashSprite {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

interface FloatingDmg {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
}

interface ForestMonster {
  id: number;
  group: THREE.Group;
  x: number;
  z: number;
  speed: number;
  variant: 0 | 1 | 2;
  bobPhase: number;
  alive: boolean;
  hp: number;
  hitFlash: number;
}

const PLAYER_MAX_X = 6.8;
const PLAYER_MOVE_SPEED = 8.2;
const SCROLL_MIN_Z = -26;
const SCROLL_MAX_Z = 14;
const SCROLL_SPAN = SCROLL_MAX_Z - SCROLL_MIN_Z;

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

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(5, 14, 10, 0.65)');
  g.addColorStop(0.55, 'rgba(5, 14, 10, 0.3)');
  g.addColorStop(1, 'rgba(5, 14, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function createForestClearingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Rich mossy grass base
  const rad = ctx.createRadialGradient(256, 256, 30, 256, 256, 260);
  rad.addColorStop(0, '#3a4a37');
  rad.addColorStop(0.46, '#2d4530');
  rad.addColorStop(0.75, '#1f3b28');
  rad.addColorStop(1, '#14291b');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle carved stone clearing ring inside the moss
  const cx = 256;
  const cy = 256;
  for (let r = 196; r >= 68; r -= 42) {
    const segs = Math.max(8, Math.floor((Math.PI * 2 * r) / 56));
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2 + (r % 84 === 0 ? 0.12 : 0);
      const a1 = ((i + 1) / segs) * Math.PI * 2 - 0.03;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.arc(cx, cy, Math.max(24, r - 34), a1, a0, true);
      ctx.closePath();
      const s = 54 + ((i * 19 + r * 3) % 18);
      ctx.fillStyle = `rgba(${s}, ${s + 8}, ${s + 2}, 0.58)`;
      ctx.fill();
      ctx.strokeStyle = 'rgba(18, 36, 24, 0.5)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  // Scattered grass blades & mossy speckles
  for (let i = 0; i < 420; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const dist = Math.hypot(gx - 256, gy - 256);
    if (dist < 140 && Math.random() < 0.65) continue;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(74, 150, 82, 0.28)' : 'rgba(20, 48, 28, 0.35)';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 3 + Math.random() * 4, 2 + Math.random() * 3, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMinusOneTexture(color: string, label = '-1'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = label === '-2' ? 200 : 160;
  c.height = label === '-2' ? 120 : 100;
  const ctx = c.getContext('2d')!;
  const cx = c.width * 0.5;
  const cy = c.height * 0.52;
  ctx.font = `700 ${label === '-2' ? 84 : 68}px "Fredoka", "Nunito", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = label === '-2' ? 12 : 10;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(label, cx, cy);
  ctx.fillStyle = color;
  ctx.fillText(label, cx, cy);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export interface BiomeTheme {
  id: string;
  name: string;
  emoji: string;
  bg: string;
  fogDensity: number;
  hemiSky: string;
  hemiGround: string;
  floorTint: string;
  outerFloor: string;
  clearingTint: string;
  foliage: [string, string, string];
  trunk: string;
  rock: string;
  stone: string;
  coal: string;
  coalEmissive: string;
  torchGlow: string;
  mush: [string, string, string];
  ember: string;
  rimTop: string;
  rimBot: string;
}

export const BIOME_THEMES: BiomeTheme[] = [
  {
    id: 'forest',
    name: 'Forêt Enchantée',
    emoji: '🌲',
    bg: '#0f2419',
    fogDensity: 0.013,
    hemiSky: '#a7f3d0',
    hemiGround: '#132a1c',
    floorTint: '#ffffff',
    outerFloor: '#132a1c',
    clearingTint: '#ffffff',
    foliage: ['#154731', '#1b5e3f', '#2d6a4f'],
    trunk: '#4a2e1b',
    rock: '#4b5563',
    stone: '#475569',
    coal: '#7c2d12',
    coalEmissive: '#ea580c',
    torchGlow: '#fb923c',
    mush: ['#38bdf8', '#f472b6', '#fde047'],
    ember: '#d9f99d',
    rimTop: '#fb7185',
    rimBot: '#38bdf8',
  },
  {
    id: 'ice',
    name: 'Toundra de Glace',
    emoji: '❄️',
    bg: '#0c2740',
    fogDensity: 0.014,
    hemiSky: '#e0f2fe',
    hemiGround: '#1e3a5f',
    floorTint: '#bae6fd',
    outerFloor: '#cbd5e1',
    clearingTint: '#e0f2fe',
    foliage: ['#7dd3fc', '#bae6fd', '#e0f2fe'],
    trunk: '#475569',
    rock: '#64748b',
    stone: '#94a3b8',
    coal: '#0284c7',
    coalEmissive: '#38bdf8',
    torchGlow: '#7dd3fc',
    mush: ['#38bdf8', '#a5f3fc', '#c084fc'],
    ember: '#f0f9ff',
    rimTop: '#38bdf8',
    rimBot: '#a5f3fc',
  },
  {
    id: 'lava',
    name: 'Volcan de Lave',
    emoji: '🌋',
    bg: '#2b0b0b',
    fogDensity: 0.016,
    hemiSky: '#fdba74',
    hemiGround: '#450a0a',
    floorTint: '#7f1d1d',
    outerFloor: '#2a0e0e',
    clearingTint: '#9a3412',
    foliage: ['#3f1d1d', '#7c2d12', '#991b1b'],
    trunk: '#1c1917',
    rock: '#292524',
    stone: '#44403c',
    coal: '#dc2626',
    coalEmissive: '#f97316',
    torchGlow: '#f97316',
    mush: ['#fb923c', '#facc15', '#ef4444'],
    ember: '#fdba74',
    rimTop: '#f97316',
    rimBot: '#ef4444',
  },
  {
    id: 'clouds',
    name: 'Ciel de Nuages',
    emoji: '☁️',
    bg: '#38bdf8',
    fogDensity: 0.011,
    hemiSky: '#ffffff',
    hemiGround: '#bae6fd',
    floorTint: '#f8fafc',
    outerFloor: '#e0f2fe',
    clearingTint: '#fffbeb',
    foliage: ['#ffffff', '#f0f9ff', '#e0f2fe'],
    trunk: '#94a3b8',
    rock: '#cbd5e1',
    stone: '#e2e8f0',
    coal: '#f59e0b',
    coalEmissive: '#fde047',
    torchGlow: '#fef08a',
    mush: ['#f472b6', '#fde047', '#60a5fa'],
    ember: '#fef9c3',
    rimTop: '#f472b6',
    rimBot: '#fde047',
  },
  {
    id: 'desert',
    name: 'Désert Doré',
    emoji: '🏜️',
    bg: '#4a2511',
    fogDensity: 0.013,
    hemiSky: '#fde68a',
    hemiGround: '#78350f',
    floorTint: '#fcd34d',
    outerFloor: '#b45309',
    clearingTint: '#fef3c7',
    foliage: ['#65a30d', '#4d7c0f', '#a16207'],
    trunk: '#78350f',
    rock: '#d97706',
    stone: '#92400e',
    coal: '#ea580c',
    coalEmissive: '#facc15',
    torchGlow: '#fbbf24',
    mush: ['#fbbf24', '#fb7185', '#34d399'],
    ember: '#fef08a',
    rimTop: '#f59e0b',
    rimBot: '#38bdf8',
  },
  {
    id: 'crystal',
    name: 'Grotte de Cristal',
    emoji: '💎',
    bg: '#1e1036',
    fogDensity: 0.015,
    hemiSky: '#d8b4fe',
    hemiGround: '#2e1065',
    floorTint: '#a78bfa',
    outerFloor: '#1b0f30',
    clearingTint: '#ddd6fe',
    foliage: ['#7e22ce', '#a855f7', '#06b6d4'],
    trunk: '#3b0764',
    rock: '#4c1d95',
    stone: '#5b21b6',
    coal: '#c026d3',
    coalEmissive: '#e879f9',
    torchGlow: '#e879f9',
    mush: ['#22d3ee', '#e879f9', '#facc15'],
    ember: '#f0abfc',
    rimTop: '#e879f9',
    rimBot: '#22d3ee',
  },
  {
    id: 'autumn',
    name: 'Automne Magique',
    emoji: '🍁',
    bg: '#311a0e',
    fogDensity: 0.013,
    hemiSky: '#fed7aa',
    hemiGround: '#431407',
    floorTint: '#fdba74',
    outerFloor: '#451a03',
    clearingTint: '#ffedd5',
    foliage: ['#ea580c', '#dc2626', '#d97706'],
    trunk: '#451a03',
    rock: '#57534e',
    stone: '#78716c',
    coal: '#b45309',
    coalEmissive: '#fb923c',
    torchGlow: '#fb923c',
    mush: ['#fbbf24', '#f87171', '#fef08a'],
    ember: '#fed7aa',
    rimTop: '#fb923c',
    rimBot: '#fde047',
  },
  {
    id: 'swamp',
    name: 'Marais Mystique',
    emoji: '🐸',
    bg: '#0c2620',
    fogDensity: 0.017,
    hemiSky: '#bef264',
    hemiGround: '#052e16',
    floorTint: '#86efac',
    outerFloor: '#064e3b',
    clearingTint: '#bbf7d0',
    foliage: ['#166534', '#3f6212', '#115e59'],
    trunk: '#365314',
    rock: '#3f6212',
    stone: '#334155',
    coal: '#65a30d',
    coalEmissive: '#a3e635',
    torchGlow: '#a3e635',
    mush: ['#a3e635', '#2dd4bf', '#facc15'],
    ember: '#bef264',
    rimTop: '#a3e635',
    rimBot: '#2dd4bf',
  },
  {
    id: 'sakura',
    name: 'Jardin de Cerisiers',
    emoji: '🌸',
    bg: '#2c1732',
    fogDensity: 0.012,
    hemiSky: '#fbcfe8',
    hemiGround: '#3b0764',
    floorTint: '#f5d0fe',
    outerFloor: '#331d38',
    clearingTint: '#fce7f3',
    foliage: ['#f472b6', '#f9a8d4', '#fbcfe8'],
    trunk: '#5c3a21',
    rock: '#64748b',
    stone: '#94a3b8',
    coal: '#db2777',
    coalEmissive: '#f472b6',
    torchGlow: '#f9a8d4',
    mush: ['#f9a8d4', '#fef08a', '#c084fc'],
    ember: '#fbcfe8',
    rimTop: '#f472b6',
    rimBot: '#fef08a',
  },
  {
    id: 'astral',
    name: 'Royaume Astral',
    emoji: '🌌',
    bg: '#090b24',
    fogDensity: 0.013,
    hemiSky: '#818cf8',
    hemiGround: '#020617',
    floorTint: '#6366f1',
    outerFloor: '#0b0e2d',
    clearingTint: '#c7d2fe',
    foliage: ['#312e81', '#4338ca', '#0284c7'],
    trunk: '#1e1b4b',
    rock: '#1e293b',
    stone: '#334155',
    coal: '#0284c7',
    coalEmissive: '#38bdf8',
    torchGlow: '#818cf8',
    mush: ['#fde047', '#38bdf8', '#c084fc'],
    ember: '#fef08a',
    rimTop: '#c084fc',
    rimBot: '#38bdf8',
  },
];

export function getBiomeForLevel(level: number): BiomeTheme {
  const idx = Math.abs(Math.max(1, Math.floor(level)) - 1) % BIOME_THEMES.length;
  return BIOME_THEMES[idx];
}

function buildPineTree(scale: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.29, 1.5, 7),
    new THREE.MeshStandardMaterial({ color: '#4a2e1b', roughness: 0.92 }),
  );
  trunk.position.y = 0.75;
  trunk.castShadow = true;
  trunk.userData.biomeRole = 'trunk';
  g.add(trunk);

  const greens = ['#154731', '#1b5e3f', '#226d47'];
  for (let tier = 0; tier < 3; tier++) {
    const r = (1.38 - tier * 0.32) * (0.94 + (seed % 3) * 0.05);
    const h = 1.65 - tier * 0.2;
    const mat = new THREE.MeshStandardMaterial({
      color: greens[(tier + Math.floor(seed)) % greens.length],
      roughness: 0.85,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat);
    cone.position.y = 1.65 + tier * 0.98;
    cone.rotation.y = seed + tier * 0.4;
    cone.castShadow = true;
    cone.receiveShadow = true;
    cone.userData.biomeRole = 'foliage';
    cone.userData.biomeIdx = (tier + Math.floor(seed)) % 3;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  return g;
}

function buildLeafyTree(scale: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.32, 1.8, 7),
    new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 }),
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  trunk.userData.biomeRole = 'trunk';
  g.add(trunk);

  const leafColors = ['#2d6a4f', '#40916c', '#1b4332'];
  const mat = new THREE.MeshStandardMaterial({
    color: leafColors[Math.floor(seed) % leafColors.length],
    roughness: 0.8,
  });
  const puffs: Array<[number, number, number, number]> = [
    [0, 2.35, 0, 1.05],
    [-0.58, 2.05, 0.25, 0.72],
    [0.62, 2.1, -0.2, 0.74],
    [0.12, 2.9, 0.15, 0.68],
  ];
  for (const [px, py, pz, r] of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), mat);
    m.position.set(px, py, pz);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.biomeRole = 'foliage';
    m.userData.biomeIdx = Math.floor(seed) % 3;
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

function buildMushroom(color: string, scale = 1, idx = 0): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, 0.28, 7),
    new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.8 }),
  );
  stem.position.y = 0.14;
  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.22, 8),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.38,
      roughness: 0.5,
    }),
  );
  cap.position.y = 0.32;
  cap.userData.biomeRole = 'mushCap';
  cap.userData.biomeIdx = idx % 3;
  g.add(stem, cap);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Richer, heroic stylized 3D wizard with layered robe, cape, shoulder pauldrons,
 * expressive face, bent whimsical pointed hat with curled tip, casting hand,
 * and clawed staff holding a glowing crystal orb with an orbiting rune ring.
 */
function createForestPathTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#15301f';
  ctx.fillRect(0, 0, 512, 512);

  // Winding mossy dirt path down the center
  const pathGrad = ctx.createLinearGradient(120, 0, 392, 0);
  pathGrad.addColorStop(0, 'rgba(30, 58, 38, 0)');
  pathGrad.addColorStop(0.2, 'rgba(58, 66, 46, 0.72)');
  pathGrad.addColorStop(0.5, 'rgba(72, 74, 52, 0.85)');
  pathGrad.addColorStop(0.8, 'rgba(58, 66, 46, 0.72)');
  pathGrad.addColorStop(1, 'rgba(30, 58, 38, 0)');
  ctx.fillStyle = pathGrad;
  ctx.fillRect(100, 0, 312, 512);

  // Stepping stones & grass tufts so scrolling motion feels super clear and tactile!
  for (let i = 0; i < 12; i++) {
    const sy = (i / 12) * 512 + 18;
    const sx = 256 + Math.sin(i * 1.4) * 34;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(100, 112, 92, 0.42)' : 'rgba(84, 96, 78, 0.36)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 26 + (i % 3) * 8, 12 + (i % 2) * 4, Math.sin(i) * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 240; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(74, 160, 88, 0.28)' : 'rgba(14, 34, 20, 0.38)';
    ctx.beginPath();
    ctx.ellipse(gx, gy, 3 + Math.random() * 5, 2 + Math.random() * 3, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.needsUpdate = true;
  return tex;
}

function buildForestMonster(variant: 0 | 1 | 2): THREE.Group {
  const g = new THREE.Group();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  g.add(shadow);

  if (variant === 0) {
    // Mossy Forest Goblin
    const skinMat = new THREE.MeshStandardMaterial({ color: '#4ade80', roughness: 0.48 });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.6 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.54, 0.92, 10), darkMat);
    body.position.y = 0.48;
    body.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), skinMat);
    head.position.y = 1.08;
    head.castShadow = true;
    g.add(body, head);
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 6), skinMat);
      ear.position.set(side * 0.54, 1.18, 0);
      ear.rotation.z = side * -1.18;
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), eyeMat);
      eye.position.set(side * 0.18, 1.14, 0.39);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), new THREE.MeshStandardMaterial({ color: '#fde68a' }));
      horn.position.set(side * 0.22, 1.48, 0.05);
      horn.rotation.z = side * -0.3;
      g.add(ear, eye, horn);
    }
  } else if (variant === 1) {
    // Shadow Forest Slime
    const slimeMat = new THREE.MeshStandardMaterial({
      color: '#a855f7',
      emissive: '#6b21a8',
      emissiveIntensity: 0.42,
      roughness: 0.2,
    });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#fda4af' });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.66, 14, 12), slimeMat);
    dome.scale.set(1.12, 0.86, 1.05);
    dome.position.y = 0.48;
    dome.castShadow = true;
    g.add(dome);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), eyeMat);
      eye.position.set(side * 0.24, 0.64, 0.56);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.36, 6), slimeMat);
      spike.position.set(side * 0.28, 1.02, -0.05);
      spike.rotation.z = side * -0.38;
      g.add(eye, spike);
    }
  } else {
    // Armored Crimson Forest Beetle
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.25,
      roughness: 0.32,
      metalness: 0.3,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#fde047' });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), shellMat);
    shell.scale.set(1.0, 0.68, 1.24);
    shell.position.y = 0.48;
    shell.castShadow = true;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), darkMat);
    head.position.set(0, 0.42, 0.66);
    g.add(shell, head);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeMat);
      eye.position.set(side * 0.16, 0.5, 0.88);
      const mand = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 5), darkMat);
      mand.rotation.x = Math.PI / 2;
      mand.rotation.z = side * 0.32;
      mand.position.set(side * 0.2, 0.34, 1.0);
      g.add(eye, mand);
    }
  }

  g.scale.setScalar(1.08);
  return g;
}

function buildWizardMesh(opts: {
  robeColor: string;
  cloakColor: string;
  trimColor: string;
  hatColor: string;
  orbColor: string;
  skinColor: string;
  beardColor?: string;
  scarfColor?: string;
}): {
  group: THREE.Group;
  staffPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  orbRing: THREE.Mesh;
} {
  const group = new THREE.Group();

  const robeMat = new THREE.MeshStandardMaterial({
    color: opts.robeColor,
    roughness: 0.45,
    metalness: 0.1,
  });
  const cloakMat = new THREE.MeshStandardMaterial({
    color: opts.cloakColor,
    roughness: 0.55,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: opts.trimColor,
    roughness: 0.22,
    metalness: 0.62,
    emissive: opts.trimColor,
    emissiveIntensity: 0.22,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: opts.hatColor,
    roughness: 0.42,
    metalness: 0.12,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: opts.skinColor,
    roughness: 0.38,
  });

  // Soft contact shadow under wizard
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 2.2),
    new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  group.add(shadow);

  // Flared inner robe + subtle boots peeking underneath
  const lowerRobe = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.86, 1.32, 16), robeMat);
  lowerRobe.position.y = 0.68;
  lowerRobe.castShadow = true;
  lowerRobe.receiveShadow = true;
  group.add(lowerRobe);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.46, 0.62, 14), robeMat);
  torso.position.y = 1.48;
  torso.castShadow = true;
  group.add(torso);

  // Vertical golden center sash + horizontal belt with buckle
  const sash = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.24, 0.08), trimMat);
  sash.position.set(0, 0.92, 0.56);
  sash.rotation.x = -0.22;
  group.add(sash);

  const hem = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.068, 8, 24), trimMat);
  hem.rotation.x = Math.PI / 2;
  hem.position.y = 0.08;
  group.add(hem);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.068, 8, 20), trimMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 1.22;
  group.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.12), trimMat);
  buckle.position.set(0, 1.22, 0.46);
  group.add(buckle);

  // Sweeping rear cape/cloak
  const cape = new THREE.Mesh(
    new THREE.CylinderGeometry(0.44, 0.98, 1.56, 14, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    cloakMat,
  );
  cape.position.set(0, 0.96, -0.06);
  cape.rotation.x = 0.12;
  cape.castShadow = true;
  group.add(cape);

  // Shoulder mantle + rounded pauldrons
  const mantle = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.64, 0.32, 14), cloakMat);
  mantle.position.y = 1.72;
  group.add(mantle);

  for (const sx of [-0.5, 0.5]) {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), trimMat);
    pauldron.scale.set(1.1, 0.72, 1.0);
    pauldron.position.set(sx, 1.74, 0);
    group.add(pauldron);
  }

  // Optional flowing hero scarf
  if (opts.scarfColor) {
    const scarfMat = new THREE.MeshStandardMaterial({ color: opts.scarfColor, roughness: 0.55 });
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.09, 8, 18), scarfMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.88;
    group.add(collar);
  }

  // Expressive sculpted head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), skinMat);
  head.position.y = 2.16;
  head.castShadow = true;
  group.add(head);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), skinMat);
  nose.position.set(0, 2.14, 0.35);
  group.add(nose);

  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
  const browMat = new THREE.MeshStandardMaterial({
    color: opts.beardColor ? '#cbd5e1' : '#451a03',
    roughness: 0.6,
  });
  for (const side of [-1, 1]) {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), eyeWhiteMat);
    eyeW.position.set(side * 0.13, 2.22, 0.30);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), pupilMat);
    pupil.position.set(side * 0.13, 2.22, 0.355);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), browMat);
    brow.position.set(side * 0.13, 2.31, 0.32);
    brow.rotation.z = opts.beardColor ? side * -0.22 : side * 0.08;
    group.add(eyeW, pupil, brow);
  }

  if (opts.beardColor) {
    const beardMat = new THREE.MeshStandardMaterial({ color: opts.beardColor, roughness: 0.68 });
    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.68, 12), beardMat);
    beard.rotation.x = Math.PI;
    beard.position.set(0, 1.82, 0.22);
    group.add(beard);
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.1), beardMat);
    mustache.position.set(0, 2.04, 0.32);
    group.add(mustache);
  }

  // Bent whimsical wizard hat with wide curved brim, gold band, and glowing star tip!
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.08, 24), hatMat);
  brim.position.y = 2.44;
  brim.castShadow = true;
  group.add(brim);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.43, 0.13, 18), trimMat);
  hatBand.position.y = 2.52;
  group.add(hatBand);

  const hatLower = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 0.72, 16), hatMat);
  hatLower.position.set(0, 2.86, -0.05);
  hatLower.rotation.x = -0.18;
  hatLower.castShadow = true;
  group.add(hatLower);

  const hatTip = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.82, 14), hatMat);
  hatTip.position.set(0.06, 3.38, -0.32);
  hatTip.rotation.x = -0.68;
  hatTip.rotation.z = -0.18;
  hatTip.castShadow = true;
  group.add(hatTip);

  const hatStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), trimMat);
  hatStar.position.set(0.14, 3.66, -0.6);
  group.add(hatStar);

  // Left articulated casting arm + sleeve + hand
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.56, 1.56, 0.12);
  const leftSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.64, 10), robeMat);
  leftSleeve.position.set(0, -0.2, 0.22);
  leftSleeve.rotation.x = Math.PI * 0.34;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skinMat);
  leftHand.position.set(0, -0.36, 0.48);
  leftArmPivot.add(leftSleeve, leftHand);
  group.add(leftArmPivot);

  // Right articulated arm gripping ornate twisted staff + glowing crystal orb + orbiting ring
  const staffPivot = new THREE.Group();
  staffPivot.position.set(0.62, 1.56, 0.14);

  const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.6, 10), robeMat);
  rightSleeve.position.set(-0.04, -0.16, 0.2);
  rightSleeve.rotation.x = Math.PI * 0.32;
  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), skinMat);
  rightHand.position.set(0, -0.26, 0.44);
  staffPivot.add(rightSleeve, rightHand);

  const woodMat = new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.72 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 2.38, 8), woodMat);
  shaft.position.set(0, 0.3, 0.46);
  shaft.rotation.x = 0.2;
  shaft.castShadow = true;
  staffPivot.add(shaft);

  // Golden prong cradle around the orb
  const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 6, 12, Math.PI * 1.3), trimMat);
  cradle.position.set(0, 1.48, 0.69);
  cradle.rotation.x = -0.3;
  cradle.rotation.z = Math.PI * 0.85;
  staffPivot.add(cradle);

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.23, 1),
    new THREE.MeshStandardMaterial({
      color: opts.orbColor,
      emissive: opts.orbColor,
      emissiveIntensity: 1.25,
      roughness: 0.08,
      metalness: 0.12,
    }),
  );
  orb.position.set(0, 1.56, 0.72);
  staffPivot.add(orb);

  const orbRing = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.025, 6, 20), trimMat);
  orbRing.position.copy(orb.position);
  orbRing.rotation.x = Math.PI * 0.36;
  staffPivot.add(orbRing);

  const orbHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createGlowTexture(),
      color: opts.orbColor,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  orbHalo.scale.set(1.45, 1.45, 1);
  orbHalo.position.copy(orb.position);
  staffPivot.add(orbHalo);

  group.add(staffPivot);

  return { group, staffPivot, leftArmPivot, orbRing };
}

export class MagicDuelScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly runeMat: THREE.ShaderMaterial;
  private readonly torchMats: THREE.ShaderMaterial[] = [];

  private readonly playerWizard: ReturnType<typeof buildWizardMesh>;
  private readonly enemyWizard: ReturnType<typeof buildWizardMesh>;
  // Positioned far apart across a wide enchanted clearing (~3x visible area!)
  private readonly playerBaseZ = 4.2;
  private readonly enemyBaseZ = -9.0;

  private readonly challengeCanvas: HTMLCanvasElement;
  private readonly challengeTex: THREE.CanvasTexture;
  private readonly challengeMat: THREE.ShaderMaterial;
  private readonly challengeMesh: THREE.Mesh;

  private readonly forestPathTex: THREE.CanvasTexture;
  private readonly clearingMesh: THREE.Mesh;
  private readonly runePlane: THREE.Mesh;
  private readonly scrollProps: THREE.Object3D[] = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly tapPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0);

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimTopLight: THREE.PointLight;
  private readonly rimBotLight: THREE.PointLight;
  private readonly forestFloorMat: THREE.MeshStandardMaterial;
  private readonly outerFloorMat: THREE.MeshStandardMaterial;
  private readonly clearingMat: THREE.MeshStandardMaterial;
  private readonly rockMat: THREE.MeshStandardMaterial;
  private readonly stoneMat: THREE.MeshStandardMaterial;
  private readonly coalMat: THREE.MeshStandardMaterial;
  private readonly torchGlowMats: THREE.SpriteMaterial[] = [];
  private readonly emberMat: THREE.PointsMaterial;

  private readonly embers: THREE.Points;
  private readonly emberPhases: Float32Array;
  private readonly fxGroup = new THREE.Group();
  private readonly shardGeo = new THREE.OctahedronGeometry(0.16, 0);
  private readonly explosionRingGeo = new THREE.RingGeometry(0.45, 0.72, 28);
  private readonly glowTex = createGlowTexture();

  private projectiles: SpellProjectile[] = [];
  private dodgeFireballs: DodgeFireball[] = [];
  private monsters: ForestMonster[] = [];
  private nextMonsterId = 1;
  private particles: BurstParticle[] = [];
  private rings: ShockRing[] = [];
  private flashes: FlashSprite[] = [];
  private floats: FloatingDmg[] = [];

  // Gradual free horizontal movement state (no discrete lanes!)
  private moveInput: -1 | 0 | 1 = 0;
  private playerX = 0;
  private playerVx = 0;
  private playerTilt = 0;
  private playerStepPuffTimer = 0;

  // 5s fireball dodge phase state
  private dodgeActive = false;
  private dodgeElapsed = 0;
  private dodgeDuration = 5.0;
  private dodgeNextVolley = 0.2;
  private dodgeVolleysSent = 0;
  private dodgeOnHit: (() => void) | null = null;
  private dodgeOnComplete: (() => void) | null = null;

  // 10s scrolling forest walk & monster zap phase state
  private walkActive = false;
  private walkElapsed = 0;
  private walkDuration = 10.0;
  private walkNextMonster = 0.45;
  private walkOnHit: (() => void) | null = null;
  private walkOnComplete: (() => void) | null = null;
  private scrollSpeed = 0;
  private enemyOffsetZ = 0;
  private spellCooldown = 0;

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
    this.renderer.toneMappingExposure = 1.18;

    // Enchanted twilight emerald forest atmosphere (lighter fog so distant trees stay crisp!)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0f2419');
    this.scene.fog = new THREE.FogExp2('#0f2419', 0.013);

    this.camera = new THREE.PerspectiveCamera(46, 1, 0.5, 160);
    this.camera.position.set(0, 21.0, 17.5);
    this.camera.lookAt(0, 0.6, -1.5);

    // Rich moonlit forest lighting
    this.hemiLight = new THREE.HemisphereLight('#a7f3d0', '#132a1c', 0.96);
    this.scene.add(this.hemiLight);

    const key = new THREE.DirectionalLight('#fef3c7', 1.55);
    key.position.set(10, 24, 14);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 2;
    key.shadow.camera.far = 56;
    const d = 20;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    this.scene.add(key);

    this.rimTopLight = new THREE.PointLight('#fb7185', 2.8, 28);
    this.rimTopLight.position.set(0, 4.8, -9.2);
    this.scene.add(this.rimTopLight);

    this.rimBotLight = new THREE.PointLight('#38bdf8', 3.0, 28);
    this.rimBotLight.position.set(0, 4.8, 5.2);
    this.scene.add(this.rimBotLight);

    // Wide forest mossy floor with scrolling dirt path texture
    this.forestPathTex = createForestPathTexture();
    this.forestFloorMat = new THREE.MeshStandardMaterial({ map: this.forestPathTex, roughness: 0.94 });
    const forestFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 80),
      this.forestFloorMat,
    );
    forestFloor.rotation.x = -Math.PI / 2;
    forestFloor.position.set(0, -0.04, -4);
    forestFloor.receiveShadow = true;
    this.scene.add(forestFloor);

    this.outerFloorMat = new THREE.MeshStandardMaterial({ color: '#132a1c', roughness: 0.96 });
    const outerFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 140),
      this.outerFloorMat,
    );
    outerFloor.rotation.x = -Math.PI / 2;
    outerFloor.position.y = -0.08;
    this.scene.add(outerFloor);

    // Large mossy stone clearing spanning both distant wizards (fades softly during forest walk!)
    const clearingTex = createForestClearingTexture();
    this.clearingMat = new THREE.MeshStandardMaterial({
      map: clearingTex,
      roughness: 0.88,
      metalness: 0.04,
      transparent: true,
      opacity: 1,
    });
    this.clearingMesh = new THREE.Mesh(
      new THREE.CircleGeometry(15.5, 48),
      this.clearingMat,
    );
    this.clearingMesh.rotation.x = -Math.PI / 2;
    this.clearingMesh.position.set(0, 0.0, -2.4);
    this.clearingMesh.receiveShadow = true;
    this.scene.add(this.clearingMesh);

    // Rotating GLSL arcane rune circle centered between the wizards
    this.runeMat = createRuneCircleShaderMaterial();
    this.runePlane = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 13.2), this.runeMat);
    this.runePlane.rotation.x = -Math.PI / 2;
    this.runePlane.position.set(0, 0.03, -2.4);
    this.scene.add(this.runePlane);

    // Scrolling enchanted forest corridor: left & right flanks of pine trees, leafy oaks, boulders & mushrooms!
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const tz = SCROLL_MIN_Z + (row / 14) * SCROLL_SPAN + (side > 0 ? 1.2 : 0);
      const dist = 10.6 + ((row * 3) % 4) * 1.9;
      const tx = side * dist;
      const sc = 1.05 + (i % 4) * 0.22;
      const tree = i % 3 === 0 ? buildLeafyTree(sc, i) : buildPineTree(sc, i);
      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
      this.scrollProps.push(tree);
    }

    // Outer deeper forest silhouette row (also scrolls seamlessly!)
    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const tz = SCROLL_MIN_Z + (row / 10) * SCROLL_SPAN + 0.8;
      const tx = side * (16.5 + (row % 3) * 2.2);
      const tree = i % 2 === 0 ? buildPineTree(1.52, i + 7) : buildLeafyTree(1.42, i + 11);
      tree.position.set(tx, 0, tz);
      this.scene.add(tree);
      this.scrollProps.push(tree);
    }

    // Scrolling mossy boulders bordering the forest path
    this.rockMat = new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.88 });
    const rockCoords: Array<[number, number, number]> = [
      [-9.4, -18.0, 0.92],
      [9.6, -12.0, 0.88],
      [-9.2, -5.0, 0.82],
      [9.4, 2.2, 0.86],
      [-8.8, 8.2, 0.95],
      [9.0, -22.0, 1.02],
    ];
    for (const [rx, rz, rs] of rockCoords) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), this.rockMat);
      rock.scale.set(1.25, 0.72, 1.0);
      rock.position.set(rx, rs * 0.35, rz);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.scene.add(rock);
      this.scrollProps.push(rock);
    }

    // Scrolling glowing mushrooms bordering the path
    const mushColors = ['#38bdf8', '#f472b6', '#fde047'];
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const tz = SCROLL_MIN_Z + (row / 7) * SCROLL_SPAN + (side > 0 ? 2.1 : 0);
      const mush = buildMushroom(mushColors[i % mushColors.length], 1.0 + (i % 3) * 0.25, i % 3);
      mush.position.set(side * (8.4 + (i % 2) * 1.4), 0, tz);
      this.scene.add(mush);
      this.scrollProps.push(mush);
    }

    // 4 forest stone braziers with animated GLSL flames
    const brazierPositions = [
      [-8.6, -8.4],
      [8.6, -8.4],
      [-8.6, 3.6],
      [8.6, 3.6],
    ];
    this.stoneMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.85 });
    this.coalMat = new THREE.MeshStandardMaterial({
      color: '#7c2d12',
      emissive: '#ea580c',
      emissiveIntensity: 0.85,
    });
    brazierPositions.forEach(([bx, bz], i) => {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 1.5, 8), this.stoneMat);
      stand.position.set(bx, 0.75, bz);
      stand.castShadow = true;
      this.scene.add(stand);

      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.4, 0.4, 10), this.stoneMat);
      bowl.position.set(bx, 1.62, bz);
      this.scene.add(bowl);

      const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 10), this.coalMat);
      coals.position.set(bx, 1.78, bz);
      this.scene.add(coals);

      const tMat = createTorchFlameShaderMaterial();
      tMat.uniforms.uSeed.value = i * 1.7;
      this.torchMats.push(tMat);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.48, 10, 1, true), tMat);
      flame.position.set(bx, 2.46, bz);
      this.scene.add(flame);

      const glowMat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#fb923c',
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.torchGlowMats.push(glowMat);
      const glow = new THREE.Sprite(glowMat);
      glow.scale.set(2.9, 2.9, 1);
      glow.position.set(bx, 2.38, bz);
      this.scene.add(glow);
    });

    // Opposing Crimson/Violet Wizard (TOP)
    this.enemyWizard = buildWizardMesh({
      robeColor: '#9f1239',
      cloakColor: '#4c1d95',
      trimColor: '#fb7185',
      hatColor: '#581c87',
      orbColor: '#ff2d55',
      skinColor: '#fde68a',
      beardColor: '#f1f5f9',
    });
    this.enemyWizard.group.position.set(0, 0, this.enemyBaseZ);
    this.enemyWizard.group.rotation.y = 0; // faces +Z toward player
    this.scene.add(this.enemyWizard.group);

    // Player Royal Blue/Gold Wizard (BOTTOM — clearly visible above the UI deck!)
    this.playerWizard = buildWizardMesh({
      robeColor: '#1d4ed8',
      cloakColor: '#0f766e',
      trimColor: '#facc15',
      hatColor: '#1e3a8a',
      orbColor: '#38bdf8',
      skinColor: '#fde68a',
      scarfColor: '#f59e0b',
    });
    this.playerWizard.group.position.set(0, 0, this.playerBaseZ);
    this.playerWizard.group.rotation.y = Math.PI; // faces -Z toward rival
    this.scene.add(this.playerWizard.group);

    // Glowing fiery floating math challenge text hovering prominently between both distant wizards
    this.challengeCanvas = document.createElement('canvas');
    this.challengeCanvas.width = 1024;
    this.challengeCanvas.height = 384;
    this.challengeTex = new THREE.CanvasTexture(this.challengeCanvas);
    this.challengeTex.colorSpace = THREE.SRGBColorSpace;
    this.challengeMat = createFieryTextShaderMaterial(this.challengeTex);
    this.challengeMesh = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 3.5), this.challengeMat);
    this.challengeMesh.position.set(0, 1.85, -1.0);
    this.challengeMesh.rotation.x = -1.1;
    this.scene.add(this.challengeMesh);

    // Enchanted forest fireflies drifting across the wider clearing
    const emberCount = 86;
    const positions = new Float32Array(emberCount * 3);
    this.emberPhases = new Float32Array(emberCount);
    for (let i = 0; i < emberCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2.2 + Math.random() * 14.0;
      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = 0.7 + Math.random() * 5.8;
      positions[i * 3 + 2] = Math.sin(a) * r * 0.85 - 2.4;
      this.emberPhases[i] = Math.random() * Math.PI * 2;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.emberMat = new THREE.PointsMaterial({
      color: '#d9f99d',
      size: 0.28,
      map: this.glowTex,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.embers = new THREE.Points(emberGeo, this.emberMat);
    this.scene.add(this.embers);

    this.scene.add(this.fxGroup);
    this.setBiome(1);
    this.setChallengeText('3 + 4 = ?');
    this.resize();
  }

  /** Instantly switch the entire 3D arena to the biome for `level` (cycles every 10 levels). */
  setBiome(level: number): BiomeTheme {
    const theme = getBiomeForLevel(level);
    this.scene.background = new THREE.Color(theme.bg);
    this.scene.fog = new THREE.FogExp2(theme.bg, theme.fogDensity);
    this.hemiLight.color.set(theme.hemiSky);
    this.hemiLight.groundColor.set(theme.hemiGround);
    this.rimTopLight.color.set(theme.rimTop);
    this.rimBotLight.color.set(theme.rimBot);
    this.forestFloorMat.color.set(theme.floorTint);
    this.outerFloorMat.color.set(theme.outerFloor);
    this.clearingMat.color.set(theme.clearingTint);
    this.rockMat.color.set(theme.rock);
    this.stoneMat.color.set(theme.stone);
    this.coalMat.color.set(theme.coal);
    this.coalMat.emissive.set(theme.coalEmissive);
    for (const gm of this.torchGlowMats) {
      gm.color.set(theme.torchGlow);
    }
    this.emberMat.color.set(theme.ember);

    for (const prop of this.scrollProps) {
      prop.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const role = obj.userData.biomeRole;
        const idx = Number(obj.userData.biomeIdx ?? 0) % 3;
        const mat = obj.material as THREE.MeshStandardMaterial;
        if (!mat || !role) return;
        if (role === 'foliage') {
          mat.color.set(theme.foliage[idx]);
        } else if (role === 'trunk') {
          mat.color.set(theme.trunk);
        } else if (role === 'mushCap') {
          const c = theme.mush[idx];
          mat.color.set(c);
          mat.emissive.set(c);
        }
      });
    }
    return theme;
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h, false);
    const aspect = w / h;
    this.camera.aspect = aspect;

    // Zoomed out ~1.73x further (~3x visible area) while keeping both wizards cleanly above the bottom UI deck!
    if (aspect < 0.85) {
      this.camera.fov = 54;
      this.camera.position.set(0, 23.8, 19.6);
      this.camera.lookAt(0, 0.2, 0.6);
      this.challengeMesh.scale.setScalar(1.4);
    } else if (aspect < 1.15) {
      this.camera.fov = 50;
      this.camera.position.set(0, 22.0, 18.4);
      this.camera.lookAt(0, 0.4, 0.1);
      this.challengeMesh.scale.setScalar(1.58);
    } else {
      this.camera.fov = 46;
      this.camera.position.set(0, 20.4, 17.0);
      this.camera.lookAt(0, 0.6, -0.5);
      this.challengeMesh.scale.setScalar(1.73);
    }
    this.camera.updateProjectionMatrix();
  }

  setChallengeText(text: string): void {
    const ctx = this.challengeCanvas.getContext('2d')!;
    const cw = this.challengeCanvas.width;
    const ch = this.challengeCanvas.height;
    const cx = cw * 0.5;
    const cy = ch * 0.52;
    ctx.clearRect(0, 0, cw, ch);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 205px "Fredoka", "Nunito", Arial, sans-serif';
    const maxW = cw - 64;

    ctx.save();
    ctx.shadowColor = '#ff4500';
    ctx.shadowBlur = 42;
    ctx.lineWidth = 28;
    ctx.strokeStyle = 'rgba(234, 88, 12, 0.9)';
    ctx.strokeText(text, cx, cy, maxW);
    ctx.restore();

    ctx.save();
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 20;
    ctx.lineWidth = 15;
    ctx.strokeStyle = '#7c2d12';
    ctx.strokeText(text, cx, cy, maxW);
    ctx.restore();

    const grad = ctx.createLinearGradient(0, ch * 0.18, 0, ch * 0.82);
    grad.addColorStop(0, '#fffbeb');
    grad.addColorStop(0.45, '#fde047');
    grad.addColorStop(0.85, '#fb923c');
    grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = grad;
    ctx.fillText(text, cx, cy, maxW);

    this.challengeTex.needsUpdate = true;
    this.textBoost = 1.0;
  }

  setDuelMode(mode: 'duel' | 'victory' | 'defeat'): void {
    this.mode = mode;
    if (mode !== 'duel') {
      this.stopDodgePhase();
      this.stopForestWalkPhase();
    }
    if (mode === 'victory') {
      this.spawnExplosion(0, 1.8, this.enemyBaseZ, '#facc15', '#38bdf8', 28);
      this.spawnExplosion(-1.5, 2.2, this.enemyBaseZ + 0.4, '#ec4899', '#fde047', 16);
      this.spawnExplosion(1.5, 2.2, this.enemyBaseZ + 0.4, '#22c55e', '#38bdf8', 16);
      this.shake(0.32, 0.28);
    } else if (mode === 'defeat') {
      this.spawnExplosion(this.playerX, 1.5, this.playerBaseZ, '#ef4444', '#a855f7', 22);
      this.shake(0.35, 0.3);
    }
  }

  /** Set gradual horizontal movement input (-1 = left, 0 = stop, 1 = right). */
  setMoveInput(dir: -1 | 0 | 1): void {
    this.moveInput = dir;
  }

  /**
   * Starts the 5-second fireball dodge phase:
   * the opposing wizard launches 1 large curving fireball every 1s toward the player
   * with gentle, easy-to-dodge homing steering.
   */
  startDodgePhase(
    duration: number,
    onPlayerHit: () => void,
    onComplete: () => void,
  ): void {
    this.stopDodgePhase();
    this.dodgeActive = true;
    this.dodgeElapsed = 0;
    this.dodgeDuration = duration;
    this.dodgeNextVolley = 0.18;
    this.dodgeVolleysSent = 0;
    this.dodgeOnHit = onPlayerHit;
    this.dodgeOnComplete = onComplete;
    this.challengeMesh.visible = false;
  }

  stopDodgePhase(): void {
    this.dodgeActive = false;
    this.moveInput = 0;
    this.dodgeOnHit = null;
    this.dodgeOnComplete = null;
    for (const fb of this.dodgeFireballs) {
      this.fxGroup.remove(fb.group);
      fb.shaderMat.dispose();
    }
    this.dodgeFireballs = [];
    this.challengeMesh.visible = true;
  }

  /**
   * Starts the ~10-second scrolling forest walk phase between math challenges:
   * the opposing wizard leaves, forest scrolls downward, and monsters crawl out one by one.
   */
  startForestWalkPhase(
    duration: number,
    onPlayerHit: () => void,
    onComplete: () => void,
  ): void {
    this.stopDodgePhase();
    this.stopForestWalkPhase();
    this.walkActive = true;
    this.walkElapsed = 0;
    this.walkDuration = duration;
    this.walkNextMonster = 0.45;
    this.walkOnHit = onPlayerHit;
    this.walkOnComplete = onComplete;
    this.challengeMesh.visible = false;
    // Start the forest swarm immediately with 2 approaching monsters!
    this.spawnForestMonster();
    this.spawnForestMonster();
  }

  stopForestWalkPhase(): void {
    this.walkActive = false;
    this.walkOnHit = null;
    this.walkOnComplete = null;
    for (const m of this.monsters) {
      if (m.alive) {
        this.spawnExplosion(m.x, 0.85, m.z, '#a7f3d0', '#4ade80', 7);
      }
      this.fxGroup.remove(m.group);
    }
    this.monsters = [];
    this.challengeMesh.visible = true;
  }

  private spawnForestMonster(): void {
    const variant = (Math.floor(Math.random() * 3) as 0 | 1 | 2);
    const group = buildForestMonster(variant);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();

    // Always spawn just outside the top edge of the camera viewport so mobs walk into view right away!
    const ndcX = (Math.random() - 0.5) * 1.55;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, 1.05), this.camera);
    let x: number;
    let z: number;
    if (this.raycaster.ray.intersectPlane(groundPlane, hit)) {
      x = THREE.MathUtils.clamp(hit.x, -16, 16);
      z = hit.z - 0.8 - Math.random() * 0.9;
    } else {
      x = (Math.random() - 0.5) * 12.0;
      z = -18 - Math.random() * 2.0;
    }

    group.position.set(x, 0, z);
    this.fxGroup.add(group);
    this.monsters.push({
      id: this.nextMonsterId++,
      group,
      x,
      z,
      speed: (2.35 + Math.random() * 0.65) * 1.3 * 2,
      variant,
      bobPhase: Math.random() * Math.PI * 2,
      alive: true,
      hp: 2,
      hitFlash: 0,
    });
  }

  /** Cast a flashy curved spell that auto-targets the closest alive monster, live-tracks it, and deals half AoE damage to nearby mobs. */
  tapCastSpell(clientX: number, clientY: number): void {
    if (!this.walkActive || this.spellCooldown > 0) return;
    this.spellCooldown = 0.09;

    // Always auto-target the closest visible on-screen alive monster to the player wizard!
    let targetMonster: ForestMonster | null = null;
    let bestDist = Infinity;
    const proj = new THREE.Vector3();
    for (const m of this.monsters) {
      if (!m.alive) continue;
      proj.set(m.x, 1.0, m.z).project(this.camera);
      if (Math.abs(proj.x) > 1.04 || Math.abs(proj.y) > 1.04) continue;
      const d = Math.hypot(m.x - this.playerX, m.z - this.playerBaseZ);
      if (d < bestDist) {
        bestDist = d;
        targetMonster = m;
      }
    }

    const start = new THREE.Vector3(this.playerX + 0.35, 2.25, this.playerBaseZ - 0.5);
    let end: THREE.Vector3;
    if (targetMonster) {
      end = new THREE.Vector3(targetMonster.x, 1.0, targetMonster.z);
    } else {
      const rect = this.canvas.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1),
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hitPoint = new THREE.Vector3();
      if (!this.raycaster.ray.intersectPlane(this.tapPlane, hitPoint)) {
        hitPoint.set(0, 1.0, -4.0);
      }
      end = new THREE.Vector3(
        THREE.MathUtils.clamp(hitPoint.x, -9.5, 9.5),
        1.0,
        THREE.MathUtils.clamp(hitPoint.z, -15.5, this.playerBaseZ - 1.2),
      );
    }

    this.playerCastAnim = 0.36;
    this.runePulse = 0.65;
    this.spawnCurvedSpell(
      start,
      end,
      '#ffffff',
      '#38bdf8',
      () => {
        const impactX = targetMonster ? targetMonster.x : end.x;
        const impactZ = targetMonster ? targetMonster.z : end.z;
        const aoeRadius = 4.2;

        // Expanding AoE splash ring so the blast radius reads clearly
        this.spawnShockRing(impactX, 0.18, impactZ, '#38bdf8', aoeRadius * 1.35, 0.42);

        let hitAny = false;
        if (targetMonster && targetMonster.alive) {
          this.damageMonster(targetMonster, 2); // Full direct damage
          hitAny = true;
        }

        // Off-target AoE splash: half damage (1) to nearby monsters
        for (const m of this.monsters) {
          if (!m.alive || m === targetMonster) continue;
          const d = Math.hypot(m.x - impactX, m.z - impactZ);
          if (d <= aoeRadius) {
            this.damageMonster(m, 1);
            hitAny = true;
          }
        }

        if (!hitAny) {
          this.spawnExplosion(impactX, 0.9, impactZ, '#38bdf8', '#fde047', 12);
        }
      },
      targetMonster,
    );
  }

  private damageMonster(m: ForestMonster, dmg: number): void {
    if (!m.alive) return;
    m.hp -= dmg;
    if (m.hp <= 0) {
      this.destroyMonster(m);
      return;
    }
    // Hurt feedback for off-target AoE splash hits (knockback + flash + spark burst)
    m.hitFlash = 0.22;
    m.z = Math.min(m.z - 0.55, this.playerBaseZ - 1.6);
    const colA = m.variant === 0 ? '#4ade80' : m.variant === 1 ? '#e879f9' : '#fb7185';
    this.spawnExplosion(m.x, 1.0, m.z, colA, '#38bdf8', 10);
    this.spawnFlash(m.x, 1.05, m.z, '#fde047', 0.9, 3.2, 0.22);
  }

  private destroyMonster(m: ForestMonster): void {
    if (!m.alive) return;
    m.alive = false;
    this.fxGroup.remove(m.group);
    const colA = m.variant === 0 ? '#4ade80' : m.variant === 1 ? '#e879f9' : '#fb7185';
    const colB = m.variant === 0 ? '#fde047' : m.variant === 1 ? '#38bdf8' : '#fbbf24';
    this.spawnFlashyExplosion(m.x, 1.05, m.z, colA, colB);
    this.shake(0.3, 0.18);
  }

  private spawnHomingFireball(): void {
    this.enemyCastAnim = 0.45;
    this.runePulse = 0.85;

    const group = new THREE.Group();
    const shaderMat = createSpellBeamShaderMaterial('#fef08a', '#ff2d00');
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.68, 16, 14), shaderMat);
    group.add(core);

    const outerGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.84, 14, 12),
      new THREE.MeshBasicMaterial({
        color: '#f97316',
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    group.add(outerGlow);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.055, 8, 24),
      new THREE.MeshBasicMaterial({
        color: '#fde047',
        transparent: true,
        opacity: 0.82,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    group.add(ring);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.35, 10), shaderMat);
    tail.rotation.x = -Math.PI / 2;
    tail.position.z = -0.82;
    group.add(tail);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#fb923c',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.set(2.9, 2.9, 1);
    group.add(halo);

    // Slight initial horizontal lead toward the player's current position
    const startX = (Math.random() - 0.5) * 1.4;
    const startZ = this.enemyBaseZ + 0.8;
    const dx = this.playerX - startX;
    const initVx = THREE.MathUtils.clamp(dx * 0.48, -3.2, 3.2);

    group.position.set(startX, 1.45, startZ);
    this.fxGroup.add(group);

    this.dodgeFireballs.push({
      group,
      x: startX,
      vx: initVx,
      z: startZ,
      speed: 10.6,
      hitChecked: false,
      shaderMat,
      ring,
      trailTimer: 0,
    });
  }

  castPlayerSpell(onImpact?: () => void, empowered = false): void {
    this.playerCastAnim = empowered ? 0.68 : 0.52;
    this.runePulse = empowered ? 1.4 : 1.0;
    const start = new THREE.Vector3(this.playerX + 0.4, 2.35, this.playerBaseZ - 0.5);
    const end = new THREE.Vector3(0, 1.9, this.enemyBaseZ + 0.4);
    const colorA = empowered ? '#fef08a' : '#ffffff';
    const colorB = empowered ? '#f97316' : '#38bdf8';
    this.spawnCurvedSpell(
      start,
      end,
      colorA,
      colorB,
      () => {
        this.enemyHurtAnim = empowered ? 0.85 : 0.6;
        if (empowered) {
          this.spawnMegaFieryExplosion(end.x, end.y, end.z);
          this.spawnFloatingDmg(end.x, end.y + 1.8, end.z, '#ffedd5', '-2');
          this.shake(0.6, 0.38);
        } else {
          this.spawnExplosion(end.x, end.y, end.z, '#38bdf8', '#facc15', 30);
          this.spawnExplosion(end.x, end.y + 0.4, end.z, '#ffffff', '#a78bfa', 14);
          this.spawnFloatingDmg(end.x, end.y + 1.5, end.z, '#fef08a', '-1');
          this.shake(0.34, 0.24);
        }
        onImpact?.();
      },
      null,
      empowered ? 1.85 : 1.0,
    );
  }

  triggerFizzle(): void {
    this.spawnExplosion(this.playerX, 1.6, this.playerBaseZ - 0.6, '#94a3b8', '#64748b', 8);
  }

  private spawnCurvedSpell(
    start: THREE.Vector3,
    end: THREE.Vector3,
    colorA: string,
    colorB: string,
    onImpact: () => void,
    targetMonster?: ForestMonster | null,
    scale = 1.0,
  ): void {
    const group = new THREE.Group();
    if (scale !== 1.0) group.scale.setScalar(scale);
    const shaderMat = createSpellBeamShaderMaterial(colorA, colorB);

    // Radiant inner energy core + elongated plasma comet head
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), shaderMat);
    group.add(core);
    const bolt = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.35, 8, 12), shaderMat);
    bolt.rotation.x = Math.PI / 2;
    group.add(bolt);

    // Dual counter-spinning arcane rings
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 8, 28), ringMat1);
    group.add(ring);

    const ringMat2 = new THREE.MeshBasicMaterial({
      color: colorB,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.04, 8, 28), ringMat2);
    ring2.rotation.y = Math.PI / 2;
    group.add(ring2);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: colorB,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    halo.scale.set(3.4, 3.4, 1);
    group.add(halo);

    // Dramatic randomized 3D cubic Bézier S-curve / sweeping arc!
    const side = Math.random() < 0.5 ? -1 : 1;
    const sweep1 = side * (4.2 + Math.random() * 4.4);
    const sweep2 = Math.random() < 0.45 ? -side * (2.6 + Math.random() * 3.4) : side * (1.8 + Math.random() * 2.8);
    const lift1 = 2.6 + Math.random() * 2.4;
    const lift2 = 2.8 + Math.random() * 2.6;

    const ctrl1 = new THREE.Vector3(
      THREE.MathUtils.lerp(start.x, end.x, 0.3) + sweep1,
      Math.max(start.y, end.y) + lift1,
      THREE.MathUtils.lerp(start.z, end.z, 0.3),
    );
    const ctrl2 = new THREE.Vector3(
      THREE.MathUtils.lerp(start.x, end.x, 0.72) + sweep2,
      Math.max(start.y, end.y) + lift2,
      THREE.MathUtils.lerp(start.z, end.z, 0.72),
    );

    group.position.copy(start);
    this.fxGroup.add(group);
    this.projectiles.push({
      group,
      start: start.clone(),
      ctrl1,
      ctrl2,
      end: end.clone(),
      progress: 0,
      duration: 0.62,
      colorA,
      colorB,
      shaderMat,
      ring,
      ring2,
      trailTimer: 0,
      targetMonster,
      onImpact,
    });
  }

  private readonly trailMatCache = new Map<string, THREE.MeshBasicMaterial>();

  private spawnTrailSpark(
    x: number,
    y: number,
    z: number,
    color: string,
    scale = 0.65,
    maxLife = 0.38,
    driftUp = 0.8,
  ): void {
    let mat = this.trailMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92 });
      this.trailMatCache.set(color, mat);
    }
    const m = new THREE.Mesh(this.shardGeo, mat);
    m.position.set(x, y, z);
    m.scale.setScalar(scale);
    this.fxGroup.add(m);
    this.particles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * 1.4,
      vy: (Math.random() - 0.3) * 1.2 + driftUp,
      vz: (Math.random() - 0.5) * 1.4,
      life: 0,
      maxLife,
      gravity: 1.5,
      baseScale: scale,
    });
  }

  private getCachedBasicMat(color: string): THREE.MeshBasicMaterial {
    let mat = this.trailMatCache.get(color);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({ color });
      this.trailMatCache.set(color, mat);
    }
    return mat;
  }

  private spawnFlash(
    x: number,
    y: number,
    z: number,
    color: string,
    startScale: number,
    endScale: number,
    maxLife: number,
  ): void {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sprite.position.set(x, y, z);
    sprite.scale.set(startScale, startScale, 1);
    this.fxGroup.add(sprite);
    this.flashes.push({ sprite, life: 0, maxLife, startScale, endScale });
  }

  private spawnShockRing(
    x: number,
    y: number,
    z: number,
    color: string,
    maxScale: number,
    maxLife: number,
    rotX = -Math.PI / 2,
    rotY = 0,
  ): void {
    const ringMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(this.explosionRingGeo, ringMat);
    ring.rotation.x = rotX;
    ring.rotation.y = rotY;
    ring.position.set(x, y, z);
    this.fxGroup.add(ring);
    this.rings.push({ mesh: ring, life: 0, maxLife, maxScale });
  }

  private spawnFlashyExplosion(
    x: number,
    y: number,
    z: number,
    colorA: string,
    colorB: string,
  ): void {
    // 1. Bright additive flash bloom core + warm outer corona
    this.spawnFlash(x, y + 0.1, z, '#ffffff', 1.4, 7.6, 0.28);
    this.spawnFlash(x, y + 0.15, z, colorB, 2.0, 9.2, 0.42);
    this.spawnFlash(x, y + 0.2, z, colorA, 1.5, 6.4, 0.5);

    // 2. Triple shockwave rings (wide ground ring, fast gold inner ring, angled 3D burst ring)
    this.spawnShockRing(x, 0.15, z, colorA, 6.8, 0.48);
    this.spawnShockRing(x, 0.22, z, '#fde047', 4.6, 0.34);
    this.spawnShockRing(x, y, z, '#ffffff', 4.8, 0.36, -0.35, Math.random() * Math.PI);

    // 3. Dramatic shard burst (cached materials for smooth mobile FPS)
    const matA = this.getCachedBasicMat(colorA);
    const matB = this.getCachedBasicMat(colorB);
    const matW = this.getCachedBasicMat('#ffffff');
    const shardCount = 30;
    for (let i = 0; i < shardCount; i++) {
      const mat = i % 5 === 0 ? matW : i % 2 === 0 ? matA : matB;
      const m = new THREE.Mesh(this.shardGeo, mat);
      m.position.set(x, y, z);
      const s = 0.85 + Math.random() * 1.15;
      m.scale.setScalar(s);
      this.fxGroup.add(m);
      const angle = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const spd = 3.8 + Math.random() * 6.8;
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: 3.0 + Math.random() * 6.4,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.58 + Math.random() * 0.38,
        gravity: 11.5,
        baseScale: s,
      });
    }

    // 4. Shimmering rising arcane sparks
    for (let i = 0; i < 16; i++) {
      const col = i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : colorB;
      const m = new THREE.Mesh(this.shardGeo, this.getCachedBasicMat(col));
      m.position.set(
        x + (Math.random() - 0.5) * 1.2,
        y + (Math.random() - 0.5) * 0.8,
        z + (Math.random() - 0.5) * 1.2,
      );
      const s = 0.45 + Math.random() * 0.55;
      m.scale.setScalar(s);
      this.fxGroup.add(m);
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 3.4;
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: 3.6 + Math.random() * 4.5,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.4,
        gravity: -1.5,
        baseScale: s,
      });
    }
  }

  private spawnExplosion(
    x: number,
    y: number,
    z: number,
    colorA: string,
    colorB: string,
    count: number,
  ): void {
    this.spawnShockRing(x, 0.14, z, colorA, 4.2, 0.46);
    this.spawnFlash(x, y, z, colorB, 1.2, 4.5, 0.25);

    const matA = this.getCachedBasicMat(colorA);
    const matB = this.getCachedBasicMat(colorB);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.shardGeo, i % 2 === 0 ? matA : matB);
      m.position.set(x, y, z);
      const s = 0.75 + Math.random() * 0.85;
      m.scale.setScalar(s);
      this.fxGroup.add(m);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 5.0;
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: 2.2 + Math.random() * 4.8,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.52 + Math.random() * 0.34,
        gravity: 11,
        baseScale: s,
      });
    }
  }

  private spawnMegaFieryExplosion(x: number, y: number, z: number): void {
    // 1. Massive layered white / gold / blazing-orange / crimson flash blooms
    this.spawnFlash(x, y + 0.2, z, '#ffffff', 2.4, 13.5, 0.36);
    this.spawnFlash(x, y + 0.25, z, '#fde047', 3.2, 16.0, 0.52);
    this.spawnFlash(x, y + 0.3, z, '#f97316', 3.6, 18.5, 0.66);
    this.spawnFlash(x, y + 0.15, z, '#ef4444', 2.8, 14.5, 0.78);

    // 2. Quadruple huge shockwave rings (ground fire blast + gold + tilted + vertical)
    this.spawnShockRing(x, 0.16, z, '#f97316', 11.5, 0.66);
    this.spawnShockRing(x, 0.24, z, '#fde047', 8.5, 0.48);
    this.spawnShockRing(x, y, z, '#ffffff', 7.8, 0.44, -0.35, 0.55);
    this.spawnShockRing(x, y + 0.3, z, '#ef4444', 9.2, 0.58, -1.05, -0.4);

    // 3. 56 fiery tumbling shards blasting far outward
    const mats = [
      this.getCachedBasicMat('#ffffff'),
      this.getCachedBasicMat('#fef08a'),
      this.getCachedBasicMat('#f97316'),
      this.getCachedBasicMat('#ef4444'),
    ];
    const shardCount = 56;
    for (let i = 0; i < shardCount; i++) {
      const m = new THREE.Mesh(this.shardGeo, mats[i % mats.length]);
      m.position.set(x, y, z);
      const s = 1.15 + Math.random() * 1.65;
      m.scale.setScalar(s);
      this.fxGroup.add(m);
      const angle = (i / shardCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const spd = 4.5 + Math.random() * 9.5;
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: 3.5 + Math.random() * 8.5,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.48,
        gravity: 10.5,
        baseScale: s,
      });
    }

    // 4. 28 rising glowing fire embers
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(this.shardGeo, mats[(i % 3) + 1]);
      m.position.set(
        x + (Math.random() - 0.5) * 2.4,
        y + (Math.random() - 0.5) * 1.4,
        z + (Math.random() - 0.5) * 2.4,
      );
      const s = 0.65 + Math.random() * 0.85;
      m.scale.setScalar(s);
      this.fxGroup.add(m);
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.8 + Math.random() * 4.6;
      this.particles.push({
        mesh: m,
        vx: Math.cos(angle) * spd,
        vy: 4.5 + Math.random() * 6.5,
        vz: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.55,
        gravity: -2.2,
        baseScale: s,
      });
    }
  }

  private spawnFloatingDmg(x: number, y: number, z: number, color: string, label = '-1'): void {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createMinusOneTexture(color, label),
        transparent: true,
        depthTest: false,
      }),
    );
    sprite.position.set(x, y, z);
    if (label === '-2') {
      sprite.scale.set(2.8, 1.65, 1);
    } else {
      sprite.scale.set(1.65, 1.05, 1);
    }
    sprite.renderOrder = 100;
    this.fxGroup.add(sprite);
    this.floats.push({ sprite, life: 0, maxLife: label === '-2' ? 1.25 : 0.95 });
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

    this.challengeMesh.position.y = 1.85 + Math.sin(this.time * 2.2) * 0.12;

    // Fireflies drifting gently in the forest
    const posAttr = this.embers.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + cdt * (0.42 + (i % 5) * 0.07);
      if (y > 5.4) y = 0.5;
      const x = posAttr.getX(i) + Math.sin(this.time * 1.1 + this.emberPhases[i]) * cdt * 0.28;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    // Cooldown for tap-casting spells during walk phase
    if (this.spellCooldown > 0) this.spellCooldown = Math.max(0, this.spellCooldown - cdt);

    // Smooth forest scroll speed ramp during the 10-second walk phase
    const targetScroll = this.walkActive ? 7.4 : 0;
    this.scrollSpeed += (targetScroll - this.scrollSpeed) * Math.min(1, cdt * 3.8);
    if (this.scrollSpeed > 0.05) {
      // Scroll forest path texture downward (+Z direction toward camera)
      this.forestPathTex.offset.y += (this.scrollSpeed / 26.6) * cdt;
      for (const prop of this.scrollProps) {
        prop.position.z += this.scrollSpeed * cdt;
        if (prop.position.z > SCROLL_MAX_Z) {
          prop.position.z -= SCROLL_SPAN;
        }
      }
    }

    // Fade stone clearing & rune circle softly while walking through the forest
    const clearMat = this.clearingMesh.material as THREE.MeshStandardMaterial;
    const targetOpacity = this.walkActive ? 0.0 : 1.0;
    clearMat.opacity += (targetOpacity - clearMat.opacity) * Math.min(1, cdt * 3.8);
    this.clearingMesh.visible = clearMat.opacity > 0.03;
    this.runePlane.visible = !this.walkActive && this.mode === 'duel';

    // Slide opposing wizard off the top of the screen during walk, and glide back for duels!
    const targetEnemyOffZ = this.walkActive ? -18.0 : 0.0;
    this.enemyOffsetZ += (targetEnemyOffZ - this.enemyOffsetZ) * Math.min(1, cdt * 3.2);

    // Smooth gradual free movement across the forest clearing (no discrete lanes!)
    const targetVx = this.dodgeActive ? this.moveInput * PLAYER_MOVE_SPEED : 0;
    const accel = this.dodgeActive ? 14 : 7;
    this.playerVx += (targetVx - this.playerVx) * Math.min(1, cdt * accel);
    if (this.dodgeActive) {
      this.playerX = THREE.MathUtils.clamp(
        this.playerX + this.playerVx * cdt,
        -PLAYER_MAX_X,
        PLAYER_MAX_X,
      );
      if (Math.abs(this.playerVx) > 2.2) {
        this.playerStepPuffTimer -= cdt;
        if (this.playerStepPuffTimer <= 0) {
          this.playerStepPuffTimer = 0.085;
          this.spawnTrailSpark(this.playerX, 0.16, this.playerBaseZ, '#cbd5e1', 0.55, 0.34, 0.5);
        }
      }
    } else {
      // Gently glide back toward center between dodge rounds
      this.playerX += (0 - this.playerX) * Math.min(1, cdt * 3.5);
      if (this.walkActive && this.scrollSpeed > 2.0) {
        this.playerStepPuffTimer -= cdt;
        if (this.playerStepPuffTimer <= 0) {
          this.playerStepPuffTimer = 0.18;
          this.spawnTrailSpark(
            this.playerX + (Math.random() - 0.5) * 0.55,
            0.14,
            this.playerBaseZ + 0.35,
            '#a7f3d0',
            0.48,
            0.36,
            0.45,
          );
        }
      } else {
        this.playerStepPuffTimer = 0;
      }
    }
    const targetTilt = this.walkActive
      ? Math.sin(this.time * 9.5) * 0.08
      : THREE.MathUtils.clamp(-this.playerVx * 0.042, -0.34, 0.34);
    this.playerTilt += (targetTilt - this.playerTilt) * Math.min(1, cdt * 12);

    // Update wizards idle/cast/recoil/orb ring rotation
    this.playerCastAnim = Math.max(0, this.playerCastAnim - cdt);
    this.enemyCastAnim = Math.max(0, this.enemyCastAnim - cdt);
    this.playerHurtAnim = Math.max(0, this.playerHurtAnim - cdt);
    this.enemyHurtAnim = Math.max(0, this.enemyHurtAnim - cdt);

    this.playerWizard.orbRing.rotation.z = this.time * 2.6;
    this.enemyWizard.orbRing.rotation.z = -this.time * 2.8;

    const pBob = this.walkActive
      ? Math.abs(Math.sin(this.time * 9.5)) * 0.24
      : Math.sin(this.time * 2.8) * 0.07;
    const eBob = Math.sin(this.time * 2.5 + 1.4) * 0.07;
    const pRecoilZ = this.playerHurtAnim > 0 ? Math.sin(this.playerHurtAnim * 18) * 0.35 : 0;
    const eRecoilZ = this.enemyHurtAnim > 0 ? -Math.sin(this.enemyHurtAnim * 18) * 0.35 : 0;

    this.playerWizard.group.position.set(
      this.playerX,
      pBob + (this.mode === 'victory' ? Math.abs(Math.sin(this.time * 6)) * 0.42 : 0),
      this.playerBaseZ + pRecoilZ,
    );
    this.playerWizard.group.rotation.z = this.playerTilt;
    this.playerWizard.staffPivot.rotation.x =
      -0.1 - (this.playerCastAnim > 0 ? Math.sin((this.playerCastAnim / 0.52) * Math.PI) * 0.9 : 0);
    this.playerWizard.leftArmPivot.rotation.x = -0.25 + Math.sin(this.time * (this.walkActive ? 9.5 : 2.4)) * (this.walkActive ? 0.35 : 0.1);
    this.playerWizard.group.visible = this.mode !== 'defeat' || Math.floor(this.time * 6) % 2 === 0;

    this.enemyWizard.group.position.set(
      0,
      eBob,
      this.enemyBaseZ + this.enemyOffsetZ + eRecoilZ,
    );
    this.enemyWizard.group.visible = this.enemyOffsetZ > -14.5;
    this.enemyWizard.staffPivot.rotation.x =
      -0.1 - (this.enemyCastAnim > 0 ? Math.sin((this.enemyCastAnim / 0.45) * Math.PI) * 0.95 : 0);
    this.enemyWizard.leftArmPivot.rotation.x = -0.3 + Math.sin(this.time * 2.8) * 0.12;
    this.enemyWizard.group.scale.setScalar(this.mode === 'victory' ? 0.65 : 1.0);
    this.enemyWizard.group.rotation.z = this.mode === 'victory' ? 0.45 : 0;

    // 10-second Forest Walk & Monster Zap Phase!
    if (this.walkActive) {
      this.walkElapsed += cdt;
      if (this.walkElapsed < this.walkDuration - 0.8 && this.walkElapsed >= this.walkNextMonster) {
        if (this.monsters.length < 18) {
          const burst = Math.random() < 0.45 ? 2 : 1;
          for (let b = 0; b < burst && this.monsters.length < 18; b++) {
            this.spawnForestMonster();
          }
        }
        this.walkNextMonster += 0.45 + Math.random() * 0.23;
      }
      if (this.walkElapsed >= this.walkDuration) {
        const done = this.walkOnComplete;
        this.stopForestWalkPhase();
        done?.();
      }
    }

    // Advance forest monsters crawling one by one toward the player wizard
    for (let i = this.monsters.length - 1; i >= 0; i--) {
      const m = this.monsters[i];
      if (!m.alive) {
        this.monsters.splice(i, 1);
        continue;
      }
      const dx = this.playerX - m.x;
      const dz = this.playerBaseZ - m.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.18) {
        // Monster reached the player!
        m.alive = false;
        this.fxGroup.remove(m.group);
        this.monsters.splice(i, 1);
        this.playerHurtAnim = 0.55;
        this.spawnExplosion(this.playerX, 1.3, this.playerBaseZ, '#ef4444', '#a855f7', 20);
        this.spawnFloatingDmg(this.playerX, 2.7, this.playerBaseZ, '#fb7185');
        this.shake(0.32, 0.22);
        this.walkOnHit?.();
        continue;
      }
      const nx = dx / Math.max(0.01, dist);
      const nz = dz / Math.max(0.01, dist);
      m.x += nx * m.speed * cdt;
      m.z += nz * m.speed * cdt;
      m.group.position.set(
        m.x,
        Math.abs(Math.sin(this.time * 8 + m.bobPhase)) * 0.18,
        m.z,
      );
      m.group.rotation.y = Math.atan2(nx, nz);
      if (m.hitFlash > 0) {
        m.hitFlash = Math.max(0, m.hitFlash - cdt);
        const pulse = Math.sin((m.hitFlash / 0.22) * Math.PI);
        m.group.scale.set(1 + pulse * 0.26, 1 - pulse * 0.22, 1 + pulse * 0.26);
      } else {
        m.group.scale.setScalar(m.hp <= 1 ? 0.86 : 1.0);
      }
    }

    // 5-second Fireball Dodge Phase (1 gentle-homing fireball every 1s!)
    if (this.dodgeActive) {
      this.dodgeElapsed += cdt;
      if (this.dodgeVolleysSent < 5 && this.dodgeElapsed >= this.dodgeNextVolley) {
        this.spawnHomingFireball();
        this.dodgeVolleysSent += 1;
        this.dodgeNextVolley += 1.0;
      }
      if (
        this.dodgeElapsed >= this.dodgeDuration &&
        this.dodgeFireballs.length === 0
      ) {
        const done = this.dodgeOnComplete;
        this.stopDodgePhase();
        done?.();
      }
    }

    // Advance homing fireballs with gentle, easy-to-dodge steering & fiery comet trails
    for (let i = this.dodgeFireballs.length - 1; i >= 0; i--) {
      const fb = this.dodgeFireballs[i];
      fb.z += fb.speed * cdt;

      // Gentle follow-target steering while far away; stops steering close-in so dodging feels fair & fun!
      if (fb.z < this.playerBaseZ - 3.6) {
        const desiredVx = THREE.MathUtils.clamp((this.playerX - fb.x) * 1.15, -2.6, 2.6);
        fb.vx += (desiredVx - fb.vx) * Math.min(1, cdt * 1.9);
      }
      fb.x = THREE.MathUtils.clamp(fb.x + fb.vx * cdt, -PLAYER_MAX_X - 0.5, PLAYER_MAX_X + 0.5);

      const fy = 1.4 + Math.sin(this.time * 12 + fb.x) * 0.1;
      fb.group.position.set(fb.x, fy, fb.z);
      fb.group.rotation.y = Math.atan2(fb.vx, fb.speed);
      fb.ring.rotation.z = this.time * 6.5;
      fb.shaderMat.uniforms.uTime.value = this.time;

      fb.trailTimer -= cdt;
      if (fb.trailTimer <= 0) {
        fb.trailTimer = 0.025;
        this.spawnTrailSpark(
          fb.x + (Math.random() - 0.5) * 0.35,
          fy + (Math.random() - 0.5) * 0.25,
          fb.z - 0.45,
          Math.random() < 0.5 ? '#fde047' : '#f97316',
          0.7 + Math.random() * 0.35,
          0.42,
          1.1,
        );
      }

      if (!fb.hitChecked && Math.abs(fb.z - this.playerBaseZ) < 0.8) {
        fb.hitChecked = true;
        if (Math.abs(fb.x - this.playerX) < 1.15) {
          this.playerHurtAnim = 0.55;
          this.spawnExplosion(this.playerX, 1.4, this.playerBaseZ, '#ef4444', '#facc15', 22);
          this.spawnFloatingDmg(this.playerX, 2.7, this.playerBaseZ, '#fb7185');
          this.shake(0.32, 0.22);
          this.fxGroup.remove(fb.group);
          fb.shaderMat.dispose();
          this.dodgeFireballs.splice(i, 1);
          this.dodgeOnHit?.();
          continue;
        }
      }

      if (fb.z > this.playerBaseZ + 3.2) {
        this.fxGroup.remove(fb.group);
        fb.shaderMat.dispose();
        this.dodgeFireballs.splice(i, 1);
      }
    }

    // Update curved cubic Bézier player spell projectiles + sparkling comet ribbons!
    const tmpPos = new THREE.Vector3();
    const tmpNext = new THREE.Vector3();
    const evalCubic = (
      out: THREE.Vector3,
      p0: THREE.Vector3,
      p1: THREE.Vector3,
      p2: THREE.Vector3,
      p3: THREE.Vector3,
      t: number,
    ): void => {
      const u = 1 - t;
      const u2 = u * u;
      const t2 = t * t;
      const c0 = u2 * u;
      const c1 = 3 * u2 * t;
      const c2 = 3 * u * t2;
      const c3 = t2 * t;
      out.set(
        c0 * p0.x + c1 * p1.x + c2 * p2.x + c3 * p3.x,
        c0 * p0.y + c1 * p1.y + c2 * p2.y + c3 * p3.y,
        c0 * p0.z + c1 * p1.z + c2 * p2.z + c3 * p3.z,
      );
    };

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.targetMonster && p.targetMonster.alive) {
        p.end.set(p.targetMonster.x, 1.0, p.targetMonster.z);
      }
      p.progress += cdt / p.duration;
      p.shaderMat.uniforms.uTime.value = this.time;
      if (p.progress >= 1) {
        this.fxGroup.remove(p.group);
        p.shaderMat.dispose();
        this.projectiles.splice(i, 1);
        p.onImpact();
        continue;
      }
      const t = Math.min(1, p.progress);
      // Slight smooth ease-in-out for dramatic arcane swoop
      const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      evalCubic(tmpPos, p.start, p.ctrl1, p.ctrl2, p.end, eased);
      p.group.position.copy(tmpPos);

      // Point comet head along curve tangent
      evalCubic(tmpNext, p.start, p.ctrl1, p.ctrl2, p.end, Math.min(1, eased + 0.03));
      p.group.lookAt(tmpNext);
      p.ring.rotation.z = this.time * 9.5;
      p.ring2.rotation.x = -this.time * 8.0;

      // Lush sparkling arcane comet trail along the curved trajectory!
      p.trailTimer -= cdt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.016;
        const pick = Math.random();
        const col = pick < 0.35 ? '#ffffff' : pick < 0.7 ? p.colorB : '#fde047';
        this.spawnTrailSpark(
          tmpPos.x + (Math.random() - 0.5) * 0.25,
          tmpPos.y + (Math.random() - 0.5) * 0.25,
          tmpPos.z + (Math.random() - 0.5) * 0.25,
          col,
          0.6 + Math.random() * 0.35,
          0.42,
          0.6,
        );
      }
    }

    // Update burst particles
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

    // Update expanding explosion flash blooms
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.life += cdt;
      if (f.life >= f.maxLife) {
        this.fxGroup.remove(f.sprite);
        (f.sprite.material as THREE.Material).dispose();
        this.flashes.splice(i, 1);
        continue;
      }
      const k = f.life / f.maxLife;
      const eased = 1 - (1 - k) * (1 - k);
      const s = THREE.MathUtils.lerp(f.startScale, f.endScale, eased);
      f.sprite.scale.set(s, s, 1);
      (f.sprite.material as THREE.SpriteMaterial).opacity = (1 - k) * (1 - k * 0.4);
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

    // Camera shake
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
