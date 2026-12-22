# Brique Lecture — Design Document

**Date:** 2026-12-21
**Status:** Approved draft — ready for user sign-off

## Intent and the Why

A personal-use, brick-themed ("LEGO-like") web game designed to help a **6-year-old learn to read in French** by making daily practice feel like a genuine Nintendo/LEGO-style platformer rather than a worksheet or quiz app.

The child is currently **blending simple syllables** (*ma, li, ro*) and can **read some easy short words when given enough time**. The game bridges that stage toward fluent decoding of French words—including multi-letter graphemes (*ou, ch, on, an, oi, au/eau*) and silent letters (*lettres muettes*)—while alternating roughly **50/50** between exciting 3D auto-runner platforming and calm, zero-timer reading puzzles connected by Mario-style 3D brick pipes.

## Goals, Non-Goals, and Anti-Goals

### Goals
- Deliver a joyful, tactile **3D brick platformer (Three.js, side-view 2.5D)** with auto-running, jumping, spring pads, moving platforms, crumbling bricks, stud arcs, and harmless boppable brick slimes.
- Alternate **~50/50** between running and reading by routing each run stretch through a **Mario-style 3D brick pipe** into a **dedicated themed 3D Puzzle Room** where the child's minifigure reacts live, then exiting through a golden pipe into the next run stretch.
- Implement **evidence-based French reading progression (*méthode syllabique*)** with 6–7 varied puzzle types that reinforce both decoding (*print → meaning*) and encoding (*meaning → grapheme bricks*).
- Be **100% playable completely muted** (zero required audio), relying on clear visual French scaffolds and unambiguous illustrations.
- Reward progress with studs spent in a **3D Minifig Studio** unlocking swappable **hairstyles, shirts, pants, and accessories** that appear live on the 3D character everywhere in the game.
- Run smoothly on an **Android phone** in a mobile browser over a **local network**, with progress saved persistently on-device.

### Non-Goals
- Multi-user accounts, cloud sync, backend servers, leaderboards, or internet connectivity requirements at runtime.
- Public app-store distribution or multiplayer.
- Full voice recognition, speech-to-text, or mandatory audio narration.
- Complex 3D physics engines (no full rigid-body solver like Cannon/Rapier needed for a 2.5D side-scroller).
- Official LEGO branding, logos, or trademarked minifig sculpts/assets.

### Anti-Goals (Failure Conditions)
- **Timers or heart loss inside reading puzzles:** Rushing a slow-but-steady 6-year-old or punishing reading mistakes ruins confidence and contradicts the reading science.
- **Guess-from-picture / whole-word traps:** Every puzzle word must be strictly decodable using only graphemes introduced up to that level, and word-choice puzzles must include look-alike decodable distractors (e.g., *chat / char / cha*) so the child reads every letter.
- **Broken multi-letter French graphemes:** Never scramble `bateau` as 6 single letters (`b, a, t, e, a, u`) when teaching early French decoding—keep `[eau]`, `[ch]`, `[ou]`, `[on]`, etc. fused on a single wider brick.
- **Unreadable tiny text or fuzzy 3D fonts on a phone:** French accents (`é, è, ê, à, ç`) and brick labels must be razor-sharp and large enough for small fingers to tap/drag easily.
- **Boring, flat "popup quiz" transitions:** Entering a puzzle must feel like physically entering a new themed room through a pipe, not dismissing a modal dialog over a frozen runner.
- **Frustrating touch latency or portrait-squeezed words:** Jumps must feel forgiving and responsive on Android touchscreens (coyote time, jump buffering), and gameplay runs in Landscape.

## Constraints

- **Target device:** Android phone (Chrome/mobile browser), Landscape orientation.
- **Serving:** Served over the local Wi-Fi network from the parent's PC (`0.0.0.0`), zero external CDNs or runtime API calls required.
- **Audio:** **No sound required.** (Optional subtle audio effects or optional tap-to-hear speaker button are out of scope for v1 unless explicitly added later; nothing may depend on sound.)
- **Language:** Native spoken French (confirmed by user; favor universally understood concrete nouns/verbs so words read naturally across Francophone regions).
- **IP / Assets:** Generic glossy plastic-brick / blocky-character aesthetic for personal use; no trademarked names, logos, or ripped assets.
- **Performance:** Target smooth 60fps on a typical mid-range Android phone via instanced meshes (`THREE.InstancedMesh`), bounded draw calls, simple shadow setup, and capped pixel ratio.
- **Persistence:** `localStorage` on the phone browser (versioned schema).
- **Workspace:** Greenfield repository at `C:\repos\read_app` (currently empty; no `.git` initialized yet).

