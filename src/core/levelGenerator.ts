import { WORLD_THEMES } from './curriculum';
import { pickLevelPuzzleTypes } from './puzzleGenerator';
import type {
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

function buildStretch(
  world: WorldId,
  levelNumber: 1 | 2 | 3,
  stretchIndex: 0 | 1 | 2,
  rng: () => number,
): RunnerStretch {
  const platforms: StretchPlatform[] = [];
  const studs: RunnerStud[] = [];
  const slimes: RunnerSlime[] = [];

  const difficulty = world + (levelNumber - 1) * 0.35 + stretchIndex * 0.25;
  const numSegments = 6 + (world >= 3 ? 1 : 0) + (stretchIndex === 2 ? 1 : 0);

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
  });
  addStudArc(studs, `start`, cursorX + 5.5, cursorX + 9.2, cursorY + 2.2, 0.5, 3);
  cursorX += startLen;

  for (let seg = 0; seg < numSegments; seg++) {
    const gapBase = Math.min(3.4, 2.0 + difficulty * 0.16);
    const gap = Math.min(3.8, gapBase + (rng() * 0.8));

    // Gently vary elevation
    const deltaY = rng() < 0.35 ? 1.1 : rng() < 0.65 && cursorY > -0.2 ? -0.9 : 0;
    const nextY = Math.max(-0.5, Math.min(2.6, cursorY + deltaY));

    // Choose platform kind progressively by world
    let kind: StretchPlatform['kind'] = 'solid';
    if (seg > 0 && seg < numSegments - 1) {
      const roll = rng();
      if (roll < 0.16) {
        kind = 'spring';
      } else if (world >= 2 && roll < 0.34) {
        kind = 'moving-y';
      } else if (world >= 3 && roll < 0.50) {
        kind = 'crumble';
      }
    }

    const width =
      kind === 'spring'
        ? 4.0
        : kind === 'crumble'
          ? 5.2
          : Math.max(5.5, 9.2 - world * 0.42 + rng() * 2.5);

    const platX = cursorX + gap;
    platforms.push({
      id: `w${world}l${levelNumber}s${stretchIndex}-p${seg}`,
      x: platX,
      y: nextY,
      w: width,
      h: 1,
      kind,
      colorIndex: (seg + world) % 4,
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
      1.6,
      3,
    );

    if (kind === 'spring') {
      // High bonus arc after spring pad
      addStudArc(studs, `spr-${seg}`, platX + 2.2, platX + 6.2, nextY + 3.4, 1.4, 4);
    } else if (width >= 6.8 && seg >= 1 && (world >= 2 || seg % 2 === 1)) {
      // Add cute boppable brick slime on wide solid stretches
      if (kind === 'solid' && rng() < 0.55) {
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
