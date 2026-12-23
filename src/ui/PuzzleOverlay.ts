import type {
  GraphemeScramblePuzzle,
  MissingBrickPuzzle,
  PictureToWordPuzzle,
  PuzzleSpec,
  ReadToPicturePuzzle,
  SyllableBuilderPuzzle,
  WordMatchPuzzle,
} from '../core/types';
import { getWordIconSvg } from '../core/wordIcons';
import { escapeHtml, renderFrenchWordHtml } from './wordMarkup';

export const NANO_WORD_ART = new Set([
  'lune',
  'riz',
  'jus',
  'lama',
  'fil',
  'velo',
  'fer',
  'ver',
  'vis',
  'sofa',
  'mur',
  'rue',
  'ami',
]);

export function renderWordPicture(wordId: string): string {
  if (NANO_WORD_ART.has(wordId)) {
    return `<img src="./images/words/${wordId}.jpg" alt="" draggable="false" style="width:100%;height:100%;object-fit:cover;border-radius:12px;" />`;
  }
  return getWordIconSvg(wordId);
}

export interface PuzzleOverlayCallbacks {
  onCorrectSnap: () => void;
  onMistake: () => void;
  onSolved: (rewardStuds: number, hadMistake: boolean, wordId: string) => void;
  onExitPipe: () => void;
  onQuitToMap: () => void;
}

function brickWidthClass(text: string): string {
  if (text.length >= 3) return ' extra-wide';
  if (text.length === 2) return ' wide';
  return '';
}

function triggerWobble(el: HTMLElement): void {
  el.classList.remove('wobble');
  void el.offsetWidth;
  el.classList.add('wobble');
}

