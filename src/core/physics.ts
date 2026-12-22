import type {
  ActivePlatformState,
  RunnerEvent,
  RunnerState,
  RunnerStretch,
  StretchPlatform,
} from './types';

export const PHYSICS_CONSTANTS = {
  runSpeed: 6.2,
  gravity: -28.0,
  jumpVelocity: 11.8,
  springVelocity: 16.5,
  bopVelocity: 10.6,
  jumpCutFactor: 0.48,
  coyoteTime: 0.1,
  jumpBufferTime: 0.12,
  playerWidth: 0.72,
  playerHeight: 1.48,
  slimeWidth: 0.76,
  slimeHeight: 0.62,
  studRadius: 0.62,
  invulnDuration: 1.4,
  respawnCountdownDuration: 3.0,
  minRespawnRunway: 3.8,
  fallLimitY: -5.5,
  maxHearts: 3,
} as const;

/** Comfortably below player's actual flat jump reach (~5.2 units at jumpVelocity 11.8). */
export const MAX_SAFE_GAP = 4.5;

export function getPlatformPositionAt(
  p: StretchPlatform,
  elapsed: number,
): { x: number; y: number } {
  if (p.kind === 'moving-x') {
    const range = p.moveRange ?? 1.8;
    const speed = p.moveSpeed ?? 1.6;
    const phase = p.movePhase ?? 0;
    return { x: p.x + Math.sin(elapsed * speed + phase) * range, y: p.y };
  }
  if (p.kind === 'moving-y') {
    const range = p.moveRange ?? 1.3;
    const speed = p.moveSpeed ?? 1.7;
    const phase = p.movePhase ?? 0;
    return { x: p.x, y: p.y + Math.sin(elapsed * speed + phase) * range };
  }
  return { x: p.x, y: p.y };
}

export function createRunnerState(
  stretch: RunnerStretch,
  initialHearts: number = PHYSICS_CONSTANTS.maxHearts,
): RunnerState {
  const platforms: Record<string, ActivePlatformState> = {};
  for (const p of stretch.platforms) {
    platforms[p.id] = {
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      crumbleState: 'idle',
      crumbleTimer: 0,
    };
  }
  return {
    x: stretch.spawnX,
    y: stretch.spawnY,
    vx: PHYSICS_CONSTANTS.runSpeed,
    vy: 0,
    w: PHYSICS_CONSTANTS.playerWidth,
    h: PHYSICS_CONSTANTS.playerHeight,
    grounded: true,
    coyoteTimer: PHYSICS_CONSTANTS.coyoteTime,
    jumpBufferTimer: 0,
    hearts: initialHearts,
    maxHearts: PHYSICS_CONSTANTS.maxHearts,
    invulnTimer: 0,
    respawnFreezeTimer: 0,
    runStuds: 0,
    collectedStudIds: new Set<string>(),
    lastSafeX: stretch.spawnX,
    lastSafeY: stretch.spawnY,
    elapsed: 0,
    finished: false,
    gameOver: false,
    platforms,
    slimes: stretch.slimes.map((s) => ({
      id: s.id,
      x: s.x,
      y: s.y,
      dir: s.dir,
      squished: false,
      squishTimer: 0,
    })),
  };
}

