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
  doubleJumpVelocity: 11.2,
  maxAirJumps: 1,
  springVelocity: 16.5,
  bopVelocity: 10.6,
  vaultVelocity: 9.2,
  vaultDuration: 0.42,
  wallSlideMaxFallSpeed: -2.4,
  wallJumpVelocityY: 12.8,
  wallJumpVelocityX: 7.4,
  wallCoyoteTime: 0.16,
  jumpCutFactor: 0.48,
  coyoteTime: 0.1,
  jumpBufferTime: 0.12,
  playerWidth: 0.72,
  playerHeight: 1.48,
  slimeWidth: 0.76,
  slimeHeight: 0.62,
  bigEnemyWidth: 1.04,
  bigEnemyHeight: 1.02,
  flyingEnemyWidth: 0.86,
  flyingEnemyHeight: 0.68,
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
    facing: 1,
    wallSlideDir: 0,
    lastWallDir: 0,
    wallCoyoteTimer: 0,
    coyoteTimer: PHYSICS_CONSTANTS.coyoteTime,
    jumpBufferTimer: 0,
    airJumpsLeft: PHYSICS_CONSTANTS.maxAirJumps,
    vaultTimer: 0,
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

  // Update invulnerability, vault animation, & jump/wall buffers
  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.vaultTimer > 0) state.vaultTimer = Math.max(0, state.vaultTimer - dt);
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

  if (state.wallSlideDir !== 0) {
    state.wallCoyoteTimer = PHYSICS_CONSTANTS.wallCoyoteTime;
    state.lastWallDir = state.wallSlideDir;
  } else {
    state.wallCoyoteTimer = Math.max(0, state.wallCoyoteTimer - dt);
  }

  // Execute buffered jump: prioritize wall-kick when pressing against a wall (even on cave floor!)
  // or within wall-coyote window so Mario Run wall climbing feels crisp and forgiving.
  const canWallKick =
    state.jumpBufferTimer > 0 && (state.wallSlideDir !== 0 || (!state.grounded && state.wallCoyoteTimer > 0 && state.lastWallDir !== 0));

  if (canWallKick) {
    const wallDir = (state.wallSlideDir !== 0 ? state.wallSlideDir : state.lastWallDir) as 1 | -1;
    const kickDir = (-wallDir) as 1 | -1;
    state.facing = kickDir;
    state.vx = kickDir * PHYSICS_CONSTANTS.wallJumpVelocityX;
    state.vy = PHYSICS_CONSTANTS.wallJumpVelocityY;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.wallSlideDir = 0;
    state.wallCoyoteTimer = 0;
    state.jumpBufferTimer = 0;
    state.airJumpsLeft = PHYSICS_CONSTANTS.maxAirJumps;
    events.push({ type: 'wall-jump', x: state.x, y: state.y + state.h * 0.4, dir: kickDir });
  } else if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = PHYSICS_CONSTANTS.jumpVelocity;
    state.vx = state.facing * PHYSICS_CONSTANTS.runSpeed;
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    events.push({ type: 'jump' });
  } else if (input.jumpJustPressed && !state.grounded && state.airJumpsLeft > 0) {
    state.vy = PHYSICS_CONSTANTS.doubleJumpVelocity;
    state.airJumpsLeft -= 1;
    state.jumpBufferTimer = 0;
    events.push({ type: 'double-jump', x: state.x, y: state.y });
  }

  // Variable jump height cut when player releases tap early (skip on fast wall-kicks so quick taps always climb!)
  const isWallKickArc = Math.abs(state.vx) > PHYSICS_CONSTANTS.runSpeed + 0.05;
  if (!isWallKickArc && !input.jumpHeld && state.vy > PHYSICS_CONSTANTS.jumpVelocity * PHYSICS_CONSTANTS.jumpCutFactor) {
    state.vy *= 0.86;
  }

  // Horizontal movement + gravity
  const prevX = state.x;
  const prevY = state.y;
  if (state.grounded) {
    state.vx = state.facing * PHYSICS_CONSTANTS.runSpeed;
  } else if (!isWallKickArc) {
    state.vx = state.facing * PHYSICS_CONSTANTS.runSpeed;
  }
  state.vy += PHYSICS_CONSTANTS.gravity * dt;
  state.x += state.vx * dt;
  state.y += state.vy * dt;

  // Platform collisions
  const halfW = state.w * 0.45;
  let pLeft = state.x - halfW;
  let pRight = state.x + halfW;
  let landed = false;

  // 1) Solid top surfaces (forgiving one-way tops on regular platforms, solid rims on walls)
  for (const p of stretch.platforms) {
    if (p.tier === 'ceiling') continue;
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
      state.airJumpsLeft = PHYSICS_CONSTANTS.maxAirJumps;

      if (p.kind === 'spring') {
        state.vy = PHYSICS_CONSTANTS.springVelocity;
        state.grounded = false;
        state.coyoteTimer = 0;
        events.push({ type: 'spring' });
        landed = false;
      } else {
        state.vy = 0;
        if (p.kind === 'wall') {
          // Exiting over the top rim of a cave wall always resumes forward auto-run!
          state.facing = 1;
          state.vx = PHYSICS_CONSTANTS.runSpeed;
        }
        if (p.kind === 'crumble' && ap.crumbleState === 'idle') {
          ap.crumbleState = 'shaking';
          ap.crumbleTimer = 0;
        }
        if (p.kind === 'solid' || p.kind === 'pipe-base' || p.kind === 'wall') {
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

  // 2) Solid vertical side collisions against 'wall' platforms (enables wall-slide & wall-kick!)
  state.wallSlideDir = 0;
  pLeft = state.x - halfW;
  pRight = state.x + halfW;
  for (const p of stretch.platforms) {
    if (p.kind !== 'wall') continue;
    const ap = state.platforms[p.id];
    const wallLeft = ap.x;
    const wallRight = ap.x + p.w;
    const wallBottom = ap.y;
    const wallTop = ap.y + p.h;

    const overlapsY = state.y < wallTop - 0.14 && state.y + state.h > wallBottom + 0.06;
    if (!overlapsY) continue;

    // Moving right into the wall's left face
    if (state.vx >= 0 && prevX + halfW <= wallLeft + 0.18 && pRight >= wallLeft) {
      state.x = wallLeft - halfW;
      pLeft = state.x - halfW;
      pRight = state.x + halfW;
      state.wallSlideDir = 1;
      state.lastWallDir = 1;
      state.wallCoyoteTimer = PHYSICS_CONSTANTS.wallCoyoteTime;
      state.vx = 0;
      if (!state.grounded && state.vy < PHYSICS_CONSTANTS.wallSlideMaxFallSpeed) {
        state.vy = PHYSICS_CONSTANTS.wallSlideMaxFallSpeed;
      }
      break;
    }

    // Moving left into the wall's right face
    if (state.vx <= 0 && prevX - halfW >= wallRight - 0.18 && pLeft <= wallRight) {
      state.x = wallRight + halfW;
      pLeft = state.x - halfW;
      pRight = state.x + halfW;
      state.wallSlideDir = -1;
      state.lastWallDir = -1;
      state.wallCoyoteTimer = PHYSICS_CONSTANTS.wallCoyoteTime;
      state.vx = 0;
      if (!state.grounded && state.vy < PHYSICS_CONSTANTS.wallSlideMaxFallSpeed) {
        state.vy = PHYSICS_CONSTANTS.wallSlideMaxFallSpeed;
      }
      break;
    }
  }

  // Collect golden studs
  const playerCenterY = state.y + state.h * 0.5;
  for (const stud of stretch.studs) {
    if (state.collectedStudIds.has(stud.id)) continue;
    const dx = stud.x - state.x;
    const dy = stud.y - playerCenterY;
    if (dx * dx + dy * dy <= PHYSICS_CONSTANTS.studRadius * PHYSICS_CONSTANTS.studRadius + 0.35) {
      state.collectedStudIds.add(stud.id);
      state.runStuds += stud.value;
      events.push({
        type: 'stud',
        id: stud.id,
        value: stud.value,
        x: stud.x,
        y: stud.y,
        kind: stud.kind ?? 'gold',
      });
    }
  }

  // Update & collide with enemies:
  // - small: running into them triggers a Mario Run front somersault/vault over them! Stomp = +5
  // - big: hurts on side contact, stompable from above (+10)
  // - flying: bobs up/down in mid-air, hurts on side/bottom, stompable from above (+5)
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

    const kind = def.kind ?? 'small';
    if (kind === 'flying') {
      const bobRange = def.bobRange ?? 0.65;
      const bobSpeed = def.bobSpeed ?? 2.6;
      const bobPhase = def.bobPhase ?? 0;
      s.y = def.y + Math.sin(state.elapsed * bobSpeed + bobPhase) * bobRange;
    }

    const enemyW =
      kind === 'big'
        ? PHYSICS_CONSTANTS.bigEnemyWidth
        : kind === 'flying'
          ? PHYSICS_CONSTANTS.flyingEnemyWidth
          : PHYSICS_CONSTANTS.slimeWidth;
    const enemyH =
      kind === 'big'
        ? PHYSICS_CONSTANTS.bigEnemyHeight
        : kind === 'flying'
          ? PHYSICS_CONSTANTS.flyingEnemyHeight
          : PHYSICS_CONSTANTS.slimeHeight;

    const dx = Math.abs(state.x - s.x);
    const hitX = dx < halfW + enemyW * 0.42;
    const enemyTop = s.y + enemyH;
    const hitY = state.y < enemyTop && state.y + state.h > s.y;

    if (hitX && hitY) {
      const isStomp = state.vy < 0 && prevY >= s.y + enemyH * 0.42;
      if (isStomp) {
        s.squished = true;
        s.squishTimer = 0;
        state.vy = PHYSICS_CONSTANTS.bopVelocity;
        state.grounded = false;
        state.airJumpsLeft = PHYSICS_CONSTANTS.maxAirJumps;
        const reward = kind === 'big' ? 10 : 5;
        state.runStuds += reward;
        events.push({ type: 'slime-bop', id: s.id, value: reward, x: s.x, y: enemyTop });
      } else if (kind === 'small') {
        // Somersault vault cleanly over small enemies when running into them!
        if (state.vaultTimer <= 0) {
          state.vy = PHYSICS_CONSTANTS.vaultVelocity;
          state.grounded = false;
          state.coyoteTimer = 0;
          state.airJumpsLeft = PHYSICS_CONSTANTS.maxAirJumps;
          state.vaultTimer = PHYSICS_CONSTANTS.vaultDuration;
          state.invulnTimer = Math.max(state.invulnTimer, PHYSICS_CONSTANTS.vaultDuration + 0.15);
          events.push({ type: 'vault', id: s.id, x: s.x, y: enemyTop });
        }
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
    state.facing = 1;
    state.wallSlideDir = 0;
    state.lastWallDir = 0;
    state.wallCoyoteTimer = 0;
    state.airJumpsLeft = PHYSICS_CONSTANTS.maxAirJumps;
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
