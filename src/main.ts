import { ALL_LEVELS, getLevel, getNextLevelId } from './core/levelGenerator';
import { createRunnerState, PHYSICS_CONSTANTS, stepRunner } from './core/physics';
import { generatePuzzle, pickLevelPuzzleTypes } from './core/puzzleGenerator';
import {
  equipPart,
  loadSave,
  persistSave,
  purchasePart,
  recordWordOutcome,
  unlockNextLevel,
} from './core/storage';
import type {
  GameScreen,
  LevelSpec,
  PartCategory,
  PuzzleType,
  RunnerState,
  SaveState,
  WorldId,
} from './core/types';
import { SceneManager } from './engine/SceneManager';
import { renderLevelCompleteOverlay, renderGameOverOverlay } from './ui/LevelOverlays';
import { renderPuzzleOverlay } from './ui/PuzzleOverlay';
import { initRotatePrompt } from './ui/RotatePrompt';
import { renderRunnerHud, type RunnerHudHandles } from './ui/RunnerHUD';
import { renderStudioUI } from './ui/StudioUI';
import { renderWorldMapHud } from './ui/WorldMapUI';
import './styles/main.css';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

initRotatePrompt();

let save: SaveState = loadSave();
const scenes = new SceneManager(canvas, save.loadout);

let screen: GameScreen = 'title';
let activeLevel: LevelSpec = getLevel(save.unlockedLevelIds[0] ?? 'w1-l1');
let levelPuzzleTypes: [PuzzleType, PuzzleType, PuzzleType] = activeLevel.puzzleTypes;
let stretchIdx: 0 | 1 | 2 = 0;
let activeStretch = activeLevel.stretches[0];
let runnerState: RunnerState | null = null;
let runnerHud: RunnerHudHandles | null = null;
let levelEarnedStuds = 0;
let levelUsedWordIds: string[] = [];
const sessionRecentWordIds: string[] = [];
let heartsRemaining: number = PHYSICS_CONSTANTS.maxHearts;
let transitioning = false;
let pipeDiveTimer = 0;
let gameOverTimer: number | null = null;
let activeStudioTab: PartCategory | 'presets' = 'presets';

function clearGameOverTimer(): void {
  if (gameOverTimer !== null) {
    window.clearTimeout(gameOverTimer);
    gameOverTimer = null;
  }
}

// Touch / keyboard jump input
let jumpHeld = false;
let jumpQueued = false;

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};

function isMobileViewport(): boolean {
  return window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 600;
}

function isFullscreen(): boolean {
  const doc = document as FullscreenDocument;
  return Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
}

function enterFullscreen(): void {
  if (isFullscreen()) return;
  const el = document.documentElement as FullscreenElement;
  try {
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if (el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    }
  } catch {
    // Browser blocked or unsupported; continue playing normally.
  }
}

function toggleFullscreen(): void {
  const doc = document as FullscreenDocument;
  if (!isFullscreen()) {
    enterFullscreen();
  } else {
    try {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore exit errors.
    }
  }
}

function saveState(next: SaveState): void {
  save = next;
  persistSave(save);
}

