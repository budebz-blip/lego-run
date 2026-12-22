import { WORLD_THEMES } from './curriculum';
import { pickLevelPuzzleTypes } from './puzzleGenerator';
import type {
  CaveZone,
  LevelSpec,
  RunnerSlime,
  RunnerStretch,
  RunnerStud,
  StretchPlatform,
  WorldId,
} from './types';

function seededRng(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addStudArc(
  studs: RunnerStud[],
  prefix: string,
  startX: number,
  endX: number,
  baseY: number,
  peakHeight: number,
  count: number,
): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = startX + (endX - startX) * t;
    const arc = Math.sin(t * Math.PI) * peakHeight;
    studs.push({
      id: `${prefix}-s-${i}`,
      x,
      y: baseY + arc,
      value: 1,
    });
  }
}

function addStudGrid(
  studs: RunnerStud[],
  prefix: string,
  startX: number,
  startY: number,
  cols: number,
  rows: number,
  spacingX = 1.0,
  spacingY = 0.95,
): void {
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      studs.push({
        id: `${prefix}-g-${n++}`,
        x: startX + c * spacingX,
        y: startY + r * spacingY,
        value: 1,
      });
    }
  }
}

/**
 * Adds a Mario Run-style vertical cave wall-jump shaft with NO spring at the bottom.
 * Player walks under the left wall doorway, slides down slowly on contact, and taps
 * to wall-kick left/right up the chimney onto the reward terrace above.
 */
function addCaveShaft(
  idPrefix: string,
  startX: number,
  baseY: number,
  platforms: StretchPlatform[],
  studs: RunnerStud[],
  caveZones: CaveZone[],
): { exitX: number; exitY: number } {
  const floorTop = baseY + 1;
  const shaftInnerW = 3.8;
  const wallThickness = 1.6;
  const doorHeight = 2.5;
  const rightWallH = 7.6;
  const leftWallH = 7.4; // Top reaches floorTop + 9.9, preventing accidental left-side exit

  const floorX = startX;
  const floorW = 10.6;
  const leftWallX = floorX + 2.2;
  const rightWallX = leftWallX + wallThickness + shaftInnerW; // floorX + 7.6

  // Solid cave floor (safe retry surface — no spring!)
  platforms.push({
    id: `${idPrefix}-cave-floor`,
    x: floorX,
    y: baseY,
    w: floorW,
    h: 1,
    kind: 'solid',
    colorIndex: 2,
    tier: 'main',
  });

  // Left chimney wall (starts above doorway so player runs straight in)
  platforms.push({
    id: `${idPrefix}-cave-left`,
    x: leftWallX,
    y: floorTop + doorHeight,
    w: wallThickness,
    h: leftWallH,
    kind: 'wall',
    colorIndex: 3,
    tier: 'wall',
  });

  // Right chimney wall (solid from floor all the way up to exit terrace)
  platforms.push({
    id: `${idPrefix}-cave-right`,
    x: rightWallX,
    y: floorTop,
    w: wallThickness,
    h: rightWallH,
    kind: 'wall',
    colorIndex: 3,
    tier: 'wall',
  });

  // Exit terrace running right off the top of the right wall
  const terraceY = floorTop + rightWallH - 1;
  const terraceX = rightWallX + wallThickness;
  const terraceW = 7.6;
  platforms.push({
    id: `${idPrefix}-cave-exit`,
    x: terraceX,
    y: terraceY,
    w: terraceW,
    h: 1,
    kind: 'solid',
    colorIndex: 1,
    tier: 'main',
  });

  // Dark cave backdrop zone behind the vertical shaft
  caveZones.push({
    id: `${idPrefix}-cave-zone`,
    x: leftWallX - 0.6,
    y: floorTop - 0.4,
    w: rightWallX + wallThickness - leftWallX + 1.4,
    h: rightWallH + 2.6,
  });

  // Zig-zag coin trail inside the shaft guiding wall-kicks up to the top
  const innerLeft = leftWallX + wallThickness + 0.55;
  const innerRight = rightWallX - 0.55;
  studs.push(
    { id: `${idPrefix}-cs-0`, x: floorX + 1.6, y: floorTop + 1.1, value: 1 },
    { id: `${idPrefix}-cs-1`, x: innerRight, y: floorTop + 1.4, value: 1 },
    { id: `${idPrefix}-cs-2`, x: innerLeft, y: floorTop + 3.2, value: 1 },
    { id: `${idPrefix}-cs-3`, x: innerRight, y: floorTop + 5.1, value: 1 },
    { id: `${idPrefix}-cs-4`, x: innerLeft, y: floorTop + 7.1, value: 1 },
    { id: `${idPrefix}-cs-5`, x: (innerLeft + innerRight) * 0.5, y: floorTop + 8.6, value: 1 },
  );

  // Reward coin grid on the upper exit terrace (Mario Run style!)
  addStudGrid(studs, `${idPrefix}-cave-reward`, terraceX + 1.4, terraceY + 1.75, 4, 2, 1.05, 0.95);

  return {
    exitX: terraceX + terraceW,
    exitY: terraceY,
  };
}

