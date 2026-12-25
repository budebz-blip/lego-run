import './magicompte.css';
import { recognizeDigit, type Point2D, type Stroke } from './digitRecognizer';
import { getBiomeForLevel, MagicDuelScene, type BiomeTheme } from './MagicDuelScene';
import { generateMathChallenge, type MathChallenge } from './mathEngine';

const MAX_HP = 5;
const AUTO_SUBMIT_MS = 1900;
const DODGE_DURATION_S = 5.0;
const WALK_DURATION_S = 10.0;

const enemyMaxHpForLevel = (lvl: number): number => MAX_HP + (lvl - 1);
const maxNumberForLevel = (lvl: number): number => 10 + (lvl - 1);

type AnswerPhase = 'choose' | 'trace';

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}

const canvas = document.querySelector<HTMLCanvasElement>('#mc-canvas')!;
const uiRoot = document.querySelector<HTMLElement>('#mc-ui')!;
const scene = new MagicDuelScene(canvas);

let level = 1;
let currentBiome: BiomeTheme = getBiomeForLevel(level);
let phase: AnswerPhase = 'choose';
let playerHp = MAX_HP;
let enemyMaxHp = enemyMaxHpForLevel(level);
let enemyHp = enemyMaxHp;
let streak = 0;
let challenge: MathChallenge = generateMathChallenge(undefined, Math.random, maxNumberForLevel(level));
let busy = false;
let dodging = false;
let dodgeTimeLeft = 0;
let dodgeTickTimer: number | null = null;
let walking = false;
let walkTimeLeft = 0;
let walkTickTimer: number | null = null;
let gameOver = false;

// Handwriting state
let strokes: Stroke[] = [];
let activeStroke: Stroke | null = null;
let detectedDigit: number | null = null;
let sparkles: Sparkle[] = [];
let autoSubmitStart: number | null = null;
let padCanvas: HTMLCanvasElement | null = null;
let padCtx: CanvasRenderingContext2D | null = null;

function clearDodgeTick(): void {
  if (dodgeTickTimer !== null) {
    window.clearInterval(dodgeTickTimer);
    dodgeTickTimer = null;
  }
}

function clearWalkTick(): void {
  if (walkTickTimer !== null) {
    window.clearInterval(walkTickTimer);
    walkTickTimer = null;
  }
}

function renderHpOrbs(hp: number, kind: 'enemy' | 'player', maxHp = MAX_HP): string {
  if (maxHp > 8) {
    return `<span class="mc-hp-count">${hp}/${maxHp}</span>`;
  }
  let html = '';
  for (let i = 0; i < maxHp; i++) {
    html += `<span class="mc-hp-orb ${kind}${i >= hp ? ' lost' : ''}"></span>`;
  }
  return html;
}

function setFeedback(text: string, cls: '' | 'ok' | 'bad' | 'warn' = ''): void {
  const el = uiRoot.querySelector('#mc-feedback');
  if (!el) return;
  el.textContent = text;
  el.className = `mc-feedback${cls ? ' ' + cls : ''}`;
}

