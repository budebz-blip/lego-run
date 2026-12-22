import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HERO_PRESETS, MINIFIG_CATALOG, STARTER_LOADOUT } from '../core/catalog';
import { getSilentHintMode, getSyllableTintEnabled, WORLD_THEMES } from '../core/curriculum';
import { ALL_LEVELS, getLevel } from '../core/levelGenerator';
import { createRunnerState, getPlatformPositionAt } from '../core/physics';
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
  createEngravedCoin,
  createSkyTexture,
  getPlasticMaterial,
} from '../engine/BrickMaterials';
import { createMinifig, type MinifigPose } from '../engine/MinifigBuilder';
import { createDefaultSave } from '../core/storage';
import { PuzzleRoomScene } from '../engine/PuzzleRoomScene';
import { RunnerScene } from '../engine/RunnerScene';
import { WorldMapScene } from '../engine/WorldMapScene';
import { NANO_WORD_ART, renderPuzzleOverlay, renderWordPicture } from '../ui/PuzzleOverlay';
import { escapeHtml, renderFrenchWordHtml } from '../ui/wordMarkup';
import '../styles/main.css';
import './dev.css';

type Selection =
  | { kind: 'overview' }
  | { kind: 'words-all' }
  | { kind: 'words-compare' }
  | { kind: 'words-world'; world: WorldId }
  | { kind: 'word'; wordId: string }
  | { kind: 'part'; partId: string }
  | { kind: 'preset'; presetId: string }
  | { kind: 'room'; world: WorldId }
  | { kind: 'worldmap' }
  | { kind: 'backgrounds' }
  | { kind: 'props' }
  | { kind: 'level'; levelId: string; stretchIndex: 0 | 1 | 2 }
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
const collapsed = new Set<string>(['parts-shirt', 'parts-pants', 'lvl-w2', 'lvl-w3', 'lvl-w4', 'lvl-w5', 'lvl-w6', 'pz-read-to-picture', 'pz-picture-to-word', 'pz-grapheme-scramble', 'pz-syllable-builder', 'pz-missing-brick', 'pz-word-match']);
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
    case 'preset':
      return `preset:${s.presetId}`;
    case 'room':
      return `room:${s.world}`;
    case 'worldmap':
      return 'worldmap';
    case 'backgrounds':
      return 'backgrounds';
    case 'props':
      return 'props';
    case 'level':
      return `level:${s.levelId}:${s.stretchIndex}`;
    case 'puzzle':
      return `puzzle:${s.puzzleType}:${s.world}`;
    default:
      return s.kind;
  }
}

const shellEl = document.getElementById('dev-shell');
const menuBtn = document.getElementById('dev-menu-btn');
const closeBtn = document.getElementById('dev-close-btn');
const backdropEl = document.getElementById('dev-backdrop');

function setDrawerOpen(open: boolean): void {
  shellEl?.classList.toggle('drawer-open', open);
}

menuBtn?.addEventListener('click', () => setDrawerOpen(true));
closeBtn?.addEventListener('click', () => setDrawerOpen(false));
backdropEl?.addEventListener('click', () => setDrawerOpen(false));