function showTitle(): void {
  screen = 'title';
  runnerState = null;
  runnerHud = null;
  scenes.setMode('title');
  const mobileNeedsFs = isMobileViewport() && !isFullscreen();
  uiRoot.innerHTML = `
    <div class="title-screen">
      <div class="title-card launcher-card">
        <h1 class="game-logo">Choisis ton <span>jeu</span></h1>
        <div class="launcher-grid">
          <button class="brick-btn green pulse launcher-tile" id="btn-play" aria-label="Lego go go go">
            <span class="launcher-icon">🧱</span>
            <span class="launcher-title">Lego go go go</span>
            <span class="launcher-sub">${mobileNeedsFs ? '⛶ ' : ''}Lecture</span>
          </button>
          <a class="brick-btn purple launcher-tile" id="btn-magicompte" href="./magicompte.html" aria-label="Magicompte">
            <span class="launcher-icon">🧙‍♂️</span>
            <span class="launcher-title">Magicompte</span>
            <span class="launcher-sub">Duel de maths</span>
          </a>
        </div>
        <div class="title-sub-actions" style="margin-top:8px;">
          <button class="brick-btn yellow" id="btn-studio" style="font-size:24px;padding:10px 22px;" aria-label="Studio">🎨</button>
          <button class="brick-btn blue" id="btn-fs" style="font-size:22px;padding:10px 18px;" aria-label="Fullscreen">⛶</button>
        </div>
      </div>
    </div>
  `;
  uiRoot.querySelector('#btn-play')?.addEventListener('click', () => {
    if (isMobileViewport()) {
      enterFullscreen();
    }
    showMap();
  });
  uiRoot.querySelector('#btn-studio')?.addEventListener('click', () => {
    if (isMobileViewport()) {
      enterFullscreen();
    }
    showStudio();
  });
  uiRoot.querySelector('#btn-fs')?.addEventListener('click', toggleFullscreen);
}

function getDefaultLevelForWorld(world: WorldId): string {
  const levels = ALL_LEVELS.filter((l) => l.world === world);
  const nextUnfinished = levels.find(
    (l) => save.unlockedLevelIds.includes(l.id) && !save.completedLevelIds.includes(l.id),
  );
  if (nextUnfinished) return nextUnfinished.id;
  return levels[0].id;
}

function getFrontierWorld(): WorldId {
  const latestId = save.unlockedLevelIds[save.unlockedLevelIds.length - 1] ?? 'w1-l1';
  return getLevel(latestId).world;
}

function refreshMapHud(): void {
  if (screen !== 'map') return;
  renderWorldMapHud(uiRoot, save, scenes.worldMapScene.getSelectedWorld(), {
    onSelectLevel: (levelId) => enterLevelWithTransition(levelId),
    onEnterSelectedWorld: () => {
      const w = scenes.worldMapScene.getSelectedWorld();
      enterLevelWithTransition(getDefaultLevelForWorld(w));
    },
    onStepWorld: (delta) => {
      const next = (scenes.worldMapScene.getSelectedWorld() + delta) as WorldId;
      if (next >= 1 && next <= 6) {
        scenes.worldMapScene.interactWorld(next);
      }
    },
    onOpenStudio: showStudio,
    onUnlockAll: () => {
      const allIds = ALL_LEVELS.map((l) => l.id);
      saveState({ ...save, unlockedLevelIds: allIds });
      scenes.worldMapScene.syncProgress(save);
      refreshMapHud();
    },
    onBackTitle: showTitle,
    onToggleFullscreen: toggleFullscreen,
  });
}

function enterLevelWithTransition(levelId: string): void {
  if (transitioning) return;
  transitioning = true;
  void scenes.playIrisTransition(() => {
    transitioning = false;
    startLevel(levelId);
  });
}

function showMap(): void {
  clearGameOverTimer();
  screen = 'map';
  transitioning = false;
  pipeDiveTimer = 0;
  runnerState = null;
  runnerHud = null;
  scenes.worldMapScene.syncProgress(save);
  scenes.worldMapScene.snapToWorld(getFrontierWorld());
  scenes.worldMapScene.setOnArrive(() => refreshMapHud());
  scenes.setMode('map');
  refreshMapHud();
}

