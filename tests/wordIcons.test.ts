import { describe, expect, it } from 'vitest';
import { WORD_BANK } from '../src/core/wordBank';
import { getWordIconSvg, hasWordIcon } from '../src/core/wordIcons';

describe('wordIcons', () => {
  it('provides a dedicated SVG illustration for all 120 words', () => {
    for (const entry of WORD_BANK) {
      expect(hasWordIcon(entry.id), `Missing icon for ${entry.id}`).toBe(true);
      const svg = getWordIconSvg(entry.id);
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    }
  });

  it('contains zero text elements inside any word illustration', () => {
    for (const entry of WORD_BANK) {
      const svg = getWordIconSvg(entry.id);
      expect(svg, `Icon ${entry.id} contains text element`).not.toMatch(/<text\b/i);
    }
  });
});