function resizePadCanvas(): void {
  if (!padCanvas) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = padCanvas.clientWidth || 320;
  const h = padCanvas.clientHeight || 136;
  padCanvas.width = Math.round(w * dpr);
  padCanvas.height = Math.round(h * dpr);
  padCtx = padCanvas.getContext('2d');
  if (padCtx) {
    padCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
}

function clearStrokes(): void {
  strokes = [];
  activeStroke = null;
  detectedDigit = null;
  autoSubmitStart = null;
  updatePadUi();
}

function updatePadUi(): void {
  const hint = uiRoot.querySelector('#mc-pad-hint');
  const badge = uiRoot.querySelector('#mc-detect-badge');
  const bar = uiRoot.querySelector<HTMLElement>('#mc-auto-bar');
  const hasInk = strokes.length > 0 || (activeStroke && activeStroke.length > 0);
  if (hint) hint.classList.toggle('hidden', Boolean(hasInk));
  if (badge) {
    if (detectedDigit !== null && hasInk) {
      badge.textContent = String(detectedDigit);
      (badge as HTMLElement).hidden = false;
    } else {
      (badge as HTMLElement).hidden = true;
    }
  }
  if (bar && autoSubmitStart === null) {
    bar.style.width = '0%';
  }
}

function drawWandPad(dt: number): void {
  if (!padCanvas || !padCtx) return;
  const ctx = padCtx;
  const w = padCanvas.clientWidth;
  const h = padCanvas.clientHeight;
  ctx.clearRect(0, 0, w, h);

  // Pale tracing guide of the correct answer for the kid to follow
  ctx.save();
  const guideText = String(challenge.answer);
  const fontSize = Math.round(Math.min(h * 0.86, guideText.length > 1 ? w * 0.42 : w * 0.56));
  ctx.font = `700 ${fontSize}px "Fredoka", "Nunito", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(254, 240, 138, 0.2)';
  ctx.fillText(guideText, w * 0.5, h * 0.53);
  ctx.setLineDash([7, 7]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
  ctx.strokeText(guideText, w * 0.5, h * 0.53);
  ctx.restore();

  const allStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
  for (const s of allStrokes) {
    if (s.length < 2) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 15;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 13;
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
    ctx.stroke();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 6;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(s[0].x, s[0].y);
    for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = sparkles.length - 1; i >= 0; i--) {
    const sp = sparkles[i];
    sp.life += dt;
    if (sp.life >= sp.maxLife) {
      sparkles.splice(i, 1);
      continue;
    }
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    const k = 1 - sp.life / sp.maxLife;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.2 + k * 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const bar = uiRoot.querySelector<HTMLElement>('#mc-auto-bar');
  if (autoSubmitStart !== null && !busy && !dodging && !gameOver) {
    const elapsed = performance.now() - autoSubmitStart;
    const pct = Math.min(100, (elapsed / AUTO_SUBMIT_MS) * 100);
    if (bar) bar.style.width = `${pct}%`;
    if (elapsed >= AUTO_SUBMIT_MS) {
      autoSubmitStart = null;
      if (bar) bar.style.width = '0%';
      submitWandAnswer();
    }
  }
}

function spawnWandSparkles(x: number, y: number, count = 2): void {
  const colors = ['#fef08a', '#38bdf8', '#ffffff', '#fb923c'];
  for (let i = 0; i < count; i++) {
    sparkles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 48,
      vy: -16 - Math.random() * 34,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.28,
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
}

function pointFromEvent(e: PointerEvent): Point2D {
  const rect = padCanvas!.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function bindPadEvents(): void {
  padCanvas = uiRoot.querySelector<HTMLCanvasElement>('#mc-pad-canvas');
  if (!padCanvas) return;
  resizePadCanvas();

  padCanvas.addEventListener('pointerdown', (e) => {
    if (busy || dodging || gameOver) return;
    e.preventDefault();
    padCanvas?.setPointerCapture(e.pointerId);
    autoSubmitStart = null;
    const p = pointFromEvent(e);
    activeStroke = [p];
    spawnWandSparkles(p.x, p.y, 3);
    updatePadUi();
  });

  padCanvas.addEventListener('pointermove', (e) => {
    if (!activeStroke || busy || dodging || gameOver) return;
    e.preventDefault();
    const p = pointFromEvent(e);
    const last = activeStroke[activeStroke.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) >= 3) {
      activeStroke.push(p);
      spawnWandSparkles(p.x, p.y, 1);
    }
  });

  const endStroke = (): void => {
    if (!activeStroke) return;
    if (activeStroke.length >= 2) {
      strokes.push(activeStroke);
    }
    activeStroke = null;
    const res = recognizeDigit(strokes);
    detectedDigit = res.confidence > 0.22 ? res.digit : null;
    if (strokes.length > 0 && !busy && !dodging && !gameOver) {
      autoSubmitStart = performance.now();
    }
    updatePadUi();
  };

  padCanvas.addEventListener('pointerup', endStroke);
  padCanvas.addEventListener('pointercancel', endStroke);
}

function castSpellForCorrectAnswer(empowered: boolean): void {
  if (busy || dodging || walking || gameOver) return;
  busy = true;
  autoSubmitStart = null;
  const dmg = empowered ? 2 : 1;
  setFeedback(
    empowered
      ? `🔥 ${challenge.answer} parfait ! SUPER SORT ×2 !`
      : `✨ Sort lancé (×1) !`,
    'ok',
  );
  scene.castPlayerSpell(() => {
    enemyHp = Math.max(0, enemyHp - dmg);
    if (enemyHp <= 0) {
      gameOver = true;
      busy = false;
      scene.setDuelMode('victory');
      renderUi();
      return;
    }
    phase = 'choose';
    renderUi();
    window.setTimeout(() => {
      if (!gameOver && playerHp > 0 && enemyHp > 0) {
        startForestWalk();
      }
    }, empowered ? 650 : 450);
  }, empowered);
}

function submitWandAnswer(): void {
  if (busy || dodging || walking || gameOver || phase !== 'trace') return;
  const res = recognizeDigit(strokes);
  const wellWritten = res.digit === challenge.answer && res.confidence > 0.2;
  clearStrokes();
  castSpellForCorrectAnswer(wellWritten);
}

function startForestWalk(): void {
  walking = true;
  busy = true;
  walkTimeLeft = Math.ceil(WALK_DURATION_S);
  clearWalkTick();
  walkTickTimer = window.setInterval(() => {
    walkTimeLeft = Math.max(1, walkTimeLeft - 1);
    const banner = uiRoot.querySelector('#mc-walk-banner');
    if (banner) banner.textContent = `🌲 Touche les monstres ! ${walkTimeLeft}s`;
  }, 1000);

  renderUi();

  scene.startForestWalkPhase(
    WALK_DURATION_S,
    () => {
      playerHp = Math.max(0, playerHp - 1);
      const hpEl = uiRoot.querySelector('#mc-player-hp-orbs');
      if (hpEl) hpEl.innerHTML = renderHpOrbs(playerHp, 'player');
      if (playerHp <= 0) {
        clearWalkTick();
        walking = false;
        busy = false;
        gameOver = true;
        scene.setDuelMode('defeat');
        renderUi();
      }
    },
    () => {
      clearWalkTick();
      walking = false;
      busy = false;
      if (playerHp > 0 && enemyHp > 0 && !gameOver) {
        challenge = generateMathChallenge(challenge.text, Math.random, maxNumberForLevel(level));
        scene.setChallengeText(challenge.text);
        phase = 'choose';
        renderUi();
        setFeedback('Le sorcier rival revient !', 'warn');
      }
    },
  );
}

function startDodge(): void {
  dodging = true;
  busy = true;
  dodgeTimeLeft = Math.ceil(DODGE_DURATION_S);
  clearDodgeTick();
  dodgeTickTimer = window.setInterval(() => {
    dodgeTimeLeft = Math.max(1, dodgeTimeLeft - 1);
    const banner = uiRoot.querySelector('#mc-dodge-banner');
    if (banner) banner.textContent = `🔥 Esquive ! ${dodgeTimeLeft}s`;
  }, 1000);

  renderUi();

  scene.startDodgePhase(
    DODGE_DURATION_S,
    () => {
      playerHp = Math.max(0, playerHp - 1);
      const hpEl = uiRoot.querySelector('#mc-player-hp-orbs');
      if (hpEl) hpEl.innerHTML = renderHpOrbs(playerHp, 'player');
      if (playerHp <= 0) {
        clearDodgeTick();
        dodging = false;
        busy = false;
        gameOver = true;
        scene.setDuelMode('defeat');
        renderUi();
      }
    },
    () => {
      clearDodgeTick();
      dodging = false;
      if (playerHp > 0 && !gameOver) {
        setFeedback('En route dans la forêt !', 'ok');
        startForestWalk();
      }
    },
  );
}

function resolveAnswer(guessed: number, btnEl?: HTMLButtonElement): void {
  if (busy || dodging || walking || gameOver || phase !== 'choose') return;
  busy = true;
  autoSubmitStart = null;

  if (guessed === challenge.answer) {
    streak += 1;
    btnEl?.classList.add('correct');
    setFeedback(`✨ Bravo ! Trace ${challenge.answer} pour un sort ×2 !`, 'ok');
    window.setTimeout(() => {
      if (gameOver || dodging || walking) return;
      busy = false;
      phase = 'trace';
      clearStrokes();
      renderUi();
      setFeedback(`Trace ${challenge.answer} pour DOUBLER le sort !`, 'warn');
    }, 340);
  } else {
    streak = 0;
    btnEl?.classList.add('wrong');
    setFeedback(`Oups ! (${guessed}) Esquive les boules de feu !`, 'bad');
    window.setTimeout(() => {
      if (!gameOver) startDodge();
    }, 350);
  }
}

function startNextLevel(): void {
  clearDodgeTick();
  clearWalkTick();
  level += 1;
  currentBiome = scene.setBiome(level);
  playerHp = MAX_HP;
  enemyMaxHp = enemyMaxHpForLevel(level);
  enemyHp = enemyMaxHp;
  phase = 'choose';
  busy = false;
  dodging = false;
  walking = false;
  gameOver = false;
  strokes = [];
  activeStroke = null;
  detectedDigit = null;
  autoSubmitStart = null;
  challenge = generateMathChallenge(challenge.text, Math.random, maxNumberForLevel(level));
  scene.setDuelMode('duel');
  scene.setChallengeText(challenge.text);
  renderUi();
  setFeedback(`Niveau ${level} : ${currentBiome.emoji} ${currentBiome.name} !`, 'ok');
}

function resetGame(): void {
  clearDodgeTick();
  clearWalkTick();
  level = 1;
  currentBiome = scene.setBiome(level);
  playerHp = MAX_HP;
  enemyMaxHp = enemyMaxHpForLevel(level);
  enemyHp = enemyMaxHp;
  streak = 0;
  phase = 'choose';
  busy = false;
  dodging = false;
  walking = false;
  gameOver = false;
  strokes = [];
  activeStroke = null;
  detectedDigit = null;
  autoSubmitStart = null;
  challenge = generateMathChallenge(undefined, Math.random, maxNumberForLevel(level));
  scene.setDuelMode('duel');
  scene.setChallengeText(challenge.text);
  renderUi();
}

function renderUi(): void {
  const bottomHtml =
    phase === 'trace'
      ? `
      <div class="mc-pad-shell">
        <div class="mc-pad-wrap">
          <canvas id="mc-pad-canvas" class="mc-pad-canvas"></canvas>
          <div class="mc-pad-hint" id="mc-pad-hint">Trace le ${challenge.answer} pour ×2 🔥</div>
          <div class="mc-detect-badge" id="mc-detect-badge" hidden></div>
          <div class="mc-auto-bar" id="mc-auto-bar"></div>
        </div>
        <div class="mc-pad-actions">
          <button class="mc-action-btn clear" id="mc-clear" type="button">↺ Effacer</button>
          <button class="mc-action-btn choices" id="mc-skip-trace" type="button">⏭ Lancer ×1</button>
          <button class="mc-action-btn cast" id="mc-cast" type="button">🔥 Lancer ×2</button>
        </div>
      </div>`
      : `
      <div class="mc-choices-grid">
        ${challenge.choices
          .map(
            (val) =>
              `<button class="mc-choice-btn" type="button" data-val="${val}">${val}</button>`,
          )
          .join('')}
      </div>`;

  const dodgeOverlayHtml = dodging
    ? `
    <div class="mc-dodge-overlay" id="mc-dodge-overlay" aria-label="Touche à gauche ou à droite pour esquiver"></div>
    <div class="mc-dodge-banner" id="mc-dodge-banner">🔥 Esquive ! ${dodgeTimeLeft}s</div>`
    : '';

  const walkOverlayHtml = walking
    ? `
    <div class="mc-walk-overlay" id="mc-walk-overlay" aria-label="Touche les monstres pour lancer des sorts"></div>
    <div class="mc-walk-banner" id="mc-walk-banner">🌲 Touche les monstres ! ${walkTimeLeft}s</div>`
    : '';

  const nextBiome = getBiomeForLevel(level + 1);
  const nextEnemyHp = enemyMaxHpForLevel(level + 1);
  const nextMaxNum = maxNumberForLevel(level + 1);
  const modalHtml = gameOver
    ? playerHp <= 0
      ? `
    <div class="mc-modal-backdrop">
      <div class="mc-modal-card">
        <h2 class="mc-modal-title defeat">Défaite…</h2>
        <p class="mc-modal-sub">
          Niveau ${level} • ${currentBiome.emoji} ${currentBiome.name}<br/>
          Le sorcier rival a gagné cette manche.
        </p>
        <div class="mc-modal-actions">
          <a class="secondary" href="./">← Menu</a>
          <button class="primary" id="mc-replay" type="button">Rejouer</button>
        </div>
      </div>
    </div>`
      : `
    <div class="mc-modal-backdrop">
      <div class="mc-modal-card">
        <h2 class="mc-modal-title">Niveau ${level} réussi !</h2>
        <p class="mc-modal-sub">
          Prochain monde : <strong>${nextBiome.emoji} ${nextBiome.name}</strong><br/>
          Rival : ${nextEnemyHp} ❤️ • Nombres jusqu'à ${nextMaxNum}
        </p>
        <div class="mc-modal-actions">
          <a class="secondary" href="./">← Menu</a>
          <button class="primary" id="mc-next-level" type="button">Niveau ${level + 1} →</button>
        </div>
      </div>
    </div>`
    : '';

  uiRoot.innerHTML = `
    <div class="mc-topbar">
      <a class="mc-pill-btn" href="./" aria-label="Menu">← Menu</a>
      <div class="mc-top-center">
        <div class="mc-level-pill">Niv. ${level} • ${currentBiome.emoji} ${currentBiome.name}</div>
        <div class="mc-hp-strip enemy" aria-label="Vie du rival">
          <span class="mc-hp-label">Rival</span>
          ${renderHpOrbs(enemyHp, 'enemy', enemyMaxHp)}
        </div>
        ${streak >= 2 ? `<div class="mc-streak">🔥 Série ×${streak}</div>` : ''}
      </div>
      <div class="mc-mode-toggle" aria-label="Étape">
        <span class="mc-mode-btn${phase === 'choose' ? ' active' : ''}">1. Choix</span>
        <span class="mc-mode-btn${phase === 'trace' ? ' active' : ''}">2. Trace ×2</span>
      </div>
    </div>

    <div class="mc-bottom">
      <div class="mc-feedback" id="mc-feedback"></div>
      <div class="mc-hp-strip player" aria-label="Ta vie">
        <span class="mc-hp-label">Toi</span>
        <span id="mc-player-hp-orbs" style="display:inline-flex;gap:5px;">${renderHpOrbs(playerHp, 'player', MAX_HP)}</span>
      </div>
      <div class="mc-answer-area${dodging || walking ? ' is-dodging' : ''}">
        ${bottomHtml}
      </div>
    </div>
    ${dodgeOverlayHtml}
    ${walkOverlayHtml}
    ${modalHtml}
  `;

  if (dodging) {
    const surface = uiRoot.querySelector<HTMLElement>('#mc-dodge-overlay');
    let activePointerId: number | null = null;
    const applyPointerSide = (clientX: number): void => {
      scene.setMoveInput(clientX < window.innerWidth * 0.5 ? -1 : 1);
    };
    surface?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activePointerId = e.pointerId;
      surface.setPointerCapture(e.pointerId);
      applyPointerSide(e.clientX);
    });
    surface?.addEventListener('pointermove', (e) => {
      if (activePointerId !== e.pointerId) return;
      applyPointerSide(e.clientX);
    });
    const endPointer = (e: PointerEvent): void => {
      if (activePointerId !== e.pointerId) return;
      activePointerId = null;
      scene.setMoveInput(0);
    };
    surface?.addEventListener('pointerup', endPointer);
    surface?.addEventListener('pointercancel', endPointer);
  }

  if (walking) {
    const walkSurface = uiRoot.querySelector<HTMLElement>('#mc-walk-overlay');
    walkSurface?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      scene.tapCastSpell(e.clientX, e.clientY);
    });
  }

  if (phase === 'trace' && !dodging && !walking) {
    bindPadEvents();
    uiRoot.querySelector('#mc-clear')?.addEventListener('click', clearStrokes);
    uiRoot.querySelector('#mc-skip-trace')?.addEventListener('click', () => {
      clearStrokes();
      castSpellForCorrectAnswer(false);
    });
    uiRoot.querySelector('#mc-cast')?.addEventListener('click', submitWandAnswer);
  } else {
    padCanvas = null;
    padCtx = null;
    uiRoot.querySelectorAll<HTMLButtonElement>('.mc-choice-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.val);
        resolveAnswer(val, btn);
      });
    });
  }

  uiRoot.querySelector('#mc-replay')?.addEventListener('click', resetGame);
  uiRoot.querySelector('#mc-next-level')?.addEventListener('click', startNextLevel);
}

let keyLeft = false;
let keyRight = false;
function syncKeyMove(): void {
  if (!dodging) {
    scene.setMoveInput(0);
    return;
  }
  scene.setMoveInput(keyLeft && !keyRight ? -1 : keyRight && !keyLeft ? 1 : 0);
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    keyLeft = true;
    syncKeyMove();
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    keyRight = true;
    syncKeyMove();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    keyLeft = false;
    syncKeyMove();
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    keyRight = false;
    syncKeyMove();
  }
});

window.addEventListener('resize', () => {
  scene.resize();
  resizePadCanvas();
});

scene.setChallengeText(challenge.text);
renderUi();

let lastTime = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  scene.update(dt);
  if (phase === 'trace' && !dodging && !walking) {
    drawWandPad(dt);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
