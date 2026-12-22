import * as THREE from 'three';
import { MINIFIG_CATALOG, STARTER_LOADOUT } from '../core/catalog';
import { getSilentHintMode, getSyllableTintEnabled, WORLD_THEMES } from '../core/curriculum';
import { generatePuzzle } from '../core/puzzleGenerator';
import type {
  MinifigLoadout,
  PartCategory,
  PuzzleType,
  WordEntry,
  WorldId,
} from '../core/types';
import { getWordById, getWordsForWorld, WORD_BANK } from '../core/wordBank';
import { getWordIconSvg } from '../core/wordIcons';
import {
  applyStudioEnvironment,
  createBrickBlock,
  createBrickPipe,
  createCheckeredFlag,
  createSkyTexture,
  getCoinGeometry,
  getPlasticMaterial,
} from '../engine/BrickMaterials';
import { createMinifig, type MinifigPose } from '../engine/MinifigBuilder';
import { PuzzleRoomScene } from '../engine/PuzzleRoomScene';
import { renderPuzzleOverlay } from '../ui/PuzzleOverlay';
import { escapeHtml, renderFrenchWordHtml } from '../ui/wordMarkup';
import '../styles/main.css';
import './dev.css';

type Selection =
  | { kind: 'overview' }
  | { kind: 'words-all' }
  | { kind: 'words-world'; world: WorldId }
  | { kind: 'word'; wordId: string }
  | { kind: 'part'; partId: string }
  | { kind: 'room'; world: WorldId }
  | { kind: 'props' }
  | { kind: 'puzzle'; puzzleType: PuzzleType; world: WorldId };

const PUZZLE_META: { type: PuzzleType; label: string; desc: string }[] = [
  {
    type: 'read-to-picture',
    label: 'read-to-picture',
    desc: 'Lis le mot (avec repères syllabiques / lettres muettes) et touche la bonne image.',
  },
  {
    type: 'picture-to-word',
    label: 'picture-to-word',
    desc: 'Vois une image et choisis le bon mot parmi des distracteurs ressemblants (mots ou logatomes).',
  },
  {
    type: 'grapheme-scramble',
    label: 'grapheme-scramble',
    desc: 'Assemble les briques de graphèmes (ch, ou, eau groupés) dans l’ordre. Lettres muettes ancrées en M1–M4.',
  },
  {
    type: 'syllable-builder',
    label: 'syllable-builder',
    desc: 'Construis un mot de 2–3 syllabes avec les briques de syllabes mélangées.',
  },
  {
    type: 'missing-brick',
    label: 'missing-brick',
    desc: 'Complète le graphème manquant (jamais une lettre muette finale).',
  },
  {
    type: 'word-match',
    label: 'word-match',
    desc: 'Relie 2–3 mots décodables à leurs images.',
  },
];

const CATEGORY_LABELS: Record<PartCategory, string> = {
  hair: 'Coiffure & Chapeaux',
  shirt: 'Hauts & Torses',
  pants: 'Pantalons & Jambes',
  accessory: 'Accessoires',
};

const WORLDS: WorldId[] = [1, 2, 3, 4, 5, 6];

const treeEl = document.getElementById('dev-tree')!;
const mainEl = document.getElementById('dev-main')!;
const searchEl = document.getElementById('dev-search') as HTMLInputElement;

let current: Selection = { kind: 'part', partId: 'hair-none' };
let filterText = '';
let activeCleanup: (() => void) | null = null;
const collapsed = new Set<string>(['parts-shirt', 'parts-pants', 'parts-accessory', 'pz-read-to-picture', 'pz-picture-to-word', 'pz-grapheme-scramble', 'pz-syllable-builder', 'pz-missing-brick', 'pz-word-match']);
// Keep worlds collapsed except world 1 for tidy initial tree
for (const w of [2, 3, 4, 5, 6]) collapsed.add(`words-w${w}`);

function stopActive3D(): void {
  if (activeCleanup) {
    activeCleanup();
    activeCleanup = null;
  }
}

function selKey(s: Selection): string {
  switch (s.kind) {
    case 'word':
      return `word:${s.wordId}`;
    case 'words-world':
      return `words-world:${s.world}`;
    case 'part':
      return `part:${s.partId}`;
    case 'room':
      return `room:${s.world}`;
    case 'puzzle':
      return `puzzle:${s.puzzleType}:${s.world}`;
    default:
      return s.kind;
  }
}