## Approaches Considered

| Approach | Summary | Pros | Cons |
|---|---|---|---|
| **1. Vanilla TypeScript + Vite + Three.js + DOM Overlay** *(Selected)* | Pure Three.js renders the 2.5D brick runner, pipes, themed 3D puzzle rooms, and live 3D minifigure. Crisp HTML/CSS/SVG plastic-brick overlays handle puzzles, HUD, world map, and Minifig Studio UI. Served via Vite/static host on LAN. | Lightest bundle & fastest Android 60fps perf; razor-sharp French fonts/accents; reliable touch drag/tap; pure TypeScript game/curriculum logic is trivially unit-testable. | Slightly more manual DOM wiring for UI screens and studio tabs than a component framework. |
| **2. React + TypeScript + Vite + Three.js** | React manages puzzle UIs, world map, and Minifig Studio; Three.js runs in a canvas ref or via React Three Fiber. | Declarative UI ergonomics for 6+ puzzle types and the shop. | Larger bundle, extra dependencies, and care needed to isolate the 60fps Three.js loop from React re-renders on mobile. |
| **3. Full 3D (Puzzle Bricks Inside Three.js)** | Even scrambled grapheme bricks, pictures, and slots are 3D meshes picked with raycasting. | Maximum physical "LEGO table" immersion. | Fuzzier French accents on small phone screens, finickier mobile touch hitboxes, and significantly slower to build/iterate on 6+ puzzle types. |

**Decision:** The user selected **Option 1** (Vanilla TypeScript + Vite + Three.js + DOM Puzzle Overlay).

## Reading Science & French Curriculum Design

