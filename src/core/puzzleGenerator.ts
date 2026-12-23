import {
  getSilentHintMode,
  getSyllableTintEnabled,
  getUnlockedGraphemes,
  tokenizeDecodable,
} from './curriculum';
import { getWordsForWorld } from './wordBank';
import type {
  GraphemeScramblePuzzle,
  MissingBrickPuzzle,
  PictureToWordPuzzle,
  PuzzleSpec,
  PuzzleType,
  ReadToPicturePuzzle,
  ScrambleBrick,
  ScrambleSlot,
  SyllableBuilderPuzzle,
  WordEntry,
  WordMatchPuzzle,
  WorldId,
} from './types';

function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickWeightedWord(
  candidates: WordEntry[],
  rng: () => number,
  world: WorldId,
  mastery: Record<string, number>,
  solvedCounts: Record<string, number>,
): WordEntry {
  const weights = candidates.map((entry) => {
    const currentWorldBonus = entry.world === world ? 2.5 : 1.0;
    const mistakeBoost = (mastery[entry.id] ?? 0) * 3.0;
    const seenFactor = 1 / (1 + (solvedCounts[entry.id] ?? 0) * 2.5);
    return (currentWorldBonus + mistakeBoost) * seenFactor;
  });
  const total = weights.reduce((acc, v) => acc + v, 0);
  let r = rng() * total;
  for (let i = 0; i < candidates.length; i++) {
    r -= weights[i];
    if (r <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

function pickTarget(
  world: WorldId,
  rng: () => number,
  mastery: Record<string, number>,
  excludeWordIds: string[],
  solvedCounts: Record<string, number>,
  filter?: (entry: WordEntry) => boolean,
): WordEntry {
  const all = getWordsForWorld(world, true).filter((w) => (filter ? filter(w) : true));
  const excluded = new Set(excludeWordIds);
  const notExcluded = all.filter((w) => !excluded.has(w.id));
  const basePool = notExcluded.length > 0 ? notExcluded : all;

  // Strongly prefer least-solved / never-seen words first (bag-style cycling across all 240 words!)
  // while still reserving ~22% of draws to review words with recorded mistakes.
  let minSolved = Infinity;
  for (const w of basePool) {
    const c = solvedCounts[w.id] ?? 0;
    if (c < minSolved) minSolved = c;
  }
  const leastSeen = basePool.filter((w) => (solvedCounts[w.id] ?? 0) === minSolved);
  const hasMistakesInPool = basePool.some((w) => (mastery[w.id] ?? 0) > 0);
  const reviewMistakesNow = hasMistakesInPool && leastSeen.length < basePool.length && rng() < 0.22;

  const pool = !reviewMistakesNow && leastSeen.length > 0 ? leastSeen : basePool;
  return pickWeightedWord(pool, rng, world, mastery, solvedCounts);
}

const ALL_V1_TYPES: PuzzleType[] = [
  'grapheme-scramble',
  'read-to-picture',
  'picture-to-word',
  'syllable-builder',
  'missing-brick',
  'word-match',
];

export function pickLevelPuzzleTypes(
  world: WorldId,
  levelNumber: number,
  rng: () => number,
): [PuzzleType, PuzzleType, PuzzleType] {
  const hasMultiSyllable = getWordsForWorld(world, true).some((w) => w.syllables.length >= 2);
  const pool = ALL_V1_TYPES.filter((t) => (t === 'syllable-builder' ? hasMultiSyllable : true));

  // Guarantee variety and ensure every level mixes encoding + decoding cleanly
  const encodingPool: PuzzleType[] = hasMultiSyllable
    ? ['grapheme-scramble', 'syllable-builder', 'missing-brick']
    : ['grapheme-scramble', 'missing-brick'];
  const decodingPool: PuzzleType[] = ['read-to-picture', 'picture-to-word', 'word-match'];

  const first = encodingPool[(world + levelNumber) % encodingPool.length];
  const second = decodingPool[Math.floor(rng() * decodingPool.length)];
  const remaining = pool.filter((t) => t !== first && t !== second);
  const third = remaining[Math.floor(rng() * remaining.length)];

  return shuffle([first, second, third], rng) as [PuzzleType, PuzzleType, PuzzleType];
}

function pickGraphemeDistractors(
  target: string,
  excludeSet: Set<string>,
  world: WorldId,
  count: number,
  rng: () => number,
): string[] {
  const unlocked = [...getUnlockedGraphemes(world)].filter(
    (g) => g !== target && !excludeSet.has(g),
  );
  // Prefer graphemes of similar length (multi-letter with multi-letter) for quality distractors
  const sameLen = unlocked.filter((g) => g.length === target.length);
  const others = unlocked.filter((g) => g.length !== target.length);
  const ordered = [...shuffle(sameLen, rng), ...shuffle(others, rng)];
  return ordered.slice(0, count);
}

export function generatePuzzle(
  type: PuzzleType,
  world: WorldId,
  rng: () => number,
  mastery: Record<string, number> = {},
  excludeWordIds: string[] = [],
  solvedCounts: Record<string, number> = {},
): PuzzleSpec {
  const silentHintMode = getSilentHintMode(world);
  const syllableTint = getSyllableTintEnabled(world);

  if (type === 'read-to-picture') {
    const target = pickTarget(world, rng, mastery, excludeWordIds, solvedCounts);
    const excludeSet = new Set(excludeWordIds);
    const allOthers = getWordsForWorld(world, true).filter((w) => w.id !== target.id);
    const freshOthers = shuffle(allOthers.filter((w) => !excludeSet.has(w.id)), rng);
    const seenOthers = shuffle(allOthers.filter((w) => excludeSet.has(w.id)), rng);
    const otherWords = [...freshOthers, ...seenOthers];
    const numChoices = world <= 2 ? 3 : 4;
    const picked = [target, ...otherWords.slice(0, numChoices - 1)];
    const puzzle: ReadToPicturePuzzle = {
      type,
      world,
      target,
      choices: shuffle(
        picked.map((w) => ({ wordId: w.id, image: w.image, isTarget: w.id === target.id })),
        rng,
      ),
      silentHintMode,
      syllableTint,
    };
    return puzzle;
  }

  if (type === 'picture-to-word') {
    const target = pickTarget(world, rng, mastery, excludeWordIds, solvedCounts);
    const numDistractors = world <= 2 ? 2 : 3;
    const distractors = shuffle(target.lookalikes, rng).slice(0, numDistractors);
    const choices = shuffle(
      [
        {
          word: target.word,
          graphemes: target.graphemes,
          syllables: target.syllables,
          silentIndices: target.silentIndices,
          isTarget: true,
        },
        ...distractors.map((alt) => ({
          word: alt,
          graphemes: tokenizeDecodable(alt, world) ?? [...alt],
          syllables: [alt],
          silentIndices: [],
          isTarget: false,
        })),
      ],
      rng,
    );
    const puzzle: PictureToWordPuzzle = {
      type,
      world,
      target,
      choices,
      silentHintMode,
      syllableTint,
    };
    return puzzle;
  }

  if (type === 'grapheme-scramble') {
    const target = pickTarget(world, rng, mastery, excludeWordIds, solvedCounts);
    const isMastered = (solvedCounts[target.id] ?? 0) >= 1;
    const slots: ScrambleSlot[] = target.graphemes.map((g, index) => {
      const isSilent = target.silentIndices.includes(index);
      const isAnchor = isSilent && (world <= 4 || !isMastered);
      return { index, expected: g, isSilent, isAnchor };
    });

    const bricks: ScrambleBrick[] = slots
      .filter((s) => !s.isAnchor)
      .map((s, i) => ({
        id: `t-${i}-${s.expected}`,
        text: s.expected,
        isSilent: s.isSilent,
        isDistractor: false,
      }));

    const extraCount = world >= 4 ? (world === 6 ? 2 : 1) : 0;
    if (extraCount > 0) {
      const usedSet = new Set(target.graphemes);
      const extras = pickGraphemeDistractors(
        target.graphemes[0],
        usedSet,
        world,
        extraCount,
        rng,
      );
      extras.forEach((g, idx) => {
        bricks.push({
          id: `d-${idx}-${g}`,
          text: g,
          isSilent: false,
          isDistractor: true,
        });
      });
    }

    const puzzle: GraphemeScramblePuzzle = {
      type,
      world,
      target,
      slots,
      bricks: shuffle(bricks, rng),
      silentHintMode,
      syllableTint,
    };
    return puzzle;
  }

  if (type === 'syllable-builder') {
    const target = pickTarget(
      world,
      rng,
      mastery,
      excludeWordIds,
      solvedCounts,
      (w) => w.syllables.length >= 2,
    );
    const otherSyllables = shuffle(
      getWordsForWorld(world, true)
        .filter((w) => w.id !== target.id)
        .flatMap((w) => w.syllables)
        .filter((syl) => !target.syllables.includes(syl)),
      rng,
    );
    const uniqueExtras = [...new Set(otherSyllables)].slice(0, world >= 3 ? 2 : 1);
    const bricks = [
      ...target.syllables.map((text, idx) => ({
        id: `syl-${idx}-${text}`,
        text,
        isDistractor: false,
      })),
      ...uniqueExtras.map((text, idx) => ({
        id: `sd-${idx}-${text}`,
        text,
        isDistractor: true,
      })),
    ];

    const puzzle: SyllableBuilderPuzzle = {
      type,
      world,
      target,
      expectedSyllables: [...target.syllables],
      bricks: shuffle(bricks, rng),
      silentHintMode,
      syllableTint,
    };
    return puzzle;
  }

  if (type === 'missing-brick') {
    const target = pickTarget(world, rng, mastery, excludeWordIds, solvedCounts);
    // Silent final letters must NEVER be blanked out (no guessing without audio)
    const eligibleIndices = target.graphemes
      .map((_, idx) => idx)
      .filter((idx) => !target.silentIndices.includes(idx));
    const blankIndex = eligibleIndices[Math.floor(rng() * eligibleIndices.length)];
    const expected = target.graphemes[blankIndex];
    const distractors = pickGraphemeDistractors(expected, new Set([expected]), world, 3, rng);
    const options = shuffle(
      [
        { id: `ok-${expected}`, text: expected, isCorrect: true },
        ...distractors.map((text, idx) => ({
          id: `alt-${idx}-${text}`,
          text,
          isCorrect: false,
        })),
      ],
      rng,
    );
    const puzzle: MissingBrickPuzzle = {
      type,
      world,
      target,
      blankIndex,
      options,
      silentHintMode,
      syllableTint,
    };
    return puzzle;
  }

  // word-match
  const count = world <= 2 ? 2 : 3;
  const target = pickTarget(world, rng, mastery, excludeWordIds, solvedCounts);
  const excludeSet = new Set(excludeWordIds);
  const allMatchOthers = getWordsForWorld(world, true).filter((w) => w.id !== target.id);
  const others = [
    ...shuffle(allMatchOthers.filter((w) => !excludeSet.has(w.id)), rng),
    ...shuffle(allMatchOthers.filter((w) => excludeSet.has(w.id)), rng),
  ].slice(0, count - 1);
  const pairWords = shuffle([target, ...others], rng);
  const pairs = pairWords.map((w) => ({
    wordId: w.id,
    word: w.word,
    graphemes: w.graphemes,
    syllables: w.syllables,
    silentIndices: w.silentIndices,
    image: w.image,
  }));
  const puzzle: WordMatchPuzzle = {
    type: 'word-match',
    world,
    target,
    pairs,
    shuffledPictures: shuffle(
      pairs.map((p) => ({ wordId: p.wordId, image: p.image })),
      rng,
    ),
    silentHintMode,
    syllableTint,
  };
  return puzzle;
}