function select(next: Selection): void {
  current = next;
  renderTree();
  renderMain();
}

function matches(text: string): boolean {
  if (!filterText) return true;
  return text.toLowerCase().includes(filterText);
}

function makeToggle(id: string, label: string, count?: number, onLabelClick?: () => void): HTMLElement {
  const isCollapsed = filterText ? false : collapsed.has(id);
  const btn = document.createElement('button');
  btn.className = 'tree-toggle';
  btn.innerHTML = `<span class="tree-caret">${isCollapsed ? '▸' : '▾'}</span><span>${escapeHtml(label)}</span>${
    count !== undefined ? `<span class="tree-count">${count}</span>` : ''
  }`;
  btn.addEventListener('click', () => {
    if (collapsed.has(id)) collapsed.delete(id);
    else collapsed.add(id);
    if (onLabelClick) onLabelClick();
    renderTree();
  });
  return btn;
}

function makeLeaf(label: string, sel: Selection, dotColor?: string): HTMLElement {
  const btn = document.createElement('button');
  btn.className = `tree-leaf${selKey(current) === selKey(sel) ? ' active' : ''}`;
  btn.innerHTML = `${dotColor ? `<span class="tree-dot" style="background:${dotColor};"></span>` : ''}<span>${escapeHtml(label)}</span>`;
  btn.addEventListener('click', () => select(sel));
  return btn;
}

function renderTree(): void {
  treeEl.innerHTML = '';

  // ==================== ROOT 1: ASSETS ====================
  const assetsRoot = document.createElement('div');
  assetsRoot.className = 'tree-root';
  assetsRoot.appendChild(makeToggle('root-assets', 'ASSETS'));

  const assetsChildren = document.createElement('div');
  assetsChildren.className = `tree-children${!filterText && collapsed.has('root-assets') ? ' collapsed' : ''}`;

  // Words group
  const wordsGroup = document.createElement('div');
  wordsGroup.className = 'tree-group';
  wordsGroup.appendChild(makeToggle('grp-words', 'Mots & Illustrations', WORD_BANK.length));
  const wordsCh = document.createElement('div');
  wordsCh.className = `tree-children${!filterText && collapsed.has('grp-words') ? ' collapsed' : ''}`;
  if (matches('tous galerie mots')) {
    wordsCh.appendChild(makeLeaf('Tous les mots (galerie)', { kind: 'words-all' }, '#38bdf8'));
  }
  for (const w of WORLDS) {
    const entries = getWordsForWorld(w, false).filter(
      (e) => matches(e.word) || matches(e.id) || matches(`monde ${w}`),
    );
    if (filterText && entries.length === 0) continue;
    const wg = document.createElement('div');
    wg.appendChild(makeToggle(`words-w${w}`, `Monde ${w}`, entries.length));
    const wc = document.createElement('div');
    wc.className = `tree-children${!filterText && collapsed.has(`words-w${w}`) ? ' collapsed' : ''}`;
    wc.appendChild(makeLeaf(`Galerie Monde ${w}`, { kind: 'words-world', world: w }, WORLD_THEMES[w].accentColor));
    for (const e of entries) {
      wc.appendChild(makeLeaf(e.word, { kind: 'word', wordId: e.id }));
    }
    wg.appendChild(wc);
    wordsCh.appendChild(wg);
  }
  wordsGroup.appendChild(wordsCh);
  assetsChildren.appendChild(wordsGroup);

  // Minifig 3D parts group
  const partsGroup = document.createElement('div');
  partsGroup.className = 'tree-group';
  partsGroup.appendChild(makeToggle('grp-parts', 'Personnage 3D', MINIFIG_CATALOG.length));
  const partsCh = document.createElement('div');
  partsCh.className = `tree-children${!filterText && collapsed.has('grp-parts') ? ' collapsed' : ''}`;
  for (const cat of ['hair', 'shirt', 'pants', 'accessory'] as PartCategory[]) {
    const parts = MINIFIG_CATALOG.filter(
      (p) => p.category === cat && (matches(p.name) || matches(p.id) || matches(CATEGORY_LABELS[cat])),
    );
    if (filterText && parts.length === 0) continue;
    const cg = document.createElement('div');
    cg.appendChild(makeToggle(`parts-${cat}`, CATEGORY_LABELS[cat], parts.length));
    const cc = document.createElement('div');
    cc.className = `tree-children${!filterText && collapsed.has(`parts-${cat}`) ? ' collapsed' : ''}`;
    for (const p of parts) {
      cc.appendChild(makeLeaf(`${p.name} (${p.price})`, { kind: 'part', partId: p.id }, p.defaultColor));
    }
    cg.appendChild(cc);
    partsCh.appendChild(cg);
  }
  partsGroup.appendChild(partsCh);
  assetsChildren.appendChild(partsGroup);

  // 3D Puzzle Rooms
  const roomsGroup = document.createElement('div');
  roomsGroup.className = 'tree-group';
  roomsGroup.appendChild(makeToggle('grp-rooms', 'Salles 3D', WORLDS.length));
  const roomsCh = document.createElement('div');
  roomsCh.className = `tree-children${!filterText && collapsed.has('grp-rooms') ? ' collapsed' : ''}`;
  for (const w of WORLDS) {
    const label = `M${w} · ${WORLD_THEMES[w].name}`;
    if (matches(label) || matches('salle room 3d')) {
      roomsCh.appendChild(makeLeaf(label, { kind: 'room', world: w }, WORLD_THEMES[w].roomAccentColor));
    }
  }
  roomsGroup.appendChild(roomsCh);
  assetsChildren.appendChild(roomsGroup);

  // 3D World Props
  if (matches('briques tuyaux slime drapeau props elements 3d')) {
    assetsChildren.appendChild(makeLeaf('Éléments 3D (tuyaux, slime…)', { kind: 'props' }, '#facc15'));
  }

  assetsRoot.appendChild(assetsChildren);
  treeEl.appendChild(assetsRoot);

  // ==================== ROOT 2: PUZZLES ====================
  const pzRoot = document.createElement('div');
  pzRoot.className = 'tree-root';
  pzRoot.appendChild(makeToggle('root-puzzles', 'PUZZLES'));

  const pzChildren = document.createElement('div');
  pzChildren.className = `tree-children${!filterText && collapsed.has('root-puzzles') ? ' collapsed' : ''}`;

  for (const meta of PUZZLE_META) {
    if (filterText && !matches(meta.label) && !matches(meta.desc)) continue;
    const g = document.createElement('div');
    g.className = 'tree-group';
    g.appendChild(makeToggle(`pz-${meta.type}`, meta.label, 6));
    const ch = document.createElement('div');
    ch.className = `tree-children${!filterText && collapsed.has(`pz-${meta.type}`) ? ' collapsed' : ''}`;
    for (const w of WORLDS) {
      ch.appendChild(
        makeLeaf(`Monde ${w} · ${WORLD_THEMES[w].name}`, { kind: 'puzzle', puzzleType: meta.type, world: w }, WORLD_THEMES[w].accentColor),
      );
    }
    g.appendChild(ch);
    pzChildren.appendChild(g);
  }

  pzRoot.appendChild(pzChildren);
  treeEl.appendChild(pzRoot);
}

