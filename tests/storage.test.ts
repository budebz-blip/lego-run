import { describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  equipPart,
  parseSave,
  purchasePart,
  recordWordOutcome,
  unlockNextLevel,
} from '../src/core/storage';
import { MINIFIG_CATALOG } from '../src/core/catalog';

describe('storage', () => {
  it('starts with only w1-l1 unlocked and starter outfit owned', () => {
    const s = createDefaultSave();
    expect(s.unlockedLevelIds).toEqual(['w1-l1']);
    expect(s.studs).toBe(0);
    expect(s.ownedPartIds).toContain(s.loadout.hairId);
    expect(s.ownedPartIds).toContain(s.loadout.shirtId);
    expect(s.ownedPartIds).toContain(s.loadout.pantsId);
    expect(s.ownedPartIds).toContain(s.loadout.accessoryId);
  });

  it('falls back safely on corrupt JSON or mismatched version', () => {
    expect(parseSave('{not json')).toEqual(createDefaultSave());
    expect(parseSave(JSON.stringify({ version: 99, studs: 500 }))).toEqual(createDefaultSave());
    expect(parseSave(null)).toEqual(createDefaultSave());
  });

  it('unlocks levels strictly sequentially across world boundaries', () => {
    let s = createDefaultSave();
    s = unlockNextLevel(s, 'w1-l1');
    expect(s.unlockedLevelIds).toContain('w1-l2');
    expect(s.completedLevelIds).toContain('w1-l1');

    s = unlockNextLevel(s, 'w1-l2');
    s = unlockNextLevel(s, 'w1-l3');
    expect(s.unlockedLevelIds).toContain('w2-l1');

    // Final level caps cleanly
    s = unlockNextLevel(s, 'w6-l3');
    expect(s.completedLevelIds).toContain('w6-l3');
  });

  it('handles part purchases and rejects insufficient balance or duplicates', () => {
    const paid = MINIFIG_CATALOG.find((p) => p.price > 0)!;
    let s = createDefaultSave();
    expect(purchasePart(s, paid.id)).toBeNull();

    s = { ...s, studs: paid.price + 10 };
    const bought = purchasePart(s, paid.id);
    expect(bought).not.toBeNull();
    expect(bought!.studs).toBe(10);
    expect(bought!.ownedPartIds).toContain(paid.id);
    expect(purchasePart(bought!, paid.id)).toBeNull();

    const equipped = equipPart(bought!, paid.id);
    expect(
      [
        equipped.loadout.hairId,
        equipped.loadout.shirtId,
        equipped.loadout.pantsId,
        equipped.loadout.accessoryId,
      ].includes(paid.id),
    ).toBe(true);
  });

  it('records word mistakes and solved counts cleanly', () => {
    let s = createDefaultSave();
    s = recordWordOutcome(s, 'chat', true);
    s = recordWordOutcome(s, 'chat', false);
    expect(s.wordMistakes['chat']).toBe(1);
    expect(s.wordSolvedCount['chat']).toBe(2);
  });
});
