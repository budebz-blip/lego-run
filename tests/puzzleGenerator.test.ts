import { describe, expect, it } from 'vitest';
import { generatePuzzle, pickLevelPuzzleTypes } from '../src/core/puzzleGenerator';
import type { PuzzleType, WorldId } from '../src/core/types';

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORLDS: WorldId[] = [1, 2, 3, 4, 5, 6];
const ALL_TYPES: PuzzleType[] = [
  'read-to-picture',
  'picture-to-word',
  'grapheme-scramble',
  'syllable-builder',
  'missing-brick',
  'word-match',
];

describe('puzzleGenerator', () => {
  it('never picks two identical consecutive puzzle types in a level', () => {
    const rng = mulberry32(42);
    for (const w of WORLDS) {
      for (let lvl = 1; lvl <= 3; lvl++) {
        const types = pickLevelPuzzleTypes(w, lvl, rng);
        expect(types.length).toBe(3);
        expect(types[0]).not.toBe(types[1]);
        expect(types[1]).not.toBe(types[2]);
      }
    }
  });

  it('generates valid specs for all 6 puzzle types across all 6 worlds', () => {
    const rng = mulberry32(123);
    for (const w of WORLDS) {
      for (const type of ALL_TYPES) {
        const p = generatePuzzle(type, w, rng);
        expect(p.type).toBe(type);
        expect(p.world).toBe(w);
      }
    }
  });

  it('never blanks out a silent final letter in missing-brick', () => {
    const rng = mulberry32(777);
    for (const w of WORLDS) {
      for (let i = 0; i < 60; i++) {
        const p = generatePuzzle('missing-brick', w, rng);
        if (p.type !== 'missing-brick') throw new Error('wrong type');
        expect(p.target.silentIndices).not.toContain(p.blankIndex);
        expect(p.options.length).toBeGreaterThanOrEqual(3);
        expect(p.options.filter((o) => o.isCorrect).length).toBe(1);
        const texts = new Set(p.options.map((o) => o.text));
        expect(texts.size).toBe(p.options.length);
      }
    }
  });

  it('keeps multi-letter graphemes intact and anchors silent finals in W1-4 grapheme-scramble', () => {
    const rng = mulberry32(99);
    for (const w of [1, 2, 3, 4] as WorldId[]) {
      for (let i = 0; i < 30; i++) {
        const p = generatePuzzle('grapheme-scramble', w, rng);
        if (p.type !== 'grapheme-scramble') throw new Error('wrong type');
        expect(p.slots.map((s) => s.expected)).toEqual(p.target.graphemes);
        for (const silentIdx of p.target.silentIndices) {
          expect(p.slots[silentIdx].isAnchor).toBe(true);
        }
        const nonAnchorExpected = p.slots.filter((s) => !s.isAnchor).map((s) => s.expected);
        const nonDistractorBricks = p.bricks.filter((b) => !b.isDistractor).map((b) => b.text);
        expect(nonDistractorBricks.sort()).toEqual([...nonAnchorExpected].sort());
      }
    }
  });

  it('uses only multi-syllable words for syllable-builder', () => {
    const rng = mulberry32(55);
    for (const w of WORLDS) {
      for (let i = 0; i < 20; i++) {
        const p = generatePuzzle('syllable-builder', w, rng);
        if (p.type !== 'syllable-builder') throw new Error('wrong type');
        expect(p.expectedSyllables.length).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('produces 3-4 unique choices including target in picture-to-word and read-to-picture', () => {
    const rng = mulberry32(314);
    for (const w of WORLDS) {
      const p2w = generatePuzzle('picture-to-word', w, rng);
      if (p2w.type !== 'picture-to-word') throw new Error('wrong type');
      expect(p2w.choices.length).toBeGreaterThanOrEqual(3);
      expect(p2w.choices.length).toBeLessThanOrEqual(4);
      expect(p2w.choices.filter((c) => c.isTarget).length).toBe(1);
      expect(new Set(p2w.choices.map((c) => c.word)).size).toBe(p2w.choices.length);

      const r2p = generatePuzzle('read-to-picture', w, rng);
      if (r2p.type !== 'read-to-picture') throw new Error('wrong type');
      expect(r2p.choices.length).toBeGreaterThanOrEqual(3);
      expect(r2p.choices.filter((c) => c.isTarget).length).toBe(1);
      expect(new Set(r2p.choices.map((c) => c.wordId)).size).toBe(r2p.choices.length);
    }
  });

  it('biases selection toward words with recorded mistakes', () => {
    const rng = mulberry32(1);
    const mistakes = { lune: 25 };
    let luneHits = 0;
    for (let i = 0; i < 50; i++) {
      const p = generatePuzzle('read-to-picture', 1, rng, mistakes);
      if (p.target.id === 'lune') luneHits++;
    }
    expect(luneHits).toBeGreaterThan(10);
  });

  it('cycles through all 40 words in World 1 before repeating solved words', () => {
    const rng = mulberry32(999);
    const solvedCounts: Record<string, number> = {};
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const p = generatePuzzle('read-to-picture', 1, rng, {}, [], solvedCounts);
      seen.add(p.target.id);
      solvedCounts[p.target.id] = (solvedCounts[p.target.id] ?? 0) + 1;
    }
    expect(seen.size).toBe(40);
  });
});
