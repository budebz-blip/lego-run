import { ALL_LEVELS } from '../core/levelGenerator';
import type { SaveState, WorldId } from '../core/types';

export interface WorldMapHudCallbacks {
  onSelectLevel: (levelId: string) => void;
  onEnterSelectedWorld: () => void;
  onStepWorld: (delta: -1 | 1) => void;
  onOpenStudio: () => void;
  onUnlockAll: () => void;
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

/**
 * Minimal transparent floating HUD layered over the 3D Mario-style island overworld.
 * 100% icon-only for a 6-year-old non-reader; canvas stays fully interactive underneath!
 */
export function renderWorldMapHud(
  container: HTMLElement,
  save: SaveState,
  selectedWorld: WorldId,
  cb: WorldMapHudCallbacks,
): void {
  const levels = ALL_LEVELS.filter((l) => l.world === selectedWorld);
  const latestInWorld =
    levels.find((l) => save.unlockedLevelIds.includes(l.id) && !save.completedLevelIds.includes(l.id)) ??
    levels[levels.length - 1];

  const hasPrev = selectedWorld > 1;
  const hasNext =
    selectedWorld < 6 &&
    ALL_LEVELS.some((l) => l.world === ((selectedWorld + 1) as WorldId) && save.unlockedLevelIds.includes(l.id));

  const levelPipsHtml = levels
    .map((lvl) => {
      const unlocked = save.unlockedLevelIds.includes(lvl.id);
      const done = save.completedLevelIds.includes(lvl.id);
      const isNext = lvl.id === latestInWorld?.id && !done;
      const cls = ['map-pip'];
      if (done) cls.push('done');
      else if (isNext) cls.push('current');
      else if (!unlocked) cls.push('locked');
      const icon = done ? '★' : unlocked ? `${lvl.levelNumber}` : '🔒';
      return `<button class="${cls.join(' ')}" data-level="${lvl.id}" ${unlocked ? '' : 'disabled'}>${icon}</button>`;
    })
    .join('');

  const allUnlocked = ALL_LEVELS.every((l) => save.unlockedLevelIds.includes(l.id));

  container.innerHTML = `
    <div class="map-hud-overlay">
      <div class="map-topbar">
        <div class="map-topbar-group">
          <button class="brick-btn white" id="btn-map-home" style="padding:8px 14px;" aria-label="Home">←</button>
          <span class="hud-pill"><span class="stud-dot"></span> ${save.studs}</span>
        </div>
        <div class="map-topbar-group">
          <button class="brick-btn ${allUnlocked ? 'green' : 'purple'}" id="btn-map-unlock" style="font-size:18px;padding:8px 14px;" aria-label="Unlock All" ${allUnlocked ? 'disabled' : ''}>${allUnlocked ? '✓' : '🔓'}</button>
          <button class="brick-btn yellow" id="btn-map-studio" style="font-size:22px;padding:8px 16px;" aria-label="Studio">🎨</button>
          <button class="brick-btn blue" id="btn-map-fs" style="font-size:20px;padding:8px 14px;" aria-label="Fullscreen">⛶</button>
        </div>
      </div>

      <div class="map-dock-wrap">
        <div class="map-dock">
          <button class="brick-btn white map-nav-arrow" id="btn-w-prev" ${hasPrev ? '' : 'disabled'} aria-label="Previous">◀</button>
          <span class="map-world-badge">${WORLD_ICONS[selectedWorld]} <span>${selectedWorld}</span></span>
          <div class="map-pips">${levelPipsHtml}</div>
          <button class="brick-btn green pulse" id="btn-w-enter" style="font-size:22px;padding:8px 22px;" aria-label="Enter">▶</button>
          <button class="brick-btn white map-nav-arrow" id="btn-w-next" ${hasNext ? '' : 'disabled'} aria-label="Next">▶</button>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-map-home')?.addEventListener('click', cb.onBackTitle);
  container.querySelector('#btn-map-unlock')?.addEventListener('click', cb.onUnlockAll);
  container.querySelector('#btn-map-studio')?.addEventListener('click', cb.onOpenStudio);
  container.querySelector('#btn-map-fs')?.addEventListener('click', cb.onToggleFullscreen);
  container.querySelector('#btn-w-prev')?.addEventListener('click', () => cb.onStepWorld(-1));
  container.querySelector('#btn-w-next')?.addEventListener('click', () => cb.onStepWorld(1));
  container.querySelector('#btn-w-enter')?.addEventListener('click', cb.onEnterSelectedWorld);

  container.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.level;
      if (id) cb.onSelectLevel(id);
    });
  });
}