export function stepRunner(
  state: RunnerState,
  stretch: RunnerStretch,
  rawDt: number,
  input: { jumpHeld: boolean; jumpJustPressed: boolean },
): RunnerEvent[] {
  const events: RunnerEvent[] = [];
  if (state.finished || state.gameOver) return events;

  const dt = Math.min(rawDt, 0.05);
  state.elapsed += dt;

  // Hold player completely safe and still during the 3-second respawn countdown
  if (state.respawnFreezeTimer > 0) {
    state.respawnFreezeTimer = Math.max(0, state.respawnFreezeTimer - dt);
    state.vx = 0;
    state.vy = 0;
    state.grounded = true;
    state.jumpBufferTimer = 0;
    if (state.respawnFreezeTimer === 0) {
      state.invulnTimer = Math.max(state.invulnTimer, 0.9);
    }
    return events;
  }

  // Update moving & crumbling platforms
  for (const p of stretch.platforms) {
    const ap = state.platforms[p.id];
    const prevX = ap.x;
    const prevY = ap.y;
    if (p.kind === 'moving-x' || p.kind === 'moving-y') {
      const next = getPlatformPositionAt(p, state.elapsed);
      ap.x = next.x;
      ap.y = next.y;
      ap.vx = dt > 0 ? (ap.x - prevX) / dt : 0;
      ap.vy = dt > 0 ? (ap.y - prevY) / dt : 0;
    } else if (p.kind === 'crumble') {
      if (ap.crumbleState === 'shaking') {
        ap.crumbleTimer += dt;
        if (ap.crumbleTimer >= (p.crumbleDelay ?? 0.45)) {
          ap.crumbleState = 'fallen';
        }
      } else if (ap.crumbleState === 'fallen') {
        ap.y -= 10 * dt;
      }
    }
  }

  // Update invulnerability & jump buffer timers
  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (input.jumpJustPressed) {
    state.jumpBufferTimer = PHYSICS_CONSTANTS.jumpBufferTime;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  if (state.grounded) {
    state.coyoteTimer = PHYSICS_CONSTANTS.coyoteTime;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  // Execute buffered jump if grounded or within coyote window
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = PHYSICS_CONSTANTS.jumpVelocity;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    events.push({ type: 'jump' });
  }

  // Variable jump height cut when player releases tap early
  if (!input.jumpHeld && state.vy > PHYSICS_CONSTANTS.jumpVelocity * PHYSICS_CONSTANTS.jumpCutFactor) {
    state.vy *= 0.86;
  }

  // Horizontal auto-run + gravity
  const prevY = state.y;
  state.vx = PHYSICS_CONSTANTS.runSpeed;
  state.vy += PHYSICS_CONSTANTS.gravity * dt;
  state.x += state.vx * dt;
  state.y += state.vy * dt;

  // Platform top collisions (forgiving one-way top surfaces for smooth side-scroll feel)
  const halfW = state.w * 0.45;
  const pLeft = state.x - halfW;
  const pRight = state.x + halfW;
  let landed = false;

  for (const p of stretch.platforms) {
    const ap = state.platforms[p.id];
    if (ap.crumbleState === 'fallen') continue;

    const topY = ap.y + p.h;
    const platLeft = ap.x;
    const platRight = ap.x + p.w;

    const overlapsX = pRight > platLeft + 0.04 && pLeft < platRight - 0.04;
    const wasAbove = prevY >= topY - 0.35;
    const nowAtOrBelow = state.y <= topY && state.vy <= 0;

    if (overlapsX && wasAbove && nowAtOrBelow) {
      state.y = topY;
      landed = true;

      if (p.kind === 'spring') {
        state.vy = PHYSICS_CONSTANTS.springVelocity;
        state.grounded = false;
        state.coyoteTimer = 0;
        events.push({ type: 'spring' });
        landed = false;
      } else {
        state.vy = 0;
        if (p.kind === 'crumble' && ap.crumbleState === 'idle') {
          ap.crumbleState = 'shaking';
          ap.crumbleTimer = 0;
        }
        if (p.kind === 'solid' || p.kind === 'pipe-base') {
          // Always anchor respawn far enough from the platform's right-edge gap!
          const maxSafeX = Math.max(
            ap.x + 0.9,
            ap.x + p.w - Math.min(p.w * 0.72, PHYSICS_CONSTANTS.minRespawnRunway),
          );
          const candidateX = Math.max(ap.x + 0.9, Math.min(state.x, maxSafeX));
          state.lastSafeX = candidateX;
          state.lastSafeY = topY;
        }
      }
      break;
    }
  }
  state.grounded = landed;

  // Collect golden studs
  const playerCenterY = state.y + state.h * 0.5;
  for (const stud of stretch.studs) {
    if (state.collectedStudIds.has(stud.id)) continue;
    const dx = stud.x - state.x;
    const dy = stud.y - playerCenterY;
    if (dx * dx + dy * dy <= PHYSICS_CONSTANTS.studRadius * PHYSICS_CONSTANTS.studRadius + 0.35) {
      state.collectedStudIds.add(stud.id);
      state.runStuds += stud.value;
      events.push({ type: 'stud', id: stud.id, value: stud.value, x: stud.x, y: stud.y });
    }
  }

  // Update & collide with patrolling brick slimes
  for (let i = 0; i < stretch.slimes.length; i++) {
    const def = stretch.slimes[i];
    const s = state.slimes[i];
    if (s.squished) {
      s.squishTimer += dt;
      continue;
    }
    if (def.speed > 0) {
      s.x += def.speed * s.dir * dt;
      if (s.x <= def.minX) {
        s.x = def.minX;
        s.dir = 1;
      } else if (s.x >= def.maxX) {
        s.x = def.maxX;
        s.dir = -1;
      }
    }

    const dx = Math.abs(state.x - s.x);
    const hitX = dx < halfW + PHYSICS_CONSTANTS.slimeWidth * 0.42;
    const slimeTop = s.y + PHYSICS_CONSTANTS.slimeHeight;
    const hitY = state.y < slimeTop && state.y + state.h > s.y;

    if (hitX && hitY) {
      const isStomp = state.vy < 0 && prevY >= s.y + PHYSICS_CONSTANTS.slimeHeight * 0.45;
      if (isStomp) {
        s.squished = true;
        s.squishTimer = 0;
        state.vy = PHYSICS_CONSTANTS.bopVelocity;
        state.grounded = false;
        state.runStuds += 5;
        events.push({ type: 'slime-bop', id: s.id, value: 5, x: s.x, y: slimeTop });
      } else if (state.invulnTimer <= 0) {
        state.hearts = Math.max(0, state.hearts - 1);
        state.invulnTimer = PHYSICS_CONSTANTS.invulnDuration;
        state.vy = 6.5;
        events.push({ type: 'hurt', heartsLeft: state.hearts, reason: 'slime' });
        if (state.hearts <= 0) {
          state.gameOver = true;
          events.push({ type: 'game-over' });
          return events;
        }
      }
    }
  }

  // Gap fall check
  if (state.y < PHYSICS_CONSTANTS.fallLimitY) {
    state.hearts = Math.max(0, state.hearts - 1);
    events.push({ type: 'hurt', heartsLeft: state.hearts, reason: 'gap' });
    if (state.hearts <= 0) {
      state.gameOver = true;
      events.push({ type: 'game-over' });
      return events;
    }
    state.x = state.lastSafeX;
    state.y = state.lastSafeY;
    state.vx = 0;
    state.vy = 0;
    state.invulnTimer = PHYSICS_CONSTANTS.respawnCountdownDuration + 0.9;
    state.respawnFreezeTimer = PHYSICS_CONSTANTS.respawnCountdownDuration;
    state.grounded = true;
    state.jumpBufferTimer = 0;
    events.push({ type: 'respawn', x: state.x, y: state.y });
  }

  // End pipe / flag trigger
  if (state.x >= stretch.endX - 0.55) {
    state.finished = true;
    events.push({
      type: stretch.endType === 'pipe' ? 'enter-pipe' : 'level-finish',
      x: stretch.endX,
      y: stretch.endY,
    });
  }

  return events;
}
