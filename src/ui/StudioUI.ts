import { BASE_COLORS, HERO_PRESETS, MINIFIG_CATALOG, SKIN_COLORS } from '../core/catalog';
import type { MinifigLoadout, PartCategory, SaveState } from '../core/types';
import { escapeHtml } from './wordMarkup';

export interface StudioCallbacks {
  onBuy: (partId: string) => void;
  onEquip: (partId: string) => void;
  onApplyPreset: (loadout: MinifigLoadout) => void;
  onColorChange: (category: PartCategory | 'skin', color: string) => void;
  onClose: () => void;
}

type StudioTab = PartCategory | 'presets';

const TABS: { id: StudioTab; icon: string }[] = [
  { id: 'presets', icon: '⭐' },
  { id: 'hair', icon: '👑' },
  { id: 'shirt', icon: '👕' },
  { id: 'pants', icon: '👖' },
  { id: 'accessory', icon: '🎒' },
];

const PART_EMOJI: Record<string, string> = {
  none: '🙂',
  swoop: '💇',
  bob: '👩',
  spiky: '⚡',
  ponytail: '🎀',
  afro: '☁️',
  cap: '🧢',
  hardhat: '🚧',
  police: '🚓',
  firehat: '🚒',
  pirate: '🏴‍☠️',
  wizard: '🧙',
  knight: '⚔️',
  astro: '🚀',
  trooper: '🪖',
  spider: '🕷️',
  bat: '🦇',
  wolverine: '⚡',
  crown: '👑',
  plain: '👕',
  stripes: '🦓',
  star: '⭐',
  overalls: '🔧',
  worker: '🚧',
  fireman: '🚒',
  explorer: '🧭',
  hero: '🦸',
  shorts: '🩳',
  boots: '👢',
  armor: '🛡️',
  glasses: '🕶️',
  scarf: '🧣',
  wrench: '🔧',
  backpack: '🎒',
  headphones: '🎧',
  hose: '💧',
  baton: '🔦',
  cape: '🦸',
  batcape: '🦇',
  sword: '⚔️',
  wand: '✨',
  shield: '🛡️',
  claws: '⚔️',
  jetpack: '🔥',
};

export function renderStudioUI(
  container: HTMLElement,
  save: SaveState,
  activeTab: StudioTab,
  onTabChange: (tab: StudioTab) => void,
  cb: StudioCallbacks,
): void {
  const tabsHtml = TABS.map(
    (t) => `<button class="studio-tab${t.id === activeTab ? ' active' : ''}" data-tab="${t.id}" style="font-size:20px;">${t.icon}</button>`,
  ).join('');

  let bodyHtml = '';
  if (activeTab === 'presets') {
    bodyHtml = `<div class="studio-grid">${HERO_PRESETS.map(
      (preset) => `
        <button class="part-card owned" data-preset="${preset.id}" title="${escapeHtml(preset.name)}">
          <span class="part-preview-dot" style="background:${preset.accent};width:44px;height:44px;font-size:24px;">${preset.icon}</span>
        </button>`,
    ).join('')}</div>`;
  } else {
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

    const swatchesHtml = BASE_COLORS.map(
      (c) => `<button class="color-swatch${c === activeColor ? ' active' : ''}" style="background:${c};" data-color="${c}"></button>`,
    ).join('');

    const skinSwatches =
      activeTab === 'hair'
        ? SKIN_COLORS.map(
            (c) => `<button class="color-swatch${c === save.loadout.skinColor ? ' active' : ''}" style="background:${c};border-radius:8px;" data-skin="${c}"></button>`,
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
          ? '<span style="color:#15803d;font-size:16px;">✓</span>'
          : owned
            ? '<span style="color:#2563eb;font-size:14px;">●</span>'
            : `<span style="display:inline-flex;align-items:center;gap:4px;color:${
                canAfford ? '#92400e' : '#94a3b8'
              };"><span class="stud-dot" style="width:12px;height:12px;"></span>${p.price}</span>`;

        return `
          <button class="${cls.join(' ')}" data-part="${p.id}" ${!owned && !canAfford ? 'disabled style="opacity:0.6;"' : ''}>
            <span class="part-preview-dot" style="background:${p.defaultColor};">${PART_EMOJI[p.style] ?? '🧱'}</span>
            ${badge}
          </button>
        `;
      })
      .join('');

    bodyHtml = `
      <div class="studio-colors">${swatchesHtml}${skinSwatches}</div>
      <div class="studio-grid">${gridHtml}</div>
    `;
  }

  container.innerHTML = `
    <div class="studio-topbar">
      <button class="brick-btn white" id="btn-studio-close" style="font-size:20px;" aria-label="Back">←</button>
      <span class="hud-pill"><span class="stud-dot"></span> ${save.studs}</span>
    </div>
    <div class="studio-screen">
      <div class="studio-panel">
        <div class="studio-tabs">${tabsHtml}</div>
        ${bodyHtml}
      </div>
    </div>
    <div class="studio-spin-hint" style="font-size:18px;">⟲ ⟳</div>
  `;

  container.querySelector('#btn-studio-close')?.addEventListener('click', cb.onClose);
  container.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onTabChange(btn.dataset.tab as StudioTab);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = HERO_PRESETS.find((p) => p.id === btn.dataset.preset);
      if (preset) cb.onApplyPreset(preset.loadout);
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.color && activeTab !== 'presets') cb.onColorChange(activeTab, btn.dataset.color);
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
