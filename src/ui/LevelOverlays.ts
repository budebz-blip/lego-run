export function renderGameOverOverlay(
  container: HTMLElement,
  bankedStuds: number,
  onRetry: () => void,
  onMap: () => void,
): void {
  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card">
        <h2>Oups ! Plus de cœurs</h2>
        <p>Tes <span class="stud-dot" style="vertical-align:middle;"></span> ${bankedStuds} pièces sont bien gardées !</p>
        <div class="modal-actions">
          <button class="brick-btn green pulse" id="btn-retry">↻ Rejouer</button>
          <button class="brick-btn white" id="btn-go-map">Carte</button>
        </div>
      </div>
    </div>
  `;
  container.querySelector('#btn-retry')?.addEventListener('click', onRetry);
  container.querySelector('#btn-go-map')?.addEventListener('click', onMap);
}

export function renderLevelCompleteOverlay(
  container: HTMLElement,
  levelTitle: string,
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
        <h2>🏆 Bravo !</h2>
        <p style="margin-bottom:6px;">${levelTitle}</p>
        <p style="font-size:20px;color:#15803d;">
          +${earnedStuds} <span class="stud-dot" style="vertical-align:middle;"></span>
          <span style="font-size:14px;color:#64748b;">(bonus +${bonusStuds})</span>
        </p>
        <div class="modal-actions">
          ${
            hasNextLevel
              ? `<button class="brick-btn green pulse" id="btn-next-lvl">Niveau suivant →</button>`
              : `<button class="brick-btn green pulse" id="btn-next-lvl">Carte</button>`
          }
          <button class="brick-btn yellow" id="btn-lc-studio">🎨 Personnage</button>
          <button class="brick-btn white" id="btn-lc-map">Carte</button>
        </div>
      </div>
    </div>
  `;
  container.querySelector('#btn-next-lvl')?.addEventListener('click', onNext);
  container.querySelector('#btn-lc-studio')?.addEventListener('click', onStudio);
  container.querySelector('#btn-lc-map')?.addEventListener('click', onMap);
}
