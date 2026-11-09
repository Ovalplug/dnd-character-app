import { describe, it, expect } from 'vitest';
import { CombatResolver } from './combatRules';
import { SimulationEngine } from './simulationEngine';
import { MonsterParser } from './monsterParser';
import { Position } from './emulatorTyping';
import { makeGameMap, makeMonster, makePosition } from './__tests__/fixtures';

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

  it('prefers free multiattack over a single basic attack', () => {
    const engine = new SimulationEngine(
      {
        map: {
          width: 5,
          height: 5,
          cells: Array.from({ length: 25 }, () => ({ type: 'empty' })),
        } as any,
        combatants: [
          {
            monster: {
              name: 'Test Hunter',
              str: 14,
              dex: 12,
              con: 12,
              int: 10,
              wis: 10,
              cha: 10,
              cr: '1/2',
              action: [],
            } as any,
            team: 'allies',
            role: 'DamageDealer',
            position: new Position(0, 0),
          },
          {
            monster: {
              name: 'Target',
              str: 10,
              dex: 10,
              con: 10,
              int: 10,
              wis: 10,
              cha: 10,
              cr: '1/2',
              action: [],
            } as any,
            team: 'enemies',
            role: 'Boss',
            position: new Position(1, 0),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.5
    );

    const attacker = (engine as any).state.combatants[0];
    attacker.profile = {
      attacks: [
        {
          name: 'Bite',
          attackBonus: 5,
          damageExpression: '1d6+3',
          damageType: 'piercing',
          attackDetails: {
            type: 'melee',
            range: 5,
            toHit: 5,
            targets: 1,
            damage: [{ type: 'piercing', damage: '1d6+3' }],
          },
          isRanged: false,
          isMelee: true,
          reach: 5,
        },
      ],
      multiattackCount: 2,
      hasMultiattack: true,
      multiattackSequence: [{ attackName: 'Bite', count: 2 }],
      proficiencyBonus: 2,
      isLegendary: false,
      attackDetails: [],
    };

    const candidates = (engine as any).buildActionCandidates(attacker, [
      (engine as any).state.combatants[1],
    ]);
    const multiattack = candidates.find((candidate: any) => candidate.name === 'Multiattack');
    const bite = candidates.find((candidate: any) => candidate.name === 'Bite');

    expect(multiattack).toBeTruthy();
    expect(bite).toBeUndefined();
  });

  it('executes Ancient Deep Crow multiattack as one logged action with all strikes', () => {
    const parser = new MonsterParser();
    const actions = [
      {
        name: 'Multiattack',
        entries: [
          'The ancient deep crow makes three attacks: one with its mandibles and two with its claws.',
        ],
        doesAttacks: [
          { name: 'Mandibles', number: 1 },
          { name: 'Claw', number: 2 },
        ],
      },
      {
        name: 'Mandibles',
        entries: [
          'Melee Weapon Attack: +11 to hit, reach 10 ft., one target. Hit: 17 (2d10 + 6) piercing damage.',
        ],
        attackDetails: {
          type: 'melee',
          range: 10,
          toHit: 11,
          targets: 1,
          damage: [{ type: 'piercing', damage: '2d10 + 6' }],
        },
      },
      {
        name: 'Claw',
        entries: [
          'Melee Weapon Attack: +11 to hit, reach 5 ft., one target. Hit: 13 (2d6 + 6) slashing damage.',
        ],
        attackDetails: {
          type: 'melee',
          range: 5,
          toHit: 11,
          targets: 1,
          damage: [{ type: 'slashing', damage: '2d6 + 6' }],
        },
      },
    ];
    const profile = parser.parseMonsterProfile(
      makeMonster('Ancient Deep Crow', { cr: '15', action: actions } as any)
    );
    expect(profile.multiattackSequence).toEqual([
      { attackName: 'Mandibles', count: 1 },
      { attackName: 'Claw', count: 2 },
    ]);

    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 5),
        combatants: [
          {
            monster: makeMonster('Ancient Deep Crow', {
              cr: '15',
              hp: { average: 187, formula: '15d12+90' },
              ac: 18,
              str: 23,
              dex: 16,
              action: actions,
            } as any),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(1, 1),
          },
          {
            monster: makeMonster('Training Target', {
              hp: { average: 1000, formula: '1000' },
              ac: 10,
            } as any),
            team: 'enemies',
            role: 'Tank',
            position: makePosition(2, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.5
    );

    const combatants = (engine as any).state.combatants;
    (engine as any).selectBestAction = () => ({
      type: 'attack',
      name: 'Multiattack',
      targetIndex: 1,
      damageExpression: 'multiattack',
      damageType: 'varies',
      attackBonus: 11,
      score: 100,
    });
    (engine as any).executeTurn(combatants[0]);

    expect((engine as any).roundLog).toHaveLength(1);
    expect((engine as any).turnEvents).toHaveLength(1);
    expect((engine as any).turnEvents[0].actionTaken.name).toBe('Multiattack');
    expect((engine as any).turnEvents[0].outcome.events).toHaveLength(3);
    expect((engine as any).turnEvents[0].outcome.damageDealt).toBeGreaterThan(0);
    expect((engine as any).turnEvents[0].outcome.damageBreakdown).toBeUndefined();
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
