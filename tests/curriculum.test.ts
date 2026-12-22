import { describe, expect, it } from 'vitest';
import {
  getSilentHintMode,
  getSyllableTintEnabled,
  getUnlockedGraphemes,
  isWordDecodable,
  tokenizeDecodable,
  WORLD_THEMES,
} from '../src/core/curriculum';
import { WORD_BANK, getWordsForWorld } from '../src/core/wordBank';
import type { WorldId } from '../src/core/types';

const WORLDS: WorldId[] = [1, 2, 3, 4, 5, 6];

describe('curriculum', () => {
  it('defines themes for all 6 worlds', () => {
    for (const w of WORLDS) {
      expect(WORLD_THEMES[w].id).toBe(w);
      expect(WORLD_THEMES[w].platformColors.length).toBeGreaterThan(0);
    }
  });

  it('progressively grows unlocked graphemes across worlds', () => {
    let prev = 0;
    for (const w of WORLDS) {
      const count = getUnlockedGraphemes(w).size;
      expect(count).toBeGreaterThan(prev);
      prev = count;
    }
  });

  it('phases out silent-letter hints across worlds', () => {
    expect(getSilentHintMode(1)).toBe('shown');
    expect(getSilentHintMode(4)).toBe('shown');
    expect(getSilentHintMode(5)).toBe('faded');
    expect(getSilentHintMode(6)).toBe('off');
    expect(getSyllableTintEnabled(1)).toBe(true);
    expect(getSyllableTintEnabled(6)).toBe(false);
  });

  it('rejects graphemes not unlocked in early worlds', () => {
    expect(isWordDecodable(['ch', 'a', 't'], 1)).toBe(false);
    expect(isWordDecodable(['ch', 'a', 't'], 3)).toBe(true);
    expect(isWordDecodable(['b', 'a', 't', 'eau'], 3)).toBe(false);
    expect(isWordDecodable(['b', 'a', 't', 'eau'], 4)).toBe(true);
  });
});

describe('wordBank', () => {
  it('has 20 unique concrete words per world (120 total)', () => {
    const ids = new Set<string>();
    for (const w of WORLDS) {
      const words = getWordsForWorld(w, false);
      expect(words.length).toBe(20);
      for (const entry of words) {
        expect(ids.has(entry.id)).toBe(false);
        ids.add(entry.id);
      }
    }
    expect(WORD_BANK.length).toBe(120);
  });

  it('keeps graphemes, syllables, and canonical spelling consistent', () => {
    for (const entry of WORD_BANK) {
      expect(entry.graphemes.join('')).toBe(entry.word);
      expect(entry.syllables.join('')).toBe(entry.word);
      expect(entry.image).toBe(`/images/words/${entry.id}.png`);
    }
  });

  it('only uses graphemes unlocked in or before each word world', () => {
    for (const entry of WORD_BANK) {
      expect(
        isWordDecodable(entry.graphemes, entry.world),
        `Word "${entry.word}" (${entry.graphemes.join('|')}) not decodable in world ${entry.world}`,
      ).toBe(true);
    }
  });

  it('has valid silentIndices that never silence every grapheme', () => {
    for (const entry of WORD_BANK) {
      expect(entry.silentIndices.length).toBeLessThan(entry.graphemes.length);
      for (const idx of entry.silentIndices) {
        expect(idx).toBeGreaterThanOrEqual(0);
        expect(idx).toBeLessThan(entry.graphemes.length);
      }
    }
  });

  it('has at least 3 distinct, decodable look-alike distractors per word', () => {
    for (const entry of WORD_BANK) {
      expect(entry.lookalikes.length).toBeGreaterThanOrEqual(3);
      const unique = new Set(entry.lookalikes);
      expect(unique.size).toBe(entry.lookalikes.length);
      expect(unique.has(entry.word)).toBe(false);
      for (const alt of entry.lookalikes) {
        expect(
          tokenizeDecodable(alt, entry.world),
          `Distractor "${alt}" for "${entry.word}" not decodable in world ${entry.world}`,
        ).not.toBeNull();
      }
    }
  });
});
