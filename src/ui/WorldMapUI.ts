import { getWorldNewGraphemes, WORLD_THEMES } from '../core/curriculum';
import { ALL_LEVELS } from '../core/levelGenerator';
import type { SaveState, WorldId } from '../core/types';
import { escapeHtml } from './wordMarkup';

export interface WorldMapCallbacks {
  onSelectLevel: (levelId: string) => void;
  onOpenStudio: () => void;
  onBackTitle: () => void;
  onToggleFullscreen: () => void;
}

const WORLD_ICONS: Record<WorldId, string> = {
  1: '🌿',
  2: '🏖️',
  3: '🌲',
  4: '☁️',
  5: '🌋',
  6: '🏰',
};

export function renderWorldMap(
  container: HTMLElement,
  save: SaveState,
  cb: WorldMapCallbacks,
): void {
  const worlds: WorldId[] = [1, 2, 3, 4, 5, 6];
  const latestUnlocked = save.unlockedLevelIds[save.unlockedLevelIds.length - 1] ?? 'w1-l1';

  const cardsHtml = worlds
    .map((wId) => {
      const theme = WORLD_THEMES[wId];
      const levels = ALL_LEVELS.filter((l) => l.world === wId);
      // Show only the actual French grapheme sounds introduced in this world (curriculum content, not UI prose)
      const chips = getWorldNewGraphemes(wId)
        .slice(0, 8)
        .map((g) => `<span class="mini-chip">${escapeHtml(g)}</span>`)
        .join('');

      const nodes = levels
        .map((lvl) => {
          const isUnlocked = save.unlockedLevelIds.includes(lvl.id);
          const isDone = save.completedLevelIds.includes(lvl.id);
          const isCurrent = lvl.id === latestUnlocked && !isDone;
          const cls = ['level-node'];
          if (isDone) cls.push('done');
          else if (isCurrent) cls.push('current');
          else if (!isUnlocked) cls.push('locked');

          const icon = isDone ? '★' : isUnlocked ? `${lvl.levelNumber}` : '🔒';
          return `<button class="${cls.join(' ')}" data-level="${lvl.id}" ${
            isUnlocked ? '' : 'disabled'
          } aria-label="${wId}-${lvl.levelNumber}"><span style="font-size:24px;">${icon}</span></button>`;
        })
        .join('');

      return `
        <section class="world-card" style="background: linear-gradient(160deg, ${theme.platformColors[0]}, ${theme.roomFloorColor});">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
              <span style="font-size:28px;">${WORLD_ICONS[wId]}</span>
              <span style="font-size:22px;font-weight:900;text-shadow:0 2px 0 rgba(0,0,0,0.3);">${wId}</span>
            </div>
            <div class="world-graphemes">${chips}</div>
          </div>
          <div class="level-nodes">${nodes}</div>
        </section>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="map-screen">
      <div class="map-topbar">
        <div class="map-topbar-group">
          <button class="brick-btn white" id="btn-map-home" style="padding:8px 14px;" aria-label="Home">←</button>
          <span class="hud-pill"><span class="stud-dot"></span> ${save.studs}</span>
        </div>
        <div class="map-topbar-group">
          <button class="brick-btn yellow" id="btn-map-studio" style="font-size:22px;padding:8px 16px;" aria-label="Studio">🎨</button>
          <button class="brick-btn blue" id="btn-map-fs" style="font-size:20px;padding:8px 14px;" aria-label="Fullscreen">⛶</button>
        </div>
      </div>
      <div class="map-scroll" id="map-scroll">${cardsHtml}</div>
    </div>
  `;

  container.querySelector('#btn-map-home')?.addEventListener('click', cb.onBackTitle);
  container.querySelector('#btn-map-studio')?.addEventListener('click', cb.onOpenStudio);
  container.querySelector('#btn-map-fs')?.addEventListener('click', cb.onToggleFullscreen);

  container.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.level;
      if (id) cb.onSelectLevel(id);
    });
  });

  const currentBtn = container.querySelector('.level-node.current');
  currentBtn?.closest('.world-card')?.scrollIntoView({ inline: 'center', behavior: 'instant' });
}