function buildStretch(
  world: WorldId,
  levelNumber: 1 | 2 | 3,
  stretchIndex: 0 | 1 | 2,
  rng: () => number,
): RunnerStretch {
  const platforms: StretchPlatform[] = [];
  const studs: RunnerStud[] = [];
  const slimes: RunnerSlime[] = [];
  const caveZones: CaveZone[] = [];

  const difficulty = world + (levelNumber - 1) * 0.35 + stretchIndex * 0.25;
  const hasCaveShaft =
    (world === 1 && levelNumber === 1 && stretchIndex === 1) ||
    (stretchIndex === 1 && (world + levelNumber) % 2 === 1) ||
    (stretchIndex === 2 && world >= 4 && levelNumber === 3);

  const numSegments = hasCaveShaft
    ? 5 + (world >= 3 ? 1 : 0)
    : 6 + (world >= 3 ? 1 : 0) + (stretchIndex === 2 ? 1 : 0);
  const caveInsertSeg = Math.max(1, Math.floor(numSegments / 2));

  let cursorX = -3;
  let cursorY = 0;

  // Starting safe terrace
  const startLen = 11;
  platforms.push({
    id: `w${world}l${levelNumber}s${stretchIndex}-start`,
    x: cursorX,
    y: cursorY,
    w: startLen,
    h: 1,
    kind: 'solid',
    colorIndex: 0,
    tier: 'main',
  });
  addStudArc(studs, 'start', cursorX + 5.5, cursorX + 9.2, cursorY + 2.2, 0.5, 3);
  cursorX += startLen;

  for (let seg = 0; seg < numSegments; seg++) {
    // Insert a Mario Run vertical cave wall-jump shaft in selected stretches!
    if (hasCaveShaft && seg === caveInsertSeg) {
      const gapBefore = 2.2;
      const shaftStart = cursorX + gapBefore;
      addStudArc(studs, `cave-in-${seg}`, cursorX + 0.3, shaftStart + 0.5, cursorY + 1.9, 1.3, 3);
      const { exitX, exitY } = addCaveShaft(
        `w${world}l${levelNumber}s${stretchIndex}-seg${seg}`,
        shaftStart,
        cursorY,
        platforms,
        studs,
        caveZones,
      );
      cursorX = exitX;
      // Step comfortably back down over the following platforms while preserving height variation
      cursorY = Math.min(2.6, Math.max(0.8, exitY - 4.2));
      continue;
    }

    const gapBase = Math.min(3.3, 1.9 + difficulty * 0.14);
    const gap = Math.min(3.7, gapBase + rng() * 0.75);

    // Deliberate stepped elevation so terrain feels lively and non-linear
    const rollY = rng();
    const deltaY =
      rollY < 0.34 ? 1.3 : rollY < 0.64 && cursorY > -0.1 ? -1.1 : rollY < 0.8 ? 0.6 : 0;
    const nextY = Math.max(-0.5, Math.min(2.8, cursorY + deltaY));

    // Choose platform kind progressively by world
    let kind: StretchPlatform['kind'] = 'solid';
    if (seg > 0 && seg < numSegments - 1) {
      const roll = rng();
      if (roll < 0.16) {
        kind = 'spring';
      } else if (world >= 2 && roll < 0.32) {
        kind = 'moving-y';
      } else if (world >= 3 && roll < 0.46) {
        kind = 'crumble';
      }
    }

    const width =
      kind === 'spring'
        ? 4.0
        : kind === 'crumble'
          ? 5.2
          : Math.max(6.2, 9.6 - world * 0.36 + rng() * 2.6);

    const platX = cursorX + gap;
    platforms.push({
      id: `w${world}l${levelNumber}s${stretchIndex}-p${seg}`,
      x: platX,
      y: nextY,
      w: width,
      h: 1,
      kind,
      colorIndex: (seg + world) % 4,
      tier: 'main',
      moveRange: kind === 'moving-y' ? 0.9 : undefined,
      moveSpeed: kind === 'moving-y' ? 1.4 : undefined,
      movePhase: rng() * Math.PI * 2,
      crumbleDelay: 0.48,
    });

    // Stud arc over the gap to naturally guide jump timing
    addStudArc(
      studs,
      `gap-${seg}`,
      cursorX + 0.3,
      platX + 0.5,
      Math.max(cursorY, nextY) + 1.9,
      1.5,
      3,
    );

    if (kind === 'spring') {
      // High bonus sky-bridge upper tier reachable via the spring pad!
      const bridgeW = 7.4;
      const bridgeX = platX + 3.2;
      const bridgeY = nextY + 3.1;
      platforms.push({
        id: `w${world}l${levelNumber}s${stretchIndex}-sky${seg}`,
        x: bridgeX,
        y: bridgeY,
        w: bridgeW,
        h: 0.9,
        kind: 'solid',
        colorIndex: (seg + 2) % 4,
        tier: 'upper',
      });
      addStudArc(studs, `spr-${seg}`, platX + 1.8, bridgeX + 1.2, nextY + 2.8, 1.5, 4);
      addStudArc(studs, `sky-top-${seg}`, bridgeX + 1.2, bridgeX + bridgeW - 1.2, bridgeY + 1.75, 0.35, 4);
    } else if (kind === 'solid' && width >= 6.4) {
      // Frequent optional multi-tier upper ledges! (~65% chance, always on first segment for immediate discovery)
      const addUpperTier = seg === 0 || rng() < 0.65;
      if (addUpperTier) {
        const upperW = Math.min(width - 1.4, Math.max(4.4, width * 0.64));
        const upperX = platX + (width - upperW) * 0.5;
        const upperY = nextY + 2.75;
        platforms.push({
          id: `w${world}l${levelNumber}s${stretchIndex}-up${seg}`,
          x: upperX,
          y: upperY,
          w: upperW,
          h: 0.9,
          kind: 'solid',
          colorIndex: (seg + world + 1) % 4,
          tier: 'upper',
        });

        // Coin arc curving onto the upper ledge
        addStudArc(studs, `up-arc-${seg}`, platX + 0.8, upperX + 1.0, nextY + 2.1, 1.9, 3);
        if (rng() < 0.45 && upperW >= 5.0) {
          addStudGrid(studs, `up-grid-${seg}`, upperX + 1.0, upperY + 1.65, 3, 2, 1.0, 0.9);
        } else {
          addStudArc(studs, `up-top-${seg}`, upperX + 0.9, upperX + upperW - 0.9, upperY + 1.8, 0.4, 3);
        }

        // Optional patrolling brick slime on the lower safe lane for risk/reward!
        if (width >= 7.0 && seg >= 1 && (world >= 2 || seg % 2 === 1) && rng() < 0.6) {
          slimes.push({
            id: `w${world}l${levelNumber}s${stretchIndex}-sl${seg}`,
            x: platX + width * 0.62,
            y: nextY + 1,
            minX: platX + 1.6,
            maxX: platX + width - 1.2,
            speed: 1.0 + world * 0.15,
            dir: -1,
          });
        }
      } else {
        if (width >= 6.8 && seg >= 1 && (world >= 2 || seg % 2 === 1) && rng() < 0.55) {
          slimes.push({
            id: `w${world}l${levelNumber}s${stretchIndex}-sl${seg}`,
            x: platX + width * 0.62,
            y: nextY + 1,
            minX: platX + 1.6,
            maxX: platX + width - 1.2,
            speed: 1.0 + world * 0.15,
            dir: -1,
          });
        }
        addStudArc(studs, `top-${seg}`, platX + 1.4, platX + width - 1.4, nextY + 2.4, 0.3, 3);
      }
    }

    cursorX = platX + width;
    cursorY = nextY;
  }

  // Final terrace with Mario-style brick entry pipe (stretches 0, 1) or checkered flag (stretch 2)
  const finalGap = 2.6;
  const endPlatX = cursorX + finalGap;
  const endPlatY = Math.max(0, Math.min(1.5, cursorY));
  const endPlatW = 10;
  platforms.push({
    id: `w${world}l${levelNumber}s${stretchIndex}-end`,
    x: endPlatX,
    y: endPlatY,
    w: endPlatW,
    h: 1,
    kind: 'pipe-base',
    colorIndex: 1,
    tier: 'main',
  });
  addStudArc(studs, 'end', cursorX + 0.3, endPlatX + 0.6, Math.max(cursorY, endPlatY) + 1.9, 1.3, 3);

  return {
    index: stretchIndex,
    world,
    spawnX: 0,
    spawnY: 1,
    platforms,
    studs,
    slimes,
    caveZones: caveZones.length > 0 ? caveZones : undefined,
    endType: stretchIndex === 2 ? 'flag' : 'pipe',
    endX: endPlatX + 5.8,
    endY: endPlatY + 1,
    hasIntroPipe: stretchIndex > 0,
  };
}