function showStudio(): void {
  screen = 'studio';
  scenes.setMode('studio');
  const rerender = (): void => {
    renderStudioUI(uiRoot, save, activeStudioTab, (nextTab) => {
      activeStudioTab = nextTab;
      rerender();
    }, {
      onBuy: (partId) => {
        const bought = purchasePart(save, partId);
        if (!bought) return;
        const equipped = equipPart(bought, partId);
        saveState(equipped);
        scenes.setLoadout(save.loadout);
        rerender();
      },
      onEquip: (partId) => {
        const next = equipPart(save, partId);
        saveState(next);
        scenes.setLoadout(save.loadout);
        rerender();
      },
      onApplyPreset: (presetLoadout) => {
        saveState({ ...save, loadout: { ...presetLoadout } });
        scenes.setLoadout(save.loadout);
        rerender();
      },
      onColorChange: (category, color) => {
        const loadout = { ...save.loadout };
        if (category === 'skin') loadout.skinColor = color;
        else if (category === 'hair') loadout.hairColor = color;
        else if (category === 'shirt') loadout.shirtColor = color;
        else if (category === 'pants') loadout.pantsColor = color;
        else if (category === 'accessory') loadout.accessoryColor = color;
        saveState({ ...save, loadout });
        scenes.setLoadout(save.loadout);
        rerender();
      },
      onClose: showMap,
    });
  };
  rerender();
}

function startLevel(levelId: string): void {
  clearGameOverTimer();
  activeLevel = getLevel(levelId);
  levelPuzzleTypes = pickLevelPuzzleTypes(activeLevel.world, activeLevel.levelNumber, Math.random);
  stretchIdx = 0;
  heartsRemaining = PHYSICS_CONSTANTS.maxHearts;
  levelEarnedStuds = 0;
  levelUsedWordIds = [];
  transitioning = false;
  startStretch(0);
}

function startStretch(idx: 0 | 1 | 2): void {
  stretchIdx = idx;
  screen = 'runner';
  pipeDiveTimer = 0;
  jumpHeld = false;
  jumpQueued = false;

  const rawStretch = activeLevel.stretches[idx];
  const powerKinds = ['invincibility', 'lasers', 'infinite-jumps'] as const;
  const stretch = rawStretch.powerUps
    ? {
        ...rawStretch,
        powerUps: rawStretch.powerUps.map((pu) => ({
          ...pu,
          kind: powerKinds[Math.floor(Math.random() * powerKinds.length)],
        })),
      }
    : rawStretch;
  activeStretch = stretch;
  runnerState = createRunnerState(stretch, heartsRemaining);
  scenes.loadRunnerStretch(stretch);
  scenes.setMode('runner');

  runnerHud = renderRunnerHud(
    uiRoot,
    activeLevel.title,
    activeLevel.id === 'w1-l1' && idx === 0,
    showMap,
  );
  runnerHud.update(runnerState.hearts, runnerState.maxHearts, save.studs, idx * 2);
}

function enterPuzzleRoom(puzzleIndex: 0 | 1 | 2, afterFinalFlag = false): void {
  if (transitioning) return;
  transitioning = true;
  pipeDiveTimer = 0.01;
  const expectedLevelId = activeLevel.id;

  setTimeout(() => {
    if (screen !== 'runner' || activeLevel.id !== expectedLevelId) {
      transitioning = false;
      pipeDiveTimer = 0;
      return;
    }
    void scenes.playIrisTransition(() => {
      transitioning = false;
      if (screen !== 'runner' || activeLevel.id !== expectedLevelId) return;
      screen = 'puzzle';
      scenes.loadPuzzleRoom(activeLevel.world);
      scenes.setMode('puzzle');

      const puzzleType = levelPuzzleTypes[puzzleIndex];
      const excludeWords = [...new Set([...levelUsedWordIds, ...sessionRecentWordIds])];
      const puzzle = generatePuzzle(
        puzzleType,
        activeLevel.world,
        Math.random,
        save.wordMistakes,
        excludeWords,
        save.wordSolvedCount,
      );
      levelUsedWordIds.push(puzzle.target.id);
      sessionRecentWordIds.push(puzzle.target.id);
      if (sessionRecentWordIds.length > 36) sessionRecentWordIds.shift();

      renderPuzzleOverlay(uiRoot, puzzle, puzzleIndex, save.studs, {
        onCorrectSnap: () => scenes.puzzleRoomScene.react('cheer', 0.6),
        onMistake: () => scenes.puzzleRoomScene.cry(3.0),
        onSolved: (rewardStuds, hadMistake, wordId) => {
          levelEarnedStuds += rewardStuds;
          let next = { ...save, studs: save.studs + rewardStuds };
          next = recordWordOutcome(next, wordId, hadMistake);
          saveState(next);
          scenes.puzzleRoomScene.unlockExitWithConfetti();
        },
        onExitPipe: () => {
          if (afterFinalFlag || puzzleIndex === 2) {
            finishLevel();
          } else {
            const levelId = activeLevel.id;
            void scenes.playIrisTransition(() => {
              if (screen !== 'puzzle' || activeLevel.id !== levelId) return;
              startStretch((puzzleIndex + 1) as 0 | 1 | 2);
            });
          }
        },
        onQuitToMap: showMap,
      });
    });
  }, 360);
}

