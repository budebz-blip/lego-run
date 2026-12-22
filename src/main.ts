import { getLevel, getNextLevelId } from './core/levelGenerator';
import { createRunnerState, PHYSICS_CONSTANTS, stepRunner } from './core/physics';
import { generatePuzzle } from './core/puzzleGenerator';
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
  RunnerState,
  SaveState,
} from './core/types';
import { SceneManager } from './engine/SceneManager';
import { renderLevelCompleteOverlay, renderGameOverOverlay } from './ui/LevelOverlays';
import { renderPuzzleOverlay } from './ui/PuzzleOverlay';
import { initRotatePrompt } from './ui/RotatePrompt';
import { renderRunnerHud, type RunnerHudHandles } from './ui/RunnerHUD';
import { renderStudioUI } from './ui/StudioUI';
import { renderWorldMap } from './ui/WorldMapUI';
import './styles/main.css';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

initRotatePrompt();

let save: SaveState = loadSave();
const scenes = new SceneManager(canvas, save.loadout);

let screen: GameScreen = 'title';
let activeLevel: LevelSpec = getLevel(save.unlockedLevelIds[0] ?? 'w1-l1');
let stretchIdx: 0 | 1 | 2 = 0;
let runnerState: RunnerState | null = null;
let runnerHud: RunnerHudHandles | null = null;
let levelEarnedStuds = 0;
let levelUsedWordIds: string[] = [];
let heartsRemaining: number = PHYSICS_CONSTANTS.maxHearts;
let transitioning = false;
let pipeDiveTimer = 0;
let activeStudioTab: PartCategory | 'presets' = 'presets';

// Touch / keyboard jump input
let jumpHeld = false;
let jumpQueued = false;

function requestLandscapeFullscreen(): void {
  const el = document.documentElement;
  if (!document.fullscreenElement) {
    el.requestFullscreen?.().catch(() => {});
    const orient = screenOrientationLock();
    orient?.catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

function screenOrientationLock(): Promise<void> | undefined {
  const so = window.screen.orientation as ScreenOrientation & {
    lock?: (orientation: string) => Promise<void>;
  };
  return so?.lock?.('landscape');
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
  uiRoot.innerHTML = `
    <div class="title-screen">
      <div class="title-card">
        <h1 class="game-logo">Brique <span>Lecture</span></h1>
        <div class="title-actions" style="margin-top:12px;">
          <button class="brick-btn green pulse" id="btn-play" style="font-size:28px;padding:12px 32px;" aria-label="Play">▶</button>
          <button class="brick-btn yellow" id="btn-studio" style="font-size:26px;padding:12px 20px;" aria-label="Studio">🎨</button>
          <button class="brick-btn blue" id="btn-fs" style="font-size:22px;padding:12px 16px;" aria-label="Fullscreen">⛶</button>
        </div>
      </div>
    </div>
  `;
  uiRoot.querySelector('#btn-play')?.addEventListener('click', showMap);
  uiRoot.querySelector('#btn-studio')?.addEventListener('click', showStudio);
  uiRoot.querySelector('#btn-fs')?.addEventListener('click', requestLandscapeFullscreen);
}

function showMap(): void {
  screen = 'map';
  transitioning = false;
  pipeDiveTimer = 0;
  runnerState = null;
  runnerHud = null;
  scenes.setMode('title');
  renderWorldMap(uiRoot, save, {
    onSelectLevel: (levelId) => startLevel(levelId),
    onOpenStudio: showStudio,
    onBackTitle: showTitle,
    onToggleFullscreen: requestLandscapeFullscreen,
  });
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
  activeLevel = getLevel(levelId);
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

  const stretch = activeLevel.stretches[idx];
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

      const puzzleType = activeLevel.puzzleTypes[puzzleIndex];
      const puzzle = generatePuzzle(
        puzzleType,
        activeLevel.world,
        Math.random,
        save.wordMistakes,
        levelUsedWordIds,
        save.wordSolvedCount,
      );
      levelUsedWordIds.push(puzzle.target.id);

      renderPuzzleOverlay(uiRoot, puzzle, puzzleIndex, save.studs, {
        onCorrectSnap: () => scenes.puzzleRoomScene.react('cheer', 0.6),
        onMistake: () => scenes.puzzleRoomScene.react('tilt', 0.65),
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

// Jump inputs (touch anywhere on canvas + spacebar / ArrowUp for desktop preview)
canvas.addEventListener('pointerdown', (e) => {
  if (screen === 'runner' && !transitioning) {
    if (runnerState && runnerState.respawnFreezeTimer > 0) return;
    jumpHeld = true;
    jumpQueued = true;
    runnerHud?.hideHint();
  } else if (screen === 'studio' || screen === 'title') {
    studioDragActive = true;
    studioLastX = e.clientX;
  }
});

let studioDragActive = false;
let studioLastX = 0;

window.addEventListener('pointermove', (e) => {
  if (studioDragActive && (screen === 'studio' || screen === 'title')) {
    scenes.studioScene.rotateBy(e.clientX - studioLastX);
    studioLastX = e.clientX;
  }
});

window.addEventListener('pointerup', () => {
  jumpHeld = false;
  studioDragActive = false;
});
window.addEventListener('pointercancel', () => {
  jumpHeld = false;
  studioDragActive = false;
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
      const stretch = activeLevel.stretches[stretchIdx];
      const events = stepRunner(runnerState, stretch, dt, {
        jumpHeld,
        jumpJustPressed: jumpQueued,
      });
      jumpQueued = false;

      for (const ev of events) {
        if (ev.type === 'stud') {
          levelEarnedStuds += ev.value;
          saveState({ ...save, studs: save.studs + ev.value });
          scenes.runnerScene.burst(ev.x, ev.y, '#facc15', 7);
        } else if (ev.type === 'slime-bop') {
          levelEarnedStuds += ev.value;
          saveState({ ...save, studs: save.studs + ev.value });
          scenes.runnerScene.stompEffect(ev.x, ev.y, '#a855f7');
        } else if (ev.type === 'hurt') {
          heartsRemaining = ev.heartsLeft;
          scenes.runnerScene.burst(runnerState.x, runnerState.y + 0.8, '#ef4444', 12);
          scenes.runnerScene.shake(0.35, 0.25);
        } else if (ev.type === 'game-over') {
          showGameOver();
        } else if (ev.type === 'enter-pipe') {
          enterPuzzleRoom(stretchIdx, false);
        } else if (ev.type === 'level-finish') {
          // Run 3 ends at the checkered flag, then warps into the final Puzzle Room 3!
          scenes.runnerScene.burst(ev.x, ev.y + 2, '#facc15', 22);
          enterPuzzleRoom(2, true);
        }
      }

      runnerHud?.update(
        runnerState.hearts,
        runnerState.maxHearts,
        save.studs,
        stretchIdx * 2,
        runnerState.respawnFreezeTimer,
      );
    }
  }

  scenes.renderFrame(dt, runnerState, pipeDiveTimer);
  requestAnimationFrame(loop);
}

showTitle();
requestAnimationFrame(loop);