export function renderPuzzleOverlay(
  container: HTMLElement,
  puzzle: PuzzleSpec,
  roomIndex: number,
  totalStuds: number,
  cb: PuzzleOverlayCallbacks,
): void {
  let mistakes = 0;
  let solved = false;
  let totalMistakes = 0;
  let softLocked = false;
  let hideTimer: number | null = null;
  let unlockTimer: number | null = null;
  let flashTimer: number | null = null;
  let tickInterval: number | null = null;

  container.innerHTML = `
    <div class="puzzle-error-flash" id="puzzle-error-flash" hidden></div>
    <div class="puzzle-topbar">
      <div style="display:flex;gap:8px;align-items:center;">
        <button class="brick-btn white" id="btn-pz-map" style="padding:6px 12px;min-height:44px;" aria-label="Map">←</button>
        <span class="hud-pill">${roomIndex + 1}/3</span>
      </div>
      <span class="hud-pill"><span class="stud-dot"></span> <span id="pz-studs">${totalStuds}</span></span>
    </div>
    <div class="puzzle-layout" id="puzzle-layout">
      <div class="puzzle-board" id="puzzle-board"></div>
    </div>
    <div class="puzzle-lock-badge" id="puzzle-lock-badge" hidden>5</div>
  `;

  const layout = container.querySelector<HTMLElement>('#puzzle-layout')!;
  const board = container.querySelector<HTMLElement>('#puzzle-board')!;
  const flashEl = container.querySelector<HTMLElement>('#puzzle-error-flash')!;
  const badgeEl = container.querySelector<HTMLElement>('#puzzle-lock-badge')!;

  const clearSoftLockTimers = (): void => {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (unlockTimer !== null) {
      window.clearTimeout(unlockTimer);
      unlockTimer = null;
    }
    if (flashTimer !== null) {
      window.clearTimeout(flashTimer);
      flashTimer = null;
    }
    if (tickInterval !== null) {
      window.clearInterval(tickInterval);
      tickInterval = null;
    }
  };

  const triggerSoftLock = (): void => {
    if (softLocked || solved) return;
    softLocked = true;
    clearSoftLockTimers();

    cb.onMistake();

    // Immediately block further taps on the board while the red flash plays
    board.style.pointerEvents = 'none';

    flashEl.hidden = false;
    flashEl.classList.remove('is-flashing');
    void flashEl.offsetWidth;
    flashEl.classList.add('is-flashing');

    flashTimer = window.setTimeout(() => {
      flashEl.classList.remove('is-flashing');
      flashEl.hidden = true;
      flashTimer = null;
    }, 560);

    // Hide the puzzle UI so the crying minifig close-up takes center stage
    hideTimer = window.setTimeout(() => {
      if (!container.contains(layout)) {
        clearSoftLockTimers();
        return;
      }
      layout.classList.add('is-locked');
      hideTimer = null;
    }, 380);

    let remaining = 5;
    badgeEl.textContent = String(remaining);
    badgeEl.hidden = false;
    badgeEl.classList.remove('pop-tick');
    void badgeEl.offsetWidth;
    badgeEl.classList.add('pop-tick');

    tickInterval = window.setInterval(() => {
      if (!container.contains(badgeEl)) {
        clearSoftLockTimers();
        return;
      }
      remaining -= 1;
      if (remaining > 0) {
        badgeEl.textContent = String(remaining);
        badgeEl.classList.remove('pop-tick');
        void badgeEl.offsetWidth;
        badgeEl.classList.add('pop-tick');
      }
    }, 1000);

    unlockTimer = window.setTimeout(() => {
      clearSoftLockTimers();
      softLocked = false;
      if (!container.contains(layout)) return;
      layout.classList.remove('is-locked');
      board.style.pointerEvents = '';
      badgeEl.hidden = true;
      badgeEl.classList.remove('pop-tick');
    }, 5000);
  };

  container.querySelector('#btn-pz-map')?.addEventListener('click', () => {
    clearSoftLockTimers();
    cb.onQuitToMap();
  });

  const finish = (): void => {
    if (solved) return;
    solved = true;
    clearSoftLockTimers();
    softLocked = false;
    layout.classList.remove('is-locked');
    board.style.pointerEvents = '';
    badgeEl.hidden = true;

    const reward = totalMistakes === 0 ? 20 : 15;
    cb.onSolved(reward, totalMistakes > 0, puzzle.target.id);

    const studsEl = container.querySelector('#pz-studs');
    if (studsEl) studsEl.textContent = String(totalStuds + reward);

    const bar = document.createElement('div');
    bar.className = 'solved-bar';
    bar.innerHTML = `
      <span class="hud-pill" style="background:#dcfce7;border-color:#16a34a;">
        +${reward} <span class="stud-dot"></span>
      </span>
      <button class="brick-btn yellow pulse" id="btn-exit-pipe" style="font-size:24px;padding:10px 26px;" aria-label="Next">➔</button>
    `;
    board.appendChild(bar);
    bar.querySelector('#btn-exit-pipe')?.addEventListener('click', () => {
      clearSoftLockTimers();
      cb.onExitPipe();
    });
  };

  if (puzzle.type === 'read-to-picture') {
    mountReadToPicture(board, puzzle, () => {
      if (softLocked || solved) return mistakes;
      totalMistakes++;
      mistakes++;
      triggerSoftLock();
      return mistakes;
    }, () => {
      if (softLocked) return;
      cb.onCorrectSnap();
      finish();
    });
  } else if (puzzle.type === 'picture-to-word') {
    mountPictureToWord(board, puzzle, () => {
      if (softLocked || solved) return mistakes;
      totalMistakes++;
      mistakes++;
      triggerSoftLock();
      return mistakes;
    }, () => {
      if (softLocked) return;
      cb.onCorrectSnap();
      finish();
    });
  } else if (puzzle.type === 'grapheme-scramble') {
    mountGraphemeScramble(board, puzzle, () => {
      if (softLocked || solved) return;
      totalMistakes++;
      triggerSoftLock();
    }, () => {
      if (softLocked) return;
      cb.onCorrectSnap();
    }, finish);
  } else if (puzzle.type === 'syllable-builder') {
    mountSyllableBuilder(board, puzzle, () => {
      if (softLocked || solved) return;
      totalMistakes++;
      triggerSoftLock();
    }, () => {
      if (softLocked) return;
      cb.onCorrectSnap();
    }, finish);
  } else if (puzzle.type === 'missing-brick') {
    mountMissingBrick(board, puzzle, () => {
      if (softLocked || solved) return mistakes;
      totalMistakes++;
      mistakes++;
      triggerSoftLock();
      return mistakes;
    }, () => {
      if (softLocked) return;
      cb.onCorrectSnap();
      finish();
    });
  } else {
    mountWordMatch(board, puzzle, () => {
      if (softLocked || solved) return;
      totalMistakes++;
      triggerSoftLock();
    }, () => {
      if (softLocked) return;
      cb.onCorrectSnap();
    }, finish);
  }
}

