import { describe, expect, it } from 'vitest';
import { createRunnerState, PHYSICS_CONSTANTS, stepRunner } from '../src/core/physics';
import type { RunnerStretch } from '../src/core/types';

function makeStretch(overrides: Partial<RunnerStretch> = {}): RunnerStretch {
  return {
    index: 0,
    world: 1,
    spawnX: 0,
    spawnY: 1,
    platforms: [
      { id: 'p0', x: -2, y: 0, w: 30, h: 1, kind: 'solid', colorIndex: 0 },
    ],
    studs: [],
    slimes: [],
    endType: 'pipe',
    endX: 25,
    endY: 1,
    hasIntroPipe: false,
    ...overrides,
  };
}

describe('physics', () => {
  it('auto-runs forward deterministically', () => {
    const stretch = makeStretch();
    const state = createRunnerState(stretch);
    const startX = state.x;
    for (let i = 0; i < 60; i++) {
      stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    }
    expect(state.x).toBeGreaterThan(startX + PHYSICS_CONSTANTS.runSpeed * 0.85);
  });

  it('supports variable jump height and coyote time', () => {
    const stretch = makeStretch({
      platforms: [
        { id: 'p0', x: -2, y: 0, w: 6, h: 1, kind: 'solid', colorIndex: 0 },
        { id: 'p1', x: 7, y: 0, w: 12, h: 1, kind: 'solid', colorIndex: 0 },
      ],
    });
    const high = createRunnerState(stretch);
    const low = createRunnerState(stretch);

    stepRunner(high, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: true });
    stepRunner(low, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: true });
    for (let i = 0; i < 20; i++) {
      stepRunner(high, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: false });
      stepRunner(low, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    }
    expect(high.y).toBeGreaterThan(low.y + 0.5);

    // Coyote time: walk just off the ledge and jump within 0.09s
    const cState = createRunnerState(stretch);
    cState.x = 4.2;
    cState.y = 1;
    cState.grounded = false;
    cState.coyoteTimer = 0.08;
    const evs = stepRunner(cState, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: true });
    expect(evs.some((e) => e.type === 'jump')).toBe(true);
    expect(cState.vy).toBeGreaterThan(0);

    // Expired coyote time rejects mid-air jump
    const expired = createRunnerState(stretch);
    expired.x = 4.2;
    expired.y = 1;
    expired.grounded = false;
    expired.coyoteTimer = 0;
    const evs2 = stepRunner(expired, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: true });
    expect(evs2.some((e) => e.type === 'jump')).toBe(false);
  });

  it('triggers spring bounce on spring platforms', () => {
    const stretch = makeStretch({
      platforms: [
        { id: 'sp', x: -2, y: 0, w: 12, h: 1, kind: 'spring', colorIndex: 3 },
      ],
    });
    const state = createRunnerState(stretch);
    const evs = stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    expect(evs.some((e) => e.type === 'spring')).toBe(true);
    expect(state.vy).toBeGreaterThan(PHYSICS_CONSTANTS.jumpVelocity);
  });

  it('vaults over small enemies, takes damage from big/flying sides, and stomps from above', () => {
    // Small enemy: top stomp = +5, side run = somersault vault (no hurt!)
    const smallStretch = makeStretch({
      slimes: [{ id: 's1', x: 1, y: 1, minX: 0, maxX: 5, speed: 0, dir: 1, kind: 'small' }],
    });
    const bopState = createRunnerState(smallStretch);
    bopState.x = 1;
    bopState.y = 1.65;
    bopState.vy = -5;
    bopState.grounded = false;
    const bopEvs = stepRunner(bopState, smallStretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    expect(bopEvs.some((e) => e.type === 'slime-bop')).toBe(true);
    expect(bopState.hearts).toBe(5);
    expect(bopState.runStuds).toBe(5);

    const vaultState = createRunnerState(smallStretch);
    vaultState.x = 0.7;
    vaultState.y = 1;
    vaultState.vy = 0;
    vaultState.grounded = true;
    const vaultEvs = stepRunner(vaultState, smallStretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    expect(vaultEvs.some((e) => e.type === 'vault')).toBe(true);
    expect(vaultState.hearts).toBe(5);
    expect(vaultState.vaultTimer).toBeGreaterThan(0);

    // Big enemy: side hit hurts (-1 heart)
    const bigStretch = makeStretch({
      slimes: [{ id: 'b1', x: 1, y: 1, minX: 0, maxX: 5, speed: 0, dir: 1, kind: 'big' }],
    });
    const hitState = createRunnerState(bigStretch);
    hitState.x = 0.6;
    hitState.y = 1;
    hitState.vy = 0;
    hitState.grounded = true;
    const hitEvs = stepRunner(hitState, bigStretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    expect(hitEvs.some((e) => e.type === 'hurt')).toBe(true);
    expect(hitState.hearts).toBe(4);
    expect(hitState.invulnTimer).toBeGreaterThan(0);

    // Flying enemy: stomp from above bounces cleanly (+5)
    const flyStretch = makeStretch({
      slimes: [{ id: 'f1', x: 1, y: 3, minX: 0, maxX: 5, speed: 0, dir: 1, kind: 'flying', bobRange: 0 }],
    });
    const flyStomp = createRunnerState(flyStretch);
    flyStomp.x = 1;
    flyStomp.y = 3.6;
    flyStomp.vy = -5;
    flyStomp.grounded = false;
    const flyEvs = stepRunner(flyStomp, flyStretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    expect(flyEvs.some((e) => e.type === 'slime-bop')).toBe(true);
    expect(flyStomp.hearts).toBe(5);
  });

  it('handles 3-heart arcade gap falls and preserves collected run studs', () => {
    const stretch = makeStretch({
      platforms: [{ id: 'p0', x: -2, y: 0, w: 4, h: 1, kind: 'solid', colorIndex: 0 }],
    });
    const state = createRunnerState(stretch, 1);
    state.runStuds = 12;
    state.y = -8;
    const evs = stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    expect(evs.some((e) => e.type === 'hurt')).toBe(true);
    expect(evs.some((e) => e.type === 'game-over')).toBe(true);
    expect(state.hearts).toBe(0);
    expect(state.gameOver).toBe(true);
    expect(state.runStuds).toBe(12);
  });

  it('emits enter-pipe at pipe stretch end and level-finish at flag end', () => {
    const pipeStretch = makeStretch({ endType: 'pipe', endX: 2 });
    const pState = createRunnerState(pipeStretch);
    pState.x = 1.9;
    const evs = stepRunner(pState, pipeStretch, 1 / 30, { jumpHeld: false, jumpJustPressed: false });
    expect(evs.some((e) => e.type === 'enter-pipe')).toBe(true);

    const flagStretch = makeStretch({ endType: 'flag', endX: 2 });
    const fState = createRunnerState(flagStretch);
    fState.x = 1.9;
    const evs2 = stepRunner(fState, flagStretch, 1 / 30, { jumpHeld: false, jumpJustPressed: false });
    expect(evs2.some((e) => e.type === 'level-finish')).toBe(true);
  });

  it('keeps respawn safe point well back from the right-edge gap and freezes for 3s countdown', () => {
    const stretch = makeStretch({
      platforms: [{ id: 'p0', x: 0, y: 0, w: 7, h: 1, kind: 'solid', colorIndex: 0 }],
    });
    const state = createRunnerState(stretch, 3);
    // Player runs right near the right edge of platform [0..7]
    state.x = 6.7;
    state.y = 1;
    state.vy = 0;
    stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    // Must leave generous runway before x=7 edge!
    expect(7 - state.lastSafeX).toBeGreaterThanOrEqual(PHYSICS_CONSTANTS.minRespawnRunway - 0.1);

    // Fall into gap → lose 1 heart, respawn on platform with 3s freeze countdown
    state.y = -8;
    const evs = stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    expect(evs.some((e) => e.type === 'respawn')).toBe(true);
    expect(state.hearts).toBe(2);
    expect(state.respawnFreezeTimer).toBe(PHYSICS_CONSTANTS.respawnCountdownDuration);
    expect(state.y).toBe(1);
    const frozenX = state.x;

    // Player must stay frozen in place for ~2 seconds
    for (let i = 0; i < 60; i++) {
      stepRunner(state, stretch, 1 / 30, { jumpHeld: true, jumpJustPressed: true });
    }
    expect(state.x).toBe(frozenX);
    expect(state.respawnFreezeTimer).toBeGreaterThan(0);

    // After full 3 seconds, auto-run resumes
    for (let i = 0; i < 40; i++) {
      stepRunner(state, stretch, 1 / 30, { jumpHeld: false, jumpJustPressed: false });
    }
    expect(state.respawnFreezeTimer).toBe(0);
    expect(state.x).toBeGreaterThan(frozenX);
  });

  it('slides slowly down a cave wall and wall-kicks upwards across the shaft without a bottom spring', () => {
    const stretch = makeStretch({
      platforms: [
        { id: 'floor', x: 0, y: 0, w: 10.6, h: 1, kind: 'solid', colorIndex: 0, tier: 'main' },
        { id: 'left-wall', x: 2.2, y: 3.5, w: 1.6, h: 7.4, kind: 'wall', colorIndex: 3, tier: 'wall' },
        { id: 'right-wall', x: 7.6, y: 1, w: 1.6, h: 7.6, kind: 'wall', colorIndex: 3, tier: 'wall' },
        { id: 'exit', x: 9.2, y: 7.6, w: 7.6, h: 1, kind: 'solid', colorIndex: 1, tier: 'main' },
      ],
    });
    const state = createRunnerState(stretch, 3);

    // Run right into the right wall on the cave floor (no spring!)
    for (let i = 0; i < 120; i++) {
      stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    }
    expect(state.wallSlideDir).toBe(1);
    expect(state.grounded).toBe(true);

    // Kick up off the wall, then stop tapping briefly to verify slow wall-slide speed
    const kickEvents = stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: true });
    expect(kickEvents.some((e) => e.type === 'wall-jump')).toBe(true);
    expect(state.facing).toBe(-1);

    let sawWallSlide = false;
    for (let i = 0; i < 90; i++) {
      stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
      if (state.wallSlideDir === -1 && !state.grounded) {
        sawWallSlide = true;
        expect(state.vy).toBeGreaterThanOrEqual(PHYSICS_CONSTANTS.wallSlideMaxFallSpeed - 0.01);
      }
    }
    expect(sawWallSlide).toBe(true);

    // Now tap whenever touching a wall to climb cleanly out onto the top exit terrace!
    const state2 = createRunnerState(stretch, 3);
    let wallJumps = 0;
    let reachedTop = false;
    for (let i = 0; i < 600; i++) {
      const shouldKick = state2.wallSlideDir !== 0;
      const evs = stepRunner(state2, stretch, 1 / 60, {
        jumpHeld: false,
        jumpJustPressed: shouldKick,
      });
      if (evs.some((e) => e.type === 'wall-jump')) wallJumps++;
      if (state2.x >= 9.2 && state2.y >= 8.5) {
        reachedTop = true;
        break;
      }
    }
    expect(wallJumps).toBeGreaterThanOrEqual(3);
    expect(reachedTop).toBe(true);
    expect(state2.facing).toBe(1);
  });

  it('supports a single mid-air double jump and resets on landing', () => {
    const stretch = makeStretch({
      platforms: [{ id: 'ground', x: 0, y: 0, w: 40, h: 1, kind: 'solid', colorIndex: 0 }],
    });
    const state = createRunnerState(stretch, 3);
    expect(state.airJumpsLeft).toBe(1);

    // 1) Normal ground jump keeps air jump ready
    const e1 = stepRunner(state, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: true });
    expect(e1.some((e) => e.type === 'jump')).toBe(true);
    expect(state.airJumpsLeft).toBe(1);

    // Advance a few frames mid-air
    for (let i = 0; i < 10; i++) {
      stepRunner(state, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: false });
    }
    expect(state.grounded).toBe(false);

    // 2) Second tap mid-air triggers double jump and consumes airJumpsLeft
    const e2 = stepRunner(state, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: true });
    expect(e2.some((e) => e.type === 'double-jump')).toBe(true);
    expect(state.airJumpsLeft).toBe(0);
    expect(state.vy).toBeCloseTo(
      PHYSICS_CONSTANTS.doubleJumpVelocity + PHYSICS_CONSTANTS.gravity * (1 / 60),
      2,
    );

    // 3) Third tap mid-air does NOT trigger another jump
    const e3 = stepRunner(state, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: true });
    expect(e3.some((e) => e.type === 'double-jump' || e.type === 'jump')).toBe(false);

    // 4) Landing restores airJumpsLeft
    for (let i = 0; i < 120; i++) {
      stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
      if (state.grounded) break;
    }
    expect(state.grounded).toBe(true);
    expect(state.airJumpsLeft).toBe(1);
  });

  it('triggers lava hurt with splash coordinates when falling into lava below blocks in World 5', () => {
    const stretch = makeStretch({
      world: 5,
      platforms: [{ id: 'p0', x: 0, y: 0, w: 6, h: 1, kind: 'solid', colorIndex: 0 }],
    });
    const state = createRunnerState(stretch, 3);
    state.x = 8.2;
    state.y = PHYSICS_CONSTANTS.lavaSurfaceY - 0.5;
    state.vy = -4;
    const evs = stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    const hurt = evs.find((e) => e.type === 'hurt');
    expect(hurt).toBeDefined();
    expect(hurt?.type === 'hurt' && hurt.reason).toBe('lava');
    expect(hurt?.type === 'hurt' && hurt.y).toBe(PHYSICS_CONSTANTS.lavaSurfaceY);
    expect(state.hearts).toBe(2);
  });

  it('slows down backward wall-kick movement and smoothly returns to walking forward', () => {
    const stretch = makeStretch({
      platforms: [
        { id: 'floor', x: -30, y: 0, w: 60, h: 1, kind: 'solid', colorIndex: 0, tier: 'main' },
        { id: 'right-wall', x: 8, y: 1, w: 1.6, h: 7, kind: 'wall', colorIndex: 3, tier: 'wall' },
      ],
    });
    const state = createRunnerState(stretch, 3);

    // Run into the right wall, then kick backward into open space (no left wall!)
    for (let i = 0; i < 120; i++) {
      stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    }
    expect(state.wallSlideDir).toBe(1);

    const kickEvs = stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: true });
    expect(kickEvs.some((e) => e.type === 'wall-jump')).toBe(true);
    expect(state.facing).toBe(-1);
    expect(state.vx).toBeLessThan(0);

    // Simulate ~2.2 seconds without further input: character should decelerate, flip forward, and reach positive vx
    let sawBackward = false;
    let turnedForward = false;
    for (let i = 0; i < 140; i++) {
      stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
      if (state.vx < 0) sawBackward = true;
      if (sawBackward && state.facing === 1 && state.vx > 0) {
        turnedForward = true;
        break;
      }
    }
    expect(sawBackward).toBe(true);
    expect(turnedForward).toBe(true);
    expect(state.facing).toBe(1);
    expect(state.vx).toBeGreaterThan(0);
  });

  it('does not apply forward recovery while sliding down a left wall', () => {
    const stretch = makeStretch({
      platforms: [
        { id: 'floor', x: 0, y: 0, w: 20, h: 1, kind: 'solid', colorIndex: 0, tier: 'main' },
        { id: 'left-wall', x: 1, y: 1, w: 1.6, h: 12, kind: 'wall', colorIndex: 3, tier: 'wall' },
      ],
    });
    const state = createRunnerState(stretch, 3);
    // Position player airborne, moving left into the right face of left-wall (x = 2.6)
    state.x = 3.1;
    state.y = 10;
    state.vx = -7.0;
    state.vy = 0;
    state.facing = -1;
    state.grounded = false;

    let clungFrames = 0;
    for (let i = 0; i < 60; i++) {
      stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
      if (state.wallSlideDir === -1) {
        clungFrames++;
        expect(state.vx).toBe(0);
        expect(state.facing).toBe(-1);
      }
    }
    expect(clungFrames).toBeGreaterThanOrEqual(45);
  });

  it('supports jumping on bouncy/perch props and smashing/boosting scenery props', () => {
    const stretch = makeStretch({
      platforms: [{ id: 'floor', x: 0, y: 0, w: 40, h: 1, kind: 'solid', colorIndex: 0 }],
      sceneryProps: [
        {
          id: 'mush',
          typeId: 'w1-mushroom',
          interaction: 'bouncy',
          x: 6,
          y: 1,
          w: 2.1,
          h: 2.1,
          hitW: 1.8,
          hitH: 1.5,
          accentColor: '#ef4444',
          bonusValue: 2,
        },
        {
          id: 'crate',
          typeId: 'w1-crate',
          interaction: 'smash',
          x: 12,
          y: 1,
          w: 1.5,
          h: 1.5,
          hitW: 1.3,
          hitH: 1.3,
          accentColor: '#f59e0b',
          bonusValue: 3,
        },
      ],
    });
    const state = createRunnerState(stretch, 3);
    // Drop onto bouncy mushroom top (y = 2.5)
    state.x = 6;
    state.y = 2.6;
    state.vy = -4;
    state.grounded = false;
    const evsBounce = stepRunner(state, stretch, 1 / 30, { jumpHeld: false, jumpJustPressed: false });
    expect(evsBounce.some((e) => e.type === 'prop-interact' && e.interaction === 'bouncy')).toBe(true);
    expect(state.vy).toBeGreaterThan(12);
    expect(state.runStuds).toBe(2);

    // Run into smashable crate at x = 12
    state.x = 11.4;
    state.y = 1;
    state.vy = 0;
    state.grounded = true;
    const evsSmash = stepRunner(state, stretch, 1 / 20, { jumpHeld: false, jumpJustPressed: false });
    expect(evsSmash.some((e) => e.type === 'prop-interact' && e.interaction === 'smash')).toBe(true);
    expect(state.triggeredPropIds.has('crate')).toBe(true);
    expect(state.runStuds).toBe(5);
  });

  it('collides cleanly with cave ceilings when jumping underneath', () => {
    const stretch = makeStretch({
      platforms: [
        { id: 'floor', x: 0, y: 0, w: 30, h: 1, kind: 'solid', colorIndex: 0, tier: 'main' },
        { id: 'ceil', x: 0, y: 3.4, w: 30, h: 1.4, kind: 'solid', colorIndex: 3, tier: 'ceiling' },
      ],
    });
    const state = createRunnerState(stretch, 3);
    let sawBonk = false;
    stepRunner(state, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: true });
    for (let i = 0; i < 30; i++) {
      const evs = stepRunner(state, stretch, 1 / 60, { jumpHeld: true, jumpJustPressed: false });
      if (evs.some((e) => e.type === 'ceiling-bonk')) sawBonk = true;
      expect(state.y + state.h).toBeLessThanOrEqual(3.41);
    }
    expect(sawBonk).toBe(true);
  });

  it('hurts player on spikes/hazards and triggers water splash on water liquid levels', () => {
    const stretch = makeStretch({
      world: 2,
      liquid: 'water',
      platforms: [{ id: 'p0', x: 0, y: 0, w: 12, h: 1, kind: 'solid', colorIndex: 0 }],
      hazards: [
        { id: 'spk', kind: 'spikes', x: 4, y: 1, w: 1.35, h: 0.58, motion: 'static' },
      ],
    });
    const state = createRunnerState(stretch, 3);
    state.x = 3.8;
    state.y = 1;
    const evsSpike = stepRunner(state, stretch, 1 / 30, { jumpHeld: false, jumpJustPressed: false });
    expect(evsSpike.some((e) => e.type === 'hurt' && e.reason === 'hazard')).toBe(true);
    expect(state.hearts).toBe(2);

    // Fall into beach water
    state.x = 15;
    state.y = PHYSICS_CONSTANTS.lavaSurfaceY - 0.5;
    state.vy = -4;
    const evsWater = stepRunner(state, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    expect(evsWater.some((e) => e.type === 'hurt' && e.reason === 'water')).toBe(true);
    expect(state.hearts).toBe(1);
  });

  it('scales jump height progressively with hold duration up to a ~30% higher cap', () => {
    const measureApex = (holdFrames: number): number => {
      const stretch = makeStretch({
        platforms: [{ id: 'p0', x: -2, y: 0, w: 40, h: 1, kind: 'solid', colorIndex: 0 }],
      });
      const state = createRunnerState(stretch);
      let maxGain = 0;
      const startY = state.y;
      for (let i = 0; i < 120; i++) {
        stepRunner(state, stretch, 1 / 60, {
          jumpHeld: i < holdFrames,
          jumpJustPressed: i === 0,
        });
        maxGain = Math.max(maxGain, state.y - startY);
        if (i > 5 && state.grounded) break;
      }
      return maxGain;
    };

    const tap = measureApex(1);
    const shortHold = measureApex(6);
    const mediumHold = measureApex(12);
    const fullHold = measureApex(22);
    const overHold = measureApex(50);

    expect(shortHold).toBeGreaterThan(tap + 0.3);
    expect(mediumHold).toBeGreaterThan(shortHold + 0.3);
    expect(fullHold).toBeGreaterThan(mediumHold + 0.3);
    // Capped: holding longer than the apex climb adds no extra height
    expect(overHold).toBeCloseTo(fullHold, 2);
    // ~30% higher than previous ~2.39-unit max jump height
    expect(fullHold).toBeGreaterThan(2.95);
    expect(fullHold).toBeLessThan(3.35);
  });

  it('moves 25% faster while invincibility power-up is active', () => {
    const stretch = makeStretch({
      platforms: [{ id: 'p0', x: -2, y: 0, w: 40, h: 1, kind: 'solid', colorIndex: 0 }],
    });
    const normal = createRunnerState(stretch);
    const boosted = createRunnerState(stretch);
    boosted.invinciblePowerTimer = PHYSICS_CONSTANTS.invincibilityDuration;

    for (let i = 0; i < 60; i++) {
      stepRunner(normal, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
      stepRunner(boosted, stretch, 1 / 60, { jumpHeld: false, jumpJustPressed: false });
    }

    expect(boosted.vx).toBeCloseTo(PHYSICS_CONSTANTS.runSpeed * 1.25, 2);
    expect(boosted.x).toBeGreaterThan(normal.x * 1.22);
  });
});