function finishLevel(): void {
  screen = 'level-complete';
  const bonus = activeLevel.completionBonus;
  const totalGained = levelEarnedStuds + bonus;
  let next = { ...save, studs: save.studs + bonus };
  next = unlockNextLevel(next, activeLevel.id);
  saveState(next);

  const nextId = getNextLevelId(activeLevel.id);
  renderLevelCompleteOverlay(
    uiRoot,
    activeLevel.title,
    totalGained,
    bonus,
    nextId !== null,
    () => {
      if (nextId) startLevel(nextId);
      else showMap();
    },
    showStudio,
    showMap,
  );
}

function showGameOver(): void {
  screen = 'game-over';
  renderGameOverOverlay(
    uiRoot,
    save.studs,
    () => startLevel(activeLevel.id),
    showMap,
  );
}

let studioDragActive = false;
let studioLastX = 0;
let mapPointerDown = false;
let mapStartX = 0;
let mapStartY = 0;
let mapLastX = 0;
let mapLastY = 0;
let mapDragged = false;

// Jump, Studio spin, and 3D Overworld Map click-to-move / click-again-to-enter!
canvas.addEventListener('pointerdown', (e) => {
  if (screen === 'runner' && !transitioning) {
    if (runnerState && runnerState.respawnFreezeTimer > 0) return;
    jumpHeld = true;
    jumpQueued = true;
    runnerHud?.hideHint();
  } else if (screen === 'map' && !transitioning) {
    mapPointerDown = true;
    mapStartX = e.clientX;
    mapStartY = e.clientY;
    mapLastX = e.clientX;
    mapLastY = e.clientY;
    mapDragged = false;
  } else if (screen === 'studio' || screen === 'title') {
    studioDragActive = true;
    studioLastX = e.clientX;
  }
});

window.addEventListener('pointermove', (e) => {
  if (studioDragActive && (screen === 'studio' || screen === 'title')) {
    scenes.studioScene.rotateBy(e.clientX - studioLastX);
    studioLastX = e.clientX;
  } else if (mapPointerDown && screen === 'map') {
    const dx = e.clientX - mapLastX;
    const dy = e.clientY - mapLastY;
    if (Math.hypot(e.clientX - mapStartX, e.clientY - mapStartY) > 10) {
      mapDragged = true;
      scenes.worldMapScene.panBy(dx, dy);
    }
    mapLastX = e.clientX;
    mapLastY = e.clientY;
  }
});