function mount3DRenderer(
  container: HTMLElement,
  setup: (renderer: THREE.WebGLRenderer, width: number, height: number) => {
    render: (dt: number) => void;
    onResize?: (w: number, h: number) => void;
    onDrag?: (dx: number) => void;
    dispose?: () => void;
  },
  hintText?: string,
): void {
  const wrap = document.createElement('div');
  wrap.className = 'dev-3d-wrap';
  const canvas = document.createElement('canvas');
  wrap.appendChild(canvas);
  if (hintText) {
    const hint = document.createElement('div');
    hint.className = 'dev-3d-hint';
    hint.textContent = hintText;
    wrap.appendChild(hint);
  }
  container.appendChild(wrap);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const rect = wrap.getBoundingClientRect();
  const initW = Math.max(320, Math.floor(rect.width));
  const initH = Math.max(240, Math.floor(rect.height));
  renderer.setSize(initW, initH, false);

  const hooks = setup(renderer, initW, initH);

  let dragging = false;
  let lastX = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
  });
  const onMove = (e: PointerEvent): void => {
    if (!dragging || !hooks.onDrag) return;
    hooks.onDrag(e.clientX - lastX);
    lastX = e.clientX;
  };
  const onUp = (): void => {
    dragging = false;
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  const ro = new ResizeObserver(() => {
    const r = wrap.getBoundingClientRect();
    const w = Math.max(200, Math.floor(r.width));
    const h = Math.max(200, Math.floor(r.height));
    renderer.setSize(w, h, false);
    hooks.onResize?.(w, h);
  });
  ro.observe(wrap);

  let rafId = 0;
  let lastTs = performance.now();
  const loop = (ts: number): void => {
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    hooks.render(dt);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  activeCleanup = () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    hooks.dispose?.();
    renderer.dispose();
  };
}

