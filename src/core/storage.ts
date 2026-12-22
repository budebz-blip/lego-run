import { getPartById, STARTER_LOADOUT } from './catalog';
import { getNextLevelId } from './levelGenerator';
import type { SaveState } from './types';

const STORAGE_KEY = 'brique-lecture-save-v1';

export function createDefaultSave(): SaveState {
  return {
    version: 1,
    studs: 0,
    unlockedLevelIds: ['w1-l1'],
    completedLevelIds: [],
    ownedPartIds: [
      STARTER_LOADOUT.hairId,
      STARTER_LOADOUT.shirtId,
      STARTER_LOADOUT.pantsId,
      STARTER_LOADOUT.accessoryId,
    ],
    loadout: { ...STARTER_LOADOUT },
    wordMistakes: {},
    wordSolvedCount: {},
  };
}

export function parseSave(raw: string | null): SaveState {
  if (!raw) return createDefaultSave();
  try {
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    if (!parsed || parsed.version !== 1) return createDefaultSave();
    const defaults = createDefaultSave();
    return {
      version: 1,
      studs: typeof parsed.studs === 'number' && Number.isFinite(parsed.studs) ? Math.max(0, Math.floor(parsed.studs)) : 0,
      unlockedLevelIds: Array.isArray(parsed.unlockedLevelIds) && parsed.unlockedLevelIds.length > 0
        ? [...new Set(parsed.unlockedLevelIds)]
        : defaults.unlockedLevelIds,
      completedLevelIds: Array.isArray(parsed.completedLevelIds) ? [...new Set(parsed.completedLevelIds)] : [],
      ownedPartIds: Array.isArray(parsed.ownedPartIds)
        ? [...new Set([...defaults.ownedPartIds, ...parsed.ownedPartIds])]
        : defaults.ownedPartIds,
      loadout: {
        ...defaults.loadout,
        ...(parsed.loadout ?? {}),
      },
      wordMistakes: parsed.wordMistakes && typeof parsed.wordMistakes === 'object' ? { ...parsed.wordMistakes } : {},
      wordSolvedCount:
        parsed.wordSolvedCount && typeof parsed.wordSolvedCount === 'object' ? { ...parsed.wordSolvedCount } : {},
    };
  } catch {
    return createDefaultSave();
  }
}

export function loadSave(): SaveState {
  try {
    return parseSave(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(state: SaveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function unlockNextLevel(state: SaveState, completedLevelId: string): SaveState {
  const completedLevelIds = state.completedLevelIds.includes(completedLevelId)
    ? state.completedLevelIds
    : [...state.completedLevelIds, completedLevelId];

  const nextId = getNextLevelId(completedLevelId);
  const unlockedLevelIds =
    nextId && !state.unlockedLevelIds.includes(nextId)
      ? [...state.unlockedLevelIds, nextId]
      : state.unlockedLevelIds;

  return {
    ...state,
    completedLevelIds,
    unlockedLevelIds,
  };
}

export function purchasePart(state: SaveState, partId: string): SaveState | null {
  const part = getPartById(partId);
  if (!part) return null;
  if (state.ownedPartIds.includes(partId)) return null;
  if (state.studs < part.price) return null;
  return {
    ...state,
    studs: state.studs - part.price,
    ownedPartIds: [...state.ownedPartIds, partId],
  };
}

export function equipPart(state: SaveState, partId: string): SaveState {
  const part = getPartById(partId);
  if (!part || !state.ownedPartIds.includes(partId)) return state;
  const loadout = { ...state.loadout };
  if (part.category === 'hair') {
    loadout.hairId = part.id;
    loadout.hairColor = part.defaultColor;
  } else if (part.category === 'shirt') {
    loadout.shirtId = part.id;
    loadout.shirtColor = part.defaultColor;
  } else if (part.category === 'pants') {
    loadout.pantsId = part.id;
    loadout.pantsColor = part.defaultColor;
  } else if (part.category === 'accessory') {
    loadout.accessoryId = part.id;
    loadout.accessoryColor = part.defaultColor;
  }
  return { ...state, loadout };
}

export function recordWordOutcome(
  state: SaveState,
  wordId: string,
  hadMistake: boolean,
): SaveState {
  return {
    ...state,
    wordMistakes: hadMistake
      ? { ...state.wordMistakes, [wordId]: (state.wordMistakes[wordId] ?? 0) + 1 }
      : state.wordMistakes,
    wordSolvedCount: {
      ...state.wordSolvedCount,
      [wordId]: (state.wordSolvedCount[wordId] ?? 0) + 1,
    },
  };
}