function mountReadToPicture(
  board: HTMLElement,
  puzzle: ReadToPicturePuzzle,
  onWrong: () => number,
  onWin: () => void,
): void {
  const wordHtml = renderFrenchWordHtml(
    puzzle.target.graphemes,
    puzzle.target.syllables,
    puzzle.target.silentIndices,
    puzzle.silentHintMode,
    puzzle.syllableTint,
  );
  const cards = puzzle.choices
    .map(
      (c, i) => `
      <button class="choice-card pic-card" data-idx="${i}" data-target="${c.isTarget}">
        ${renderWordPicture(c.wordId)}
      </button>`,
    )
    .join('');

  board.innerHTML = `
    <p class="puzzle-header-label" style="font-size:20px;">👀 ➔ 🖼️</p>
    <div style="background:#fff;padding:8px 20px;border-radius:16px;border:3px solid #cbd5e1;">
      ${wordHtml}
    </div>
    <div class="choices-grid">${cards}</div>
  `;

  let done = false;
  board.querySelectorAll<HTMLButtonElement>('.choice-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (done) return;
      if (btn.dataset.target === 'true') {
        done = true;
        btn.classList.add('correct');
        onWin();
      } else {
        triggerWobble(btn);
        const count = onWrong();
        if (count >= 2) {
          board.querySelector('[data-target="true"]')?.classList.add('hint-glow');
        }
      }
    });
  });
}

function mountPictureToWord(
  board: HTMLElement,
  puzzle: PictureToWordPuzzle,
  onWrong: () => number,
  onWin: () => void,
): void {
  // Keep choice formatting uniform so silent hints never leak the answer
  const cards = puzzle.choices
    .map(
      (c, i) => `
      <button class="choice-card" data-idx="${i}" data-target="${c.isTarget}">
        <span class="french-word compact syl-neutral">${escapeHtml(c.word)}</span>
      </button>`,
    )
    .join('');

  board.innerHTML = `
    <p class="puzzle-header-label" style="font-size:20px;">🖼️ ➔</p>
    <div class="word-pic-frame">${renderWordPicture(puzzle.target.id)}</div>
    <div class="choices-grid">${cards}</div>
  `;

  let done = false;
  board.querySelectorAll<HTMLButtonElement>('.choice-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (done) return;
      if (btn.dataset.target === 'true') {
        done = true;
        btn.classList.add('correct');
        onWin();
      } else {
        triggerWobble(btn);
        const count = onWrong();
        if (count >= 2) {
          board.querySelector('[data-target="true"]')?.classList.add('hint-glow');
        }
      }
    });
  });
}