window.addEventListener('pointerup', (e) => {
  jumpHeld = false;
  studioDragActive = false;
  if (mapPointerDown && screen === 'map') {
    const wasDrag = mapDragged;
    mapPointerDown = false;
    if (!wasDrag && !transitioning) {
      const rect = canvas.getBoundingClientRect();
      const hitLevel = scenes.worldMapScene.pickLevelAt(e.clientX, e.clientY, rect);
      if (hitLevel) {
        const isLevelUnlocked = save.unlockedLevelIds.includes(hitLevel.levelId);
        if (isLevelUnlocked) {
          if (scenes.worldMapScene.getSelectedWorld() === hitLevel.world && !scenes.worldMapScene.isTraveling()) {
            enterLevelWithTransition(hitLevel.levelId);
          } else {
            const result = scenes.worldMapScene.interactWorld(hitLevel.world);
            if (result === 'moving') refreshMapHud();
            else if (result === 'enter') enterLevelWithTransition(hitLevel.levelId);
          }
          return;
        }
      }
      const hitWorld = scenes.worldMapScene.pickWorldAt(e.clientX, e.clientY, rect);
      if (hitWorld) {
        const result = scenes.worldMapScene.interactWorld(hitWorld);
        if (result === 'enter') {
          const levelId = getDefaultLevelForWorld(hitWorld);
          setTimeout(() => {
            if (screen === 'map') enterLevelWithTransition(levelId);
          }, 260);
        } else if (result === 'moving') {
          refreshMapHud();
        }
      }
    }
  }
});
window.addEventListener('pointercancel', () => {
  jumpHeld = false;
  studioDragActive = false;
  mapPointerDown = false;
});

window.addEventListener('keydown', (e) => {
  if (screen === 'runner' && (e.code === 'Space' || e.code === 'ArrowUp')) {
    e.preventDefault();
    if (!e.repeat) jumpQueued = true;
    jumpHeld = true;
    runnerHud?.hideHint();
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    jumpHeld = false;
  }
});

