export type WorldId = 1 | 2 | 3 | 4 | 5 | 6;

export type SilentHintMode = 'shown' | 'faded' | 'off';

export interface WorldTheme {
  id: WorldId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  platformColors: string[];
  accentColor: string;
  pipeColor: string;
  roomWallColor: string;
  roomFloorColor: string;
  roomAccentColor: string;
  roomLightColor: string;
  slimeColor: string;
}

export interface WordEntry {
  id: string;
  word: string;
  graphemes: string[];
  syllables: string[];
  silentIndices: number[];
  world: WorldId;
  lookalikes: string[];
  image: string;
}

export type PuzzleType =
  | 'read-to-picture'
  | 'picture-to-word'
  | 'grapheme-scramble'
  | 'syllable-builder'
  | 'missing-brick'
  | 'word-match';

export interface ScrambleBrick {
  id: string;
  text: string;
  isSilent: boolean;
  isDistractor: boolean;
}

export interface ScrambleSlot {
  index: number;
  expected: string;
  isSilent: boolean;
  isAnchor: boolean;
}

export interface WordChoice {
  word: string;
  graphemes: string[];
  syllables: string[];
  silentIndices: number[];
  isTarget: boolean;
}

export interface PictureChoice {
  wordId: string;
  image: string;
  isTarget: boolean;
}

export interface ReadToPicturePuzzle {
  type: 'read-to-picture';
  world: WorldId;
  target: WordEntry;
  choices: PictureChoice[];
  silentHintMode: SilentHintMode;
  syllableTint: boolean;
}

export interface PictureToWordPuzzle {
  type: 'picture-to-word';
  world: WorldId;
  target: WordEntry;
  choices: WordChoice[];
  silentHintMode: SilentHintMode;
  syllableTint: boolean;
}

export interface GraphemeScramblePuzzle {
  type: 'grapheme-scramble';
  world: WorldId;
  target: WordEntry;
  slots: ScrambleSlot[];
  bricks: ScrambleBrick[];
  silentHintMode: SilentHintMode;
  syllableTint: boolean;
}

export interface SyllableBuilderPuzzle {
  type: 'syllable-builder';
  world: WorldId;
  target: WordEntry;
  expectedSyllables: string[];
  bricks: { id: string; text: string; isDistractor: boolean }[];
  silentHintMode: SilentHintMode;
  syllableTint: boolean;
}

export interface MissingBrickPuzzle {
  type: 'missing-brick';
  world: WorldId;
  target: WordEntry;
  blankIndex: number;
  options: { id: string; text: string; isCorrect: boolean }[];
  silentHintMode: SilentHintMode;
  syllableTint: boolean;
}

export interface WordMatchPuzzle {
  type: 'word-match';
  world: WorldId;
  target: WordEntry;
  pairs: {
    wordId: string;
    word: string;
    graphemes: string[];
    syllables: string[];
    silentIndices: number[];
    image: string;
  }[];
  shuffledPictures: { wordId: string; image: string }[];
  silentHintMode: SilentHintMode;
  syllableTint: boolean;
}

export type PuzzleSpec =
  | ReadToPicturePuzzle
  | PictureToWordPuzzle
  | GraphemeScramblePuzzle
  | SyllableBuilderPuzzle
  | MissingBrickPuzzle
  | WordMatchPuzzle;

export type PlatformKind = 'solid' | 'spring' | 'moving-x' | 'moving-y' | 'crumble' | 'pipe-base' | 'wall';

export type PlatformTier = 'main' | 'upper' | 'wall' | 'ceiling';

export interface StretchPlatform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  colorIndex: number;
  tier?: PlatformTier;
  moveRange?: number;
  moveSpeed?: number;
  movePhase?: number;
  crumbleDelay?: number;
}

export interface CaveZone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type StudKind = 'gold' | 'blue';

export interface RunnerStud {
  id: string;
  x: number;
  y: number;
  value: number;
  kind?: StudKind;
}

export type EnemyKind = 'small' | 'big' | 'flying';

export interface RunnerSlime {
  id: string;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: 1 | -1;
  kind?: EnemyKind;
  bobRange?: number;
  bobSpeed?: number;
  bobPhase?: number;
}

export type PowerUpKind = 'invincibility' | 'lasers' | 'infinite-jumps';

export interface RunnerPowerUp {
  id: string;
  x: number;
  y: number;
  kind: PowerUpKind;
}

export type SceneryInteraction = 'bouncy' | 'perch' | 'smash' | 'boost';

export interface RunnerSceneryProp {
  id: string;
  typeId: string;
  interaction: SceneryInteraction;
  x: number;
  y: number;
  w: number;
  h: number;
  hitW: number;
  hitH: number;
  accentColor: string;
  bonusValue: number;
  floating?: boolean;
}

export type LiquidKind = 'lava' | 'water';

export type CaveStyle = 'blue' | 'obsidian';

export type HazardKind =
  | 'spikes'
  | 'hawk'
  | 'jumping-fish'
  | 'spiky-bee'
  | 'pufferfish'
  | 'sea-urchin'
  | 'poison-spore'
  | 'thorn-saw'
  | 'thunder-spark'
  | 'storm-cloud'
  | 'fireball'
  | 'firebar'
  | 'ghost-flame'
  | 'sawblade';