function buildAllLevels(): LevelSpec[] {
  const levels: LevelSpec[] = [];
  for (let w = 1 as WorldId; w <= 6; w = (w + 1) as WorldId) {
    for (let l = 1 as 1 | 2 | 3; l <= 3; l = (l + 1) as 1 | 2 | 3) {
      const rng = seededRng(w * 1000 + l * 97 + 13);
      const id = `w${w}-l${l}`;
      levels.push({
        id,
        world: w,
        levelNumber: l,
        title: `${WORLD_THEMES[w].name} · ${l}`,
        stretches: [
          buildStretch(w, l, 0, rng),
          buildStretch(w, l, 1, rng),
          buildStretch(w, l, 2, rng),
        ],
        puzzleTypes: pickLevelPuzzleTypes(w, l, rng),
        completionBonus: 20 + w * 5 + l * 5,
      });
    }
  }
  return levels;
}

export const ALL_LEVELS: LevelSpec[] = buildAllLevels();

export function getLevel(levelId: string): LevelSpec {
  const found = ALL_LEVELS.find((l) => l.id === levelId);
  return found ?? ALL_LEVELS[0];
}

export function getNextLevelId(levelId: string): string | null {
  const idx = ALL_LEVELS.findIndex((l) => l.id === levelId);
  if (idx < 0 || idx >= ALL_LEVELS.length - 1) return null;
  return ALL_LEVELS[idx + 1].id;
}