function renderWordGallery(words: WordEntry[], title: string, subtitle: string): void {
  mainEl.innerHTML = `
    <div class="dev-header">
      <div><h1>${escapeHtml(title)}</h1><p>${escapeHtml(subtitle)}</p></div>
      <div class="dev-toolbar">
        <a class="dev-btn" href="/" target="_blank" style="text-decoration:none;">Ouvrir le jeu ↗</a>
      </div>
    </div>
    <div class="word-gallery" id="gallery"></div>
  `;
  const grid = mainEl.querySelector('#gallery')!;
  for (const w of words) {
    const tile = document.createElement('button');
    tile.className = 'gallery-tile';
    tile.innerHTML = `${getWordIconSvg(w.id)}<div style="font-weight:900;font-size:15px;">${escapeHtml(w.word)}</div><div style="font-size:11px;color:#94a3b8;">M${w.world} · ${escapeHtml(w.graphemes.join('·'))}</div>`;
    tile.addEventListener('click', () => select({ kind: 'word', wordId: w.id }));
    grid.appendChild(tile);
  }
}

function renderWordDetail(word: WordEntry): void {
  const scaffold = renderFrenchWordHtml(
    word.graphemes,
    word.syllables,
    word.silentIndices,
    getSilentHintMode(word.world),
    getSyllableTintEnabled(word.world),
  );
  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>${escapeHtml(word.word)}</h1>
        <p>Monde ${word.world} · ${escapeHtml(WORLD_THEMES[word.world].name)} · id: <code>${escapeHtml(word.id)}</code></p>
      </div>
      <div class="dev-toolbar">
        <button class="dev-btn" id="btn-back-world">← Galerie Monde ${word.world}</button>
        <button class="dev-btn amber" id="btn-try-gs">Tester dans grapheme-scramble</button>
      </div>
    </div>
    <div class="dev-card">
      <div class="word-detail-grid">
        <div class="word-big-svg">${getWordIconSvg(word.id)}</div>
        <div class="meta-table">
          <div class="meta-label">Affichage en jeu</div>
          <div><span style="background:#fff;padding:6px 14px;border-radius:10px;display:inline-block;">${scaffold}</span></div>
          <div class="meta-label">Briques graphèmes</div>
          <div class="chip-row">${word.graphemes
            .map((g, i) => `<span class="dev-chip${word.silentIndices.includes(i) ? ' silent' : ''}">${escapeHtml(g)}</span>`)
            .join('')}</div>
          <div class="meta-label">Syllabes</div>
          <div class="chip-row">${word.syllables
            .map((s) => `<span class="dev-chip syl">${escapeHtml(s)}</span>`)
            .join('')}</div>
          <div class="meta-label">Lettres muettes</div>
          <div>${word.silentIndices.length > 0 ? word.silentIndices.map((i) => `"${escapeHtml(word.graphemes[i])}" (index ${i})`).join(', ') : 'Aucune'}</div>
          <div class="meta-label">Distracteurs</div>
          <div class="chip-row">${word.lookalikes.map((l) => `<span class="dev-chip">${escapeHtml(l)}</span>`).join('')}</div>
        </div>
      </div>
    </div>
  `;
  mainEl.querySelector('#btn-back-world')?.addEventListener('click', () => select({ kind: 'words-world', world: word.world }));
  mainEl.querySelector('#btn-try-gs')?.addEventListener('click', () => select({ kind: 'puzzle', puzzleType: 'grapheme-scramble', world: word.world }));
}

function renderPartInspector(partId: string): void {
  const part = MINIFIG_CATALOG.find((p) => p.id === partId)!;
  const loadout: MinifigLoadout = { ...STARTER_LOADOUT };
  if (part.category === 'hair') {
    loadout.hairId = part.id;
    loadout.hairColor = part.defaultColor;
  } else if (part.category === 'shirt') {
    loadout.shirtId = part.id;
    loadout.shirtColor = part.defaultColor;
  } else if (part.category === 'pants') {
    loadout.pantsId = part.id;
    loadout.pantsColor = part.defaultColor;
  } else {
    loadout.accessoryId = part.id;
    loadout.accessoryColor = part.defaultColor;
  }

  let currentPose: MinifigPose = 'idle';
  const poses: MinifigPose[] = ['idle', 'run', 'jump', 'cheer', 'tilt', 'pipe-in'];

  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>${escapeHtml(part.name)}</h1>
        <p>${CATEGORY_LABELS[part.category]} · style: <code>${part.style}</code> · prix: <strong>${part.price} pièces</strong></p>
      </div>
      <div class="dev-toolbar" id="pose-bar">
        ${poses.map((p) => `<button class="dev-btn${p === currentPose ? ' active' : ''}" data-pose="${p}">${p}</button>`).join('')}
      </div>
    </div>
    <div class="dev-card" id="part-stage"></div>
  `;

  const stage = mainEl.querySelector<HTMLElement>('#part-stage')!;
  const minifig = createMinifig(loadout);
  minifig.group.scale.setScalar(1.65);

  mainEl.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentPose = btn.dataset.pose as MinifigPose;
      minifig.setPose(currentPose);
      mainEl.querySelectorAll('[data-pose]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  mount3DRenderer(
    stage,
    (renderer, w, h) => {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#0b0c18');
      applyStudioEnvironment(renderer, scene);
      const cam = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
      cam.position.set(0, 1.48, 5.1);
      cam.lookAt(0, 1.32, 0);

      scene.add(new THREE.HemisphereLight('#ffffff', '#334155', 0.95));
      const key = new THREE.DirectionalLight('#fffaf0', 1.25);
      key.position.set(3.5, 6.5, 6.0);
      scene.add(key);
      const rim = new THREE.DirectionalLight('#93c5fd', 0.45);
      rim.position.set(-4, 3, -3);
      scene.add(rim);

      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(1.3, 1.45, 0.22, 28),
        getPlasticMaterial('#1e293b', 0.6, 0.05),
      );
      pedestal.position.y = -0.11;
      scene.add(pedestal);
      scene.add(minifig.group);

      let yaw = 0.0;
      return {
        render(dt) {
          minifig.group.rotation.y += (yaw - minifig.group.rotation.y) * Math.min(1, dt * 10);
          minifig.update(dt);
          renderer.render(scene, cam);
        },
        onDrag(dx) {
          yaw += dx * 0.015;
        },
        onResize(nw, nh) {
          cam.aspect = nw / nh;
          cam.updateProjectionMatrix();
        },
      };
    },
    'Glisse pour tourner le personnage 3D',
  );
}

