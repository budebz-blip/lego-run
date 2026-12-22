import { BASE_COLORS, MINIFIG_CATALOG, SKIN_COLORS } from '../core/catalog';
import type { PartCategory, SaveState } from '../core/types';
import { escapeHtml } from './wordMarkup';

export interface StudioCallbacks {
  onBuy: (partId: string) => void;
  onEquip: (partId: string) => void;
  onColorChange: (category: PartCategory | 'skin', color: string) => void;
  onClose: () => void;
}

const TABS: { id: PartCategory; label: string; icon: string }[] = [
  { id: 'hair', label: 'Coiffure', icon: '👑' },
  { id: 'shirt', label: 'Haut', icon: '👕' },
  { id: 'pants', label: 'Pantalon', icon: '👖' },
  { id: 'accessory', label: 'Accessoire', icon: '🎒' },
];

const PART_EMOJI: Record<string, string> = {
  swoop: '💇',
  bob: '👩',
  spiky: '⚡',
  ponytail: '🎀',
  afro: '☁️',
  cap: '🧢',
  pirate: '🏴‍☠️',
  wizard: '🧙',
  astro: '🚀',
  crown: '👑',
  plain: '👕',
  stripes: '🦓',
  star: '⭐',
  overalls: '🧑‍🔧',
  explorer: '🧭',
  hero: '🦸',
  knight: '🛡️',
  shorts: '🩳',
  boots: '👢',
  armor: '⚔️',
  none: '✖',
  glasses: '🕶️',
  scarf: '🧣',
  backpack: '🎒',
  headphones: '🎧',
  cape: '🦇',
  wand: '✨',
  shield: '🛡️',
  jetpack: '🔥',
};

export function renderStudioUI(
  container: HTMLElement,
  save: SaveState,
  activeTab: PartCategory,
  onTabChange: (tab: PartCategory) => void,
  cb: StudioCallbacks,
): void {
  const parts = MINIFIG_CATALOG.filter((p) => p.category === activeTab);
  const equippedId =
    activeTab === 'hair'
      ? save.loadout.hairId
      : activeTab === 'shirt'
        ? save.loadout.shirtId
        : activeTab === 'pants'
          ? save.loadout.pantsId
          : save.loadout.accessoryId;

  const activeColor =
    activeTab === 'hair'
      ? save.loadout.hairColor
      : activeTab === 'shirt'
        ? save.loadout.shirtColor
        : activeTab === 'pants'
          ? save.loadout.pantsColor
          : save.loadout.accessoryColor;

  const tabsHtml = TABS.map(
    (t) => `<button class="studio-tab${t.id === activeTab ? ' active' : ''}" data-tab="${t.id}">${t.icon} ${t.label}</button>`,
  ).join('');

  const swatchesHtml = BASE_COLORS.map(
    (c) => `<button class="color-swatch${c === activeColor ? ' active' : ''}" style="background:${c};" data-color="${c}"></button>`,
  ).join('');

  const skinSwatches =
    activeTab === 'hair'
      ? `<span style="font-size:11px;font-weight:900;color:#475569;margin-left:6px;">Peau</span>` +
        SKIN_COLORS.map(
          (c) => `<button class="color-swatch${c === save.loadout.skinColor ? ' active' : ''}" style="background:${c};" data-skin="${c}"></button>`,
        ).join('')
      : '';

  const gridHtml = parts
    .map((p) => {
      const owned = save.ownedPartIds.includes(p.id);
      const equipped = equippedId === p.id;
      const canAfford = save.studs >= p.price;
      const cls = ['part-card'];
      if (equipped) cls.push('equipped');
      else if (owned) cls.push('owned');

      const badge = equipped
        ? '<span style="color:#15803d;">Équipé</span>'
        : owned
          ? '<span style="color:#2563eb;">Mettre</span>'
          : `<span style="display:inline-flex;align-items:center;gap:4px;color:${
              canAfford ? '#92400e' : '#94a3b8'
            };"><span class="stud-dot" style="width:12px;height:12px;"></span>${p.price}</span>`;

      return `
        <button class="${cls.join(' ')}" data-part="${p.id}" ${!owned && !canAfford ? 'disabled style="opacity:0.6;"' : ''}>
          <span class="part-preview-dot" style="background:${p.defaultColor};">${PART_EMOJI[p.style] ?? '🧱'}</span>
          <span>${escapeHtml(p.name)}</span>
          ${badge}
        </button>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="studio-topbar">
      <button class="brick-btn white" id="btn-studio-close">← Retour</button>
      <span class="hud-pill"><span class="stud-dot"></span> ${save.studs}</span>
    </div>
    <div class="studio-screen">
      <div class="studio-panel">
        <div class="studio-tabs">${tabsHtml}</div>
        <div class="studio-colors">${swatchesHtml}${skinSwatches}</div>
        <div class="studio-grid">${gridHtml}</div>
      </div>
    </div>
    <div class="studio-spin-hint">Glisse pour tourner</div>
  `;

  container.querySelector('#btn-studio-close')?.addEventListener('click', cb.onClose);
  container.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onTabChange(btn.dataset.tab as PartCategory);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.color) cb.onColorChange(activeTab, btn.dataset.color);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.skin) cb.onColorChange('skin', btn.dataset.skin);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-part]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.part;
      if (!id) return;
      if (save.ownedPartIds.includes(id)) cb.onEquip(id);
      else cb.onBuy(id);
    });
  });
}
