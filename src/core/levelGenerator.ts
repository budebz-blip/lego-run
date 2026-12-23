import { WORLD_THEMES } from './curriculum';
import { pickLevelPuzzleTypes } from './puzzleGenerator';
import { WORLD_SCENERY_PROPS } from './sceneryCatalog';
import type {
  CaveStyle,
  CaveZone,
  HazardKind,
  LevelSpec,
  LiquidKind,
  PowerUpKind,
  RunnerHazard,
  RunnerPowerUp,
  RunnerSceneryProp,
  RunnerSlime,
  RunnerStretch,
  RunnerStud,
  StretchPlatform,
  WorldId,
} from './types';

/** Toggle for spawning interactive world scenery props (disabled until Nano Banana sprite sheets are generated). */
export const ENABLE_SCENERY_PROPS = false;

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

/** Crisp, perfectly symmetric coin arc centered directly over a jump gap. */
function addGapArc(
  studs: RunnerStud[],
  prefix: string,
  leftX: number,
  rightX: number,
  baseY: number,
  peakHeight = 1.25,
  count = 3,
): void {
  const midX = (leftX + rightX) * 0.5;
  const span = Math.max(1.9, Math.min(3.4, (rightX - leftX) * 0.92));
  const startX = midX - span * 0.5;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const x = startX + span * t;
    const arc = Math.sin(t * Math.PI) * peakHeight;
    studs.push({
      id: `${prefix}-a-${i}`,
      x,
      y: baseY + arc,
      value: 1,
    });
  }
}

/** Crisp, dead-level horizontal coin row centered cleanly above a platform. */
function addCoinRow(
  studs: RunnerStud[],
  prefix: string,
  centerX: number,
  y: number,
  count = 3,
  spacing = 1.08,
  blueMiddle = false,
): void {
  const startX = centerX - ((count - 1) * spacing) * 0.5;
  const midIdx = Math.floor(count / 2);
  for (let i = 0; i < count; i++) {
    const isBlue = blueMiddle && i === midIdx;
    studs.push({
      id: `${prefix}-r-${i}`,
      x: startX + i * spacing,
      y,
      value: isBlue ? 10 : 1,
      kind: isBlue ? 'blue' : 'gold',
    });
  }
}

/** Tidy 3-coin symmetrical arch/crown centered above a reward ledge (optional blue center). */
function addCoinCrown(
  studs: RunnerStud[],
  prefix: string,
  centerX: number,
  baseY: number,
  blueCenter = true,
): void {
  const pts: [number, number, boolean][] = [
    [-1.08, 0, false],
    [0, 0.62, blueCenter],
    [1.08, 0, false],
  ];
  pts.forEach(([ox, oy, isBlue], i) => {
    studs.push({
      id: `${prefix}-c-${i}`,
      x: centerX + ox,
      y: baseY + oy,
      value: isBlue ? 10 : 1,
      kind: isBlue ? 'blue' : 'gold',
    });
  });
}

function addBlueCoin(studs: RunnerStud[], id: string, x: number, y: number): void {
  studs.push({ id, x, y, value: 10, kind: 'blue' });
}

/**
 * Removes any messy overlapping coins or coins accidentally embedded inside solid walls/platforms.
 * Always keeps rare blue coins (value 10) over nearby gold coins!
 */