function renderRoomInspector(world: WorldId): void {
  const theme = WORLD_THEMES[world];
  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>Salle 3D · Monde ${world} — ${escapeHtml(theme.name)}</h1>
        <p>Mur: <code>${theme.roomWallColor}</code> · Sol: <code>${theme.roomFloorColor}</code> · Tuyau entrée: <code>${theme.pipeColor}</code></p>
      </div>
      <div class="dev-toolbar">
        <button class="dev-btn" id="btn-react-cheer">Cheer</button>
        <button class="dev-btn" id="btn-react-tilt">Tilt</button>
        <button class="dev-btn amber" id="btn-unlock-exit">Débloquer tuyau + confettis</button>
      </div>
    </div>
    <div class="dev-card" id="room-stage"></div>
  `;
  const room = new PuzzleRoomScene(STARTER_LOADOUT);
  room.loadWorld(world);

  mainEl.querySelector('#btn-react-cheer')?.addEventListener('click', () => room.react('cheer', 1.2));
  mainEl.querySelector('#btn-react-tilt')?.addEventListener('click', () => room.react('tilt', 1.0));
  mainEl.querySelector('#btn-unlock-exit')?.addEventListener('click', () => room.unlockExitWithConfetti());

  mount3DRenderer(
    mainEl.querySelector('#room-stage')!,
    (renderer, w, h) => {
      applyStudioEnvironment(renderer, room.scene);
      room.camera.aspect = w / h;
      room.camera.updateProjectionMatrix();
      return {
        render(dt) {
          room.update(dt);
          renderer.render(room.scene, room.camera);
        },
        onResize(nw, nh) {
          room.camera.aspect = nw / nh;
          room.camera.updateProjectionMatrix();
        },
      };
    },
    'Diorama 3D temps réel',
  );
}

function renderPropsShowcase(): void {
  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>Éléments 3D du Runner</h1>
        <p>Plateformes à tenons, ressort, brique friable, pièces, slime, tuyaux style Mario et drapeau d'arrivée.</p>
      </div>
    </div>
    <div class="dev-card" id="props-stage"></div>
  `;

  mount3DRenderer(
    mainEl.querySelector('#props-stage')!,
    (renderer, w, h) => {
      const scene = new THREE.Scene();
      scene.background = createSkyTexture('#38bdf8', '#bae6fd');
      applyStudioEnvironment(renderer, scene);
      const cam = new THREE.PerspectiveCamera(40, w / h, 0.1, 60);
      cam.position.set(0, 4.2, 13.5);
      cam.lookAt(0, 1.4, 0);

      scene.add(new THREE.HemisphereLight('#ffffff', '#64748b', 1.2));
      const sun = new THREE.DirectionalLight('#fff7ed', 1.3);
      sun.position.set(8, 14, 10);
      scene.add(sun);

      const group = new THREE.Group();
      scene.add(group);

      const solid = createBrickBlock(3.0, 1.0, 2.0, '#16a34a', true);
      solid.position.set(-5.0, 0, 0);
      group.add(solid);

      const spring = createBrickBlock(2.4, 1.0, 2.0, '#facc15', true);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.25, 1.5), getPlasticMaterial('#ef4444'));
      pad.position.y = 0.65;
      spring.add(pad);
      spring.position.set(-1.6, 0, 0);
      group.add(spring);

      const coin = new THREE.Mesh(
        getCoinGeometry(),
        getPlasticMaterial('#facc15', 0.16, 0.55, '#f59e0b', 0.2),
      );
      coin.rotation.x = Math.PI / 2;
      coin.position.set(-1.6, 2.2, 0);
      group.add(coin);

      const pipeGreen = createBrickPipe('#16a34a', 1.8, false);
      pipeGreen.position.set(1.6, -0.5, 0);
      group.add(pipeGreen);

      const pipeGold = createBrickPipe('#eab308', 1.5, true);
      pipeGold.position.set(4.5, -0.5, 0);
      group.add(pipeGold);

      const flag = createCheckeredFlag(3.8);
      flag.position.set(6.8, -0.5, 0);
      group.add(flag);

      // Cute brick slime
      const slime = new THREE.Group();
      const sMat = getPlasticMaterial('#a855f7', 0.2, 0.05);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.7, 0.95), sMat);
      body.position.y = 0.35;
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.6), sMat);
      knob.position.y = 0.78;
      slime.add(body, knob);
      slime.position.set(-5.0, 0.5, 0);
      group.add(slime);

      let yaw = 0;
      let t = 0;
      return {
        render(dt) {
          t += dt;
          group.rotation.y += (yaw - group.rotation.y) * Math.min(1, dt * 8);
          coin.rotation.z = t * 3;
          slime.scale.y = 1 + Math.sin(t * 7) * 0.08;
          renderer.render(scene, cam);
        },
        onDrag(dx) {
          yaw += dx * 0.012;
        },
        onResize(nw, nh) {
          cam.aspect = nw / nh;
          cam.updateProjectionMatrix();
        },
      };
    },
    'Glisse pour pivoter la vitrine 3D',
  );
}