Grounded in cognitive reading research (Stanislas Dehaene, France's *Conseil scientifique de l'éducation nationale* / *Guide orange*, and Linnea Ehri's orthographic mapping theory):

1. **Strict *méthode syllabique* progression (grapheme → phoneme):** Words only use graphemes introduced in the current or earlier worlds. Each world introduces a small cluster of new graphemes and reinforces prior ones.
2. **Whole-grapheme bricks for digraphs/trigraphs:** Multi-letter sounds (`ch`, `ou`, `on`, `an`, `en`, `in`, `oi`, `au`, `eau`, `ai`, `ei`, `eu`, `qu`, `gu`, `gn`) render as a single wider brick tile so the eye chunks them as one sound unit.
3. **Visual scaffolds without audio (*my calls*):**
   - **Greyed silent letters (*lettres muettes en gris*):** In Worlds 1–4, silent final letters (e.g., `t` in `cha[t]`, `e` in `lun[e]`, `s` in `tap[is]`) render on a slightly faded dashed brick so the child sees they exist in spelling without trying to pronounce them. Phased out gradually in Worlds 5–6.
   - **Alternating syllable tint / arcs (*imprégnation syllabique*):** Multi-syllable words display subtle alternating color accents or underline arcs per syllable (`la` · `pin`, `to` · `ma` · `te`) in early worlds to assist steady blending.
4. **Encoding complements decoding:** Scrambled-brick puzzles (*encoding*) force attention to every internal letter order and strengthen orthographic mapping—*provided* they are scoped to already-decodable graphemes and paired with direct decoding puzzles.

### World Progression (6 Worlds × 3 Levels = 18 Levels)

Levels unlock **strictly sequentially** (completing Level *N* unlocks Level *N+1*). For **v1**, we ship a **playable build first** with a tight, high-clarity starter bank (**~7–8 words per world = ~45 words total**), designed as pure data so expanding to 90+ words and adding contrasting `sentence-scene` illustrations later requires zero code changes.

| World | Theme (Runner / Pipe Room) | New Graphemes & Patterns | Example Decodable Words (Strict) | Silent-Letter Hint |
|---|---|---|---|---|
| **1. Prairies des Briques** | Sunny meadow / Underground brick vault | Vowels `a, e, i, o, u, é` + continuous consonants `l, r, f, s, m, j, v, z, n` (CV/VC/CVCV) | *ami, lune, mur, rue, sol, rame, sofa, vélo, lama, riz, fil* | Shown (greyed) |
| **2. Plage de Sable** | Brick beach / Submarine bay | Stop consonants `p, t, d, b, k, c(a,o,u)` + double-syllable words + `moto` | *moto, tapis, papa, tomate, banane, robot, domino, pirate, cube, bus, lit* | Shown (greyed) |
| **3. Forêt des Sons** | Brick forest / Cozy workshop | High-frequency digraphs `ou, ch, on, oi` + `â` | *chat, loup, chou, mouton, roi, poire, roue, four, ballon, âne* | Shown (greyed) |
| **4. Ciel en Nuages** | Sky islands / Cloud attic | Nasal & vowel digraphs `an, en, in, ain, au, eau` | *bateau, gâteau, lapin, sapin, panda, vent, dent, main, chapeau* | Shown (greyed) |
| **5. Caverne de Lave** | Volcano ridge / Forge room | `ai, ei, eu, è, ê, qu, gu, gn`, intervocalic `s` (`/z/`), & `Cl/Cr` clusters (`bl, br, cl, fl, gr, pl, pr, tr, vr`) | *fleur, train, tigre, plume, clé, livre, fraise, arbre, reine, brique* | Faded subtly |
| **6. Château Royal** | Castle ramparts / Tower study | Contextual `c/ç`, `g/ge`, `-er/-ez`, silent finals unassisted + curated *mots-outils* (`est, un, une, les, des, dans, sur`) | *garçon, girafe, citron, château, fusée, nez, rocher* (+ post-v1 sentences) | Off (full reading) |

### Word Bank Schema (Data-Driven)

Each word entry in a structured TypeScript data module carries:
- `id`: unique slug (also maps to `public/images/words/<id>.png`)
- `word`: canonical French spelling (e.g., `"bateau"`)
- `graphemes`: ordered array of brick tokens (e.g., `["b", "a", "t", "eau"]`)
- `syllables`: ordered array of syllable strings (e.g., `["ba", "teau"]`)
- `silentIndices`: indices in `graphemes` that are silent (e.g., `[2]` for `"chat"` → `["ch", "a", "t"]`)
- `world`: first world where every grapheme is legal (1–6)
- `lookalikes`: optional curated IDs/strings of decodable distractors (real words **or** short decodable *logatomes* / pseudowords like `"cha"`, `"toma"`, `"lami"`, standard in French CP decoding checks) for `picture-to-word`
- `image`: relative asset path for the unambiguous illustration

A build/test-time **decodability validator** ensures every word assigned to World *N* only contains graphemes unlocked in Worlds `1..N` (plus `mots-outils` when allowed in World 6 sentences), and every distractor is distinct and decodable within Worlds `1..N`.

## Puzzle Types (All Silent-Friendly, Zero Timer, Zero Heart Loss)

Each level contains **3 puzzle rooms**, mixing distinct types so the child never sees the same format twice in a row within a single level. **v1 ships with the first 6 puzzle types** (word-level, tightly scoped for the playable build); `sentence-scene` is kept in the schema for the content-expansion pass once contrasting scene illustrations are added:

1. **`read-to-picture` (Decoding):** Show a decodable word (with world-appropriate syllable/silent-letter hints). Child taps the matching picture from **3–4 choices**.
2. **`picture-to-word` (Anti-Guessing Decoding):** Show one clear picture. Child taps the right word from **3–4 look-alike decodable words or *logatomes*** (sharing first letter or length, e.g., *chat / char / cha*). Allowing *logatomes* follows French CP science: it forces full letter-by-letter decoding even in early worlds with small vocabularies.
3. **`grapheme-scramble` (Encoding — user's example, upgraded for French):** Show a picture + empty brick slots sized to match grapheme width (wider slot for `[ch]`, `[ou]`, `[eau]`). Child taps or drags scrambled grapheme bricks left-to-right into order (plus 1–2 optional extra distractor bricks in Worlds 4–6). **Silent-letter rule:** silent final letters stay **pre-filled in a muted grey anchor brick** in Worlds 1–4, and become regular selectable bricks in Worlds 5–6 only for previously mastered words (otherwise kept muted as an anchor).
4. **`syllable-builder` (Combinatoire):** Show a picture + 2–3 word slots. Child snaps scrambled syllable bricks (`[to]`, `[ma]`, `[te]`) left-to-right.
5. **`missing-brick` (Targeted GPC):** Show a picture + a partially built word with one blank brick slot (e.g., `b [a] [?] [eau]` or `[?] [a] [t]`). Child plugs in the missing grapheme brick from **3–4 choices**. **Silent-letter rule:** silent final letters may **never** be selected as the blank slot (guessing `t` vs `s` vs `d` without sound violates the no-guessing rule).
6. **`word-match` (Multi-Check):** Match **2–3 words** to **2–3 pictures** by tapping pairs to snap brick bridges between them.
7. **`sentence-scene` (Comprehension — post-v1 content pass):** Show a short, strictly decodable sentence using World 1–6 graphemes plus curated *mots-outils* (*Le chat est sur le lit.*, *La moto va vite.*) and pick the matching scene illustration from 3 contrasting scenes.

**Gentle feedback rules (all puzzles):**
- Wrong tap/drop: brick gives a playful wobble + pops back smoothly; the minifigure tilts its head curiously. **No red buzzer, no heart loss, no penalty timer.**
- After 2 wrong attempts on the same slot/question: a gentle visual shimmer highlights the correct next slot or reduces choices subtly (keeping frustration low without giving away the answer immediately).
- Correct snap: crisp brick-click bounce, star sparkle, minifigure does a happy hop.
- Completing a puzzle: brief confetti burst, stud reward (+15–25 studs, +5 bonus for solving without hints), **golden exit pipe unlocks** and glows, and tapping the pipe (or auto-walking into it after a brief beat) launches the minifigure out!

## Core 50/50 Loop, 3D Platformer & Pipe Rooms

### Level Structure (~2.5–4 minutes per level)
Each level alternates **3 runner stretches (~20–30s each)** and **3 themed 3D Puzzle Rooms**, ending at a checkered brick flag:

```
Start → [Run 1 (20–30s)] → Entry Pipe → [Puzzle Room 1] → Exit Pipe
      → [Run 2 (20–30s)] → Entry Pipe → [Puzzle Room 2] → Exit Pipe
      → [Run 3 (20–30s)] → Entry Pipe → [Puzzle Room 3] → Exit Pipe
      → Checkered Brick Flag (Level Complete + Bonus Studs!)
```

- **Roughly 50/50 split:** ~60–90s of active jumping/running + ~60–120s of calm puzzle solving per level.
- **World Map:** Simple brick-island horizontal path map showing Worlds 1–6 (3 **strictly sequential** level nodes each), current progress, studs total, and a big button to open the **3D Minifig Studio**.

### 3D Platformer Mechanics (Three.js Side-View 2.5D)
- **Camera:** Side-view 2.5D perspective camera slightly angled down/forward for charming 3D brick depth, glossy stud highlights, and parallax brick clouds/hills in the background.
- **Controls (Touch-first):**
  - Tap anywhere on the screen to jump (short tap = low hop, brief hold = taller arc).
  - **Coyote time** (~100ms after leaving a ledge) and **jump input buffer** (~120ms before landing) so jumps always feel fair and crisp on Android.
- **Platform & obstacle variety (ramping across worlds):**
  - Standard glossy brick platforms (gaps sized generously for a 6yo's jump arc).
  - **Golden stud arcs** guiding jump trajectories naturally (visual teaching, zero text needed).
  - **Spring/trampoline bricks** (high bouncy arc into bonus upper stud lines).
  - **Moving brick platforms** (gentle vertical or horizontal slides).
  - **Crumbling bricks** (wiggle warning after landing, then fall shortly after the runner clears).
  - **Boppable brick slimes** (patrolling cute blocky slimes; landing on top squishes them for +5 studs and a bounce, side contact costs 1 heart).
- **3-Heart Arcade stakes (as chosen by user):**
  - Player starts each level with **3 hearts**.
  - Falling into a gap or hitting a slime from the side costs **1 heart**, triggers a brief invulnerability blink, and springs/places the minifigure safely onto the next/last safe platform so play resumes immediately.
  - At **0 hearts**, a friendly brick retry screen appears with a big **Rejouer** button (restarts the current level with 3 fresh hearts; studs already banked stay banked so effort is never wasted, *my call*).
  - **Puzzles never cost hearts.**

### Mario-Style Brick Pipes & Dedicated 3D Puzzle Rooms
- Each runner stretch ends on a flat brick terrace with a chunky **3D green/themed brick pipe** (glossy flared rim + subtle downward chevron/arrow indicator—no text required).
- When the minifigure reaches the pipe, it leaps up and **slides straight down into the pipe** while the camera zooms/swoops smoothly and wipes through a quick brick-iris transition into the **3D Puzzle Room**.
- The **3D Puzzle Room** is a distinct, enclosed diorama themed to the world (e.g., underground slate vault with glowing brick lanterns, wooden workshop, cloud attic, ocean glass bay, lava forge, castle library). Inside the room:
  - Entry pipe overhead (left), locked **golden exit pipe** on the right, floor of glossy brick plates.
  - The child's **live 3D customizable minifigure** stands on the room floor facing the puzzle area, idling and reacting to every interaction (hop/wave on right snap, curious head-tilt on wrong tap, celebratory jump when the puzzle clears).
  - The **DOM plastic-brick puzzle board** sits cleanly framed in the upper/center-right area of the room so it feels built into the scene while keeping crisp French typography and large touch targets (minimum ~48px+).
- Once solved, the golden exit pipe unlocks with rising sparkles; tapping it (or pressing the pulsing arrow) pops the minifigure inside and **launches them in a joyful arc** out of a matching pipe at the start of the next sunny runner stretch.

## 3D Minifig Studio (Customization)

Accessible from the World Map (and prompted naturally after earning enough studs):
- Shows a **live rotating 3D minifigure** on a brick turntable pedestal (drag horizontally to spin).
- **Stud economy:** Running studs + puzzle completion studs persist in a single wallet. Unlocks cost escalating amounts (e.g., 25–150 studs) so the child earns something new every 1–2 levels.
- **4 Customization Categories (explicitly requested):**
  1. **Hairstyle / Headgear** (e.g., classic swoop, spiky, bob, ponytail, curly afro, astronaut helmet, wizard hat, pirate hat, crown, cap)
  2. **Shirt / Torso** (color + simple painted brick patterns: stripes, star tee, hoodie, knight armor, explorer vest, superhero emblem, overalls)
  3. **Pants / Legs** (colors + shorts, jeans, boots, skirt-plate, armor greaves, striped pajama)
  4. **Accessories** (sunglasses, cape, backpack, jetpack, brick wand, wooden shield, flag, scarf, headphones)
- **Live everywhere:** Equipped loadout is constructed by a single `buildMinifig(loadout)` Three.js factory used identically by the Studio, the 2.5D runner, and the 3D Puzzle Rooms.
- One starter outfit is unlocked free at launch; players can also tweak hair/shirt/pants base colors anytime for free (*my call*, so customization feels fun even on minute 1).

## Visual Asset Strategy (Unambiguous Word Illustrations)

Because the game requires **zero sound**, pictures carry the entire meaning link in decoding/encoding puzzles. Relying on Android emoji is risky (inconsistent styles, ambiguous meanings like *lit* vs *hôtel* or *chat* vs *tigre*).

- **Strategy (v1 playable build first):** Use crisp, cohesive, toy/brick-style cartoon PNG illustrations stored locally under `public/images/words/<id>.png` for the **~45 starter words** (expanding the word bank and adding `public/images/scenes/<id>.png` for `sentence-scene` in a content-expansion pass after the core game plays great on the phone).
- **Generation workflow:** Generate batches of clean, flat-background, text-free icon illustrations offline using our image-generation tool and store them locally (zero runtime network dependency).
- **No-text rule on images:** Every generated illustration must contain **zero written text or letters** so it never gives away the spelling!
- **Prototype fallback:** During core engine/mechanics implementation, crisp inline SVG placeholder badges may stand in behind the same image manifest until final PNG illustrations drop in.

## Architecture & Module Layout

```
read_app/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts               # host: 0.0.0.0 for LAN Android access
├── public/
│   └── images/
│       ├── words/               # <wordId>.png (no text inside images)
│       └── scenes/              # <sceneId>.png (World 5–6 sentences)
├── src/
│   ├── main.ts                  # Bootstrap, orientation guard, state wiring
│   ├── styles/                  # Plastic-brick CSS tokens, touch rules, animations
│   ├── core/                    # Pure headless TS (zero DOM/Three imports, Vitest-tested)
│   │   ├── types.ts             # Word, Grapheme, Level, Loadout, SaveState
│   │   ├── curriculum.ts        # 6 worlds, grapheme unlock table, silent-letter rules
│   │   ├── wordBank.ts          # French decodable vocabulary + look-alike distractors
│   │   ├── puzzleGenerator.ts   # Generates all 7 puzzle types from world + mastery
│   │   ├── levelGenerator.ts    # Builds 3 runner stretches + 3 puzzle rooms per level
│   │   ├── physics.ts           # 2.5D jump, coyote time, buffer, collision, 3-heart rules
│   │   ├── catalog.ts           # Minifig parts catalog, prices, starter loadout
│   │   └── storage.ts           # Versioned localStorage load/save/migration
│   ├── engine/                  # Three.js WebGL layer
│   │   ├── BrickMaterials.ts    # Glossy plastic materials, stud geometry helpers
│   │   ├── MinifigBuilder.ts    # buildMinifig(loadout) + animation controller (run/jump/cheer/tilt)
│   │   ├── RunnerScene.ts       # Side-view 2.5D world, instanced bricks/studs, pipes, parallax
│   │   ├── PuzzleRoomScene.ts   # 6 themed 3D room dioramas, entry/exit pipes, live minifig
│   │   ├── StudioScene.ts       # Turntable scene for drag-to-rotate 3D customization
│   │   └── SceneManager.ts      # Single WebGLRenderer, smooth iris/pipe transitions, resize/DPR
│   └── ui/                      # Crisp DOM overlay layer
│       ├── WorldMapUI.ts        # Brick island map, level select, stud HUD
│       ├── RunnerHUD.ts         # 3 hearts, studs, stretch progress bar, pause/map button
│       ├── PuzzleOverlay.ts     # Renders all 7 brick puzzle types (tap & drag-and-drop)
│       ├── StudioUI.ts          # Category tabs, buy/equip cards, preview wiring
│       └── RotatePrompt.ts      # Friendly visual icon overlay if phone held in portrait
└── tests/                       # Vitest unit tests for src/core/*
    ├── curriculum.test.ts       # Proves every word is strictly decodable in its world
    ├── puzzleGenerator.test.ts  # Validates distractors, slot counts, grapheme grouping
    ├── physics.test.ts          # Jump arcs, coyote time, slime bop vs hurt, 3 hearts
    └── storage.test.ts          # Save/load round-trip and defaults
```

### Android & Local Network Serving
- `vite.config.ts` binds `server: { host: '0.0.0.0', port: 5173 }` and `preview: { host: '0.0.0.0', port: 4173 }` over plain **HTTP** (zero HTTPS/cert setup friction for personal LAN use).
- Because Android Chrome blocks PWA install/orientation-lock over plain HTTP LAN IPs, v1 targets a normal **HTTP Chrome tab** sized comfortably to fit *with* the address bar visible, plus an optional in-game **Fullscreen button** triggered via user gesture (`requestFullscreen()` + `screen.orientation.lock('landscape')`, which work over HTTP on Android Chrome after a tap).
- Touch ergonomics: `viewport-fit=cover`, `user-scalable=no`, `touch-action: none` on game canvas, `touch-action: manipulation` on brick buttons, `user-select: none`, minimum 48×48px tap targets on all interactive bricks and icons.

## Assumptions & Calls I Made

Please verify these while reading:
- **Native French speaker** *(confirmed by user)* — vocabulary favors universally understood concrete nouns/verbs.
- **Strictly sequential level unlocking** *(confirmed by user)* — completing Level *N* unlocks *N+1*.
- **Playable build first, expand content later** *(confirmed by user)* — v1 ships all 6 worlds with ~45 starter words and 6 puzzle types; `sentence-scene` and expanding to 90+ words follow once the game feels great on Android.
- **Studs → buy parts in the 3D Minifig Studio** (plus free starter outfit and free basic color swaps so minute 1 already lets them customize).
- **Studs stay banked on 0-heart level retry** so a failed jump run never wipes out hard-earned reading progress/coins.
- **Decodable *logatomes* (pseudowords) allowed** as look-alike distractors in `picture-to-word` (standard French CP decoding practice).
- **Silent letters** are never blanked out in `missing-brick`, and stay muted grey anchors in Worlds 1–4 `grapheme-scramble`.
- **Plain HTTP LAN tab + tap-for-fullscreen button** instead of HTTPS/`mkcert` PWA install friction.
- **Single-child local save** in `localStorage` (no multi-profile picker needed for v1).
- **No optional audio in v1** (can be added later if wanted, since the requirement is zero required sound).

## What's Left to the Builder

- Exact Three.js lighting rig, fog values, plastic roughness/metalness, and camera FOV/offset tuning.
- Exact physics constants (run speed, gravity, jump velocity, platform heights/gaps) tuned during playtest so every jump feels fair and crisp.
- Exact procedural mesh geometry for individual hairstyles, torso decals (small canvas textures), and accessories.
- Exact ~45 starter words (7–8 per world) verified by `curriculum.test.ts` (and exact expansion to 60–90 words + 6–8 sentences later).
- Exact brick color tokens, confetti particle burst shapes, and pipe transition timing (~0.6–0.9s).
- Exact mastery weighting formula for preferring recently-missed graphemes/words when generating puzzles.
- Initializing git and adding `.superpowers/` and `node_modules/` to `.gitignore`.
