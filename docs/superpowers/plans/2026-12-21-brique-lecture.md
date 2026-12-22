# Brique Lecture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **Brique Lecture**, a personal-use, brick-themed ("LEGO-like") 3D Three.js web game for a 6-year-old native French speaker on an Android phone over LAN, alternating ~50/50 between 2.5D side-scrolling auto-runner stretches and zero-timer silent French reading puzzles reached through Mario-style 3D brick pipes, with stud-unlocked 3D minifigure customization.

**Architecture:** Vanilla TypeScript + Vite + Three.js (`src/engine/*`) for glossy 3D plastic bricks, Mario-style pipes, 6 themed Puzzle Rooms, and live customizable minifigure, paired with a crisp DOM/CSS plastic-brick overlay (`src/ui/*`) for puzzles, world map, HUD, and Minifig Studio. All reading curriculum, puzzle generation, level layouts, catalog, persistence, and 2.5D runner physics live in pure headless TypeScript modules (`src/core/*`) verified by Vitest.

**Tech Stack:** TypeScript, Vite, Three.js, Vitest, vanilla HTML/CSS/SVG + locally stored text-free toy/brick PNG illustrations.

**Spec:** [2026-12-21-brique-lecture-design.md](file:///C:/repos/read_app/docs/superpowers/specs/2026-12-21-brique-lecture-design.md)

## Global Constraints

- **Target device:** Android phone (Chrome, plain HTTP over LAN at `0.0.0.0:5173`), Landscape layout sized comfortably with Chrome's address bar visible, plus tap-triggered Fullscreen API button (`requestFullscreen()` + `screen.orientation.lock('landscape')`).
- **Audio:** **No sound required** — 100% playable completely muted; no audio API dependencies in v1.
- **Language:** Native spoken French; universally understood concrete words.
- **IP / Assets:** Generic glossy plastic-brick / blocky-character aesthetic; zero LEGO logos or trademarks; zero text baked inside word illustrations.
- **Performance:** Smooth Android mobile rendering via `THREE.InstancedMesh` for studs/repeated bricks, capped DPR (`Math.min(window.devicePixelRatio, 2)`), simple shadow setup.
- **Touch ergonomics:** `touch-action: none` on canvas, `touch-action: manipulation` on buttons, `user-select: none`, minimum 48×48px tap targets.
- **Persistence:** Single-child versioned `localStorage` save; studs stay banked on 0-heart level retry.
- **Zero-stress puzzles:** No timers, no heart loss, gentle visual shimmer hint after 2 wrong attempts on the same slot/question.

## Review Focus

1. **Silent final letters inside `missing-brick` / `grapheme-scramble`:** Never pick a silent final letter index as the blank in `missing-brick`; keep silent final letters as pre-filled muted grey anchor bricks in Worlds 1–4 `grapheme-scramble`. → Tested in Task 3.
2. **Broken multi-letter graphemes:** Every word with `ch, ou, on, an, en, in, ain, oi, au, eau, ai, ei, eu, qu, gu, gn` keeps those graphemes intact as single bricks in `grapheme-scramble` and `missing-brick`. → Tested in Task 2 & Task 3.
3. **Decodability violation in word bank or distractors:** Every starter word assigned to World `N` uses only graphemes unlocked in `1..N`, and every `picture-to-word` distractor (real word or *logatome*) is unique and decodable in `1..N`. → Tested in Task 2.
4. **Unwinnable gap or harsh corner-clipping in 2.5D physics:** Every generated runner gap fits comfortably inside the max jump horizontal distance, coyote time (`0.10s`) and jump buffer (`0.12s`) make mobile taps forgiving, and slime top-bop vs side-hit separates cleanly. → Tested in Task 4 & Task 5.
5. **Corrupt / stale `localStorage` or zero-heart retry wiping studs:** Invalid JSON in storage falls back cleanly to default state without crashing; dropping to 0 hearts restarts the level with 3 fresh hearts while preserving banked studs and unlocked parts. → Tested in Task 4 & Task 5.

---

### Task 1: Scaffold Project, Tooling & Core Types

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/styles/main.css`, `src/core/types.ts`

**Interfaces:**
- Produces: Core TypeScript types (`WorldId`, `WordEntry`, `PuzzleType`, `PuzzleSpec`, `StretchPlatform`, `RunnerSlime`, `RunnerStud`, `RunnerStretch`, `LevelSpec`, `MinifigLoadout`, `CatalogPart`, `SaveState`, `RunnerState`, `RunnerEvent`, `GameScreen`).

- [ ] **Step 1:** Initialize git repo, create `.gitignore` (`node_modules`, `dist`, `.superpowers`), `package.json` (`three`, `@types/three`, `typescript`, `vite`, `vitest`, `jsdom`), `tsconfig.json`, `vite.config.ts` (`host: '0.0.0.0'`, `port: 5173`, `preview.host: '0.0.0.0'`, `preview.port: 4173`).
- [ ] **Step 2:** Install dependencies using `npm.cmd install` (with `BypassSandbox: true` if network needed).
- [ ] **Step 3:** Create `index.html` (French `<html lang="fr">`, mobile viewport `viewport-fit=cover, user-scalable=no`, crisp system/rounded font stack), `src/styles/main.css` (plastic-brick CSS tokens, chunky bevel buttons, responsive landscape sizing using `100dvh`), and `src/core/types.ts`.
- [ ] **Step 4:** Verify `npx.cmd tsc --noEmit` exits 0.
- [ ] **Step 5:** Commit scaffold.

---

### Task 2: French Curriculum & Strict Decodability Word Bank

**Files:**
- Create: `src/core/curriculum.ts`, `src/core/wordBank.ts`, `tests/curriculum.test.ts`

**Interfaces:**
- Produces:
  - `WORLD_THEMES: Record<WorldId, WorldTheme>`
  - `UNLOCKED_GRAPHEMES_BY_WORLD: Record<WorldId, string[]>`
  - `MOTS_OUTILS: string[]`
  - `getUnlockedGraphemes(world: WorldId): Set<string>`
  - `getSilentHintMode(world: WorldId): 'shown' | 'faded' | 'off'`
  - `getSyllableTintEnabled(world: WorldId): boolean`
  - `isWordDecodable(graphemes: string[], world: WorldId): boolean`
  - `WORD_BANK: WordEntry[]` (48 crisp, universal, concrete French words — 8 per world across Worlds 1–6)
  - `getWordsForWorld(world: WorldId, includePrior?: boolean): WordEntry[]`

- [ ] **Step 1:** Write `tests/curriculum.test.ts` verifying:
  - Every word in `WORD_BANK` has non-empty `graphemes`, `syllables`, unique `id`, matching `word === graphemes.join('')`, `syllables.join('') === word`.
  - Every word assigned to World `N` passes `isWordDecodable(word.graphemes, N)`.
  - Each world has at least 7 words (8 target = 48 total).
  - Every `silentIndices` entry is a valid index into `graphemes` and never leaves zero voiced graphemes.
  - Every `lookalikes` distractor is unique, distinct from the target word, and composed strictly of graphemes unlocked in `1..N`.
- [ ] **Step 2:** Run `npx.cmd vitest run tests/curriculum.test.ts` and confirm FAIL.
- [ ] **Step 3:** Implement `src/core/curriculum.ts` and `src/core/wordBank.ts` (48 universally clear native-French words: 8/world, accurate grapheme splits & syllable splits & silent endings & curated look-alike real words / *logatomes*).
- [ ] **Step 4:** Run `npx.cmd vitest run tests/curriculum.test.ts` and confirm PASS.
- [ ] **Step 5:** Commit.

---

### Task 3: Silent-Friendly Puzzle Generator

**Files:**
- Create: `src/core/puzzleGenerator.ts`, `tests/puzzleGenerator.test.ts`

**Interfaces:**
- Consumes: `WORD_BANK`, `getWordsForWorld`, `getUnlockedGraphemes`, `getSilentHintMode`, `getSyllableTintEnabled`
- Produces:
  - `generatePuzzle(type: PuzzleType, world: WorldId, rng: () => number, mastery?: Record<string, number>, excludeWordIds?: string[]): PuzzleSpec`
  - `pickLevelPuzzleTypes(world: WorldId, levelIndex: number, rng: () => number): [PuzzleType, PuzzleType, PuzzleType]`

- [ ] **Step 1:** Write `tests/puzzleGenerator.test.ts` covering:
  - All 6 v1 puzzle types (`read-to-picture`, `picture-to-word`, `grapheme-scramble`, `syllable-builder`, `missing-brick`, `word-match`) generate valid specs for Worlds 1–6.
  - `pickLevelPuzzleTypes` never returns two identical consecutive types and uses `syllable-builder` only on words with ≥2 syllables.
  - `missing-brick` NEVER picks an index inside `word.silentIndices` as `blankIndex` across 100 seeded runs per world.
  - `grapheme-scramble` keeps multi-letter graphemes intact as single bricks, marks silent final indices as `isAnchor: true` in Worlds 1–4, and unlocks them only if mastered in Worlds 5–6.
  - `picture-to-word` always produces 3–4 distinct options containing the exact target word.
  - Higher mastery miss counts bias word selection toward trickier words.
- [ ] **Step 2:** Run `npx.cmd vitest run tests/puzzleGenerator.test.ts` and confirm FAIL.
- [ ] **Step 3:** Implement `src/core/puzzleGenerator.ts`.
- [ ] **Step 4:** Run `npx.cmd vitest run tests/puzzleGenerator.test.ts` and confirm PASS.
- [ ] **Step 5:** Commit.

---

### Task 4: Level Generator, Minifig Catalog & Persistence

**Files:**
- Create: `src/core/levelGenerator.ts`, `src/core/catalog.ts`, `src/core/storage.ts`, `tests/levelGenerator.test.ts`, `tests/storage.test.ts`

**Interfaces:**
- Produces:
  - `ALL_LEVELS: LevelSpec[]` (6 worlds × 3 levels = 18 levels; 3 stretches + 3 puzzles each, progressing spring pads, moving platforms, crumbling bricks, slimes across worlds)
  - `getLevel(levelId: string): LevelSpec`
  - `MINIFIG_CATALOG: CatalogPart[]`, `BASE_COLORS`, `STARTER_LOADOUT`
  - `createDefaultSave(): SaveState`, `loadSave(): SaveState`, `persistSave(state: SaveState): void`
  - `unlockNextLevel(state: SaveState, completedLevelId: string): SaveState`
  - `purchasePart(state: SaveState, partId: string): SaveState | null`
  - `equipPart(state: SaveState, partId: string): SaveState`
  - `recordWordOutcome(state: SaveState, wordId: string, hadMistake: boolean): SaveState`

- [ ] **Step 1:** Write `tests/levelGenerator.test.ts` and `tests/storage.test.ts` checking:
  - 18 total levels, each with 3 stretches and 3 puzzle rooms; every platform gap ≤ safe jump distance (`5.2` world units); stretch ends with entry pipe (`pipeX`).
  - Sequential unlocking: completing `w1-l1` unlocks `w1-l2`; completing `w1-l3` unlocks `w2-l1`; `w6-l3` caps cleanly.
  - Default save starts with only `w1-l1` unlocked, `0` studs, starter outfit owned & equipped.
  - Corrupt JSON or wrong schema version falls back safely to defaults.
  - `purchasePart` deducts studs and rejects insufficient balance or duplicate ownership.
- [ ] **Step 2:** Run tests and confirm FAIL.
- [ ] **Step 3:** Implement `levelGenerator.ts`, `catalog.ts`, `storage.ts`.
- [ ] **Step 4:** Run tests and confirm PASS.
- [ ] **Step 5:** Commit.

---

### Task 5: 2.5D Platformer Physics & 3-Heart Arcade Engine

**Files:**
- Create: `src/core/physics.ts`, `tests/physics.test.ts`

**Interfaces:**
- Produces:
  - `PHYSICS_CONSTANTS` (run speed, gravity, jump velocity, variable jump cut, coyote time `0.10s`, jump buffer `0.12s`, player AABB, slime bop threshold, invulnerability duration `1.4s`)
  - `createRunnerState(stretch: RunnerStretch, initialHearts?: number): RunnerState`
  - `stepRunner(state: RunnerState, stretch: RunnerStretch, dt: number, input: { jumpHeld: boolean; jumpJustPressed: boolean }): RunnerEvent[]`

- [ ] **Step 1:** Write `tests/physics.test.ts` testing:
  - Auto-run moves player right deterministically and variable jump cuts apex when released early.
  - Coyote time lets player jump within `0.09s` after walking off a ledge, rejects after `0.15s`.
  - Jump buffer fires jump upon landing when pressed `0.10s` early.
  - Spring pad triggers high upward bounce.
  - Crumbling brick shakes then drops after step-on delay.
  - Landing on top of a slime squishes it (`slime-bop`, +5 studs, upward bounce); side hit hurts (`hurt`, loses 1 heart, triggers invulnerability blink).
  - Falling into a gap loses 1 heart and respawns safely on the last safe platform; 3rd lost heart emits `game-over` (never mutates banked studs).
  - Reaching the entry pipe emits `enter-pipe` (or `level-finish` on final stretch flag).
- [ ] **Step 2:** Run tests and confirm FAIL.
- [ ] **Step 3:** Implement `src/core/physics.ts`.
- [ ] **Step 4:** Run tests and confirm PASS.
- [ ] **Step 5:** Commit.

---

### Task 6: Unambiguous Text-Free Word Illustrations

**Files:**
- Create: `src/core/wordIcons.ts` (maps every `word.id` to either `/images/words/<id>.png` or crisp, bold, unmistakable text-free inline SVG toy/brick artwork rendered via data URL/element)
- Generate (optional progressive upgrade in parallel): cohesive flat-background, zero-text toy/brick cartoon PNGs under `public/images/words/` for starter words.

- [ ] **Step 1:** Ensure all 48 word IDs have crisp, unique, text-free illustrations wired via `getWordImageElement(wordId: string)` (try PNG first, fall back cleanly to bespoke inline SVG icon — zero broken images, zero Android emoji drift!).
- [ ] **Step 2:** Test/verify every `WORD_BANK` id has a mapped icon with zero text/letters baked inside.
- [ ] **Step 3:** Commit.

---

### Task 7: Three.js Plastic-Brick 3D Engine

**Files:**
- Create: `src/engine/BrickMaterials.ts`, `src/engine/MinifigBuilder.ts`, `src/engine/RunnerScene.ts`, `src/engine/PuzzleRoomScene.ts`, `src/engine/StudioScene.ts`, `src/engine/SceneManager.ts`

**Interfaces:**
- Produces:
  - `MinifigController`: `{ group, setLoadout(loadout), setPose(pose: 'idle'|'run'|'jump'|'pipe-in'|'pipe-out'|'cheer'|'tilt'), update(dt) }`
  - `SceneManager`: manages single WebGLRenderer (`antialias: true`, capped DPR ≤ 2), resize handler, smooth brick-iris pipe transitions, switches cleanly between `runner`, `puzzle-room`, `studio`, and `menu` background diorama.
  - All 6 worlds have distinct sky/fog/brick palettes and distinct enclosed 3D Puzzle Room themes (vault, submarine bay, cozy workshop, cloud attic, lava forge, castle study) with live minifigure + locked/glowing golden exit pipe + brick confetti bursts.

- [ ] **Step 1:** Build `BrickMaterials.ts` (glossy plastic MeshStandardMaterial cache, stud cylinder geometry, instanced stud plate helper, simple canvas torso decal generator).
- [ ] **Step 2:** Build `MinifigBuilder.ts` (classic chunky blocky character with swappable hairstyles/hats, torso patterns, legs/pants styles, and accessories — sunglasses, cape, backpack, jetpack, wand, shield, flag, scarf, headphones — plus smooth limb/head animation poses).
- [ ] **Step 3:** Build `RunnerScene.ts` (side-view 2.5D camera, instanced stud-topped brick platforms, moving bricks, crumbling bricks, spring pads, golden rotating stud arcs, patrolling brick slimes, chunky Mario-style entry/exit 3D brick pipes, checkered finish flag, parallax brick clouds/hills, particle bursts).
- [ ] **Step 4:** Build `PuzzleRoomScene.ts` (6 enclosed themed 3D dioramas, overhead entry pipe, locked golden exit pipe that unlocks with sparkle particles when puzzle is solved, live minifigure standing on the left reacting to every puzzle event).
- [ ] **Step 5:** Build `StudioScene.ts` (brick turntable pedestal with drag-to-spin smooth inertia showing the minifigure close up).
- [ ] **Step 6:** Build `SceneManager.ts` (pipe jump-in/pop-out animations, CSS/canvas brick-iris wipe, clean resource management).
- [ ] **Step 7:** Verify `npx.cmd tsc --noEmit` exits 0 and commit.

---

### Task 8: Touch-First DOM UI & Game Integration

**Files:**
- Create: `src/ui/RotatePrompt.ts`, `src/ui/WorldMapUI.ts`, `src/ui/RunnerHUD.ts`, `src/ui/PuzzleOverlay.ts`, `src/ui/StudioUI.ts`, `src/ui/LevelOverlays.ts`, `src/main.ts`
- Create: `README.md` (short LAN startup instructions for Android phone)

- [ ] **Step 1:** Build `RotatePrompt.ts` (friendly animated phone-rotate icon when portrait).
- [ ] **Step 2:** Build `WorldMapUI.ts` (horizontal scrollable brick-island path for Worlds 1–6 × 3 sequential levels, stud bank pill, Studio button, tap-for-fullscreen button).
- [ ] **Step 3:** Build `RunnerHUD.ts` (3 glossy brick hearts, banked/run stud counter, stretch/pipe progress dots, back-to-map button, subtle tap-to-jump visual hint on first run).
- [ ] **Step 4:** Build `PuzzleOverlay.ts` supporting all 6 v1 silent-friendly puzzle types with **zero timers, zero heart loss**, chunky beveled plastic-brick buttons (≥48px), whole-grapheme widths, greyed silent anchor bricks in W1–4, alternating syllable color bands, both tap-to-place and touch drag-and-drop, playful wobble on mistake, shimmer hint after 2 wrong tries, and golden **Sortie →** pipe launch trigger on completion.
- [ ] **Step 5:** Build `StudioUI.ts` (4 category tabs: Coiffure, Haut, Pantalon, Accessoire + base color swatches, stud buy/equip states, live updates on turntable).
- [ ] **Step 6:** Build `LevelOverlays.ts` (friendly 0-heart `Rejouer` screen keeping studs banked, Level Complete trophy/stud tally screen with Next Level & Studio buttons).
- [ ] **Step 7:** Wire full loop in `src/main.ts`: Title/World Map → Level Start → Stretch 1 → Entry Pipe → Puzzle Room 1 → Exit Pipe → Stretch 2 → Entry Pipe → Puzzle Room 2 → Exit Pipe → Stretch 3 → Entry Pipe → Puzzle Room 3 → Exit Pipe → Checkered Flag → Complete → Save & Unlock Next Level.
- [ ] **Step 8:** Commit.

---

### Task 9: Final Verification & LAN Smoke Test

- [ ] **Step 1:** Run `npx.cmd vitest run` — all tests pass.
- [ ] **Step 2:** Run `npx.cmd tsc --noEmit` — zero TypeScript errors.
- [ ] **Step 3:** Run `npm.cmd run build` — clean production bundle.
- [ ] **Step 4:** Start `vite preview --host 0.0.0.0 --port 4173` and verify HTTP 200 on index + bundled JS/CSS + local LAN IP discovery so the user gets the exact URL for their Android phone.
- [ ] **Step 5:** Update summary with files built, verification results, and how to run on Android over Wi-Fi.
