import { describe, it, expect } from 'vitest';
import { CombatResolver } from './combatRules';
import { MonsterParser } from './monsterParser';

describe('simulator quality review', () => {
  it('parses structured condition data from attackDetails', () => {
    const parser = new MonsterParser();
    const profile = parser.parseMonsterProfile({
      name: 'Test Guardian',
      type: 'humanoid',
      cr: '1/2',
      alignment: 'lawful good',
      size: 'Medium',
      ac: 12,
      hp: { average: 27, formula: '5d8+5' },
      action: [
        {
          name: 'Grapple Bite',
          entries: ['Melee Weapon Attack: +5 to hit, reach 5 ft.'],
          attackDetails: {
            type: 'melee',
            range: 5,
            toHit: 5,
            targets: 1,
            damage: [{ type: 'piercing', damage: '1d6+3' }],
            inflictsConditions: [{ condition: 'grappled', save: 'STR', escape: 15 }],
          },
        },
      ],
    } as any);

    expect(profile.attackDetails[0]?.inflictsConditions?.[0]?.condition).toBe('grappled');
    expect(parser.parseConditionsFromAttackDetails(profile.attackDetails[0])).toEqual([
      { condition: 'grappled', save: 'STR', escape: 15 },
    ]);
  });

  it('applies multiple conditions on a failed save', () => {
    const resolver = new CombatResolver(() => 0.01);
    const caster = {
      getName: () => 'Caster',
      monster: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      totalDamageDealt: 0,
      conditions: [],
      addCondition: (c: any) => {
        caster.conditions.push(c);
      },
      removeCondition: (idx: number) => {
        caster.conditions.splice(idx, 1);
      },
      concentratingOn: null,
      checkConcentration: () => undefined,
    } as any;

    const target = {
      getName: () => 'Target',
      monster: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
      conditions: [],
      addCondition: (c: any) => {
        target.conditions.push(c);
      },
      removeCondition: (idx: number) => {
        target.conditions.splice(idx, 1);
      },
      currentHp: 20,
      takeDamage: (amount: number) => {
        target.currentHp = Math.max(0, target.currentHp - amount);
      },
      concentratingOn: null,
      checkConcentration: () => undefined,
    } as any;

    const results = resolver.resolveSave(
      caster,
      [target],
      20,
      '1d6',
      'dex',
      true,
      ['restrained', 'blinded'],
      [2, 1]
    );

    expect(results[0]?.succeeded).toBe(false);
    expect(target.conditions.map((condition: any) => condition.type)).toEqual([
      'restrained',
      'blinded',
    ]);
    expect(results[0]?.conditionApplied).toBe('restrained, blinded');
  });
});