function wireDragOrTapBrick(
  tray: HTMLElement,
  getActiveSlotEl: () => HTMLElement | null,
  tryPlace: (brickEl: HTMLButtonElement) => void,
): void {
  let dragGhost: HTMLElement | null = null;
  let draggingBtn: HTMLButtonElement | null = null;
  let startX = 0;
  let startY = 0;
  let moved = false;

  const cleanup = (): void => {
    dragGhost?.remove();
    dragGhost = null;
    draggingBtn = null;
    moved = false;
  };

  tray.querySelectorAll<HTMLButtonElement>('.brick-tile').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      if (btn.classList.contains('used')) return;
      draggingBtn = btn;
      startX = e.clientX;
      startY = e.clientY;
      moved = false;
      btn.setPointerCapture?.(e.pointerId);
    });

    btn.addEventListener('pointermove', (e) => {
      if (draggingBtn !== btn) return;
      const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (dist > 10) {
        moved = true;
        if (!dragGhost) {
          dragGhost = btn.cloneNode(true) as HTMLElement;
          dragGhost.classList.add('drag-ghost');
          document.body.appendChild(dragGhost);
        }
        dragGhost.style.left = `${e.clientX}px`;
        dragGhost.style.top = `${e.clientY}px`;
      }
    });

    btn.addEventListener('pointerup', (e) => {
      if (draggingBtn !== btn) return;
      const wasDragged = moved;
      const targetSlot = getActiveSlotEl();
      cleanup();

      if (!wasDragged) {
        tryPlace(btn);
        return;
      }
      if (targetSlot) {
        const rect = targetSlot.getBoundingClientRect();
        const pad = 42;
        if (
          e.clientX >= rect.left - pad &&
          e.clientX <= rect.right + pad &&
          e.clientY >= rect.top - pad &&
          e.clientY <= rect.bottom + pad
        ) {
          tryPlace(btn);
          return;
        }
      }
      // Also allow generous drops anywhere near the slots row
      const slotsRow = targetSlot?.closest('.slots-row');
      if (slotsRow) {
        const r = slotsRow.getBoundingClientRect();
        if (e.clientY >= r.top - 36 && e.clientY <= r.bottom + 36) {
          tryPlace(btn);
        }
      }
    });

    btn.addEventListener('pointercancel', cleanup);
  });
}

function mountGraphemeScramble(
  board: HTMLElement,
  puzzle: GraphemeScramblePuzzle,
  onWrong: () => void,
  onSnap: () => void,
  onWin: () => void,
): void {
  const filled = puzzle.slots.map((s) => s.isAnchor);
  let activeIdx = filled.findIndex((v) => !v);
  let slotMistakes = 0;

  const slotsHtml = puzzle.slots
    .map((s, idx) => {
      const cls = ['brick-slot' + brickWidthClass(s.expected)];
      if (s.isAnchor) cls.push('anchor');
      else if (idx === activeIdx) cls.push('active-slot');
      return `<span class="${cls.join(' ')}" data-slot="${idx}">${
        s.isAnchor ? escapeHtml(s.expected) : '?'
      }</span>`;
    })
    .join('');

  const bricksHtml = puzzle.bricks
    .map(
      (b, i) => `
      <button class="brick-tile c${i % 6}${brickWidthClass(b.text)}" data-brick="${b.id}" data-text="${escapeHtml(b.text)}">
        ${escapeHtml(b.text)}
      </button>`,
    )
    .join('');

  board.innerHTML = `
    <p class="puzzle-header-label" style="font-size:20px;">🖼️ ➔ 🧩</p>
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;">
      <div class="word-pic-frame">${renderWordPicture(puzzle.target.id)}</div>
      <div class="slots-row" id="gs-slots">${slotsHtml}</div>
    </div>
    <div class="bricks-tray" id="gs-tray">${bricksHtml}</div>
  `;

  const tray = board.querySelector<HTMLElement>('#gs-tray')!;
  const slotEls = [...board.querySelectorAll<HTMLElement>('[data-slot]')];

  wireDragOrTapBrick(
    tray,
    () => (activeIdx >= 0 ? slotEls[activeIdx] : null),
    (btn) => {
      if (activeIdx < 0) return;
      const expected = puzzle.slots[activeIdx].expected;
      const text = btn.dataset.text ?? '';
      if (text === expected) {
        const slotEl = slotEls[activeIdx];
        slotEl.textContent = text;
        slotEl.classList.remove('active-slot', 'hint-glow');
        slotEl.classList.add('filled', 'pop');
        btn.classList.add('used');
        tray.querySelectorAll('.hint-glow').forEach((el) => el.classList.remove('hint-glow'));
        filled[activeIdx] = true;
        slotMistakes = 0;
        onSnap();

        activeIdx = filled.findIndex((v) => !v);
        if (activeIdx >= 0) {
          slotEls[activeIdx].classList.add('active-slot');
        } else {
          onWin();
        }
      } else {
        triggerWobble(btn);
        slotMistakes++;
        onWrong();
        if (slotMistakes >= 2) {
          tray.querySelectorAll<HTMLElement>('.brick-tile:not(.used)').forEach((candidate) => {
            if (candidate.dataset.text === expected) candidate.classList.add('hint-glow');
          });
        }
      }
    },
  );
}