function sanitizeStuds(studs: RunnerStud[], platforms: StretchPlatform[]): RunnerStud[] {
  const ordered = [...studs].sort((a, b) => (b.kind === 'blue' ? 1 : 0) - (a.kind === 'blue' ? 1 : 0));
  const kept: RunnerStud[] = [];
  const minDistSq = 0.88 * 0.88;

  for (const s of ordered) {
    // Reject if embedded inside or brushing against a wall, ceiling, or solid platform body
    let blocked = false;
    for (const p of platforms) {
      if (p.kind === 'moving-x' || p.kind === 'moving-y') continue;
      const pad = p.kind === 'wall' ? 0.3 : 0.16;
      if (
        s.x > p.x - pad &&
        s.x < p.x + p.w + pad &&
        s.y > p.y - pad &&
        s.y < p.y + p.h + pad
      ) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    // Reject if too close to an already-kept coin (no messy clumping!)
    let overlaps = false;
    for (const k of kept) {
      const dx = s.x - k.x;
      const dy = s.y - k.y;
      if (dx * dx + dy * dy < minDistSq) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) kept.push(s);
  }
  return kept;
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

  // Crisp alternating wall-kick coin guide inside the shaft
  const innerLeft = leftWallX + wallThickness + 0.65;
  const innerRight = rightWallX - 0.65;
  studs.push(
    { id: `${idPrefix}-cs-1`, x: innerRight, y: floorTop + 1.6, value: 1 },
    { id: `${idPrefix}-cs-2`, x: innerLeft, y: floorTop + 3.5, value: 1 },
    { id: `${idPrefix}-cs-3`, x: innerRight, y: floorTop + 5.4, value: 1 },
    { id: `${idPrefix}-cs-4`, x: innerLeft, y: floorTop + 7.2, value: 1 },
  );

  // Clean 3-coin crown with centered rare blue coin on the upper exit terrace
  addCoinCrown(studs, `${idPrefix}-cave-reward`, terraceX + terraceW * 0.5, terraceY + 1.95, true);

  return {
    exitX: terraceX + terraceW,
    exitY: terraceY,
  };
}

type SetPieceType =
  | 'stepping-stones'
  | 'twin-deck'
  | 'bounce-garden'
  | 'pyramid-ruins'
  | 'crumble-bridge'
  | 'moving-express'
  | 'wave-roller'
  | 'cave-chimney'
  | 'cave-split-passage'
  | 'cave-vault-pillars';

/** Dedicated 100% underground cavern levels with branching upper/lower passages & wall-jump chimneys. */
const FULL_CAVE_LEVEL_IDS = new Set<string>(['w1-l3', 'w3-l2', 'w5-l2', 'w5-l3', 'w6-l2']);

/** Caves that use dramatic pitch-charcoal/obsidian rock styling instead of crystal-blue! */
const OBSIDIAN_CAVE_LEVEL_IDS = new Set<string>(['w2-l2', 'w4-l2', 'w5-l2', 'w5-l3', 'w6-l2']);

/** Levels featuring sparkling turquoise water below the blocks! */
const WATER_LEVEL_IDS = new Set<string>(['w1-l2', 'w2-l1', 'w2-l2', 'w2-l3', 'w3-l1', 'w3-l3']);

/** Each world features floor spikes plus 2 unique themed moving/bobbing/orbiting hazards (3 unique hazards per world). */
const WORLD_HAZARD_SETS: Record<
  WorldId,
  { bobber: HazardKind; mover: HazardKind; moverMotion: 'patrol-x' | 'orbit' }
> = {
  1: { bobber: 'hawk', mover: 'spiky-bee', moverMotion: 'patrol-x' },
  2: { bobber: 'pufferfish', mover: 'sea-urchin', moverMotion: 'patrol-x' },
  3: { bobber: 'poison-spore', mover: 'thorn-saw', moverMotion: 'orbit' },
  4: { bobber: 'thunder-spark', mover: 'storm-cloud', moverMotion: 'patrol-x' },
  5: { bobber: 'fireball', mover: 'firebar', moverMotion: 'orbit' },
  6: { bobber: 'ghost-flame', mover: 'sawblade', moverMotion: 'orbit' },
};

const FULL_CAVE_PLAYLISTS: [SetPieceType[], SetPieceType[], SetPieceType[]] = [
  ['cave-split-passage', 'cave-vault-pillars', 'cave-chimney'],
  ['cave-vault-pillars', 'cave-chimney', 'cave-split-passage'],
  ['cave-split-passage', 'cave-chimney', 'cave-vault-pillars'],
];

const WORLD_PLAYLISTS: Record<WorldId, SetPieceType[][]> = {
  // World 1 (Prairies): Breezy hills, twin decks, pyramid ruins, spring hop, early cave discovery
  1: [
    ['wave-roller', 'twin-deck', 'pyramid-ruins'],
    ['stepping-stones', 'cave-chimney', 'bounce-garden'],
    ['twin-deck', 'bounce-garden', 'pyramid-ruins'],
  ],
  // World 2 (Beach): Island boardwalks, double bounce gardens, undulating dunes
  2: [
    ['stepping-stones', 'bounce-garden', 'wave-roller'],
    ['twin-deck', 'cave-chimney', 'moving-express'],
    ['pyramid-ruins', 'stepping-stones', 'bounce-garden'],
  ],
  // World 3 (Forest): Tall canopy twin-decks, crumbling timber viaducts, mossy stones
  3: [
    ['twin-deck', 'crumble-bridge', 'stepping-stones'],
    ['wave-roller', 'cave-chimney', 'pyramid-ruins'],
    ['bounce-garden', 'crumble-bridge', 'twin-deck'],
  ],
  // World 4 (Sky Clouds): Vertical elevator express, high bounce gardens, floating sky pyramids
  4: [
    ['moving-express', 'bounce-garden', 'pyramid-ruins'],
    ['stepping-stones', 'cave-chimney', 'moving-express'],
    ['bounce-garden', 'wave-roller', 'moving-express'],
  ],
  // World 5 (Lava Cave): Crumble bridges over magma, steep ziggurats, cave chimneys
  5: [
    ['crumble-bridge', 'pyramid-ruins', 'stepping-stones'],
    ['twin-deck', 'cave-chimney', 'crumble-bridge'],
    ['moving-express', 'crumble-bridge', 'cave-chimney'],
  ],
  // World 6 (Royal Castle): Grand showcase mixing every set-piece!
  6: [
    ['pyramid-ruins', 'moving-express', 'twin-deck'],
    ['stepping-stones', 'cave-chimney', 'bounce-garden'],
    ['twin-deck', 'crumble-bridge', 'cave-chimney'],
  ],
};

/** Crisp 5-coin symmetric diamond with glowing blue center coin. */
function addCoinDiamond(studs: RunnerStud[], prefix: string, cx: number, cy: number, blueCenter = true): void {
  const offsets: [number, number][] = [
    [0, 0.96],
    [-1.02, 0],
    [0, 0],
    [1.02, 0],
    [0, -0.96],
  ];
  offsets.forEach(([ox, oy], i) => {
    const isCenter = blueCenter && ox === 0 && oy === 0;
    studs.push({
      id: `${prefix}-d-${i}`,
      x: cx + ox,
      y: cy + oy,
      value: isCenter ? 10 : 1,
      kind: isCenter ? 'blue' : 'gold',
    });
  });
}

function addSetPiece(
  piece: SetPieceType,
  idPrefix: string,
  world: WorldId,
  startX: number,
  startY: number,
  rng: () => number,
  platforms: StretchPlatform[],
  studs: RunnerStud[],
  slimes: RunnerSlime[],
  caveZones: CaveZone[],
): { exitX: number; exitY: number } {
  const clampY = (y: number) => Math.max(-0.5, Math.min(3.2, y));

  if (piece === 'cave-chimney') {
    const gapBefore = 2.2;
    const shaftStart = startX + gapBefore;
    addGapArc(studs, `${idPrefix}-in`, startX, shaftStart, startY + 1.95, 1.15, 3);
    const { exitX, exitY } = addCaveShaft(idPrefix, shaftStart, startY, platforms, studs, caveZones);
    return { exitX, exitY: clampY(exitY - 4.2) };
  }

  if (piece === 'cave-split-passage') {
    // Underground branching cavern: lower tunnel (slime + coins) OR high vaulted crystal gallery!
    const gap = 2.2;
    const baseX = startX + gap;
    const baseY = clampY(startY);
    const baseW = 15.2;
    platforms.push({
      id: `${idPrefix}-csp-low`,
      x: baseX,
      y: baseY,
      w: baseW,
      h: 1,
      kind: 'solid',
      colorIndex: 3,
      tier: 'main',
    });

    // Lower tunnel tidy 3-coin horizontal run + vaultable small slime
    addCoinRow(studs, `${idPrefix}-csp-lt`, baseX + 3.6, baseY + 1.95, 3);
    slimes.push({
      id: `${idPrefix}-csp-sl`,
      x: baseX + 8.6,
      y: baseY + 1,
      minX: baseX + 5.6,
      maxX: baseX + 12.6,
      speed: 1.05 + world * 0.14,
      dir: -1,
      kind: 'small',
    });

    // Mid-height stone entry ledge -> long upper cavern gallery passage!
    const stepX = baseX + 1.0;
    const stepY = baseY + 2.55;
    platforms.push({
      id: `${idPrefix}-csp-step`,
      x: stepX,
      y: stepY,
      w: 3.4,
      h: 0.9,
      kind: 'solid',
      colorIndex: 2,
      tier: 'upper',
    });
    const galX = baseX + 5.8;
    const galY = baseY + 3.6;
    const galW = 8.4;
    platforms.push({
      id: `${idPrefix}-csp-gal`,
      x: galX,
      y: galY,
      w: galW,
      h: 0.9,
      kind: 'solid',
      colorIndex: 2,
      tier: 'upper',
    });
    // Flying crystal bat patrolling above the gap into the gallery
    slimes.push({
      id: `${idPrefix}-csp-fly`,
      x: galX - 0.9,
      y: galY + 1.3,
      minX: stepX + 1.6,
      maxX: galX + 1.4,
      speed: 1.2 + world * 0.12,
      dir: 1,
      kind: 'flying',
      bobRange: 0.55,
      bobSpeed: 2.8,
      bobPhase: rng() * Math.PI * 2,
    });
    // Clean centered 3-coin crown with glowing blue center on the high gallery!
    addCoinCrown(studs, `${idPrefix}-csp-ug`, galX + galW * 0.5, galY + 1.85, true);

    // Sculpted overhead cavern roof hanging above the upper passage
    platforms.push({
      id: `${idPrefix}-csp-ceil`,
      x: baseX - 0.6,
      y: galY + 4.4,
      w: baseW + 1.2,
      h: 1.4,
      kind: 'solid',
      colorIndex: 3,
      tier: 'ceiling',
    });

    return { exitX: baseX + baseW, exitY: baseY };
  }

  if (piece === 'cave-vault-pillars') {
    // Subterranean chasm with stepped stone pillars + high ceiling-hugger passage (double-jump friendly!)
    let x = startX;
    let y = clampY(startY);
    const pillarDefs = [
      { gap: 2.3, w: 3.8, dy: 0.4 },
      { gap: 2.5, w: 4.2, dy: 1.4 },
      { gap: 2.4, w: 4.0, dy: 0.2 },
    ];
    const startPillarX = x + pillarDefs[0].gap;
    pillarDefs.forEach((pd, i) => {
      const nextY = clampY(startY + pd.dy);
      const px = x + pd.gap;
      platforms.push({
        id: `${idPrefix}-cvp-p${i}`,
        x: px,
        y: nextY,
        w: pd.w,
        h: 1,
        kind: 'solid',
        colorIndex: 3,
        tier: 'main',
      });
      if (i === 1) {
        addGapArc(studs, `${idPrefix}-cvp-g${i}`, x, px, Math.max(y, nextY) + 1.95, 1.2, 3);
      }
      x = px + pd.w;
      y = nextY;
    });

    // Flying bat hovering between the middle pillars (fun stomp boost to the upper passage!)
    slimes.push({
      id: `${idPrefix}-cvp-fly`,
      x: startPillarX + 6.5,
      y: clampY(startY + 2.9),
      minX: startPillarX + 3.6,
      maxX: startPillarX + 9.4,
      speed: 1.3 + world * 0.12,
      dir: -1,
      kind: 'flying',
      bobRange: 0.5,
      bobSpeed: 2.5,
      bobPhase: rng() * Math.PI * 2,
    });

    // High subterranean skyway passage spanning across the chasm!
    const highX = startPillarX + 3.2;
    const highY = clampY(startY + 4.0);
    const highW = 8.2;
    platforms.push({
      id: `${idPrefix}-cvp-high`,
      x: highX,
      y: highY,
      w: highW,
      h: 0.9,
      kind: 'solid',
      colorIndex: 2,
      tier: 'upper',
    });
    addCoinDiamond(studs, `${idPrefix}-cvp-dia`, highX + highW * 0.5, highY + 2.55, true);

    // Overhead vaulted cave roof
    platforms.push({
      id: `${idPrefix}-cvp-ceil`,
      x: startPillarX - 1.0,
      y: highY + 4.3,
      w: x - startPillarX + 2.0,
      h: 1.4,
      kind: 'solid',
      colorIndex: 3,
      tier: 'ceiling',
    });

    return { exitX: x, exitY: y };
  }

  if (piece === 'stepping-stones') {
    let x = startX;
    let y = startY;
    const steps = [1.0, 2.0, 1.2, 0.2];
    steps.forEach((dy, i) => {
      const gap = 2.2 + (i % 2) * 0.45;
      const w = 3.2 + (i === 1 ? 0.8 : 0.3);
      const nextY = clampY(startY + dy);
      const px = x + gap;
      platforms.push({
        id: `${idPrefix}-ss-${i}`,
        x: px,
        y: nextY,
        w,
        h: 1,
        kind: 'solid',
        colorIndex: i % 4,
        tier: 'main',
      });
      if (i === 0 || i === 2) {
        addGapArc(studs, `${idPrefix}-ssg-${i}`, x, px, Math.max(y, nextY) + 1.95, 1.2, 3);
      }
      if (i === 1) {
        // Tidy centered 3-coin crown with glowing blue peak above the highest stone!
        addCoinCrown(studs, `${idPrefix}-ssd`, px + w * 0.5, nextY + 2.2, true);
      }
      x = px + w;
      y = nextY;
    });
    return { exitX: x, exitY: y };
  }

  if (piece === 'twin-deck') {
    const gap = 2.3;
    const baseX = startX + gap;
    const baseY = clampY(startY);
    const baseW = 14.5;
    platforms.push({
      id: `${idPrefix}-td-low`,
      x: baseX,
      y: baseY,
      w: baseW,
      h: 1,
      kind: 'solid',
      colorIndex: 0,
      tier: 'main',
    });

    // Two staggered recessed upper-tier decks above the lower avenue!
    const u1X = baseX + 1.4;
    const u1Y = baseY + 2.7;
    const u1W = 4.6;
    platforms.push({
      id: `${idPrefix}-td-up1`,
      x: u1X,
      y: u1Y,
      w: u1W,
      h: 0.9,
      kind: 'solid',
      colorIndex: 2,
      tier: 'upper',
    });
    addCoinRow(studs, `${idPrefix}-td-ut1`, u1X + u1W * 0.5, u1Y + 1.85, 3);

    const u2X = baseX + 8.0;
    const u2Y = baseY + 3.35;
    const u2W = 5.4;
    platforms.push({
      id: `${idPrefix}-td-up2`,
      x: u2X,
      y: u2Y,
      w: u2W,
      h: 0.9,
      kind: 'solid',
      colorIndex: 3,
      tier: 'upper',
    });
    addCoinCrown(studs, `${idPrefix}-td-ug2`, u2X + u2W * 0.5, u2Y + 1.85, true);

    // Front: small vaultable slime (run right through to front-flip somersault!)
    slimes.push({
      id: `${idPrefix}-td-sl1`,
      x: baseX + 5.2,
      y: baseY + 1,
      minX: baseX + 2.2,
      maxX: baseX + 6.8,
      speed: 1.0 + world * 0.14,
      dir: -1,
      kind: 'small',
    });
    // Back: big heavy brick brute (hurts on side contact!)
    if (world >= 2) {
      slimes.push({
        id: `${idPrefix}-td-sl2`,
        x: baseX + 11.4,
        y: baseY + 1,
        minX: baseX + 8.4,
        maxX: baseX + 13.0,
        speed: 0.95 + world * 0.12,
        dir: 1,
        kind: 'big',
      });
    }
    // Mid-air flying winged bot patrolling between upper decks!
    slimes.push({
      id: `${idPrefix}-td-fly`,
      x: baseX + 7.1,
      y: u1Y + 1.65,
      minX: u1X + 2.8,
      maxX: u2X + 1.4,
      speed: 1.25 + world * 0.1,
      dir: -1,
      kind: 'flying',
      bobRange: 0.5,
      bobSpeed: 2.6,
      bobPhase: rng() * Math.PI * 2,
    });
    return { exitX: baseX + baseW, exitY: baseY };
  }

  if (piece === 'bounce-garden') {
    const gap = 2.2;
    const spr1X = startX + gap;
    const spr1Y = clampY(startY);
    platforms.push({
      id: `${idPrefix}-bg-s1`,
      x: spr1X,
      y: spr1Y,
      w: 3.6,
      h: 1,
      kind: 'spring',
      colorIndex: 3,
      tier: 'main',
    });

    // Safe lower lane underneath in case the player drops short
    const lowX = spr1X + 5.6;
    const lowW = 9.2;
    platforms.push({
      id: `${idPrefix}-bg-low`,
      x: lowX,
      y: spr1Y - 0.2,
      w: lowW,
      h: 1,
      kind: 'solid',
      colorIndex: 1,
      tier: 'main',
    });
    addCoinRow(studs, `${idPrefix}-bg-lt`, lowX + 3.0, spr1Y + 1.75, 3);
    // Cute flying bot hovering low on the ground lane (fun stomp bounce!)
    slimes.push({
      id: `${idPrefix}-bg-fly`,
      x: lowX + 7.2,
      y: spr1Y + 1.9,
      minX: lowX + 4.8,
      maxX: lowX + lowW - 1.0,
      speed: 1.15 + world * 0.1,
      dir: -1,
      kind: 'flying',
      bobRange: 0.45,
      bobSpeed: 2.5,
      bobPhase: rng() * Math.PI * 2,
    });

    // High sky terrace reached cleanly by the spring pad!
    const skyX = spr1X + 4.4;
    const skyY = spr1Y + 3.25;
    const skyW = 8.4;
    platforms.push({
      id: `${idPrefix}-bg-sky`,
      x: skyX,
      y: skyY,
      w: skyW,
      h: 0.9,
      kind: 'solid',
      colorIndex: 2,
      tier: 'upper',
    });
    addGapArc(studs, `${idPrefix}-bg-arc`, spr1X + 1.8, skyX + 1.2, spr1Y + 3.1, 1.7, 3);
    addCoinDiamond(studs, `${idPrefix}-bg-dia`, skyX + skyW * 0.55, skyY + 2.6, true);

    return { exitX: lowX + lowW, exitY: spr1Y - 0.2 };
  }

  if (piece === 'pyramid-ruins') {
    const gap = 2.4;
    const baseX = startX + gap;
    const baseY = clampY(startY);
    const baseW = 12.8;
    platforms.push({
      id: `${idPrefix}-pr-0`,
      x: baseX,
      y: baseY,
      w: baseW,
      h: 1,
      kind: 'solid',
      colorIndex: 1,
      tier: 'main',
    });

    // Mid terrace (recessed behind!)
    const midW = 8.2;
    const midX = baseX + (baseW - midW) * 0.5;
    const midY = baseY + 2.4;
    platforms.push({
      id: `${idPrefix}-pr-1`,
      x: midX,
      y: midY,
      w: midW,
      h: 0.9,
      kind: 'solid',
      colorIndex: 2,
      tier: 'upper',
    });

    // Summit pinnacle terrace (recessed behind!)
    const topW = 4.2;
    const topX = baseX + (baseW - topW) * 0.5;
    const topY = baseY + 4.8;
    platforms.push({
      id: `${idPrefix}-pr-2`,
      x: topX,
      y: topY,
      w: topW,
      h: 0.9,
      kind: 'solid',
      colorIndex: 3,
      tier: 'upper',
    });

    addCoinRow(studs, `${idPrefix}-pr-mid`, midX + midW * 0.5, midY + 1.85, 3);
    addCoinCrown(studs, `${idPrefix}-pr-top`, topX + topW * 0.5, topY + 1.85, true);

    slimes.push({
      id: `${idPrefix}-pr-sl`,
      x: baseX + baseW * 0.5,
      y: baseY + 1,
      minX: baseX + 2.0,
      maxX: baseX + baseW - 2.0,
      speed: 0.95 + world * 0.14,
      dir: rng() < 0.5 ? 1 : -1,
      kind: 'big',
    });
    return { exitX: baseX + baseW, exitY: baseY };
  }

  if (piece === 'crumble-bridge') {
    let x = startX;
    const y = clampY(startY);
    const firstX = x + 2.4;
    const w = 4.8;
    platforms.push({
      id: `${idPrefix}-cb-0`,
      x: firstX,
      y,
      w,
      h: 1,
      kind: 'crumble',
      colorIndex: 2,
      tier: 'main',
      crumbleDelay: 0.52,
    });

    const secondX = firstX + w + 2.2;
    platforms.push({
      id: `${idPrefix}-cb-1`,
      x: secondX,
      y,
      w,
      h: 1,
      kind: 'crumble',
      colorIndex: 2,
      tier: 'main',
      crumbleDelay: 0.52,
    });
    addGapArc(studs, `${idPrefix}-cb-a1`, firstX + w, secondX, y + 1.95, 1.2, 3);

    // Optional solid upper bypass skyway above the crumbling viaduct!
    const bypassX = firstX + 1.8;
    const bypassW = 8.4;
    const bypassY = y + 2.9;
    platforms.push({
      id: `${idPrefix}-cb-up`,
      x: bypassX,
      y: bypassY,
      w: bypassW,
      h: 0.9,
      kind: 'solid',
      colorIndex: 0,
      tier: 'upper',
    });
    addCoinRow(studs, `${idPrefix}-cb-ut`, bypassX + bypassW * 0.5, bypassY + 1.85, 4);

    x = secondX + w;
    return { exitX: x, exitY: y };
  }

  if (piece === 'moving-express') {
    const gap = 2.1;
    const liftX = startX + gap;
    const liftY = clampY(startY + 0.4);
    const liftW = 4.6;
    platforms.push({
      id: `${idPrefix}-mx-y`,
      x: liftX,
      y: liftY,
      w: liftW,
      h: 1,
      kind: 'moving-y',
      colorIndex: 1,
      tier: 'main',
      moveRange: 1.05,
      moveSpeed: 1.45,
      movePhase: rng() * Math.PI * 2,
    });

    const shutX = liftX + liftW + 2.4;
    const shutY = clampY(liftY + 0.8);
    const shutW = 4.8;
    platforms.push({
      id: `${idPrefix}-mx-x`,
      x: shutX,
      y: shutY,
      w: shutW,
      h: 1,
      kind: 'moving-x',
      colorIndex: 2,
      tier: 'main',
      moveRange: 0.95,
      moveSpeed: 1.35,
      movePhase: rng() * Math.PI * 2,
    });
    addGapArc(studs, `${idPrefix}-mx-a1`, liftX + liftW, shutX, shutY + 2.1, 1.25, 3);

    // Bonus upper cloud ledge floating overhead
    const upX = liftX + 2.4;
    const upW = 5.4;
    platforms.push({
      id: `${idPrefix}-mx-up`,
      x: upX,
      y: shutY + 2.9,
      w: upW,
      h: 0.9,
      kind: 'solid',
      colorIndex: 3,
      tier: 'upper',
    });
    addCoinCrown(studs, `${idPrefix}-mx-ug`, upX + upW * 0.5, shutY + 4.75, true);

    return { exitX: shutX + shutW, exitY: shutY };
  }

  // Default: 'wave-roller' — undulating Mario-style rolling brick hills!
  let x = startX;
  let y = startY;
  const hills = [
    { w: 5.6, dy: 0.9, upper: false },
    { w: 7.4, dy: 1.8, upper: true },
    { w: 6.2, dy: 0.6, upper: false },
  ];
  hills.forEach((hDef, i) => {
    const gap = 2.1 + (i === 1 ? 0.35 : 0);
    const nextY = clampY(startY + hDef.dy - 0.3);
    const px = x + gap;
    platforms.push({
      id: `${idPrefix}-wr-${i}`,
      x: px,
      y: nextY,
      w: hDef.w,
      h: 1,
      kind: 'solid',
      colorIndex: (i + world) % 4,
      tier: 'main',
    });
    if (hDef.upper) {
      const uw = 4.8;
      const ux = px + (hDef.w - uw) * 0.5;
      const uy = nextY + 2.6;
      platforms.push({
        id: `${idPrefix}-wru-${i}`,
        x: ux,
        y: uy,
        w: uw,
        h: 0.9,
        kind: 'solid',
        colorIndex: (i + 2) % 4,
        tier: 'upper',
      });
      addCoinCrown(studs, `${idPrefix}-wrut-${i}`, ux + uw * 0.5, uy + 1.85, true);
    } else if (i === 0) {
      addCoinRow(studs, `${idPrefix}-wrt-${i}`, px + hDef.w * 0.5, nextY + 1.95, 3);
    } else {
      addGapArc(studs, `${idPrefix}-wrg-${i}`, x, px, Math.max(y, nextY) + 1.95, 1.25, 3);
    }
    x = px + hDef.w;
    y = nextY;
  });
  return { exitX: x, exitY: y };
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

  const levelId = `w${world}-l${levelNumber}`;
  const isFullCave = FULL_CAVE_LEVEL_IDS.has(levelId);

  let cursorX = -3;
  let cursorY = 0;

  // Starting safe terrace
  const startLen = 10.5;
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
  if (isFullCave) {
    platforms.push({
      id: `w${world}l${levelNumber}s${stretchIndex}-start-ceil`,
      x: cursorX - 2,
      y: cursorY + 7.2,
      w: startLen + 4,
      h: 1.4,
      kind: 'solid',
      colorIndex: 3,
      tier: 'ceiling',
    });
  }
  addCoinRow(studs, 'start', cursorX + 6.8, cursorY + 1.95, 3);
  cursorX += startLen;

  // Pick this stretch's curated 3-set-piece playlist (World 1 Level 1 stays 100% pure sunny grass!)
  const basePlaylist = isFullCave
    ? FULL_CAVE_PLAYLISTS[stretchIndex]
    : WORLD_PLAYLISTS[world][stretchIndex];
  const rotated: SetPieceType[] = isFullCave
    ? basePlaylist
    : basePlaylist.map((_, i) => {
        if (world === 1 && levelNumber === 1 && basePlaylist[i] === 'cave-chimney') {
          return 'bounce-garden';
        }
        // Keep cave chimneys on their signature middle slot; rotate surrounding pieces per level
        if (basePlaylist[i] === 'cave-chimney') return 'cave-chimney';
        const nextIdx = (i + (levelNumber - 1)) % basePlaylist.length;
        const candidate = basePlaylist[nextIdx];
        return candidate === 'cave-chimney' ? basePlaylist[i] : candidate;
      });

  rotated.forEach((piece, idx) => {
    const res = addSetPiece(
      piece,
      `w${world}l${levelNumber}s${stretchIndex}-p${idx}`,
      world,
      cursorX,
      cursorY,
      rng,
      platforms,
      studs,
      slimes,
      caveZones,
    );
    cursorX = res.exitX;
    cursorY = res.exitY;
  });

  // Final terrace with Mario-style 2D entry pipe (stretches 0, 1) or checkered flag (stretch 2)
  const finalGap = 2.6;
  const endPlatX = cursorX + finalGap;
  const endPlatY = Math.max(0, Math.min(1.8, cursorY));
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
  if (isFullCave) {
    platforms.push({
      id: `w${world}l${levelNumber}s${stretchIndex}-end-ceil`,
      x: endPlatX - 1.5,
      y: endPlatY + 7.5,
      w: endPlatW + 4,
      h: 1.4,
      kind: 'solid',
      colorIndex: 3,
      tier: 'ceiling',
    });
  }
  // Clean 3-coin lead-in row centered neatly before the finish pipe/flag
  addCoinRow(studs, 'end-lead', endPlatX + 2.5, endPlatY + 1.95, 3);
  // Guarantee every stretch has at least one rare glowing blue coin (worth 10)
  if (!studs.some((s) => s.kind === 'blue')) {
    addBlueCoin(studs, `w${world}l${levelNumber}s${stretchIndex}-bonus-blue`, endPlatX + 2.5, endPlatY + 3.4);
  }

  const cleanStuds = sanitizeStuds(studs, platforms);

  // Place 2 random power-ups above solid platforms spaced across the stretch, strictly clear of all coins & walls!
  const powerUps: RunnerPowerUp[] = [];
  const powerKinds: PowerUpKind[] = ['invincibility', 'lasers', 'infinite-jumps'];
  const walls = platforms.filter((p) => p.kind === 'wall');
  const isClearOfCoinsAndWalls = (cx: number, cy: number, minCoinDist: number): boolean => {
    for (const s of cleanStuds) {
      const dx = s.x - cx;
      const dy = s.y - cy;
      if (dx * dx + dy * dy < minCoinDist * minCoinDist) return false;
    }
    for (const w of walls) {
      if (cx > w.x - 1.2 && cx < w.x + w.w + 1.2 && cy > w.y - 0.8 && cy < w.y + w.h + 1.2) {
        return false;
      }
    }
    return true;
  };

  const candidates = platforms.filter(
    (p) =>
      p.kind === 'solid' &&
      p.tier !== 'ceiling' &&
      p.w >= 3.2 &&
      p.x > 6 &&
      p.x + p.w < endPlatX - 1.5,
  );
  if (candidates.length > 0) {
    const pickCount = candidates.length >= 3 ? 2 : 1;
    const usedPlatIds = new Set<string>();
    for (let i = 0; i < pickCount; i++) {
      const baseIdx = Math.min(
        candidates.length - 1,
        Math.floor(((i + 0.35 + rng() * 0.3) / pickCount) * candidates.length),
      );
      let placed = false;
      for (let step = 0; step < candidates.length && !placed; step++) {
        const plat = candidates[(baseIdx + step) % candidates.length];
        if (usedPlatIds.has(plat.id)) continue;
        // Try several horizontal & height offsets to avoid overlapping any coins
        const trySpots: [number, number][] = [
          [plat.x + plat.w * 0.5, plat.y + plat.h + 2.0],
          [plat.x + plat.w * 0.28, plat.y + plat.h + 1.9],
          [plat.x + plat.w * 0.72, plat.y + plat.h + 1.9],
          [plat.x + plat.w * 0.5, plat.y + plat.h + 3.1],
        ];
        for (const [px, py] of trySpots) {
          if (px < plat.x + 0.8 || px > plat.x + plat.w - 0.8) continue;
          if (!isClearOfCoinsAndWalls(px, py, 1.65)) continue;
          if (powerUps.some((pu) => Math.hypot(pu.x - px, pu.y - py) < 5.0)) continue;
          const kind = powerKinds[Math.floor(rng() * powerKinds.length)];
          powerUps.push({
            id: `w${world}l${levelNumber}s${stretchIndex}-pu-${i}`,
            x: px,
            y: py,
            kind,
          });
          usedPlatIds.add(plat.id);
          placed = true;
          break;
        }
      }
    }
  }

  // Spawn rich interactive world-themed scenery props (disabled until Nano Banana sprite sheets are ready)
  const sceneryProps: RunnerSceneryProp[] = [];
  if (ENABLE_SCENERY_PROPS) {
  const worldDefs = WORLD_SCENERY_PROPS[world] ?? WORLD_SCENERY_PROPS[1];
  const propHostPlats = platforms.filter(
    (p) =>
      (p.kind === 'solid' || p.kind === 'pipe-base') &&
      p.tier !== 'ceiling' &&
      p.w >= 2.8 &&
      p.x + p.w > 4.2,
  );

  // Rotate prop order per level & stretch so every run showcases all 5 novel world elements!
  const startPropOffset = (levelNumber * 2 + stretchIndex) % worldDefs.length;
  let propCounter = 0;

  for (let pi = 0; pi < propHostPlats.length && sceneryProps.length < 7; pi++) {
    const plat = propHostPlats[pi];
    // Skip starting spawn zone & finish pipe zone
    const safeMinX = Math.max(plat.x + 0.95, 3.5);
    const safeMaxX = Math.min(plat.x + plat.w - 0.95, endPlatX + 3.4);
    if (safeMaxX - safeMinX < 0.5) continue;

    // Long platforms can host up to 2 well-spaced props; shorter ledges host 1
    const slotsForPlat = plat.w >= 8.2 ? [0.24, 0.76] : [0.5];
    for (const slotCenter of slotsForPlat) {
      if (sceneryProps.length >= 7) break;
      const def = worldDefs[(startPropOffset + propCounter) % worldDefs.length];
      const tryFracs = [
        slotCenter,
        Math.max(0.1, slotCenter - 0.16),
        Math.min(0.9, slotCenter + 0.16),
        0.5,
        0.2,
        0.8,
      ];
      for (const frac of tryFracs) {
        const cx = safeMinX + (safeMaxX - safeMinX) * frac;
        const baseY = def.floating ? plat.y + plat.h + 1.55 : plat.y + plat.h;
        const centerY = baseY + def.hitH * 0.5;

        // Stay well clear of cave walls, power-ups, coins, and neighboring props
        let conflict = false;
        for (const w of walls) {
          if (cx > w.x - 1.5 && cx < w.x + w.w + 1.5 && baseY < w.y + w.h + 1.0 && baseY + def.h > w.y - 0.5) {
            conflict = true;
            break;
          }
        }
        if (conflict) continue;

        if (powerUps.some((pu) => Math.hypot(pu.x - cx, pu.y - centerY) < 2.0)) continue;
        if (sceneryProps.some((sp) => Math.hypot(sp.x - cx, sp.y - baseY) < 3.6)) continue;
        if (cleanStuds.some((st) => Math.hypot(st.x - cx, st.y - centerY) < 1.15)) continue;

        // Keep clear of ceiling overhead if in a cave
        const ceilingBlocked = platforms.some(
          (c) =>
            c.tier === 'ceiling' &&
            cx > c.x - 0.5 &&
            cx < c.x + c.w + 0.5 &&
            baseY + def.h + 1.1 > c.y,
        );
        if (ceilingBlocked) continue;

        sceneryProps.push({
          id: `w${world}l${levelNumber}s${stretchIndex}-prop-${propCounter++}`,
          typeId: def.typeId,
          interaction: def.interaction,
          x: cx,
          y: baseY,
          w: def.w,
          h: def.h,
          hitW: def.hitW,
          hitH: def.hitH,
          accentColor: def.accentColor,
          bonusValue: def.bonusValue,
          floating: def.floating,
        });
        break;
      }
    }
  }
  }

  // Add charming little stepped side ledges on some wide solid platforms!
  const ledgeHosts = platforms.filter(
    (p) =>
      p.kind === 'solid' &&
      p.tier === 'main' &&
      p.w >= 5.6 &&
      p.x > 6 &&
      p.x + p.w < endPlatX - 2,
  );
  let ledgeCount = 0;
  for (let i = 0; i < ledgeHosts.length && ledgeCount < 3; i++) {
    if ((i + stretchIndex) % 2 !== 0) continue;
    const host = ledgeHosts[i];
    const ledgeW = 1.95;
    const ledgeH = 0.62;
    const sideRight = (i + levelNumber) % 2 === 0;
    const lx = sideRight ? host.x + host.w - ledgeW + 0.55 : host.x - 0.55;
    const ly = host.y + host.h + 1.85;
    const hitsWallOrCeil = platforms.some(
      (o) =>
        (o.kind === 'wall' || o.tier === 'ceiling' || o.tier === 'upper') &&
        lx < o.x + o.w + 0.6 &&
        lx + ledgeW > o.x - 0.6 &&
        ly < o.y + o.h + 1.1 &&
        ly + ledgeH > o.y - 0.8,
    );
    if (hitsWallOrCeil) continue;
    platforms.push({
      id: `w${world}l${levelNumber}s${stretchIndex}-ledge-${ledgeCount++}`,
      x: lx,
      y: ly,
      w: ledgeW,
      h: ledgeH,
      kind: 'solid',
      colorIndex: (host.colorIndex + 1) % 4,
      tier: 'upper',
    });
  }

  // Spawn extra flying winged mobs wherever there is generous open airspace!
  const mainSorted = platforms
    .filter((p) => (p.tier ?? 'main') === 'main')
    .sort((a, b) => a.x - b.x);
  let extraFlyers = 0;
  for (let i = 0; i < mainSorted.length && extraFlyers < 3; i++) {
    const p = mainSorted[i];
    if (p.x < 9 || p.x + p.w > endPlatX - 2) continue;
    const fx = p.x + p.w * 0.5;
    const fy = p.y + p.h + (isFullCave ? 2.5 : 3.25);
    const hasHeadroom = !platforms.some(
      (o) =>
        (o.kind === 'wall' || o.tier === 'ceiling' || o.tier === 'upper') &&
        fx > o.x - 1.6 &&
        fx < o.x + o.w + 1.6 &&
        fy > o.y - 1.4 &&
        fy < o.y + o.h + 1.6,
    );
    if (!hasHeadroom) continue;
    if (slimes.some((s) => Math.hypot(s.x - fx, s.y - fy) < 4.5)) continue;
    if (powerUps.some((pu) => Math.hypot(pu.x - fx, pu.y - fy) < 2.2)) continue;
    slimes.push({
      id: `w${world}l${levelNumber}s${stretchIndex}-airfly-${extraFlyers++}`,
      x: fx,
      y: fy,
      minX: Math.max(p.x - 0.6, fx - 2.6),
      maxX: Math.min(p.x + p.w + 0.6, fx + 2.6),
      speed: 1.35 + world * 0.12,
      dir: extraFlyers % 2 === 0 ? 1 : -1,
      kind: 'flying',
      bobRange: 0.6,
      bobSpeed: 2.5,
      bobPhase: rng() * Math.PI * 2,
    });
  }

  // Liquid & cave style determination
  const liquid: LiquidKind | undefined =
    world === 5 ? 'lava' : WATER_LEVEL_IDS.has(levelId) ? 'water' : undefined;
  const caveStyle: CaveStyle = OBSIDIAN_CAVE_LEVEL_IDS.has(levelId) ? 'obsidian' : 'blue';

  // Spikes + 2 world-unique avoidable hazards per stretch (3 distinct avoidable hazards per world!)
  const hazards: RunnerHazard[] = [];
  const hSet = WORLD_HAZARD_SETS[world];

  // 1) Floor spikes placed safely on wide single-level solid platforms (clear of multi-level overlaps, edges, walls, power-ups, and coins)
  let spikeCount = 0;
  const spikePlatforms = [
    ...mainSorted,
    ...platforms
      .filter((p) => p.tier === 'upper' && p.kind === 'solid' && p.w >= 6.0)
      .sort((a, b) => a.x - b.x),
  ];
  for (const p of spikePlatforms) {
    if (spikeCount >= 2) break;
    if (p.kind !== 'solid' || p.w < 5.2 || p.x < 9 || p.x + p.w > endPlatX - 2) continue;
    const sy = p.y + p.h;
    const candidates = spikeCount === 0 ? [0.56, 0.4, 0.68] : [0.44, 0.62, 0.34];
    for (const frac of candidates) {
      const sx = p.x + p.w * frac;
      if (sx < p.x + 1.6 || sx > p.x + p.w - 1.6) continue;
      const hasMultiLevelOverlap = platforms.some(
        (o) =>
          o.id !== p.id &&
          o.kind !== 'wall' &&
          sx > o.x - 0.8 &&
          sx < o.x + o.w + 0.8 &&
          o.y >= sy - 0.2 &&
          o.y < sy + 3.8,
      );
      const blocked =
        hasMultiLevelOverlap ||
        walls.some((w) => sx > w.x - 1.8 && sx < w.x + w.w + 1.8) ||
        powerUps.some((pu) => Math.hypot(pu.x - sx, pu.y - sy) < 2.2) ||
        cleanStuds.some((st) => Math.abs(st.x - sx) < 0.72 && st.y > sy - 0.1 && st.y < sy + 0.82);
      if (blocked) continue;
      hazards.push({
        id: `w${world}l${levelNumber}s${stretchIndex}-spk-${spikeCount++}`,
        kind: 'spikes',
        x: sx,
        y: sy,
        w: 1.35,
        h: 0.58,
        motion: 'static',
      });
      break;
    }
  }

  // 2) Vertical bobbing hazard (leaping fireballs out of lava, leaping fish/pufferfish out of water, hawks, spores, sparks, ghost flames!)
  let bobCount = 0;
  for (let i = 1; i < mainSorted.length && bobCount < 2; i++) {
    const prev = mainSorted[i - 1];
    const curr = mainSorted[i];
    const gap = curr.x - (prev.x + prev.w);
    if (gap < 1.7 || gap > 4.6) continue;
    if (prev.x + prev.w < 8 || curr.x > endPlatX - 1) continue;
    const gx = prev.x + prev.w + gap * 0.5;
    const leapFromLiquid = liquid === 'lava' || liquid === 'water';
    const baseY = leapFromLiquid ? 0.85 : Math.min(prev.y, curr.y) + 2.2;
    const range = leapFromLiquid ? 2.4 : 1.55;
    if (
      platforms.some(
        (c) => c.tier === 'ceiling' && gx > c.x - 0.8 && gx < c.x + c.w + 0.8 && baseY + range + 0.8 > c.y,
      )
    ) {
      continue;
    }
    const bobberKind: HazardKind =
      liquid === 'water' && hSet.bobber === 'hawk' ? 'jumping-fish' : hSet.bobber;
    hazards.push({
      id: `w${world}l${levelNumber}s${stretchIndex}-bob-${bobCount++}`,
      kind: bobberKind,
      x: gx,
      y: baseY,
      w: 0.86,
      h: 0.86,
      motion: 'bob-y',
      range,
      speed: 2.0 + bobCount * 0.3,
      phase: bobCount * 2.1 + stretchIndex * 0.9,
    });
  }

  // 3) Horizontal patroller or orbiting hazard (firebars, sawblades, thorn saws, spiky bees, sea urchins, storm clouds!)
  let moverCount = 0;
  for (let i = 0; i < mainSorted.length && moverCount < 2; i++) {
    const p = mainSorted[i];
    if (p.kind !== 'solid' || p.w < 5.0 || p.x < 12 || p.x + p.w > endPlatX - 2) continue;
    const mx = p.x + p.w * 0.5;
    const my = p.y + p.h + (hSet.moverMotion === 'orbit' ? 2.15 : 2.35);
    if (hazards.some((h) => Math.hypot(h.x - mx, h.y - my) < 5.2)) continue;
    if (
      platforms.some(
        (o) =>
          (o.kind === 'wall' || o.tier === 'ceiling') &&
          mx > o.x - 2.2 &&
          mx < o.x + o.w + 2.2 &&
          my + 1.8 > o.y &&
          my - 1.8 < o.y + o.h,
      )
    ) {
      continue;
    }
    hazards.push({
      id: `w${world}l${levelNumber}s${stretchIndex}-mov-${moverCount++}`,
      kind: hSet.mover,
      x: mx,
      y: my,
      w: 0.92,
      h: 0.92,
      motion: hSet.moverMotion,
      range: hSet.moverMotion === 'orbit' ? 1.55 : 1.9,
      speed: hSet.moverMotion === 'orbit' ? 1.75 : 1.9,
      phase: moverCount * 1.7 + stretchIndex,
    });
  }

  return {
    index: stretchIndex,
    world,
    spawnX: 0,
    spawnY: 1,
    platforms,
    studs: cleanStuds,
    slimes,
    powerUps,
    sceneryProps,
    hazards,
    caveZones: caveZones.length > 0 ? caveZones : undefined,
    isFullCave: isFullCave || undefined,
    caveStyle,
    liquid,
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
