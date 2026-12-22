import type { SilentHintMode } from '../core/types';

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Renders a French word with optional alternating syllable color bands and
 * greyed silent final letters (lettres muettes en gris).
 */
export function renderFrenchWordHtml(
  graphemes: string[],
  syllables: string[],
  silentIndices: number[],
  silentHintMode: SilentHintMode,
  syllableTint: boolean,
  compact = false,
): string {
  // Build per-character syllable color index map
  const charSyl: number[] = [];
  syllables.forEach((syl, sIdx) => {
    for (let i = 0; i < syl.length; i++) {
      charSyl.push(sIdx % 2);
    }
  });

  const silentSet = new Set(silentIndices);
  let charPos = 0;
  const spans = graphemes.map((g, gIdx) => {
    const isSilent = silentSet.has(gIdx);
    const sylColorIdx = charSyl[charPos] ?? 0;
    charPos += g.length;

    const classes: string[] = [];
    if (syllableTint && syllables.length >= 2) {
      classes.push(sylColorIdx === 0 ? 'syl-a' : 'syl-b');
    } else {
      classes.push('syl-neutral');
    }
    if (isSilent && silentHintMode === 'shown') {
      classes.push('char-silent');
    } else if (isSilent && silentHintMode === 'faded') {
      classes.push('char-silent-faded');
    }

    return `<span class="${classes.join(' ')}">${escapeHtml(g)}</span>`;
  });

  return `<span class="french-word${compact ? ' compact' : ''}">${spans.join('')}</span>`;
}