function mountSyllableBuilder(
  board: HTMLElement,
  puzzle: SyllableBuilderPuzzle,
  onWrong: () => void,
  onSnap: () => void,
  onWin: () => void,
): void {
  let activeIdx = 0;
  let slotMistakes = 0;

  const slotsHtml = puzzle.expectedSyllables
    .map(
      (syl, idx) =>
        `<span class="brick-slot extra-wide${idx === 0 ? ' active-slot' : ''}" data-slot="${idx}" data-expected="${escapeHtml(syl)}">?</span>`,
    )
    .join('');

  const bricksHtml = puzzle.bricks
    .map(
      (b, i) => `
      <button class="brick-tile c${(i + 1) % 6} extra-wide" data-text="${escapeHtml(b.text)}">
        ${escapeHtml(b.text)}
      </button>`,
    )
    .join('');

  board.innerHTML = `
    <p class="puzzle-header-label" style="font-size:20px;">🧩 + 🧩</p>
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;">
      <div class="word-pic-frame">${renderWordPicture(puzzle.target.id)}</div>
      <div class="slots-row">${slotsHtml}</div>
    </div>
    <div class="bricks-tray" id="sb-tray">${bricksHtml}</div>
  `;

  const tray = board.querySelector<HTMLElement>('#sb-tray')!;
  const slotEls = [...board.querySelectorAll<HTMLElement>('[data-slot]')];

  wireDragOrTapBrick(
    tray,
    () => (activeIdx < slotEls.length ? slotEls[activeIdx] : null),
    (btn) => {
      if (activeIdx >= slotEls.length) return;
      const expected = puzzle.expectedSyllables[activeIdx];
      if ((btn.dataset.text ?? '') === expected) {
        const slotEl = slotEls[activeIdx];
        slotEl.textContent = expected;
        slotEl.classList.remove('active-slot');
        slotEl.classList.add('filled', 'pop');
        btn.classList.add('used');
        tray.querySelectorAll('.hint-glow').forEach((el) => el.classList.remove('hint-glow'));
        activeIdx++;
        slotMistakes = 0;
        onSnap();
        if (activeIdx < slotEls.length) {
          slotEls[activeIdx].classList.add('active-slot');
        } else {
          onWin();
        }
      } else {
        triggerWobble(btn);
        slotMistakes++;
        onWrong();
        if (slotMistakes >= 2) {
          tray.querySelectorAll<HTMLElement>('.brick-tile:not(.used)').forEach((c) => {
            if (c.dataset.text === expected) c.classList.add('hint-glow');
          });
        }
      }
    },
  );
}

