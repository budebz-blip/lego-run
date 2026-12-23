import { describe, expect, it } from 'vitest';
import { ALL_LEVELS, ENABLE_SCENERY_PROPS, getLevel } from '../src/core/levelGenerator';
import { MAX_SAFE_GAP } from '../src/core/physics';
import { WORLD_SCENERY_PROPS } from '../src/core/sceneryCatalog';

describe('levelGenerator', () => {
  it('generates 6 worlds × 3 levels = 18 unique levels', () => {
    expect(ALL_LEVELS.length).toBe(18);
    const ids = new Set(ALL_LEVELS.map((l) => l.id));
    expect(ids.size).toBe(18);
    expect(getLevel('w1-l1').world).toBe(1);
    expect(getLevel('w6-l3').world).toBe(6);
  });

  it('gives every level 3 stretches (pipe, pipe, flag) and 3 puzzle types', () => {
    for (const lvl of ALL_LEVELS) {
      expect(lvl.stretches.length).toBe(3);
      expect(lvl.stretches[0].endType).toBe('pipe');
      expect(lvl.stretches[1].endType).toBe('pipe');
      expect(lvl.stretches[2].endType).toBe('flag');
      expect(lvl.puzzleTypes.length).toBe(3);
      expect(lvl.puzzleTypes[0]).not.toBe(lvl.puzzleTypes[1]);
      expect(lvl.puzzleTypes[1]).not.toBe(lvl.puzzleTypes[2]);
    }
  });

  it('keeps every main-path horizontal jump gap comfortably reachable', () => {
    for (const lvl of ALL_LEVELS) {
      for (const s of lvl.stretches) {
        const mainPath = [...s.platforms]
          .filter((p) => (p.tier ?? 'main') === 'main')
          .sort((a, b) => a.x - b.x);
        for (let i = 1; i < mainPath.length; i++) {
          const prev = mainPath[i - 1];
          const curr = mainPath[i];
          const gap = curr.x - (prev.x + prev.w);
          if (gap > 0) {
            expect(
              gap,
              `Gap ${gap.toFixed(2)} in ${lvl.id} stretch ${s.index} exceeds safe max ${MAX_SAFE_GAP}`,
            ).toBeLessThanOrEqual(MAX_SAFE_GAP);
          }
        }
      }
    }
  });

  it('includes frequent optional upper-tier platforms across every level', () => {
    for (const lvl of ALL_LEVELS) {
      const upperCount = lvl.stretches.reduce(
        (sum, s) => sum + s.platforms.filter((p) => p.tier === 'upper').length,
        0,
      );
      expect(upperCount, `Level ${lvl.id} should have optional upper-tier ledges`).toBeGreaterThanOrEqual(3);
    }
  });

  it('includes Mario Run cave wall-jump shafts in some levels with no bottom spring', () => {
    const caveStretches = ALL_LEVELS.flatMap((l) =>
      l.stretches.filter((s) => (s.caveZones?.length ?? 0) > 0),
    );
    expect(caveStretches.length).toBeGreaterThan(0);
    expect(caveStretches.length).toBeLessThan(ALL_LEVELS.length * 3);

    for (const s of caveStretches) {
      const walls = s.platforms.filter((p) => p.kind === 'wall');
      expect(walls.length).toBeGreaterThanOrEqual(2);
      const caveFloor = s.platforms.find((p) => p.id.endsWith('-cave-floor'));
      expect(caveFloor?.kind).toBe('solid');
    }
  });

  it('includes dedicated 100% cave levels with branching passages and cavern ceilings', () => {
    const fullCaveLevels = ALL_LEVELS.filter((l) => l.stretches.every((s) => s.isFullCave));
    expect(fullCaveLevels.length).toBeGreaterThanOrEqual(4);
    for (const lvl of fullCaveLevels) {
      for (const s of lvl.stretches) {
        expect(s.platforms.some((p) => p.tier === 'ceiling')).toBe(true);
        expect(s.platforms.some((p) => p.tier === 'upper')).toBe(true);
        expect(s.platforms.some((p) => p.kind === 'wall')).toBe(true);
      }
    }
  });

  it('places rare blue coins (worth 10) with no overlapping coin clumps and includes small, big, and flying enemies', () => {
    let sawSmall = false;
    let sawBig = false;
    let sawFlying = false;
    for (const lvl of ALL_LEVELS) {
      for (const s of lvl.stretches) {
        const blues = s.studs.filter((st) => st.kind === 'blue');
        expect(blues.length, `${lvl.id} stretch ${s.index} should have at least 1 blue coin`).toBeGreaterThanOrEqual(1);
        for (const b of blues) expect(b.value).toBe(10);

        for (let i = 0; i < s.studs.length; i++) {
          for (let j = i + 1; j < s.studs.length; j++) {
            const dx = s.studs[i].x - s.studs[j].x;
            const dy = s.studs[i].y - s.studs[j].y;
            expect(dx * dx + dy * dy).toBeGreaterThanOrEqual(0.71 * 0.71);
          }
        }

        for (const sl of s.slimes) {
          if ((sl.kind ?? 'small') === 'small') sawSmall = true;
          if (sl.kind === 'big') sawBig = true;
          if (sl.kind === 'flying') sawFlying = true;
        }
      }
    }
    expect(sawSmall).toBe(true);
    expect(sawBig).toBe(true);
    expect(sawFlying).toBe(true);
  });

  it('spawns power-ups clear of coins and defines 5 novel interactive scenery props per world', () => {
    const propsPerWorld = new Map<number, Set<string>>();
    for (const lvl of ALL_LEVELS) {
      if (!propsPerWorld.has(lvl.world)) propsPerWorld.set(lvl.world, new Set());
      for (const s of lvl.stretches) {
        // Power-ups must never conflict/overlap with coins
        for (const pu of s.powerUps ?? []) {
          for (const st of s.studs) {
            const d = Math.hypot(pu.x - st.x, pu.y - st.y);
            expect(
              d,
              `Power-up ${pu.id} too close (${d.toFixed(2)}) to coin ${st.id} in ${lvl.id} stretch ${s.index}`,
            ).toBeGreaterThanOrEqual(1.5);
          }
        }
        if (ENABLE_SCENERY_PROPS) {
          expect((s.sceneryProps?.length ?? 0), `${lvl.id} s${s.index} should have interactive props`).toBeGreaterThanOrEqual(2);
          for (const prop of s.sceneryProps ?? []) {
            propsPerWorld.get(lvl.world)!.add(prop.typeId);
          }
        } else {
          expect(s.sceneryProps?.length ?? 0).toBe(0);
        }
      }
    }
    for (let w = 1 as 1 | 2 | 3 | 4 | 5 | 6; w <= 6; w = (w + 1) as 1 | 2 | 3 | 4 | 5 | 6) {
      expect(WORLD_SCENERY_PROPS[w].length, `World ${w} catalog should define 5 interactive props`).toBeGreaterThanOrEqual(5);
      if (ENABLE_SCENERY_PROPS) {
        expect(propsPerWorld.get(w)?.size, `World ${w} should feature all 5 novel interactive props`).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('starts World 1 on pure grass, mixes obsidian & blue caves, includes water levels, and spawns 3 unique hazards per world', () => {
    const w1l1 = getLevel('w1-l1');
    for (const s of w1l1.stretches) {
      expect(s.isFullCave).toBeFalsy();
      expect(s.caveZones?.length ?? 0).toBe(0);
    }

    const caveStyles = new Set<string>();
    let waterStretches = 0;
    let lavaStretches = 0;
    const hazardsPerWorld = new Map<number, Set<string>>();

    for (const lvl of ALL_LEVELS) {
      if (!hazardsPerWorld.has(lvl.world)) hazardsPerWorld.set(lvl.world, new Set());
      for (const s of lvl.stretches) {
        if (s.isFullCave && s.caveStyle) caveStyles.add(s.caveStyle);
        if (s.liquid === 'water') waterStretches++;
        if (s.liquid === 'lava') lavaStretches++;
        for (const h of s.hazards ?? []) {
          hazardsPerWorld.get(lvl.world)!.add(h.kind);
        }
      }
    }

    expect(caveStyles.has('blue')).toBe(true);
    expect(caveStyles.has('obsidian')).toBe(true);
    expect(waterStretches).toBeGreaterThanOrEqual(9);
    expect(lavaStretches).toBeGreaterThanOrEqual(9);

    for (let w = 1; w <= 6; w++) {
      expect(
        hazardsPerWorld.get(w)?.size,
        `World ${w} should spawn 3 unique avoidable hazard types`,
      ).toBeGreaterThanOrEqual(3);
    }
  });
});
