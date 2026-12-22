export interface RunnerHudHandles {
  update: (
    hearts: number,
    maxHearts: number,
    studs: number,
    stageStep: number,
    countdownSec?: number,
  ) => void;
  hideHint: () => void;
}

export function renderRunnerHud(
  container: HTMLElement,
  levelLabel: string,
  showTapHint: boolean,
  onQuit: () => void,
): RunnerHudHandles {
  container.innerHTML = `
    <div class="runner-hud">
      <div class="runner-hud-left">
        <button class="brick-btn white" id="btn-run-back" style="padding:6px 12px;min-height:44px;" aria-label="Map">←</button>
        <span class="hud-pill hearts-row" id="hud-hearts"></span>
        <span class="hud-pill"><span class="stud-dot"></span> <span id="hud-studs">0</span></span>
      </div>
      <div class="runner-hud-right">
        <div class="progress-track" id="hud-progress" aria-label="${levelLabel}">
          <span class="progress-dot" data-step="0"></span>
          <span class="progress-dot pipe" data-step="1"></span>
          <span class="progress-dot" data-step="2"></span>
          <span class="progress-dot pipe" data-step="3"></span>
          <span class="progress-dot" data-step="4"></span>
          <span class="progress-dot pipe" data-step="5"></span>
        </div>
      </div>
    </div>
    ${showTapHint ? `<div class="tap-hint" id="runner-tap-hint" style="font-size:28px;padding:6px 14px;">👆 ⤴</div>` : ''}
    <div class="respawn-countdown" id="hud-countdown" hidden>3</div>
  `;

  container.querySelector('#btn-run-back')?.addEventListener('click', (e) => {
    e.stopPropagation();
    onQuit();
  });

  const heartsEl = container.querySelector('#hud-hearts')!;
  const studsEl = container.querySelector('#hud-studs')!;
  const studsPill = studsEl.closest<HTMLElement>('.hud-pill');
  const progressDots = [...container.querySelectorAll<HTMLElement>('[data-step]')];
  const hintEl = container.querySelector<HTMLElement>('#runner-tap-hint');
  const countdownEl = container.querySelector<HTMLElement>('#hud-countdown');
  let lastShownCount = 0;
  let lastHearts = -1;
  let lastMaxHearts = -1;
  let lastStuds = -1;
  let lastStageStep = -1;

  return {
    update(hearts: number, maxHearts: number, studs: number, stageStep: number, countdownSec = 0): void {
      if (hearts !== lastHearts || maxHearts !== lastMaxHearts) {
        lastHearts = hearts;
        lastMaxHearts = maxHearts;
        let hHtml = '';
        for (let i = 0; i < maxHearts; i++) {
          hHtml += `<span class="heart-icon${i >= hearts ? ' lost' : ''}">❤️</span>`;
        }
        heartsEl.innerHTML = hHtml;
      }
      if (studs !== lastStuds) {
        const gained = lastStuds >= 0 && studs > lastStuds;
        lastStuds = studs;
        studsEl.textContent = String(studs);
        if (gained && studsPill) {
          studsPill.classList.remove('stud-pop');
          void studsPill.offsetWidth;
          studsPill.classList.add('stud-pop');
        }
      }
      if (stageStep !== lastStageStep) {
        lastStageStep = stageStep;
        progressDots.forEach((dot, idx) => {
          dot.classList.toggle('done', idx < stageStep);
          dot.classList.toggle('active', idx === stageStep);
        });
      }
      if (countdownEl) {
        const display = countdownSec > 0 ? Math.ceil(countdownSec) : 0;
        if (display > 0) {
          countdownEl.hidden = false;
          if (display !== lastShownCount) {
            lastShownCount = display;
            countdownEl.textContent = String(display);
            countdownEl.classList.remove('pop-tick');
            void countdownEl.offsetWidth;
            countdownEl.classList.add('pop-tick');
          }
        } else {
          lastShownCount = 0;
          countdownEl.hidden = true;
        }
      }
    },
    hideHint(): void {
      if (hintEl) hintEl.remove();
    },
  };
}
