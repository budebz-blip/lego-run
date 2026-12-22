export interface RunnerHudHandles {
  update: (hearts: number, maxHearts: number, studs: number, stageStep: number) => void;
  hideHint: () => void;
}

export function renderRunnerHud(
  container: HTMLElement,
  levelLabel: string,
  showTapHint: boolean,
  onQuit: () => void,
): RunnerHudHandles {
  // 6 progress markers: run1, pipe1, run2, pipe2, run3, pipe3/flag
  container.innerHTML = `
    <div class="runner-hud">
      <div class="runner-hud-left">
        <button class="brick-btn white" id="btn-run-back" style="padding:6px 12px;min-height:44px;">←</button>
        <span class="hud-pill hearts-row" id="hud-hearts"></span>
        <span class="hud-pill"><span class="stud-dot"></span> <span id="hud-studs">0</span></span>
      </div>
      <div class="runner-hud-right">
        <div class="progress-track" id="hud-progress" title="${levelLabel}">
          <span class="progress-dot" data-step="0"></span>
          <span class="progress-dot pipe" data-step="1"></span>
          <span class="progress-dot" data-step="2"></span>
          <span class="progress-dot pipe" data-step="3"></span>
          <span class="progress-dot" data-step="4"></span>
          <span class="progress-dot pipe" data-step="5"></span>
        </div>
      </div>
    </div>
    ${showTapHint ? `<div class="tap-hint" id="runner-tap-hint">Touche l'écran pour sauter !</div>` : ''}
  `;

  container.querySelector('#btn-run-back')?.addEventListener('click', (e) => {
    e.stopPropagation();
    onQuit();
  });

  const heartsEl = container.querySelector('#hud-hearts')!;
  const studsEl = container.querySelector('#hud-studs')!;
  const progressDots = [...container.querySelectorAll<HTMLElement>('[data-step]')];
  const hintEl = container.querySelector<HTMLElement>('#runner-tap-hint');

  return {
    update(hearts: number, maxHearts: number, studs: number, stageStep: number): void {
      let hHtml = '';
      for (let i = 0; i < maxHearts; i++) {
        hHtml += `<span class="heart-icon${i >= hearts ? ' lost' : ''}">❤️</span>`;
      }
      heartsEl.innerHTML = hHtml;
      studsEl.textContent = String(studs);
      progressDots.forEach((dot, idx) => {
        dot.classList.toggle('done', idx < stageStep);
        dot.classList.toggle('active', idx === stageStep);
      });
    },
    hideHint(): void {
      if (hintEl) hintEl.remove();
    },
  };
}