function mountMissingBrick(
  board: HTMLElement,
  puzzle: MissingBrickPuzzle,
  onWrong: () => number,
  onWin: () => void,
): void {
  const slotsHtml = puzzle.target.graphemes
    .map((g, idx) => {
      const isBlank = idx === puzzle.blankIndex;
      const isSilent = puzzle.target.silentIndices.includes(idx);
      const cls = ['brick-slot' + brickWidthClass(g)];
      if (isBlank) cls.push('active-slot');
      else if (isSilent && puzzle.silentHintMode === 'shown') cls.push('anchor');
      else cls.push('filled');
      return `<span class="${cls.join(' ')}" ${isBlank ? 'id="mb-blank"' : ''}>${
        isBlank ? '?' : escapeHtml(g)
      }</span>`;
    })
    .join('');

  const optionsHtml = puzzle.options
    .map(
      (opt, i) => `
      <button class="brick-tile c${i % 6}${brickWidthClass(opt.text)}" data-ok="${opt.isCorrect}" data-text="${escapeHtml(opt.text)}">
        ${escapeHtml(opt.text)}
      </button>`,
    )
    .join('');

  board.innerHTML = `
    <p class="puzzle-header-label" style="font-size:20px;">❓</p>
    <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;justify-content:center;">
      <div class="word-pic-frame">${renderWordPicture(puzzle.target.id)}</div>
      <div class="slots-row">${slotsHtml}</div>
    </div>
    <div class="bricks-tray">${optionsHtml}</div>
  `;

  let done = false;
  const blankEl = board.querySelector<HTMLElement>('#mb-blank')!;
  board.querySelectorAll<HTMLButtonElement>('.brick-tile').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (done) return;
      if (btn.dataset.ok === 'true') {
        done = true;
        blankEl.textContent = btn.dataset.text ?? '';
        blankEl.classList.remove('active-slot');
        blankEl.classList.add('filled', 'pop');
        btn.classList.add('used');
        onWin();
      } else {
        triggerWobble(btn);
        const count = onWrong();
        if (count >= 2) {
          board.querySelector('[data-ok="true"]')?.classList.add('hint-glow');
        }
      }
    });
  });
}

function mountWordMatch(
  board: HTMLElement,
  puzzle: WordMatchPuzzle,
  onWrong: () => void,
  onSnap: () => void,
  onWin: () => void,
): void {
  const wordsHtml = puzzle.pairs
    .map(
      (p) => `
      <button class="choice-card" data-word-id="${p.wordId}" style="min-height:56px;">
        ${renderFrenchWordHtml(
          p.graphemes,
          p.syllables,
          p.silentIndices,
          puzzle.silentHintMode,
          puzzle.syllableTint,
          true,
        )}
      </button>`,
    )
    .join('');

  const picsHtml = puzzle.shuffledPictures
    .map(
      (p) => `
      <button class="choice-card pic-card" data-pic-id="${p.wordId}" style="width:94px;height:88px;">
        ${renderWordPicture(p.wordId)}
      </button>`,
    )
    .join('');

  board.innerHTML = `
    <p class="puzzle-header-label" style="font-size:20px;">🔗</p>
    <div class="match-columns">
      <div class="match-col">${wordsHtml}</div>
      <div class="match-col" style="align-items:center;">${picsHtml}</div>
    </div>
  `;

  let selectedWord: string | null = null;
  let selectedPic: string | null = null;
  let matchedCount = 0;

  const checkPair = (): void => {
    if (!selectedWord || !selectedPic) return;
    const wEl = board.querySelector<HTMLElement>(`[data-word-id="${selectedWord}"]`)!;
    const pEl = board.querySelector<HTMLElement>(`[data-pic-id="${selectedPic}"]`)!;
    if (selectedWord === selectedPic) {
      wEl.classList.remove('selected');
      pEl.classList.remove('selected');
      wEl.classList.add('matched');
      pEl.classList.add('matched');
      matchedCount++;
      selectedWord = null;
      selectedPic = null;
      onSnap();
      if (matchedCount >= puzzle.pairs.length) {
        onWin();
      }
    } else {
      triggerWobble(wEl);
      triggerWobble(pEl);
      wEl.classList.remove('selected');
      pEl.classList.remove('selected');
      selectedWord = null;
      selectedPic = null;
      onWrong();
    }
  };

  board.querySelectorAll<HTMLButtonElement>('[data-word-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('matched')) return;
      board.querySelectorAll('[data-word-id].selected').forEach((el) => el.classList.remove('selected'));
      selectedWord = btn.dataset.wordId ?? null;
      btn.classList.add('selected');
      checkPair();
    });
  });

  board.querySelectorAll<HTMLButtonElement>('[data-pic-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.classList.contains('matched')) return;
      board.querySelectorAll('[data-pic-id].selected').forEach((el) => el.classList.remove('selected'));
      selectedPic = btn.dataset.picId ?? null;
      btn.classList.add('selected');
      checkPair();
    });
  });
}