// Main fixed-delta animation loop
let lastTs = performance.now();
function loop(ts: number): void {
  const dt = Math.min((ts - lastTs) / 1000, 0.05);
  lastTs = ts;

  if (screen === 'runner' && runnerState) {
    if (transitioning) {
      pipeDiveTimer = Math.min(1, pipeDiveTimer + dt * 2.6);
    } else {
      const stretch = activeStretch;
      const events = stepRunner(runnerState, stretch, dt, {
        jumpHeld,
        jumpJustPressed: jumpQueued,
      });
      jumpQueued = false;

      for (const ev of events) {
        if (ev.type === 'stud') {
          levelEarnedStuds += ev.value;
          saveState({ ...save, studs: save.studs + ev.value });
          if (ev.kind === 'blue') {
            scenes.runnerScene.blueCoinEffect(ev.x, ev.y);
          } else {
            scenes.runnerScene.coinEffect(ev.x, ev.y);
          }
        } else if (ev.type === 'powerup') {
          scenes.runnerScene.powerUpEffect(ev.x, ev.y, ev.kind);
        } else if (ev.type === 'prop-interact') {
          if (ev.value > 0) {
            levelEarnedStuds += ev.value;
            saveState({ ...save, studs: save.studs + ev.value });
          }
          scenes.runnerScene.propInteractEffect(ev.id, ev.interaction, ev.x, ev.y, ev.color);
        } else if (ev.type === 'laser-fire') {
          scenes.runnerScene.laserMuzzleFlash(ev.x, ev.y);
        } else if (ev.type === 'laser-hit') {
          levelEarnedStuds += ev.value;
          saveState({ ...save, studs: save.studs + ev.value });
          scenes.runnerScene.laserExplosion(ev.x, ev.y);
        } else if (ev.type === 'star-smash') {
          levelEarnedStuds += ev.value;
          saveState({ ...save, studs: save.studs + ev.value });
          scenes.runnerScene.stompEffect(ev.x, ev.y, '#facc15');
        } else if (ev.type === 'slime-bop') {
          levelEarnedStuds += ev.value;
          saveState({ ...save, studs: save.studs + ev.value });
          scenes.runnerScene.stompEffect(ev.x, ev.y, '#a855f7');
        } else if (ev.type === 'vault') {
          scenes.runnerScene.puffBurst(ev.x, ev.y, '#f8fafc', 4, 1.5, 0.5);
          scenes.runnerScene.sparkleBurst(ev.x, ev.y + 0.3, '#fef08a', 4, 0.75, 0.4);
        } else if (ev.type === 'jump') {
          if (runnerState.infiniteJumpsPowerTimer > 0) {
            scenes.runnerScene.jetpackBurst(runnerState.x, runnerState.y);
          }
        } else if (ev.type === 'double-jump') {
          if (runnerState.infiniteJumpsPowerTimer > 0) {
            scenes.runnerScene.jetpackBurst(ev.x, ev.y);
          } else {
            scenes.runnerScene.doubleJumpEffect(ev.x, ev.y);
          }
        } else if (ev.type === 'spring') {
          scenes.runnerScene.springEffect(runnerState.x, runnerState.y);
        } else if (ev.type === 'wall-jump') {
          scenes.runnerScene.puffBurst(ev.x, ev.y, '#e2e8f0', 5, 1.6, 0.52);
          scenes.runnerScene.sparkleBurst(ev.x, ev.y, '#bae6fd', 4, 0.7, 0.38);
          scenes.runnerScene.shake(0.12, 0.12);
        } else if (ev.type === 'ceiling-bonk') {
          scenes.runnerScene.puffBurst(ev.x, ev.y - 0.1, '#cbd5e1', 4, 1.4, 0.46);
          scenes.runnerScene.shake(0.1, 0.1);
        } else if (ev.type === 'hurt') {
          heartsRemaining = ev.heartsLeft;
          if (ev.reason === 'lava') {
            scenes.runnerScene.lavaSplashEffect(ev.x ?? runnerState.x, ev.y ?? -1.35);
          } else if (ev.reason === 'water') {
            scenes.runnerScene.waterSplashEffect(ev.x ?? runnerState.x, ev.y ?? -1.35);
          } else {
            scenes.runnerScene.puffBurst(runnerState.x, runnerState.y + 0.6, '#fecaca', 5, 2.0, 0.7);
            scenes.runnerScene.burst(runnerState.x, runnerState.y + 0.8, '#ef4444', 10);
            scenes.runnerScene.shake(0.32, 0.24);
          }
        } else if (ev.type === 'game-over') {
          transitioning = true;
          jumpHeld = false;
          jumpQueued = false;
          scenes.runnerScene.breakApartEffect(runnerState.x, runnerState.y);
          clearGameOverTimer();
          const expectedLevelId = activeLevel.id;
          gameOverTimer = window.setTimeout(() => {
            gameOverTimer = null;
            if (screen !== 'runner' || activeLevel.id !== expectedLevelId) return;
            transitioning = false;
            showGameOver();
          }, 2000);
        } else if (ev.type === 'enter-pipe') {
          enterPuzzleRoom(stretchIdx, false);
        } else if (ev.type === 'level-finish') {
          // Run 3 ends at the checkered flag, then warps into the final Puzzle Room 3!
          scenes.runnerScene.sparkleBurst(ev.x, ev.y + 2.2, '#fde047', 14, 1.4, 0.7);
          scenes.runnerScene.sparkleBurst(ev.x, ev.y + 2.0, '#38bdf8', 8, 1.2, 0.55);
          scenes.runnerScene.burst(ev.x, ev.y + 2.0, '#facc15', 10);
          enterPuzzleRoom(2, true);
        }
      }

      runnerHud?.update(
        runnerState.hearts,
        runnerState.maxHearts,
        save.studs,
        stretchIdx * 2,
        runnerState.respawnFreezeTimer,
        {
          invincibility: runnerState.invinciblePowerTimer,
          lasers: runnerState.lasersPowerTimer,
          infiniteJumps: runnerState.infiniteJumpsPowerTimer,
        },
      );
    }
  }

  scenes.renderFrame(dt, runnerState, pipeDiveTimer);
  requestAnimationFrame(loop);
}

document.addEventListener('fullscreenchange', () => {
  if (screen === 'title') showTitle();
});

showTitle();
requestAnimationFrame(loop);
