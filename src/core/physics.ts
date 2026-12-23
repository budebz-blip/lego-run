import type {
  ActivePlatformState,
  RunnerEvent,
  RunnerHazard,
  RunnerState,
  RunnerStretch,
  StretchPlatform,
} from './types';

export const PHYSICS_CONSTANTS = {
  runSpeed: 6.2,
  backwardGroundAccel: 9.0,
  backwardAirAccel: 2.6,
  gravity: -28.0,
  jumpVelocity: 13.5,
  doubleJumpVelocity: 12.6,
  maxAirJumps: 1,
  springVelocity: 16.5,
  bopVelocity: 10.6,
  vaultVelocity: 9.2,
  vaultDuration: 0.42,
  wallSlideMaxFallSpeed: -2.4,
  wallJumpVelocityY: 12.8,
  wallJumpVelocityX: 7.4,
  wallCoyoteTime: 0.16,
  jumpCutFactor: 0.38,
  jumpCutDamping: 0.82,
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
  powerUpRadius: 0.85,
  invincibilityDuration: 8.0,
  invincibilitySpeedMult: 1.25,
  lasersDuration: 10.0,
  infiniteJumpsDuration: 9.0,
  laserCooldown: 0.42,
  laserSpeed: 18.0,
  laserLifetime: 1.15,
  invulnDuration: 1.4,
  respawnCountdownDuration: 3.0,
  minRespawnRunway: 3.8,
  fallLimitY: -5.5,
  lavaSurfaceY: -1.35,
  maxHearts: 5,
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

/** Deterministic world position of a hazard at time `elapsed` (shared by physics & renderer). */
export function getHazardPositionAt(
  h: RunnerHazard,
  elapsed: number,
): { x: number; y: number; angle: number } {
  const speed = h.speed ?? 2.2;
  const range = h.range ?? 1.8;
  const phase = h.phase ?? 0;
  if (h.motion === 'bob-y') {
    const s = Math.sin(elapsed * speed + phase);
    return { x: h.x, y: h.y + s * range, angle: Math.cos(elapsed * speed + phase) >= 0 ? 0 : Math.PI };
  }
  if (h.motion === 'patrol-x') {
    return {
      x: h.x + Math.sin(elapsed * speed + phase) * range,
      y: h.y + Math.sin(elapsed * speed * 2 + phase) * 0.24,
      angle: 0,
    };
  }
  if (h.motion === 'orbit') {
    const a = elapsed * speed + phase;
    return {
      x: h.x + Math.cos(a) * range,
      y: h.y + Math.sin(a) * range,
      angle: a,
    };
  }
  return { x: h.x, y: h.y, angle: 0 };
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
    invinciblePowerTimer: 0,
    lasersPowerTimer: 0,
    infiniteJumpsPowerTimer: 0,
    laserCooldownTimer: 0,
    nextLaserId: 1,
    lasers: [],
    collectedPowerUpIds: new Set<string>(),
    triggeredPropIds: new Set<string>(),
    smashedHazardIds: new Set<string>(),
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

  // Update invulnerability, power-up timers, vault animation, & jump/wall buffers
  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.invinciblePowerTimer > 0) state.invinciblePowerTimer = Math.max(0, state.invinciblePowerTimer - dt);
  if (state.lasersPowerTimer > 0) state.lasersPowerTimer = Math.max(0, state.lasersPowerTimer - dt);
  if (state.infiniteJumpsPowerTimer > 0) state.infiniteJumpsPowerTimer = Math.max(0, state.infiniteJumpsPowerTimer - dt);
  if (state.laserCooldownTimer > 0) state.laserCooldownTimer = Math.max(0, state.laserCooldownTimer - dt);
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

  const targetRunSpeed =
    state.invinciblePowerTimer > 0
      ? PHYSICS_CONSTANTS.runSpeed * PHYSICS_CONSTANTS.invincibilitySpeedMult
      : PHYSICS_CONSTANTS.runSpeed;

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
    if (state.facing === 1 && state.vx >= 0) {
      state.vx = Math.max(state.vx, targetRunSpeed);
    }
    state.grounded = false;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    events.push({ type: 'jump' });
  } else if (
    input.jumpJustPressed &&
    !state.grounded &&
    (state.infiniteJumpsPowerTimer > 0 || state.airJumpsLeft > 0)
  ) {
    state.vy = PHYSICS_CONSTANTS.doubleJumpVelocity;
    if (state.infiniteJumpsPowerTimer <= 0) state.airJumpsLeft -= 1;
    state.jumpBufferTimer = 0;
    events.push({ type: 'double-jump', x: state.x, y: state.y });
  }

  // Variable jump height cut when player releases tap early (skip on fast wall-kicks so quick taps always climb!)
  const isWallKickArc = Math.abs(state.vx) > Math.max(targetRunSpeed, PHYSICS_CONSTANTS.runSpeed) + 0.05;
  if (!isWallKickArc && !input.jumpHeld && state.vy > PHYSICS_CONSTANTS.jumpVelocity * PHYSICS_CONSTANTS.jumpCutFactor) {
    state.vy *= Math.pow(PHYSICS_CONSTANTS.jumpCutDamping, dt * 60);
  }

  // Horizontal movement + gravity:
  // While clinging/sliding down a wall, do NOT apply forward recovery (keep pinned to wall!).
  // Otherwise, when running/flying backward after a wall-kick, smoothly accelerate forward
  // so the character slows down, turns around, and resumes forward auto-run.
  const prevX = state.x;
  const prevY = state.y;
  const prevWallSlide = state.wallSlideDir;
  if (prevWallSlide !== 0) {
    state.vx = 0;
  } else if (state.facing === -1 || state.vx < 0) {
    const accel = state.grounded
      ? PHYSICS_CONSTANTS.backwardGroundAccel
      : PHYSICS_CONSTANTS.backwardAirAccel;
    state.vx = Math.min(targetRunSpeed, state.vx + accel * dt);
    if (state.vx >= 0) {
      state.facing = 1;
    }
  } else if (state.grounded) {
    if (state.vx < targetRunSpeed) {
      state.vx = Math.min(targetRunSpeed, state.vx + PHYSICS_CONSTANTS.backwardGroundAccel * dt);
    } else {
      state.vx = targetRunSpeed;
    }
  } else if (!isWallKickArc) {
    state.vx = Math.min(targetRunSpeed, state.vx + PHYSICS_CONSTANTS.backwardGroundAccel * dt);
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

  // 1b) Interactive scenery props: jump-on perches & bouncy tops (mushrooms, umbrellas, haystacks, clouds, geysers, drums...)
  if (!landed && stretch.sceneryProps) {
    for (const prop of stretch.sceneryProps) {
      if (prop.interaction !== 'perch' && prop.interaction !== 'bouncy') continue;
      const propLeft = prop.x - prop.hitW * 0.5;
      const propRight = prop.x + prop.hitW * 0.5;
      const propTop = prop.y + prop.hitH;
      const overlapsX = pRight > propLeft + 0.04 && pLeft < propRight - 0.04;
      const wasAbove = prevY >= propTop - 0.42;
      const nowAtOrBelow = state.y <= propTop && state.vy <= 0;
      if (overlapsX && wasAbove && nowAtOrBelow) {
        state.y = propTop;
        state.airJumpsLeft = PHYSICS_CONSTANTS.maxAirJumps;
        if (prop.interaction === 'bouncy') {
          state.vy = 14.8;
          state.grounded = false;
          state.coyoteTimer = 0;
          landed = false;
          const firstTime = !state.triggeredPropIds.has(prop.id);
          if (firstTime) {
            state.triggeredPropIds.add(prop.id);
            state.runStuds += prop.bonusValue;
          }
          events.push({
            type: 'prop-interact',
            id: prop.id,
            interaction: 'bouncy',
            x: prop.x,
            y: propTop,
            color: prop.accentColor,
            value: firstTime ? prop.bonusValue : 0,
          });
        } else {
          state.vy = 0;
          landed = true;
        }
        break;
      }
    }
  }
  state.grounded = landed;

  // 1c) Cave ceiling underside collision: head bonks cleanly off cavern ceilings instead of passing through!
  for (const p of stretch.platforms) {
    if (p.tier !== 'ceiling') continue;
    const ap = state.platforms[p.id];
    const ceilLeft = ap.x;
    const ceilRight = ap.x + p.w;
    const ceilBottom = ap.y;
    const ceilTop = ap.y + p.h;
    const overlapsX = pRight > ceilLeft + 0.06 && pLeft < ceilRight - 0.06;
    if (!overlapsX) continue;
    const headY = state.y + state.h;
    const prevHeadY = prevY + state.h;
    if (prevHeadY <= ceilBottom + 0.45 && headY >= ceilBottom && state.vy > 0) {
      state.y = ceilBottom - state.h;
      state.vy = -1.2;
      events.push({ type: 'ceiling-bonk', x: state.x, y: ceilBottom });
      break;
    } else if (headY > ceilBottom && state.y < ceilTop && prevHeadY <= ceilBottom + 0.6) {
      state.y = ceilBottom - state.h;
      if (state.vy > 0) state.vy = -1.0;
      break;
    }
  }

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

    // Moving right (or already clinging) into the wall's left face
    if ((state.vx >= 0 || prevWallSlide === 1) && prevX + halfW <= wallLeft + 0.18 && pRight >= wallLeft - 0.02) {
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

    // Moving left (or already clinging) into the wall's right face
    if ((state.vx <= 0 || prevWallSlide === -1) && prevX - halfW >= wallRight - 0.18 && pLeft <= wallRight + 0.02) {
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

  // Interactive smash & boost scenery props (crates, beach balls, barrels, crystals, chests, star rings, lanterns, windmills!)
  if (stretch.sceneryProps) {
    for (const prop of stretch.sceneryProps) {
      if (prop.interaction !== 'smash' && prop.interaction !== 'boost') continue;
      if (state.triggeredPropIds.has(prop.id)) continue;
      const propCy = prop.y + prop.hitH * 0.5;
      const dx = Math.abs(state.x - prop.x);
      const dy = Math.abs(playerCenterY - propCy);
      if (dx < (prop.hitW + state.w) * 0.5 && dy < (prop.hitH + state.h) * 0.48) {
        state.triggeredPropIds.add(prop.id);
        state.runStuds += prop.bonusValue;
        if (prop.interaction === 'boost') {
          state.vy = Math.max(state.vy, 13.0);
          state.grounded = false;
          state.airJumpsLeft = PHYSICS_CONSTANTS.maxAirJumps;
        } else if (state.vy < -1.5) {
          // Small playful pop when stomping a crate/chest/ball from above
          state.vy = 8.4;
        }
        events.push({
          type: 'prop-interact',
          id: prop.id,
          interaction: prop.interaction,
          x: prop.x,
          y: propCy,
          color: prop.accentColor,
          value: prop.bonusValue,
        });
      }
    }
  }

  // Collect power-ups (invincibility, lasers, infinite-jumps)
  for (const pu of stretch.powerUps ?? []) {
    if (state.collectedPowerUpIds.has(pu.id)) continue;
    const dx = pu.x - state.x;
    const dy = pu.y - playerCenterY;
    const r = PHYSICS_CONSTANTS.powerUpRadius;
    if (dx * dx + dy * dy <= r * r + 0.25) {
      state.collectedPowerUpIds.add(pu.id);
      if (pu.kind === 'invincibility') {
        state.invinciblePowerTimer = PHYSICS_CONSTANTS.invincibilityDuration;
      } else if (pu.kind === 'lasers') {
        state.lasersPowerTimer = PHYSICS_CONSTANTS.lasersDuration;
        state.laserCooldownTimer = 0;
      } else if (pu.kind === 'infinite-jumps') {
        state.infiniteJumpsPowerTimer = PHYSICS_CONSTANTS.infiniteJumpsDuration;
      }
      events.push({ type: 'powerup', id: pu.id, kind: pu.kind, x: pu.x, y: pu.y });
    }
  }

  // Auto-fire glowing laser bolts while lasers power-up is active
  if (state.lasersPowerTimer > 0 && state.laserCooldownTimer <= 0) {
    const dir = state.facing;
    const lx = state.x + dir * 0.55;
    const ly = state.y + state.h * 0.56;
    state.lasers.push({
      id: state.nextLaserId++,
      x: lx,
      y: ly,
      vx: dir * PHYSICS_CONSTANTS.laserSpeed,
      life: PHYSICS_CONSTANTS.laserLifetime,
    });
    state.laserCooldownTimer = PHYSICS_CONSTANTS.laserCooldown;
    events.push({ type: 'laser-fire', x: lx, y: ly });
  }

  // Advance laser bolts & prune expired or wall-blocked bolts
  for (let i = state.lasers.length - 1; i >= 0; i--) {
    const l = state.lasers[i];
    l.x += l.vx * dt;
    l.life -= dt;
    if (l.life <= 0) {
      state.lasers.splice(i, 1);
      continue;
    }
    let hitWall = false;
    for (const p of stretch.platforms) {
      if (p.kind !== 'wall') continue;
      const ap = state.platforms[p.id];
      if (l.x >= ap.x && l.x <= ap.x + p.w && l.y >= ap.y && l.y <= ap.y + p.h) {
        hitWall = true;
        break;
      }
    }
    if (hitWall) state.lasers.splice(i, 1);
  }

  // Update & collide with enemies:
  // - invinciblePowerTimer: smash ANY enemy on contact (+10 studs)
  // - lasers: blast ANY enemy hit by a laser bolt (+10 studs)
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

    // Laser bolt hit check
    let blasted = false;
    for (let li = state.lasers.length - 1; li >= 0; li--) {
      const l = state.lasers[li];
      if (
        Math.abs(l.x - s.x) <= enemyW * 0.62 + 0.4 &&
        l.y >= s.y - 0.25 &&
        l.y <= s.y + enemyH + 0.25
      ) {
        state.lasers.splice(li, 1);
        s.squished = true;
        s.squishTimer = 0;
        state.runStuds += 10;
        events.push({ type: 'laser-hit', id: s.id, value: 10, x: s.x, y: s.y + enemyH * 0.5 });
        blasted = true;
        break;
      }
    }
    if (blasted) continue;

    const dx = Math.abs(state.x - s.x);
    const hitX = dx < halfW + enemyW * 0.42;
    const enemyTop = s.y + enemyH;
    const hitY = state.y < enemyTop && state.y + state.h > s.y;

    if (hitX && hitY) {
      if (state.invinciblePowerTimer > 0) {
        s.squished = true;
        s.squishTimer = 0;
        state.runStuds += 10;
        events.push({ type: 'star-smash', id: s.id, value: 10, x: s.x, y: enemyTop * 0.85 });
        continue;
      }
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

  // Avoidable hazards (spikes, leaping fireballs, firebars, spiky bees, pufferfish, sawblades, thunder sparks...)
  if (stretch.hazards) {
    for (const h of stretch.hazards) {
      if (state.smashedHazardIds.has(h.id)) continue;
      const pos = getHazardPositionAt(h, state.elapsed);
      // Firebar checks 3 glowing orbs along its rotating arm; other hazards check their single bounds
      const testPoints: { x: number; y: number; rx: number; ry: number }[] =
        h.kind === 'firebar'
          ? [0.45, 0.72, 1.0].map((f) => ({
              x: h.x + (pos.x - h.x) * f,
              y: h.y + (pos.y - h.y) * f,
              rx: 0.32,
              ry: 0.32,
            }))
          : [
              {
                x: pos.x,
                y: h.motion === 'static' ? pos.y + h.h * 0.45 : pos.y,
                rx: h.w * 0.4,
                ry: h.h * 0.42,
              },
            ];

      let hitPoint: { x: number; y: number } | null = null;
      for (const pt of testPoints) {
        const hitX = Math.abs(state.x - pt.x) < halfW + pt.rx;
        const hitY = state.y < pt.y + pt.ry && state.y + state.h > pt.y - pt.ry;
        if (hitX && hitY) {
          hitPoint = pt;
          break;
        }
      }

      if (hitPoint) {
        if (state.invinciblePowerTimer > 0) {
          if (h.motion !== 'static' && h.kind !== 'firebar') {
            state.smashedHazardIds.add(h.id);
            state.runStuds += 10;
            events.push({ type: 'star-smash', id: h.id, value: 10, x: hitPoint.x, y: hitPoint.y });
          }
          continue;
        }
        if (state.invulnTimer <= 0) {
          state.hearts = Math.max(0, state.hearts - 1);
          state.invulnTimer = PHYSICS_CONSTANTS.invulnDuration;
          state.vy = Math.max(state.vy, 7.6);
          state.grounded = false;
          events.push({
            type: 'hurt',
            heartsLeft: state.hearts,
            reason: 'hazard',
            x: hitPoint.x,
            y: hitPoint.y,
          });
          if (state.hearts <= 0) {
            state.gameOver = true;
            events.push({ type: 'game-over' });
            return events;
          }
        }
      }
    }
  }

  // Gap fall / liquid (lava or water) hazard check
  const liquid = stretch.liquid ?? (stretch.world === 5 ? 'lava' : undefined);
  const fallThreshold = liquid ? PHYSICS_CONSTANTS.lavaSurfaceY - 0.35 : PHYSICS_CONSTANTS.fallLimitY;
  if (state.y < fallThreshold) {
    const splashX = state.x;
    const splashY = liquid ? PHYSICS_CONSTANTS.lavaSurfaceY : state.y;
    state.hearts = Math.max(0, state.hearts - 1);
    events.push({
      type: 'hurt',
      heartsLeft: state.hearts,
      reason: liquid ?? 'gap',
      x: splashX,
      y: splashY,
    });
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
