export function renderGameOverOverlay(
  container: HTMLElement,
  bankedStuds: number,
  onRetry: () => void,
  onMap: () => void,
): void {
  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card">
        <div style="font-size:56px;line-height:1;margin-bottom:8px;">💔</div>
        <p style="font-size:22px;display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:16px;">
          <span class="stud-dot" style="width:20px;height:20px;"></span> ${bankedStuds}
        </p>
        <div class="modal-actions">
          <button class="brick-btn green pulse" id="btn-retry" style="font-size:26px;padding:12px 26px;" aria-label="Retry">↻</button>
          <button class="brick-btn white" id="btn-go-map" style="font-size:24px;padding:12px 22px;" aria-label="Map">🗺️</button>
        </div>
      </div>
    </div>
  `;
  container.querySelector('#btn-retry')?.addEventListener('click', onRetry);
  container.querySelector('#btn-go-map')?.addEventListener('click', onMap);
}

export function renderLevelCompleteOverlay(
  container: HTMLElement,
  _levelTitle: string,
  earnedStuds: number,
  bonusStuds: number,
  hasNextLevel: boolean,
  onNext: () => void,
  onStudio: () => void,
  onMap: () => void,
): void {
  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card" style="border-color:#16a34a;">
        <div style="font-size:58px;line-height:1;margin-bottom:8px;">🏆</div>
        <p style="font-size:24px;color:#15803d;display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:16px;">
          +${earnedStuds} <span class="stud-dot" style="width:20px;height:20px;"></span>
          <span style="font-size:15px;color:#64748b;">(★ +${bonusStuds})</span>
        </p>
        <div class="modal-actions">
          <button class="brick-btn green pulse" id="btn-next-lvl" style="font-size:26px;padding:12px 28px;" aria-label="Next">${
            hasNextLevel ? '▶' : '🗺️'
          }</button>
          <button class="brick-btn yellow" id="btn-lc-studio" style="font-size:24px;padding:12px 20px;" aria-label="Studio">🎨</button>
          <button class="brick-btn white" id="btn-lc-map" style="font-size:24px;padding:12px 20px;" aria-label="Map">🗺️</button>
        </div>
      </div>
    </div>
  `;
  container.querySelector('#btn-next-lvl')?.addEventListener('click', onNext);
  container.querySelector('#btn-lc-studio')?.addEventListener('click', onStudio);
  container.querySelector('#btn-lc-map')?.addEventListener('click', onMap);
}
