import { describe, expect, it } from 'vitest';
import { MonsterParser } from '../encounterSimulator/monsterParser';
import {
  buildHitPoints,
  buildMonster,
  createDefaultMonsterForm,
  createFeature,
  monsterToForm,
  proficiencyBonus,
  setOtherSenses,
  setSense,
  validateMonsterForm,
} from './monsterBuilder';

describe('monsterBuilder', () => {
  it('derives proficiency bonus from challenge rating', () => {
    expect(proficiencyBonus('1/8')).toBe(2);
    expect(proficiencyBonus('4')).toBe(2);
    expect(proficiencyBonus('5')).toBe(3);
    expect(proficiencyBonus('17')).toBe(6);
  });

  it('adds CON modifier per hit die when enabled', () => {
    const hp = buildHitPoints({
      hitDiceCount: 3,
      hitDieSize: 8,
      includeConInHp: true,
      hitBonus: 0,
      scores: { str: 10, dex: 10, con: 13, int: 10, wis: 10, cha: 10 },
    });
    expect(hp).toEqual({ average: 16, formula: '3d8 + 3' });
  });

  it('writes attack text the monster parser reads back with the right bonus and damage', () => {
    const form = createDefaultMonsterForm();
    form.name = 'Test Brute';
    form.cr = '2';
    form.scores.str = 16;
    form.features = [
      createFeature({
        name: 'Greatclub',
        isAttack: true,
        attackType: 'melee',
        ability: 'str',
        damageDice: '2d8',
        damageType: 'bludgeoning',
      }),
    ];

    const monster = buildMonster(form);
    const profile = new MonsterParser().parseMonsterProfile(monster);
    const attack = profile.attacks.find(entry => entry.name === 'Greatclub');

    // STR 16 gives +3, CR 2 gives proficiency +2.
    expect(attack?.attackBonus).toBe(5);
    expect(attack?.damageExpression).toBe('2d8+3');
    expect(attack?.damageType).toBe('bludgeoning');
  });

  it('reopens a built monster with the same attacks and hit points', () => {
    const form = createDefaultMonsterForm();
    form.name = 'Round Trip';
    form.features = [createFeature({ name: 'Claw', isAttack: true, attackType: 'melee' })];
    form.multiattack = [{ attackName: 'Claw', count: 2 }];
    const original = buildMonster(form);

    const reopened = buildMonster(monsterToForm(original));

    expect(reopened.hp).toEqual(original.hp);
    expect(reopened.action).toEqual(original.action);
  });

  it('keeps lore paragraphs through buildMonster and monsterToForm', () => {
    const form = createDefaultMonsterForm();
    form.name = 'Lore Keeper';
    form.lore = 'First paragraph.\n\nSecond paragraph.';
    const built = buildMonster(form);

    expect(built.lore).toEqual(['First paragraph.', 'Second paragraph.']);
    expect(monsterToForm(built).lore).toBe('First paragraph.\n\nSecond paragraph.');
  });

  it('changes one sense without disturbing the others', () => {
    const senses = 'darkvision 60 ft., keen smell';

    expect(setSense(senses, 'darkvision', 'darkvision 120 ft.')).toBe(
      'keen smell, darkvision 120 ft.'
    );
    expect(setSense(senses, 'darkvision', '')).toBe('keen smell');
    expect(setOtherSenses(senses, '')).toBe('darkvision 60 ft.');
  });

  it('rejects a multiattack row that points at a missing attack', () => {
    const form = createDefaultMonsterForm();
    form.name = 'Test Brute';
    form.multiattack = [{ attackName: 'Missing', count: 2 }];
    expect(validateMonsterForm(form)).toBe('Multiattack rows must reference an attack ability.');
  });
});