export interface RunnerHazard {
  id: string;
  kind: HazardKind;
  x: number;
  y: number;
  w: number;
  h: number;
  motion: 'static' | 'bob-y' | 'patrol-x' | 'orbit';
  range?: number;
  speed?: number;
  phase?: number;
}

export interface RunnerStretch {
  index: 0 | 1 | 2;
  world: WorldId;
  spawnX: number;
  spawnY: number;
  platforms: StretchPlatform[];
  studs: RunnerStud[];
  slimes: RunnerSlime[];
  powerUps?: RunnerPowerUp[];
  sceneryProps?: RunnerSceneryProp[];
  hazards?: RunnerHazard[];
  caveZones?: CaveZone[];
  isFullCave?: boolean;
  caveStyle?: CaveStyle;
  liquid?: LiquidKind;
  endType: 'pipe' | 'flag';
  endX: number;
  endY: number;
  hasIntroPipe: boolean;
}

export interface LevelSpec {
  id: string;
  world: WorldId;
  levelNumber: 1 | 2 | 3;
  title: string;
  stretches: [RunnerStretch, RunnerStretch, RunnerStretch];
  puzzleTypes: [PuzzleType, PuzzleType, PuzzleType];
  completionBonus: number;
}

export type PartCategory = 'hair' | 'shirt' | 'pants' | 'accessory';

export interface CatalogPart {
  id: string;
  name: string;
  category: PartCategory;
  price: number;
  defaultColor: string;
  style: string;
  accentColor?: string;
}

export interface MinifigLoadout {
  skinColor: string;
  hairId: string;
  hairColor: string;
  shirtId: string;
  shirtColor: string;
  pantsId: string;
  pantsColor: string;
  accessoryId: string;
  accessoryColor: string;
}

export interface SaveState {
  version: 1;
  studs: number;
  unlockedLevelIds: string[];
  completedLevelIds: string[];
  ownedPartIds: string[];
  loadout: MinifigLoadout;
  wordMistakes: Record<string, number>;
  wordSolvedCount: Record<string, number>;
}

export interface ActivePlatformState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  crumbleState: 'idle' | 'shaking' | 'fallen';
  crumbleTimer: number;
}

export interface ActiveSlimeState {
  id: string;
  x: number;
  y: number;
  dir: 1 | -1;
  squished: boolean;
  squishTimer: number;
}

export interface ActiveLaserState {
  id: number;
  x: number;
  y: number;
  vx: number;
  life: number;
}

export interface RunnerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  grounded: boolean;
  facing: 1 | -1;
  wallSlideDir: -1 | 0 | 1;
  lastWallDir: -1 | 0 | 1;
  wallCoyoteTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  airJumpsLeft: number;
  vaultTimer: number;
  hearts: number;
  maxHearts: number;
  invulnTimer: number;
  invinciblePowerTimer: number;
  lasersPowerTimer: number;
  infiniteJumpsPowerTimer: number;
  laserCooldownTimer: number;
  nextLaserId: number;
  lasers: ActiveLaserState[];
  collectedPowerUpIds: Set<string>;
  triggeredPropIds: Set<string>;
  smashedHazardIds: Set<string>;
  respawnFreezeTimer: number;
  runStuds: number;
  collectedStudIds: Set<string>;
  lastSafeX: number;
  lastSafeY: number;
  elapsed: number;
  finished: boolean;
  gameOver: boolean;
  platforms: Record<string, ActivePlatformState>;
  slimes: ActiveSlimeState[];
}

export type RunnerEvent =
  | { type: 'jump' }
  | { type: 'double-jump'; x: number; y: number }
  | { type: 'wall-jump'; x: number; y: number; dir: 1 | -1 }
  | { type: 'ceiling-bonk'; x: number; y: number }
  | { type: 'spring' }
  | { type: 'stud'; id: string; value: number; x: number; y: number; kind?: StudKind }
  | { type: 'powerup'; id: string; kind: PowerUpKind; x: number; y: number }
  | { type: 'prop-interact'; id: string; interaction: SceneryInteraction; x: number; y: number; color: string; value: number }
  | { type: 'laser-fire'; x: number; y: number }
  | { type: 'laser-hit'; id: string; value: number; x: number; y: number }
  | { type: 'star-smash'; id: string; value: number; x: number; y: number }
  | { type: 'slime-bop'; id: string; value: number; x: number; y: number }
  | { type: 'vault'; id: string; x: number; y: number }
  | { type: 'hurt'; heartsLeft: number; reason: 'gap' | 'slime' | 'lava' | 'water' | 'hazard'; x?: number; y?: number }
  | { type: 'respawn'; x: number; y: number }
  | { type: 'game-over' }
  | { type: 'enter-pipe'; x: number; y: number }
  | { type: 'level-finish'; x: number; y: number };

export type GameScreen =
  | 'title'
  | 'map'
  | 'studio'
  | 'runner'
  | 'puzzle'
  | 'level-complete'
  | 'game-over';
