import type { SilentHintMode, WorldId, WorldTheme } from './types';

export const WORLD_THEMES: Record<WorldId, WorldTheme> = {
  1: {
    id: 1,
    name: 'Prairies des Briques',
    subtitle: 'a, e, i, o, u, é · l, r, f, s, m, j, v, z, n',
    skyTop: '#38bdf8',
    skyBottom: '#bae6fd',
    fogColor: '#bae6fd',
    platformColors: ['#22c55e', '#16a34a', '#ef4444', '#facc15'],
    accentColor: '#16a34a',
    pipeColor: '#16a34a',
    roomWallColor: '#334155',
    roomFloorColor: '#475569',
    roomAccentColor: '#22c55e',
    roomLightColor: '#fde68a',
    slimeColor: '#a855f7',
  },
  2: {
    id: 2,
    name: 'Plage de Sable',
    subtitle: 'p, t, d, b, k, c',
    skyTop: '#0ea5e9',
    skyBottom: '#fef08a',
    fogColor: '#fde68a',
    platformColors: ['#facc15', '#f97316', '#06b6d4', '#fb7185'],
    accentColor: '#eab308',
    pipeColor: '#0284c7',
    roomWallColor: '#0c4a6e',
    roomFloorColor: '#155e75',
    roomAccentColor: '#38bdf8',
    roomLightColor: '#bae6fd',
    slimeColor: '#f43f5e',
  },
  3: {
    id: 3,
    name: 'Forêt des Sons',
    subtitle: 'ou, ch, on, oi, â',
    skyTop: '#059669',
    skyBottom: '#a7f3d0',
    fogColor: '#a7f3d0',
    platformColors: ['#15803d', '#92400e', '#ca8a04', '#dc2626'],
    accentColor: '#15803d',
    pipeColor: '#ea580c',
    roomWallColor: '#451a03',
    roomFloorColor: '#78350f',
    roomAccentColor: '#f59e0b',
    roomLightColor: '#fde68a',
    slimeColor: '#84cc16',
  },
  4: {
    id: 4,
    name: 'Ciel en Nuages',
    subtitle: 'an, en, in, ain, au, eau, g',
    skyTop: '#6366f1',
    skyBottom: '#e0e7ff',
    fogColor: '#e0e7ff',
    platformColors: ['#f8fafc', '#60a5fa', '#f472b6', '#facc15'],
    accentColor: '#3b82f6',
    pipeColor: '#8b5cf6',
    roomWallColor: '#312e81',
    roomFloorColor: '#4338ca',
    roomAccentColor: '#f472b6',
    roomLightColor: '#e0e7ff',
    slimeColor: '#06b6d4',
  },
  5: {
    id: 5,
    name: 'Caverne de Lave',
    subtitle: 'ai, ei, eu, è, ê, qu, gu, gn · bl, tr, fl, pr',
    skyTop: '#7f1d1d',
    skyBottom: '#fb923c',
    fogColor: '#fdba74',
    platformColors: ['#dc2626', '#44403c', '#f97316', '#eab308'],
    accentColor: '#dc2626',
    pipeColor: '#475569',
    roomWallColor: '#292524',
    roomFloorColor: '#44403c',
    roomAccentColor: '#f97316',
    roomLightColor: '#fed7aa',
    slimeColor: '#ef4444',
  },
  6: {
    id: 6,
    name: 'Château Royal',
    subtitle: 'ç, c/g doux, er, ez',
    skyTop: '#4c1d95',
    skyBottom: '#c4b5fd',
    fogColor: '#ddd6fe',
    platformColors: ['#64748b', '#7c3aed', '#eab308', '#e11d48'],
    accentColor: '#7c3aed',
    pipeColor: '#db2777',
    roomWallColor: '#3b0764',
    roomFloorColor: '#581c87',
    roomAccentColor: '#facc15',
    roomLightColor: '#fef08a',
    slimeColor: '#ec4899',
  },
};

export const UNLOCKED_GRAPHEMES_BY_WORLD: Record<WorldId, string[]> = {
  1: ['a', 'e', 'i', 'o', 'u', 'é', 'l', 'r', 'f', 's', 'm', 'j', 'v', 'z', 'n'],
  2: ['p', 't', 'd', 'b', 'k', 'c'],
  3: ['ou', 'ch', 'on', 'oi', 'â'],
  4: ['an', 'en', 'in', 'ain', 'au', 'eau', 'g'],
  5: ['ai', 'ei', 'eu', 'è', 'ê', 'qu', 'gu', 'gn'],
  6: ['ç', 'er', 'ez'],
};

/** Reserved high-frequency French function words for post-v1 sentence puzzles */
export const MOTS_OUTILS: string[] = ['le', 'la', 'les', 'un', 'une', 'des', 'est', 'sur', 'dans', 'va'];

export const MULTI_LETTER_GRAPHEMES: Set<string> = new Set([
  'eau',
  'ain',
  'ou',
  'ch',
  'on',
  'oi',
  'an',
  'en',
  'in',
  'au',
  'ai',
  'ei',
  'eu',
  'qu',
  'gu',
  'gn',
  'er',
  'ez',
]);

export function getUnlockedGraphemes(world: WorldId): Set<string> {
  const result = new Set<string>();
  for (let w = 1 as WorldId; w <= world; w = (w + 1) as WorldId) {
    for (const g of UNLOCKED_GRAPHEMES_BY_WORLD[w]) {
      result.add(g);
    }
  }
  return result;
}

export function getSilentHintMode(world: WorldId): SilentHintMode {
  if (world <= 4) return 'shown';
  if (world === 5) return 'faded';
  return 'off';
}

export function getSyllableTintEnabled(world: WorldId): boolean {
  return world <= 5;
}

export function isWordDecodable(graphemes: string[], world: WorldId): boolean {
  const unlocked = getUnlockedGraphemes(world);
  return graphemes.length > 0 && graphemes.every((g) => unlocked.has(g));
}

/**
 * Greedy longest-match tokenizer using the graphemes unlocked up to `world`.
 * Returns null if the string cannot be tokenized cleanly.
 */
export function tokenizeDecodable(text: string, world: WorldId): string[] | null {
  const unlocked = getUnlockedGraphemes(world);
  const tokens: string[] = [];
  let i = 0;
  while (i < text.length) {
    let matched: string | null = null;
    for (const len of [3, 2, 1]) {
      const slice = text.slice(i, i + len);
      if (slice.length === len && unlocked.has(slice)) {
        matched = slice;
        break;
      }
    }
    if (!matched) return null;
    tokens.push(matched);
    i += matched.length;
  }
  return tokens;
}

export function getWorldNewGraphemes(world: WorldId): string[] {
  return [...UNLOCKED_GRAPHEMES_BY_WORLD[world]];
}