function select(next: Selection): void {
  current = next;
  setDrawerOpen(false);
  mainEl.scrollTop = 0;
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
  if (matches('images svg compare review mots')) {
    wordsCh.appendChild(makeLeaf(`Images vs SVG (${WORD_BANK.length})`, { kind: 'words-compare' }, '#22c55e'));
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

  // Full iconic character presets (8 complete looks!)
  const presetsGroup = document.createElement('div');
  presetsGroup.className = 'tree-group';
  presetsGroup.appendChild(makeToggle('grp-presets', 'Looks Complets (8)', HERO_PRESETS.length));
  const presetsCh = document.createElement('div');
  presetsCh.className = `tree-children${!filterText && collapsed.has('grp-presets') ? ' collapsed' : ''}`;
  for (const preset of HERO_PRESETS) {
    if (matches(preset.name) || matches(preset.id) || matches('look hero')) {
      presetsCh.appendChild(
        makeLeaf(`${preset.icon} ${preset.name}`, { kind: 'preset', presetId: preset.id }, preset.accent),
      );
    }
  }
  presetsGroup.appendChild(presetsCh);
  assetsChildren.appendChild(presetsGroup);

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

  // 3D Mario-style island overworld map
  if (matches('carte iles islands overworld map 3d monde')) {
    assetsChildren.appendChild(makeLeaf('🏝️ Carte 3D (Îles)', { kind: 'worldmap' }, '#38bdf8'));
  }

  // Generated panoramic world backgrounds
  if (matches('fonds backgrounds images niveaux decors')) {
    assetsChildren.appendChild(makeLeaf('🖼️ Fonds de Niveaux (6)', { kind: 'backgrounds' }, '#a855f7'));
  }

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

  // ==================== ROOT 3: NIVEAUX 3D ====================
  const levelsRoot = document.createElement('div');
  levelsRoot.className = 'tree-root';
  levelsRoot.appendChild(makeToggle('root-levels', 'NIVEAUX 3D', ALL_LEVELS.length));

  const levelsChildren = document.createElement('div');
  levelsChildren.className = `tree-children${!filterText && collapsed.has('root-levels') ? ' collapsed' : ''}`;

  for (const w of WORLDS) {
    const wLevels = ALL_LEVELS.filter(
      (l) => l.world === w && (matches(l.title) || matches(l.id) || matches(`monde ${w}`) || matches('niveau level')),
    );
    if (filterText && wLevels.length === 0) continue;
    const wg = document.createElement('div');
    wg.className = 'tree-group';
    wg.appendChild(makeToggle(`lvl-w${w}`, `Monde ${w} · ${WORLD_THEMES[w].name}`, wLevels.length));
    const wc = document.createElement('div');
    wc.className = `tree-children${!filterText && collapsed.has(`lvl-w${w}`) ? ' collapsed' : ''}`;
    for (const lvl of wLevels) {
      const lg = document.createElement('div');
      lg.appendChild(makeToggle(`lvl-${lvl.id}`, `Niveau ${lvl.levelNumber}`, 3));
      const lc = document.createElement('div');
      lc.className = `tree-children${!filterText && collapsed.has(`lvl-${lvl.id}`) ? ' collapsed' : ''}`;
      for (const sIdx of [0, 1, 2] as const) {
        const endLabel = lvl.stretches[sIdx].endType === 'pipe' ? 'Tuyau' : 'Drapeau';
        lc.appendChild(
          makeLeaf(
            `Parcours ${sIdx + 1} → ${endLabel}`,
            { kind: 'level', levelId: lvl.id, stretchIndex: sIdx },
            WORLD_THEMES[w].accentColor,
          ),
        );
      }
      lg.appendChild(lc);
      wc.appendChild(lg);
    }
    wg.appendChild(wc);
    levelsChildren.appendChild(wg);
  }

  levelsRoot.appendChild(levelsChildren);
  treeEl.appendChild(levelsRoot);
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
        <button class="dev-btn amber" id="btn-open-compare">Images vs SVG</button>
        <a class="dev-btn" href="/" target="_blank" style="text-decoration:none;">Ouvrir le jeu ↗</a>
      </div>
    </div>
    <div class="word-gallery" id="gallery"></div>
  `;
  mainEl.querySelector('#btn-open-compare')?.addEventListener('click', () => select({ kind: 'words-compare' }));
  const grid = mainEl.querySelector('#gallery')!;
  for (const w of words) {
    const tile = document.createElement('button');
    tile.className = 'gallery-tile';
    tile.innerHTML = `<div style="width:84px;height:84px;margin:0 auto 6px;">${renderWordPicture(w.id)}</div><div style="font-weight:900;font-size:15px;">${escapeHtml(w.word)}</div><div style="font-size:11px;color:#94a3b8;">M${w.world} · ${escapeHtml(w.graphemes.join('·'))}</div>`;
    tile.addEventListener('click', () => select({ kind: 'word', wordId: w.id }));
    grid.appendChild(tile);
  }
}

function renderWordCompare(): void {
  const imgCount = WORD_BANK.filter((w) => NANO_WORD_ART.has(w.id)).length;
  const svgOnlyCount = WORD_BANK.length - imgCount;
  let mode: 'all' | 'has-img' | 'svg-only' = 'all';
  let worldFilter: WorldId | 0 = 0;
  let q = '';

  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>Images vs SVG (${WORD_BANK.length})</h1>
        <p>${imgCount} with 3D JPG · ${svgOnlyCount} SVG only · Tap any card to inspect word details</p>
      </div>
      <div class="dev-toolbar">
        <input id="cmp-search" class="dev-search" style="width:200px;" type="search" placeholder="Filter word or id…" />
      </div>
    </div>
    <div class="compare-toolbar" id="cmp-filters">
      <button class="compare-chip active" data-mode="all">All (${WORD_BANK.length})</button>
      <button class="compare-chip" data-mode="has-img">Has JPG (${imgCount})</button>
      <button class="compare-chip" data-mode="svg-only">SVG only (${svgOnlyCount})</button>
      <span class="compare-sep"></span>
      <button class="compare-chip active" data-world="0">All W</button>
      ${WORLDS.map((w) => `<button class="compare-chip" data-world="${w}">W${w}</button>`).join('')}
    </div>
    <div class="compare-count" id="cmp-count"></div>
    <div class="compare-grid" id="cmp-grid"></div>
  `;

  const grid = mainEl.querySelector('#cmp-grid')!;
  const countEl = mainEl.querySelector('#cmp-count')!;
  const searchInput = mainEl.querySelector<HTMLInputElement>('#cmp-search')!;

  const paint = (): void => {
    const filtered = WORD_BANK.filter((w) => {
      const hasImg = NANO_WORD_ART.has(w.id);
      if (mode === 'has-img' && !hasImg) return false;
      if (mode === 'svg-only' && hasImg) return false;
      if (worldFilter !== 0 && w.world !== worldFilter) return false;
      if (q) {
        const hay = `${w.word} ${w.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    countEl.textContent = `Showing ${filtered.length} of ${WORD_BANK.length} words`;
    grid.innerHTML = '';
    for (const w of filtered) {
      const hasImg = NANO_WORD_ART.has(w.id);
      const card = document.createElement('button');
      card.className = `compare-card${hasImg ? ' has-img' : ''}`;
      const jpgSlot = hasImg
        ? `<img src="./images/words/${w.id}.jpg" alt="${escapeHtml(w.word)}" loading="lazy" />`
        : `<span class="compare-missing">No JPG</span>`;
      card.innerHTML = `
        <div class="compare-pair">
          <div class="compare-slot">
            <span class="compare-slot-lbl">JPG</span>
            ${jpgSlot}
          </div>
          <div class="compare-slot">
            <span class="compare-slot-lbl">SVG</span>
            ${getWordIconSvg(w.id)}
          </div>
        </div>
        <div class="compare-meta">
          <div class="compare-word">${escapeHtml(w.word)}</div>
          <div class="compare-badges">
            <span class="compare-badge">W${w.world}</span>
            <span class="compare-badge ${hasImg ? 'img' : 'svg'}">${hasImg ? 'IMG' : 'SVG'}</span>
          </div>
        </div>
        <div class="compare-id">${escapeHtml(w.id)} · ${escapeHtml(w.graphemes.join('·'))}</div>
      `;
      card.addEventListener('click', () => select({ kind: 'word', wordId: w.id }));
      grid.appendChild(card);
    }
  };

  mainEl.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.mode as typeof mode;
      mainEl.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      paint();
    });
  });

  mainEl.querySelectorAll<HTMLButtonElement>('[data-world]').forEach((btn) => {
    btn.addEventListener('click', () => {
      worldFilter = Number(btn.dataset.world) as WorldId | 0;
      mainEl.querySelectorAll('[data-world]').forEach((b) => b.classList.toggle('active', b === btn));
      paint();
    });
  });

  searchInput.addEventListener('input', () => {
    q = searchInput.value.trim().toLowerCase();
    paint();
  });

  paint();
}

function renderWordDetail(word: WordEntry): void {
  const scaffold = renderFrenchWordHtml(
    word.graphemes,
    word.syllables,
    word.silentIndices,
    getSilentHintMode(word.world),
    getSyllableTintEnabled(word.world),
  );
  const hasImg = NANO_WORD_ART.has(word.id);
  const visualHtml = hasImg
    ? `<div class="compare-detail-pair">
         <div class="word-big-svg"><span class="compare-slot-lbl">JPG</span><img src="./images/words/${word.id}.jpg" alt="${escapeHtml(word.word)}" style="width:100%;height:100%;object-fit:cover;border-radius:12px;" /></div>
         <div class="word-big-svg"><span class="compare-slot-lbl">SVG</span>${getWordIconSvg(word.id)}</div>
       </div>`
    : `<div class="word-big-svg">${renderWordPicture(word.id)}</div>`;
  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>${escapeHtml(word.word)}</h1>
        <p>Monde ${word.world} · ${escapeHtml(WORLD_THEMES[word.world].name)} · id: <code>${escapeHtml(word.id)}</code></p>
      </div>
      <div class="dev-toolbar">
        <button class="dev-btn" id="btn-back-compare">← Images vs SVG</button>
        <button class="dev-btn" id="btn-back-world">← Galerie Monde ${word.world}</button>
        <button class="dev-btn amber" id="btn-try-gs">Tester dans grapheme-scramble</button>
      </div>
    </div>
    <div class="dev-card">
      <div class="word-detail-grid">
        ${visualHtml}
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
  mainEl.querySelector('#btn-back-compare')?.addEventListener('click', () => select({ kind: 'words-compare' }));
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

function renderWorldMapInspector(): void {
  const previewSave = createDefaultSave();
  // Show a rich preview state with worlds 1-2 completed & all 6 islands unlocked to test full navigation!
  previewSave.completedLevelIds = ['w1-l1', 'w1-l2', 'w1-l3', 'w2-l1', 'w2-l2'];
  let unlockAll = true;

  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>🏝️ Carte 3D — Archipel des Mondes</h1>
        <p>Clique sur une île pour déplacer le personnage sur les ponts, clique encore pour entrer dans le monde.</p>
      </div>
      <div class="dev-toolbar">
        <button class="dev-btn amber" id="btn-map-unlock">Toutes îles débloquées: OUI</button>
      </div>
    </div>
    <div class="dev-card" id="worldmap-stage"></div>
    <div class="dev-log" id="wm-log">Clique sur une île (M1..M6) ou glisse pour explorer la carte.</div>
  `;

  const stage = mainEl.querySelector<HTMLElement>('#worldmap-stage')!;
  const logEl = mainEl.querySelector<HTMLElement>('#wm-log')!;
  const log = (msg: string): void => {
    logEl.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
  };

  const wrap = document.createElement('div');
  wrap.className = 'dev-3d-wrap';
  wrap.style.height = 'min(62vh, 520px)';
  const canvas = document.createElement('canvas');
  wrap.appendChild(canvas);
  stage.appendChild(wrap);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const mapScene = new WorldMapScene(STARTER_LOADOUT);
  applyStudioEnvironment(renderer, mapScene.scene);
  mapScene.syncProgress(previewSave, unlockAll);
  mapScene.setOnArrive((w) => log(`Arrivé sur le Monde ${w} (${WORLD_THEMES[w].name}) — clique encore pour entrer !`));

  const r0 = wrap.getBoundingClientRect();
  renderer.setSize(Math.max(320, Math.floor(r0.width)), Math.max(240, Math.floor(r0.height)), false);
  mapScene.camera.aspect = Math.max(320, r0.width) / Math.max(240, r0.height);
  mapScene.camera.updateProjectionMatrix();

  const unlockBtn = mainEl.querySelector<HTMLButtonElement>('#btn-map-unlock')!;
  unlockBtn.addEventListener('click', () => {
    unlockAll = !unlockAll;
    unlockBtn.textContent = unlockAll ? 'Toutes îles débloquées: OUI' : 'Toutes îles débloquées: NON (M1 seul)';
    mapScene.syncProgress(previewSave, unlockAll);
    if (!unlockAll) mapScene.snapToWorld(1);
  });

  let down = false;
  let sx = 0;
  let sy = 0;
  let lx = 0;
  let ly = 0;
  let dragged = false;
  canvas.addEventListener('pointerdown', (e) => {
    down = true;
    sx = lx = e.clientX;
    sy = ly = e.clientY;
    dragged = false;
  });
  const onMove = (e: PointerEvent): void => {
    if (!down) return;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) > 8) {
      dragged = true;
      mapScene.panBy(e.clientX - lx, e.clientY - ly);
    }
    lx = e.clientX;
    ly = e.clientY;
  };
  const onUp = (e: PointerEvent): void => {
    if (!down) return;
    down = false;
    if (!dragged) {
      const hit = mapScene.pickWorldAt(e.clientX, e.clientY, canvas.getBoundingClientRect());
      if (hit) {
        const res = mapScene.interactWorld(hit);
        if (res === 'moving') log(`Déplacement vers Monde ${hit}...`);
        else if (res === 'enter') log(`▶ Entrée déclenchée dans le Monde ${hit} (${WORLD_THEMES[hit].name}) !`);
        else log(`🔒 Monde ${hit} verrouillé`);
      }
    }
  };
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  const ro = new ResizeObserver(() => {
    const r = wrap.getBoundingClientRect();
    const w = Math.max(200, Math.floor(r.width));
    const h = Math.max(200, Math.floor(r.height));
    renderer.setSize(w, h, false);
    mapScene.camera.aspect = w / h;
    mapScene.camera.updateProjectionMatrix();
  });
  ro.observe(wrap);

  let rafId = 0;
  let lastTs = performance.now();
  const loop = (ts: number): void => {
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    mapScene.update(dt);
    renderer.render(mapScene.scene, mapScene.camera);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  activeCleanup = () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    renderer.dispose();
  };
}

function renderBackgroundsGallery(): void {
  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>🖼️ Fonds de Niveaux (6 Mondes)</h1>
        <p>Images panoramiques douces générées avec Nano Banana (avec voile atmosphérique en jeu pour garder les plateformes très lisibles).</p>
      </div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px;" id="bg-grid"></div>
  `;
  const grid = mainEl.querySelector('#bg-grid')!;
  for (const w of WORLDS) {
    const theme = WORLD_THEMES[w];
    const card = document.createElement('div');
    card.className = 'dev-card';
    card.style.padding = '12px';
    card.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong>Monde ${w} · ${escapeHtml(theme.name)}</strong>
        <button class="dev-btn" data-open-lvl="w${w}-l1">Voir en 3D →</button>
      </div>
      <img src="./images/backgrounds/world-${w}.jpg" alt="Monde ${w}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;border:1px solid #334155;display:block;" />
    `;
    card.querySelector('[data-open-lvl]')?.addEventListener('click', () => {
      select({ kind: 'level', levelId: `w${w}-l1`, stretchIndex: 0 });
    });
    grid.appendChild(card);
  }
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

      const coin = createEngravedCoin();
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
          coin.rotation.y = t * 2.6;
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

function renderLevelInspector(levelId: string, stretchIndex: 0 | 1 | 2): void {
  const level = getLevel(levelId);
  const stretch = level.stretches[stretchIndex];
  const minX = Math.min(...stretch.platforms.map((p) => p.x));
  const maxX = Math.max(...stretch.platforms.map((p) => p.x + p.w), stretch.endX + 2);
  const midX = (minX + maxX) / 2;
  const spanX = maxX - minX;

  let animating = true;
  const state = createRunnerState(stretch, 3);

  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>${escapeHtml(level.title)} — Parcours ${stretchIndex + 1}/3</h1>
        <p>${stretch.platforms.length} plateformes · ${stretch.studs.length} pièces · ${stretch.slimes.length} slimes · fin: <strong>${stretch.endType === 'pipe' ? 'Tuyau' : 'Drapeau'}</strong> · longueur: ${spanX.toFixed(0)} u</p>
      </div>
      <div class="dev-toolbar">
        ${([0, 1, 2] as const)
          .map(
            (i) =>
              `<button class="dev-btn${i === stretchIndex ? ' active' : ''}" data-stretch="${i}">P${i + 1}</button>`,
          )
          .join('')}
        <button class="dev-btn" id="btn-cam-start">Début</button>
        <button class="dev-btn" id="btn-cam-mid">Milieu</button>
        <button class="dev-btn" id="btn-cam-end">Fin</button>
        <button class="dev-btn" id="btn-cam-all">Tout voir</button>
        <button class="dev-btn amber" id="btn-lvl-anim">Anim: ON</button>
      </div>
    </div>
    <div class="dev-card" id="level-stage"></div>
    <div class="dev-card" style="padding:12px 16px;font-size:13px;color:#cbd5e1;">
      <strong>Contrôles libres :</strong>
      Clic gauche = déplacer (pan) · Clic droit / Shift+clic = orbiter · Molette = zoom ·
      <strong>WASD / Flèches</strong> = voler · <strong>Q/E</strong> = zoom
    </div>
  `;

  mainEl.querySelectorAll<HTMLButtonElement>('[data-stretch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      select({
        kind: 'level',
        levelId,
        stretchIndex: Number(btn.dataset.stretch) as 0 | 1 | 2,
      });
    });
  });

  const stage = mainEl.querySelector<HTMLElement>('#level-stage')!;
  const wrap = document.createElement('div');
  wrap.className = 'dev-3d-wrap';
  wrap.style.height = 'min(64vh, 560px)';
  const canvas = document.createElement('canvas');
  wrap.appendChild(canvas);
  const hint = document.createElement('div');
  hint.className = 'dev-3d-hint';
  hint.textContent = 'Déplace-toi librement dans tout le niveau 3D';
  wrap.appendChild(hint);
  stage.appendChild(wrap);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const runner = new RunnerScene(STARTER_LOADOUT);
  applyStudioEnvironment(renderer, runner.scene);
  runner.loadStretch(stretch);

  const r0 = wrap.getBoundingClientRect();
  const initW = Math.max(320, Math.floor(r0.width));
  const initH = Math.max(260, Math.floor(r0.height));
  renderer.setSize(initW, initH, false);
  runner.camera.aspect = initW / initH;
  runner.camera.far = 260;
  runner.camera.updateProjectionMatrix();

  const controls = new OrbitControls(runner.camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 4;
  controls.maxDistance = 120;
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.PAN,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.ROTATE,
  };
  controls.screenSpacePanning = true;

  const focusView = (tx: number, ty: number, distZ: number, camYOffset = 3.2): void => {
    controls.target.set(tx, ty, 0);
    runner.camera.position.set(tx, ty + camYOffset, distZ);
    controls.update();
  };
  focusView(stretch.spawnX + 6, 1.8, 19, 3.0);

  mainEl.querySelector('#btn-cam-start')?.addEventListener('click', () => {
    focusView(stretch.spawnX + 5, 1.8, 18, 3.0);
  });
  mainEl.querySelector('#btn-cam-mid')?.addEventListener('click', () => {
    focusView(midX, 2.0, 26, 4.0);
  });
  mainEl.querySelector('#btn-cam-end')?.addEventListener('click', () => {
    focusView(stretch.endX - 1.5, stretch.endY + 1.5, 16, 2.6);
  });
  mainEl.querySelector('#btn-cam-all')?.addEventListener('click', () => {
    focusView(midX, 2.0, Math.max(38, spanX * 0.92), 6.5);
  });

  const animBtn = mainEl.querySelector<HTMLButtonElement>('#btn-lvl-anim')!;
  animBtn.addEventListener('click', () => {
    animating = !animating;
    animBtn.textContent = animating ? 'Anim: ON' : 'Anim: OFF';
  });

  const pressed = new Set<string>();
  const onKeyDown = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement | null)?.tagName === 'INPUT') return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    pressed.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    pressed.delete(e.code);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const ro = new ResizeObserver(() => {
    const r = wrap.getBoundingClientRect();
    const w = Math.max(200, Math.floor(r.width));
    const h = Math.max(200, Math.floor(r.height));
    renderer.setSize(w, h, false);
    runner.camera.aspect = w / h;
    runner.camera.updateProjectionMatrix();
  });
  ro.observe(wrap);

  let rafId = 0;
  let lastTs = performance.now();
  const loop = (ts: number): void => {
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;

    // Free keyboard fly (WASD / Arrows move target & camera together, Q/E zoom)
    const moveSpeed = Math.max(10, controls.target.distanceTo(runner.camera.position) * 0.85) * dt;
    let dx = 0;
    let dy = 0;
    let dz = 0;
    if (pressed.has('KeyA') || pressed.has('ArrowLeft')) dx -= moveSpeed;
    if (pressed.has('KeyD') || pressed.has('ArrowRight')) dx += moveSpeed;
    if (pressed.has('KeyW') || pressed.has('ArrowUp')) dy += moveSpeed;
    if (pressed.has('KeyS') || pressed.has('ArrowDown')) dy -= moveSpeed;
    if (pressed.has('KeyQ')) dz += moveSpeed * 1.1;
    if (pressed.has('KeyE')) dz -= moveSpeed * 1.1;
    if (dx !== 0 || dy !== 0 || dz !== 0) {
      controls.target.x += dx;
      controls.target.y += dy;
      runner.camera.position.x += dx;
      runner.camera.position.y += dy;
      runner.camera.position.z = Math.max(4, Math.min(120, runner.camera.position.z + dz));
    }

    if (animating) {
      state.elapsed += dt;
      for (const p of stretch.platforms) {
        if (p.kind === 'moving-x' || p.kind === 'moving-y') {
          const next = getPlatformPositionAt(p, state.elapsed);
          state.platforms[p.id].x = next.x;
          state.platforms[p.id].y = next.y;
        }
      }
      for (let i = 0; i < stretch.slimes.length; i++) {
        const def = stretch.slimes[i];
        const s = state.slimes[i];
        if (def.speed > 0) {
          s.x += def.speed * s.dir * dt;
          if (s.x <= def.minX) {
            s.x = def.minX;
            s.dir = 1;
          } else if (s.x >= def.maxX) {
            s.x = def.maxX;
            s.dir = -1;
          }
        }
      }
    }

    runner.sync(state, animating ? dt : 0, 0, false);
    controls.update();
    renderer.render(runner.scene, runner.camera);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  activeCleanup = () => {
    cancelAnimationFrame(rafId);
    ro.disconnect();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    controls.dispose();
    renderer.dispose();
  };
}

function renderPresetInspector(presetId: string): void {
  const preset = HERO_PRESETS.find((p) => p.id === presetId) ?? HERO_PRESETS[0];
  let currentPose: MinifigPose = 'idle';
  const poses: MinifigPose[] = ['idle', 'run', 'jump', 'cheer', 'tilt', 'pipe-in'];

  mainEl.innerHTML = `
    <div class="dev-header">
      <div>
        <h1>${preset.icon} ${escapeHtml(preset.name)}</h1>
        <p>Look complet — coiffure: <code>${preset.loadout.hairId}</code> · haut: <code>${preset.loadout.shirtId}</code> · pantalon: <code>${preset.loadout.pantsId}</code> · acc: <code>${preset.loadout.accessoryId}</code></p>
      </div>
      <div class="dev-toolbar">
        ${poses.map((p) => `<button class="dev-btn${p === currentPose ? ' active' : ''}" data-pose="${p}">${p}</button>`).join('')}
      </div>
    </div>
    <div class="dev-card" id="preset-stage"></div>
  `;

  const minifig = createMinifig(preset.loadout);
  minifig.group.scale.setScalar(1.65);

  mainEl.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentPose = btn.dataset.pose as MinifigPose;
      minifig.setPose(currentPose);
      mainEl.querySelectorAll('[data-pose]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  mount3DRenderer(
    mainEl.querySelector('#preset-stage')!,
    (renderer, w, h) => {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#0b0c18');
      applyStudioEnvironment(renderer, scene);
      const cam = new THREE.PerspectiveCamera(34, w / h, 0.1, 30);
      cam.position.set(0, 1.5, 5.2);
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

function renderMain(): void {
  stopActive3D();

  if (current.kind === 'words-all') {
    renderWordGallery(
      WORD_BANK,
      `Tous les mots (${WORD_BANK.length})`,
      'Clique sur un mot pour voir ses briques de graphèmes, syllabes, lettres muettes et distracteurs.',
    );
  } else if (current.kind === 'words-compare') {
    renderWordCompare();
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
  } else if (current.kind === 'preset') {
    renderPresetInspector(current.presetId);
  } else if (current.kind === 'room') {
    renderRoomInspector(current.world);
  } else if (current.kind === 'worldmap') {
    renderWorldMapInspector();
  } else if (current.kind === 'backgrounds') {
    renderBackgroundsGallery();
  } else if (current.kind === 'props') {
    renderPropsShowcase();
  } else if (current.kind === 'level') {
    renderLevelInspector(current.levelId, current.stretchIndex);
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

function getAdjacentSelection(sel: Selection, delta: -1 | 1): Selection | null {
  let list: Selection[] = [];
  if (sel.kind === 'word') {
    list = WORD_BANK.map((w) => ({ kind: 'word', wordId: w.id }));
  } else if (sel.kind === 'words-world') {
    list = WORLDS.map((w) => ({ kind: 'words-world', world: w }));
  } else if (sel.kind === 'part') {
    list = MINIFIG_CATALOG.map((p) => ({ kind: 'part', partId: p.id }));
  } else if (sel.kind === 'preset') {
    list = HERO_PRESETS.map((p) => ({ kind: 'preset', presetId: p.id }));
  } else if (sel.kind === 'room') {
    list = WORLDS.map((w) => ({ kind: 'room', world: w }));
  } else if (sel.kind === 'level') {
    list = ALL_LEVELS.flatMap((l) =>
      ([0, 1, 2] as const).map((idx) => ({ kind: 'level' as const, levelId: l.id, stretchIndex: idx })),
    );
  } else if (sel.kind === 'puzzle') {
    list = PUZZLE_META.flatMap((pm) =>
      WORLDS.map((w) => ({ kind: 'puzzle' as const, puzzleType: pm.type, world: w })),
    );
  } else {
    return null;
  }
  const key = selKey(sel);
  const idx = list.findIndex((item) => selKey(item) === key);
  if (idx < 0 || list.length <= 1) return null;
  const nextIdx = (idx + delta + list.length) % list.length;
  return list[nextIdx];
}

function stepAsset(delta: -1 | 1): void {
  const next = getAdjacentSelection(current, delta);
  if (next) select(next);
}

// Swipe left = next asset, swipe right = previous asset (ignores 3D canvases, puzzle stage, inputs, & drawer)
let swipeStartX = 0;
let swipeStartY = 0;
let swipeActive = false;

mainEl.addEventListener(
  'touchstart',
  (e) => {
    if (e.touches.length !== 1) return;
    if (shellEl?.classList.contains('drawer-open')) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('canvas, .dev-3d-wrap, .dev-phone-stage, input, textarea, select')) {
      swipeActive = false;
      return;
    }
    swipeActive = true;
    swipeStartX = e.touches[0].clientX;
    swipeStartY = e.touches[0].clientY;
  },
  { passive: true },
);

mainEl.addEventListener(
  'touchend',
  (e) => {
    if (!swipeActive || e.changedTouches.length !== 1) return;
    swipeActive = false;
    const dx = e.changedTouches[0].clientX - swipeStartX;
    const dy = e.changedTouches[0].clientY - swipeStartY;
    if (Math.abs(dx) >= 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepAsset(dx < 0 ? 1 : -1);
    }
  },
  { passive: true },
);

mainEl.addEventListener('touchcancel', () => {
  swipeActive = false;
});

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'ArrowRight') stepAsset(1);
  else if (e.key === 'ArrowLeft') stepAsset(-1);
});

searchEl.addEventListener('input', () => {
  filterText = searchEl.value.trim().toLowerCase();
  renderTree();
});

renderTree();
renderMain();