function renderPuzzleInspector(puzzleType: PuzzleType, world: WorldId): void {
  const meta = PUZZLE_META.find((m) => m.type === puzzleType)!;
  const worldButtons = WORLDS.map(
    (w) => `<button class="dev-btn${w === world ? ' active' : ''}" data-w="${w}">M${w}</button>`,
  ).join('');

  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>Puzzle: <code>${meta.label}</code> · Monde ${world}</h1>
        <p>${escapeHtml(meta.desc)}</p>
      </div>
      <div class="dev-toolbar">
        ${worldButtons}
        <button class="dev-btn amber" id="btn-regen">↻ Nouveau tirage</button>
      </div>
    </div>
    <div class="dev-phone-stage" id="pz-stage">
      <div class="dev-phone-ui" id="pz-ui"></div>
    </div>
    <div class="dev-log" id="pz-log">Prêt — interagis avec le puzzle ci-dessus.</div>
  `;

  mainEl.querySelectorAll<HTMLButtonElement>('[data-w]').forEach((btn) => {
    btn.addEventListener('click', () => {
      select({ kind: 'puzzle', puzzleType, world: Number(btn.dataset.w) as WorldId });
    });
  });

  const stage = mainEl.querySelector<HTMLElement>('#pz-stage')!;
  const uiLayer = mainEl.querySelector<HTMLElement>('#pz-ui')!;
  const logEl = mainEl.querySelector<HTMLElement>('#pz-log')!;
  const logs: string[] = [];
  const log = (msg: string): void => {
    logs.unshift(`[${new Date().toLocaleTimeString()}] ${msg}`);
    logEl.innerHTML = logs.slice(0, 12).map(escapeHtml).join('<br>');
  };

  // Mount live 3D puzzle room diorama inside phone stage!
  const canvas = document.createElement('canvas');
  stage.insertBefore(canvas, uiLayer);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const room = new PuzzleRoomScene(STARTER_LOADOUT);
  applyStudioEnvironment(renderer, room.scene);
  room.loadWorld(world);

  const resizeStage = (): void => {
    const r = stage.getBoundingClientRect();
    const w = Math.max(320, Math.floor(r.width));
    const h = Math.max(200, Math.floor(r.height));
    renderer.setSize(w, h, false);
    room.camera.aspect = w / h;
    room.camera.updateProjectionMatrix();
  };
  resizeStage();
  const ro = new ResizeObserver(resizeStage);
  ro.observe(stage);

  let rafId = 0;
  let lastTs = performance.now();
  const loop = (ts: number): void => {
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    room.update(dt);
    renderer.render(room.scene, room.camera);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  activeCleanup = () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    renderer.dispose();
  };

  const mountNewPuzzle = (): void => {
    const puzzle = generatePuzzle(puzzleType, world, Math.random);
    room.loadWorld(world);
    log(`Nouveau puzzle généré — mot cible: "${puzzle.target.word}" (${puzzle.target.graphemes.join(' | ')})`);
    renderPuzzleOverlay(uiLayer, puzzle, 0, 100, {
      onCorrectSnap: () => {
        room.react('cheer', 0.65);
        log('Bonne brique !');
      },
      onMistake: () => {
        room.react('tilt', 0.65);
        log('Erreur (wobble, zéro pénalité)');
      },
      onSolved: (reward, hadMistake, wordId) => {
        room.unlockExitWithConfetti();
        log(`Résolu ! +${reward} pièces · mot=${wordId} · erreur=${hadMistake}`);
      },
      onExitPipe: () => {
        log('Sortie tuyau déclenchée → régénération');
        mountNewPuzzle();
      },
      onQuitToMap: () => log('Bouton ← cliqué (ignoré en vue dev)'),
    });
  };

  mainEl.querySelector('#btn-regen')?.addEventListener('click', mountNewPuzzle);
  mountNewPuzzle();
}

function renderMain(): void {
  stopActive3D();

  if (current.kind === 'words-all') {
    renderWordGallery(
      WORD_BANK,
      `Tous les mots (${WORD_BANK.length})`,
      'Clique sur un mot pour voir ses briques de graphèmes, syllabes, lettres muettes et distracteurs.',
    );
  } else if (current.kind === 'words-world') {
    const w = current.world;
    renderWordGallery(
      getWordsForWorld(w, false),
      `Monde ${w} — ${WORLD_THEMES[w].name}`,
      WORLD_THEMES[w].subtitle,
    );
  } else if (current.kind === 'word') {
    const entry = getWordById(current.wordId);
    if (entry) renderWordDetail(entry);
  } else if (current.kind === 'part') {
    renderPartInspector(current.partId);
  } else if (current.kind === 'room') {
    renderRoomInspector(current.world);
  } else if (current.kind === 'props') {
    renderPropsShowcase();
  } else if (current.kind === 'puzzle') {
    renderPuzzleInspector(current.puzzleType, current.world);
  } else {
    mainEl.innerHTML = `<div class="dev-empty-stats">
      <div class="stat-box"><div class="stat-num">${WORD_BANK.length}</div><div>Mots français</div></div>
      <div class="stat-box"><div class="stat-num">${MINIFIG_CATALOG.length}</div><div>Pièces personnage</div></div>
      <div class="stat-box"><div class="stat-num">${PUZZLE_META.length}</div><div>Types de puzzles</div></div>
      <div class="stat-box"><div class="stat-num">6</div><div>Salles 3D</div></div>
    </div>`;
  }
}

searchEl.addEventListener('input', () => {
  filterText = searchEl.value.trim().toLowerCase();
  renderTree();
});

renderTree();
renderMain();
