import { describe, it, expect } from 'vitest';
import { CombatResolver } from './combatRules';
import { SimulationEngine } from './simulationEngine';
import { MonsterParser } from './monsterParser';
import { Position, SimulatorCombatant } from './emulatorTyping';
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

  it('moves into attack range before using its action', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(8, 3),
        combatants: [
          {
            monster: makeMonster('Runner', {
              speed: { walk: 10 },
              action: [
                {
                  name: 'Bite',
                  entries: ['Melee Weapon Attack: +5 to hit, reach 5 ft. Hit: 4 piercing damage.'],
                  attackDetails: {
                    type: 'melee',
                    range: 5,
                    toHit: 5,
                    targets: 1,
                    damage: [{ type: 'piercing', damage: '1d4+2' }],
                  },
                },
              ],
            } as any),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(0, 1),
          },
          {
            monster: makeMonster('Target', { ac: 10 } as any),
            team: 'enemies',
            role: 'Tank',
            position: makePosition(3, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.5
    );

    const combatants = (engine as any).state.combatants;
    (engine as any).executeTurn(combatants[0]);

    expect(combatants[0].position.distanceTo(makePosition(3, 1))).toBe(1);
    expect((engine as any).turnEvents[0].actionTaken.name).toBe('Bite');
    expect((engine as any).turnEvents[0].outcome.events[0]).toContain('moves from');
    expect((engine as any).turnEvents[0].outcome.damageDealt).toBeGreaterThan(0);
  });

  it('targets an enemy in range when creating spell candidates', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 3),
        combatants: [
          {
            monster: makeMonster('Caster', {
              spellcasting: [
                {
                  name: 'Spellcasting',
                  spells: {
                    0: { spells: ['Spark'] },
                    1: { slots: 1, spells: ['Fire Bolt'] },
                  },
                },
              ],
            } as any),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(0, 1),
          },
          {
            monster: makeMonster('Enemy'),
            team: 'enemies',
            role: 'Tank',
            position: makePosition(2, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
        spellMap: {
          'fire bolt': {
            name: 'Fire Bolt',
            level: 1,
            damageInflict: ['fire'],
            entries: ['{@damage 1d10} fire damage'],
            range: { distance: { type: 'feet', amount: 120 } },
          },
          spark: {
            name: 'Spark',
            level: 0,
            damageInflict: ['lightning'],
            entries: ['{@damage 1d6} lightning damage'],
            range: { distance: { type: 'feet', amount: 60 } },
          },
        },
      } as any,
      () => 0.5
    );

    const combatants = (engine as any).state.combatants;
    const candidates = (engine as any).buildActionCandidates(combatants[0], [combatants[1]]);
    const spell = candidates.find((candidate: any) => candidate.name === 'Cast Fire Bolt');

    expect(spell?.targetIndex).toBe(1);
    expect(spell?.name).toBe('Cast Fire Bolt');
    expect(spell?.resourceCost).toEqual({ spellSlot: 1 });
    expect(
      candidates.find((candidate: any) => candidate.name === 'Cast Spark')?.resourceCost
    ).toEqual({ isAtWill: true });

    (engine as any).executeTurn(combatants[0]);
    expect(combatants[0].currentHp).toBe(30);
    expect(combatants[1].currentHp).toBeLessThan(30);
  });

  it('uses a damaging limited-use spell when its expected value beats Multiattack', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(10, 5),
        combatants: [
          {
            monster: makeMonster('Evoker Wizard', {
              int: 18,
              spellcasting: [
                {
                  name: 'Innate Spellcasting',
                  headerEntries: ['The evoker casts spells with a spell save DC 15.'],
                  daily: { '1e': ['lightning bolt'] },
                  ability: 'int',
                },
              ],
              action: [
                {
                  name: 'Multiattack',
                  entries: ['The evoker makes two Arcane Burst attacks.'],
                },
                {
                  name: 'Arcane Burst',
                  entries: [
                    'Melee or Ranged Spell Attack: +7 to hit, reach 5 ft. or range 120 ft., one target. 20 (3d10 + 3) force damage.',
                  ],
                  attackDetails: {
                    type: 'melee',
                    range: 120,
                    toHit: 7,
                    targets: 1,
                    damage: [{ type: 'force', damage: '3d10+3' }],
                  },
                },
              ],
            } as any),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(1, 2),
          },
          {
            monster: makeMonster('Target', { ac: [{ ac: 15 }] }),
            team: 'enemies',
            role: 'Tank',
            position: makePosition(3, 2),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
        spellMap: {
          'lightning bolt': {
            name: 'Lightning Bolt',
            level: 3,
            damageInflict: ['lightning'],
            savingThrow: ['dexterity'],
            entries: [
              'A stroke of lightning forming a line 100 feet long blasts out from you. Each creature in the line must make a Dexterity saving throw. A creature takes 8d6 lightning damage on a failed save, or half as much on a successful one.',
            ],
            range: { distance: { type: 'feet', amount: 100 } },
          },
        },
      } as any,
      () => 0.5
    );

    const combatants = (engine as any).state.combatants;
    const candidates = (engine as any).buildActionCandidates(combatants[0], [combatants[1]]);
    const lightningBolt = candidates.find(
      (candidate: any) => candidate.name === 'Cast lightning bolt'
    );
    const multiattack = candidates.find((candidate: any) => candidate.name === 'Multiattack');

    expect(lightningBolt?.score).toBeGreaterThan(multiattack?.score);
    (engine as any).executeTurn(combatants[0]);
    expect((engine as any).turnEvents[0].actionTaken.name).toBe('Cast lightning bolt');
    expect(combatants[0].dailySpellUses['lightning bolt'].used).toBe(1);
    expect(combatants[1].currentHp).toBeLessThan(combatants[1].getMaxHp());
  });

  it('dashes instead of taking a ranged multiattack through a wall', () => {
    const map = makeGameMap(10, 5);
    for (let y = 0; y < 5; y++) {
      map.setCell(makePosition(3, y), 'wall');
    }

    const engine = new SimulationEngine(
      {
        map,
        combatants: [
          {
            monster: makeMonster('Evoker Wizard'),
            team: 'enemies',
            role: 'DamageDealer',
            position: makePosition(1, 2),
          },
          {
            monster: makeMonster('Wood Elf Wizard'),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(8, 2),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.5
    );

    const combatants = (engine as any).state.combatants;
    combatants[0].profile = {
      attacks: [
        {
          name: 'Arcane Bolt',
          attackBonus: 8,
          damageExpression: '2d10',
          damageType: 'force',
          isRanged: true,
          isMelee: false,
          reach: 120,
          attackDetails: {
            type: 'ranged',
            range: 120,
            toHit: 8,
            targets: 1,
            damage: [{ type: 'force', damage: '2d10' }],
          },
        },
      ],
      hasMultiattack: true,
      multiattackCount: 2,
      multiattackSequence: [{ attackName: 'Arcane Bolt', count: 2 }],
      proficiencyBonus: 3,
      isLegendary: false,
      attackDetails: [],
    };

    const candidates = (engine as any).buildActionCandidates(combatants[0], [combatants[1]]);
    expect(candidates.some((candidate: any) => candidate.name === 'Multiattack')).toBe(false);
    expect(candidates[0]?.type).toBe('dash');

    (engine as any).executeTurn(combatants[0]);

    const turn = (engine as any).turnEvents[0];
    expect(turn.actionTaken.type).toBe('dash');
    expect(turn.actionTaken.name).toBe('Dash toward enemy');
    expect(turn.outcome.events.some((event: string) => event.includes('moves from'))).toBe(true);
    expect(
      turn.outcome.events.some((event: string) => event.includes('ranged attack blocked'))
    ).toBe(false);
    expect(combatants[0].position.x).toBe(2);
    expect(combatants[0].position.distanceTo(makePosition(1, 2))).toBeGreaterThan(0);
  });

  it('uses the mixed-range Arcane Burst as a ranged attack when checking line of sight', () => {
    const map = makeGameMap(20, 20);
    map.setCell(makePosition(7, 7), 'wall');
    const arcaneBurst = {
      name: 'Arcane Burst',
      entries: [
        'Melee or Ranged Spell Attack: +7 to hit, reach 5 ft. or range 120 ft., one target. 20 (3d10 + 3) force damage.',
      ],
      attackDetails: {
        type: 'melee',
        range: 120,
        toHit: 7,
        targets: 1,
        damage: [{ type: 'force', damage: '3d10+3' }],
      },
    };
    const engine = new SimulationEngine(
      {
        map,
        combatants: [
          {
            monster: makeMonster('Evoker Wizard', {
              speed: { walk: 30 },
              action: [
                { name: 'Multiattack', entries: ['The evoker makes three Arcane Burst attacks.'] },
                arcaneBurst,
              ],
            } as any),
            team: 'enemies',
            role: 'DamageDealer',
            position: makePosition(0, 8),
          },
          {
            monster: makeMonster('Abjurer Wizard', {
              speed: { walk: 30 },
              action: [
                { name: 'Multiattack', entries: ['The abjurer makes three Arcane Burst attacks.'] },
                arcaneBurst,
              ],
            } as any),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(17, 5),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.5
    );

    const combatants = (engine as any).state.combatants;
    const profile = combatants[0].profile;
    expect(profile.hasMultiattack).toBe(true);
    expect(profile.attacks[0].isRanged).toBe(true);

    const candidates = (engine as any).buildActionCandidates(combatants[0], [combatants[1]]);
    expect(candidates[0]?.name).toBe('Multiattack');
    expect(candidates[0]?.targetPosition).toBeDefined();
    (engine as any).executeTurn(combatants[0]);
    (engine as any).executeTurn(combatants[1]);

    const turns = (engine as any).turnEvents;
    expect(turns).toHaveLength(2);
    expect(
      turns.some((turn: any) =>
        turn.outcome.events.some((event: string) => event.includes('moves from'))
      )
    ).toBe(true);
    for (const turn of turns) {
      expect(turn.actionTaken.name).toBe('Multiattack');
      expect(
        turn.outcome.events.some((event: string) => event.includes('ranged attack blocked'))
      ).toBe(false);
    }
  });

  it('tracks recharge-based special attacks between turns', () => {
    let randomValue = 0.5;
    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 3),
        combatants: [
          {
            monster: makeMonster('Dragon', {
              action: [
                {
                  name: 'Flame Burst',
                  entries: [
                    'Recharge 5-6. Melee Weapon Attack: +5 to hit, reach 5 ft. Hit: 8 fire damage.',
                  ],
                  attackDetails: {
                    type: 'ability',
                    range: 5,
                    toHit: 5,
                    targets: 1,
                    damage: [{ type: 'fire', damage: '2d6' }],
                  },
                },
              ],
            } as any),
            team: 'allies',
            role: 'Boss',
            position: makePosition(1, 1),
          },
          {
            monster: makeMonster('Target', { ac: 10 } as any),
            team: 'enemies',
            role: 'Tank',
            position: makePosition(2, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => randomValue
    );

    const combatants = (engine as any).state.combatants;
    const dragon = combatants[0];
    expect(dragon.profile.attacks[0].rechargeRoll).toBe('5-6');

    (engine as any).executeTurn(dragon);
    expect(dragon.abilityRecharges['Flame Burst']).toBe(1);

    (engine as any).executeTurn(dragon);
    expect((engine as any).turnEvents).toHaveLength(1);

    randomValue = 0.99;
    (engine as any).executeTurn(dragon);
    expect((engine as any).turnEvents).toHaveLength(2);
    expect(dragon.abilityRecharges['Flame Burst']).toBe(1);
    expect(dragon.abilityUses['Flame Burst']).toBe(2);
  });

  it('casts healing spells on injured allies and records healing', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 3),
        combatants: [
          {
            monster: makeMonster('Healer', {
              spellcasting: [
                {
                  name: 'Spellcasting',
                  ability: 'wis',
                  spells: { 1: { slots: 1, spells: ['Cure Wounds'] } },
                },
              ],
            } as any),
            team: 'allies',
            role: 'Healer',
            position: makePosition(0, 1),
          },
          {
            monster: makeMonster('Wounded Ally'),
            team: 'allies',
            role: 'Tank',
            position: makePosition(1, 1),
          },
          {
            monster: makeMonster('Enemy'),
            team: 'enemies',
            role: 'DamageDealer',
            position: makePosition(3, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
        spellMap: {
          'cure wounds': {
            name: 'Cure Wounds',
            level: 1,
            entries: [
              'A creature you touch regains hit points equal to 1d8 + your spellcasting ability modifier.',
            ],
            range: { distance: { type: 'touch' } },
          },
        },
      } as any,
      () => 0.5
    );
    const [healer, ally] = (engine as any).state.combatants;
    ally.currentHp = 5;

    const candidates = (engine as any).buildActionCandidates(healer, [
      (engine as any).state.combatants[2],
    ]);
    const healingSpell = candidates.find((candidate: any) => candidate.healingExpression);

    expect(healingSpell?.targetIndex).toBe(1);
    expect(healingSpell?.expectedHealing).toBeGreaterThan(0);

    const result = (engine as any).executeCastSpell(healer, healingSpell, []);

    expect(ally.currentHp).toBeGreaterThan(5);
    expect(result.healingDone).toBe(ally.currentHp - 5);
    expect(result.events[0]).toContain('restoring');
  });

  it('applies concentration control spells on failed saves and ends them on a later save', () => {
    let randomValue = 0.01;
    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 3),
        combatants: [
          {
            monster: makeMonster('Controller', {
              spellcasting: [
                {
                  name: 'Spellcasting',
                  ability: 'wis',
                  headerEntries: ['Spell save DC 14'],
                  spells: { 2: { slots: 1, spells: ['Hold Person'] } },
                },
              ],
            } as any),
            team: 'allies',
            role: 'Controller',
            position: makePosition(0, 1),
          },
          {
            monster: makeMonster('Humanoid'),
            team: 'enemies',
            role: 'Boss',
            position: makePosition(2, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
        spellMap: {
          'hold person': {
            name: 'Hold Person',
            level: 2,
            range: { distance: { type: 'feet', amount: 60 } },
            duration: [
              {
                type: 'timed',
                duration: { type: 'minute', amount: 1 },
                concentration: true,
              },
            ],
            entries: [
              'The target must succeed on a Wisdom saving throw or be paralyzed for the duration.',
            ],
            conditionInflict: ['paralyzed'],
            savingThrow: ['wisdom'],
          },
        },
      } as any,
      () => randomValue
    );
    const [caster, target] = (engine as any).state.combatants;
    const action = (engine as any)
      .buildActionCandidates(caster, [target])
      .find((candidate: any) => candidate.conditionsOnFail?.includes('paralyzed'));

    const result = (engine as any).executeCastSpell(caster, action, [target]);

    expect(result.actionExecuted).toBe(true);
    expect(target.hasCondition('paralyzed')).toBe(true);
    expect(target.conditions[0].saveDC).toBe(14);
    expect(caster.concentratingOn.name).toBe('Hold Person');

    randomValue = 0.99;
    (engine as any).resolveEndOfTurnConditions(target);
    expect(target.hasCondition('paralyzed')).toBe(false);
  });

  it('executes a legendary action after another combatant turn', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 3),
        combatants: [
          {
            monster: makeMonster('Legendary Hunter', {
              legendary: [
                { name: 'Legendary Actions', entries: ['Can take 1 legendary action.'] },
                {
                  name: 'Swipe',
                  entries: [
                    'Melee Weapon Attack: +8 to hit, reach 5 ft. Hit: 5 (1d6+2) slashing damage.',
                  ],
                },
              ],
            } as any),
            team: 'enemies',
            role: 'Boss',
            position: makePosition(1, 1),
          },
          {
            monster: makeMonster('Player'),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(2, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.5
    );
    const [boss, player] = (engine as any).state.combatants;
    (engine as any).executeLegendaryActionsAfterTurn(player);

    expect((engine as any).turnEvents).toHaveLength(1);
    expect((engine as any).turnEvents[0].actionTaken.name).toBe('Swipe');
    expect(player.currentHp).toBeLessThan(30);
    expect(boss.abilityUses.Swipe).toBe(1);
  });

  it('executes one lair action at initiative-20 timing per round', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 3),
        combatants: [
          {
            monster: makeMonster('Lair Keeper', {
              lairActions: [
                {
                  name: 'Falling Rocks',
                  entries: [
                    'Each creature within 10 feet must make a DC 12 Dexterity saving throw, taking 3 (1d4) bludgeoning damage on a failed save.',
                  ],
                },
              ],
            } as any),
            team: 'enemies',
            role: 'Boss',
            position: makePosition(1, 1),
          },
          {
            monster: makeMonster('Player'),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(2, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.01
    );
    const [lairKeeper, player] = (engine as any).state.combatants;
    (engine as any).executeLairActions();
    (engine as any).executeLairActions();

    expect((engine as any).turnEvents).toHaveLength(1);
    expect((engine as any).turnEvents[0].actionTaken.name).toBe('Falling Rocks');
    expect(player.currentHp).toBeLessThan(30);
    expect((engine as any).lairActionsUsed.has(lairKeeper)).toBe(true);
  });

  it('uses a reaction attack after being hit and refreshes reaction at turn start', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 3),
        combatants: [
          {
            monster: makeMonster('Attacker', {
              action: [
                {
                  name: 'Strike',
                  entries: [
                    'Melee Weapon Attack: +8 to hit, reach 5 ft. Hit: 5 (1d6+2) slashing damage.',
                  ],
                },
              ],
            } as any),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(1, 1),
          },
          {
            monster: makeMonster('Riposting Guard', {
              reaction: [
                {
                  name: 'Riposte',
                  entries: [
                    'When a creature hits it with an attack, it makes a melee weapon attack: +6 to hit, reach 5 ft. Hit: 4 (1d4+2) piercing damage.',
                  ],
                },
              ],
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
    const [attacker, defender] = (engine as any).state.combatants;
    (engine as any).executeAttack(attacker, {
      type: 'attack',
      name: 'Strike',
      targetIndex: 1,
      attackBonus: 8,
      damageExpression: '1d6+2',
      damageType: 'slashing',
      score: 1,
    });

    expect(defender.reactionUsed).toBe(true);
    expect(attacker.currentHp).toBeLessThan(30);

    defender.reactionUsed = false;
    (engine as any).executeTurn(defender);
    expect(defender.reactionUsed).toBe(false);
  });

  it('uses opportunity reactions when movement exits melee reach, including on a miss', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(5, 3),
        combatants: [
          {
            monster: makeMonster('Moving Creature'),
            team: 'allies',
            role: 'Scout',
            position: makePosition(1, 1),
          },
          {
            monster: makeMonster('Guard', {
              action: [
                {
                  name: 'Spear',
                  entries: [
                    'Melee Weapon Attack: +5 to hit, reach 5 ft. Hit: 4 (1d4+2) piercing damage.',
                  ],
                },
              ],
            } as any),
            team: 'enemies',
            role: 'Tank',
            position: makePosition(2, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.01
    );
    const [moving, guard] = (engine as any).state.combatants;
    const events = (engine as any).moveForAction(moving, {
      type: 'move',
      name: 'Move away',
      targetPosition: { x: 4, y: 1 },
      score: 1,
    });

    expect(events[0]).toContain('opportunity attack');
    expect(guard.reactionUsed).toBe(true);
    expect(moving.position).toEqual(makePosition(4, 1));
  });

  it('uses movement, one action, and one bonus action during the same turn', () => {
    const engine = new SimulationEngine(
      {
        map: makeGameMap(6, 3),
        combatants: [
          {
            monster: makeMonster('Skirmisher', {
              speed: { walk: 10 },
              str: 16,
              action: [
                {
                  name: 'Spear',
                  entries: [
                    'Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 5 (1d6+2) piercing damage.',
                  ],
                },
              ] as any,
              bonus: [
                {
                  name: 'Quick Jab',
                  entries: [
                    'Melee Weapon Attack: +5 to hit, reach 5 ft., one target. Hit: 4 (1d4+2) piercing damage.',
                  ],
                },
              ] as any,
            }),
            team: 'allies',
            role: 'DamageDealer',
            position: makePosition(1, 1),
          },
          {
            monster: makeMonster('Distant Target', {
              hp: 100,
              ac: [10],
              speed: { walk: 0 },
            }),
            team: 'enemies',
            role: 'Tank',
            position: makePosition(4, 1),
          },
        ],
        resourceMode: 'balanced',
        roundLimit: 10,
      },
      () => 0.5
    );
    const [skirmisher, target] = (engine as any).state.combatants;

    (engine as any).executeTurn(skirmisher);

    expect(skirmisher.position.distanceTo(target.position)).toBe(1);
    expect(skirmisher.movementUsed).toBe(2);
    expect(skirmisher.actionTaken).toBe(true);
    expect(skirmisher.bonusActionTaken).toBe(true);
    expect((engine as any).turnEvents.map((event: any) => event.actionTaken.name)).toEqual([
      'Spear',
      'Quick Jab',
    ]);
  });

  it('caps balanced spending at 75% of spell slots and daily uses combined', () => {
    const monster = makeMonster('Caster', {
      spellcasting: [
        {
          spells: { 1: { slots: 4, spells: [] }, 5: { slots: 1, spells: [] } },
          daily: { '3': ['fireball'] },
        } as any,
      ],
    });
    const spendAll = (mode: 'balanced' | 'max') => {
      const caster = new SimulatorCombatant(monster, makePosition(0, 0), 'allies', 'Controller');
      caster.initializeResources(mode);
      let spent = 0;
      while (caster.consumeSpellSlot(5)) spent++;
      while (caster.consumeDailyUse('fireball')) spent++;
      while (caster.consumeSpellSlot(1)) spent++;
      return spent;
    };

    expect(spendAll('balanced')).toBe(6); // of 8
    expect(spendAll('max')).toBe(8);
  });
});
