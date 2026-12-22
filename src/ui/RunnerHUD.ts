export interface ActivePowerUpTimers {
  invincibility: number;
  lasers: number;
  infiniteJumps: number;
}

export interface RunnerHudHandles {
  update: (
    hearts: number,
    maxHearts: number,
    studs: number,
    stageStep: number,
    countdownSec?: number,
    powerUps?: ActivePowerUpTimers,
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
        <span id="hud-powerups" style="display:flex;gap:6px;align-items:center;"></span>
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
  const powerUpsEl = container.querySelector<HTMLElement>('#hud-powerups')!;
  const progressDots = [...container.querySelectorAll<HTMLElement>('[data-step]')];
  const hintEl = container.querySelector<HTMLElement>('#runner-tap-hint');
  const countdownEl = container.querySelector<HTMLElement>('#hud-countdown');
  let lastShownCount = 0;
  let lastHearts = -1;
  let lastMaxHearts = -1;
  let lastStuds = -1;
  let lastStageStep = -1;
  let lastPowerKey = '';

  return {
    update(
      hearts: number,
      maxHearts: number,
      studs: number,
      stageStep: number,
      countdownSec = 0,
      powerUps?: ActivePowerUpTimers,
    ): void {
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
      const inv = powerUps ? Math.ceil(powerUps.invincibility) : 0;
      const las = powerUps ? Math.ceil(powerUps.lasers) : 0;
      const inf = powerUps ? Math.ceil(powerUps.infiniteJumps) : 0;
      const powerKey = `${inv}|${las}|${inf}`;
      if (powerKey !== lastPowerKey) {
        lastPowerKey = powerKey;
        const pills: string[] = [];
        if (inv > 0) pills.push(`<span class="hud-pill" style="background:rgba(250,204,21,0.92);color:#422006;">⭐ ${inv}</span>`);
        if (las > 0) pills.push(`<span class="hud-pill" style="background:rgba(248,113,113,0.92);color:#450a0a;">🔫 ${las}</span>`);
        if (inf > 0) pills.push(`<span class="hud-pill" style="background:rgba(56,189,248,0.92);color:#0c4a6e;">🪽 ${inf}</span>`);
        powerUpsEl.innerHTML = pills.join('');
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
