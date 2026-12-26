import { describe, expect, it } from 'vitest';
import {
  buildMonster,
  createDefaultMonsterForm,
  monsterToForm,
  validateMonsterForm,
} from './monsterBuilder';
import { generateMonsterForm } from './monsterGenerator';
import type { Rng } from './monsterGenerator';

const seededRng = (seed: number): Rng => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

describe('generateMonsterForm', () => {
  it('produces forms that pass validation across many seeds', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const form = generateMonsterForm({}, seededRng(seed));
      expect(validateMonsterForm(form), `seed ${seed}`).toBeNull();
    }
  });

  it('keeps type, size, alignment and CR when asked', () => {
    const form = generateMonsterForm(
      {
        keep: {
          name: 'Gloomhowler',
          creatureType: 'Undead',
          size: 'Large',
          alignment: 'chaotic evil',
          cr: '7',
        },
        spellcasting: false,
        legendary: false,
      },
      seededRng(7)
    );
    expect(form.name).toBe('Gloomhowler');
    expect(form.creatureType).toBe('Undead');
    expect(form.size).toBe('Large');
    expect(form.alignment).toBe('chaotic evil');
    expect(form.cr).toBe('7');
    expect(form.spellcasting.enabled).toBe(false);
    expect(form.legendaryActionCount).toBe(0);
  });

  it('adds spellcasting only when forced on', () => {
    const form = generateMonsterForm({ spellcasting: true }, seededRng(3));
    expect(form.spellcasting.enabled).toBe(true);
    expect(form.spellcasting.levels.some(level => level.spells.trim() !== '')).toBe(true);
  });
});

describe('spellcasting round trip', () => {
  it('keeps spells and slots through buildMonster and monsterToForm', () => {
    const form = createDefaultMonsterForm();
    form.name = 'Hexmantle';
    form.spellcasting.enabled = true;
    form.spellcasting.ability = 'cha';
    form.spellcasting.levels[0] = { slots: 0, spells: 'Fire Bolt' };
    form.spellcasting.levels[1] = { slots: 3, spells: 'Shield, Magic Missile' };

    const reloaded = monsterToForm(buildMonster(form));

    expect(reloaded.spellcasting.enabled).toBe(true);
    expect(reloaded.spellcasting.ability).toBe('cha');
    expect(reloaded.spellcasting.levels[0]?.spells).toBe('Fire Bolt');
    expect(reloaded.spellcasting.levels[1]).toEqual({ slots: 3, spells: 'Shield, Magic Missile' });
  });
});
