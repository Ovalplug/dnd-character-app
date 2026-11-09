/**
 * Encounter Simulator Engine
 * Core simulation loop with support for spell saves, flanking, cover,
 * status effects, concentration, and LOS.
 */

import type {
  SimulationConfig,
  SimulationResult,
  ActionCandidate,
  ParsedAttack,
  TurnResult,
  SimSpell,
  DamageRoll,
} from './emulatorTyping';
import type { SimulatorCombatant, TurnEvent } from './emulatorTyping';
import { SimulationState, Condition, Position } from './emulatorTyping';
import { CoverType } from './movement';
import { CombatResolver } from './combatRules';
import { DiceRoller } from './diceRollFunctions';
import { MonsterParser } from './monsterParser';
import { MovementResolver } from './movement';

export interface RoundLog {
  round: number;
  turn: number;
  combatantId: string;
  action: ActionCandidate | null;
  result: TurnResult;
}

export interface SimulationStatistics {
  roundsCompleted: number;
  winningTeam: string | null;
  totalRounds: number;
  combatantsAlive: number;
}

/**
 * Lightweight performance profiler for hot code paths.
 */
export interface ProfilingData {
  totalMs: number;
  initMs: number;
  roundsMs: number;
  actionCandidatesMs: number;
  attackResolveMs: number;
  spellResolveMs: number;
  roundCount: number;
  turnCount: number;
  hotPaths: { name: string; totalMs: number; callCount: number }[];
}

interface InternalProfiler {
  marks: Record<string, number>;
  phaseStarts: Record<string, number>;
  phaseEnds: Record<string, number>;
  callCounts: Record<string, number>;
  phaseDurations: Record<string, number>;
}

const createProfiler = (): InternalProfiler => ({
  marks: {},
  phaseStarts: {},
  phaseEnds: {},
  callCounts: {},
  phaseDurations: {},
});

const beginPhase = (p: InternalProfiler, name: string) => {
  p.phaseStarts[name] = performance.now();
};

const endPhase = (p: InternalProfiler, name: string): number => {
  if (p.phaseStarts[name] === undefined) return 0;
  const dur = performance.now() - p.phaseStarts[name];
  p.phaseEnds[name] = dur;
  p.phaseDurations[name] = (p.phaseDurations[name] || 0) + dur;
  return dur;
};

export class SimulationEngine {
  private state: SimulationState;
  private config: SimulationConfig;
  private combatResolver: CombatResolver;
  private diceRoller: DiceRoller;
  private parser: MonsterParser;
  private movementResolver: MovementResolver;
  private spellMap: Record<string, SimSpell>;
  private profiling: InternalProfiler | null = null;
  private roundLog: RoundLog[];
  private turnEvents: TurnEvent[];
  private currentRound: number;
  constructor(config: SimulationConfig, prng: () => number) {
    this.config = config;
    this.diceRoller = new DiceRoller(prng);
    this.combatResolver = new CombatResolver(prng);
    this.parser = new MonsterParser();
    this.movementResolver = new MovementResolver(prng);
    this.spellMap = config.spellMap ?? {};
    this.roundLog = [];
    this.turnEvents = [];
    this.currentRound = 0;

    // Create simulation state
    this.state = new SimulationState(config.map, config.combatants as any);
    // Initialize profiling so tests don't need to call method
    this.enableProfiling();

    // Apply resource scaling and parse stat block profiles
    for (const combatant of this.state.combatants) {
      combatant.initializeResources(config.resourceMode);
      combatant.profile = this.parser.parseMonsterProfile(combatant.monster);
    }
  }

  executeSimulation(): SimulationResult {
    const startTime = performance.now();
    if (this.profiling) {
      this.profiling.marks['sim_start'] = startTime;
      beginPhase(this.profiling, 'init');
    }
    try {
      // Roll initiative and sort descending
      for (const combatant of this.state.combatants) {
        const dexMod = Math.floor(((combatant.monster.dex || 10) - 10) / 2);
        combatant.initiative = this.diceRoller.rollInitiative(dexMod);
      }
      this.state.combatants.sort((a, b) => b.initiative - a.initiative);

      // Execute rounds
      if (this.profiling) endPhase(this.profiling, 'init');
      if (this.profiling) beginPhase(this.profiling, 'rounds');
      while (!this.isSimulationOver()) {
        this.executeRound();
        this.currentRound++;
      }
      if (this.profiling) endPhase(this.profiling, 'rounds');

      // Build finalCombatants from current state
      const finalCombatants = this.state.combatants.map(c => ({
        name: c.getName(),
        team: c.team,
        maxHp: c.getMaxHp(),
        finalHp: c.currentHp,
        initiative: c.initiative,
        damageTaken: c.totalDamageTaken,
        damageDealt: c.totalDamageDealt,
        kills: c.killCount,
        died: !this.combatResolver.isAlive(c),
        hitCount: c.hitCount,
        missCount: c.missCount,
        critCount: c.critCount,
        actions: c.actionLog.map(a => ({ type: a.type as string, count: a.count })),
        resourcesUsed: {
          spellSlots: Object.fromEntries(
            Object.entries(c.spellSlots).map(([k, v]) => [k, v.used])
          ) as Record<number, number>,
          dailySpellsUsed: Object.fromEntries(
            Object.entries(c.dailySpellUses).map(([k, v]) => [k, v.used])
          ) as Record<string, number>,
          abilityUses: c.abilityUses,
        },
      }));

      return {
        seed: 'sim-' + Date.now(),
        config: this.config,
        resourceMode: this.config.resourceMode,
        outcome: this.determineOutcome() as any,
        totalRounds: this.currentRound,
        totalTurns: this.state.turnCount,
        turnLog: this.turnEvents,
        finalCombatants,
      };
    } catch (error) {
      console.error('Simulation execution error:', error);
      throw error;
    }
  }

  private executeRound(): void {
    for (const combatant of this.state.combatants) {
      if (!this.combatResolver.isAlive(combatant)) {
        continue;
      }

      this.executeTurn(combatant);

      if (this.isSimulationOver()) {
        break;
      }
    }
  }

  private executeTurn(combatant: SimulatorCombatant): void {
    this.refreshRechargeAbilities(combatant);
    const enemies = this.state.combatants.filter(
      c => c.team !== combatant.team && this.combatResolver.isAlive(c)
    );
    if (enemies.length === 0) return;

    const candidates = this.buildActionCandidates(combatant, enemies);
    if (candidates.length === 0) return;

    const selectedCandidate = this.selectBestAction(candidates);
    if (!selectedCandidate) return;

    this.state.turnCount++;
    combatant.recordAction(selectedCandidate.type);
    const actorHpBefore = combatant.currentHp;
    const movementEvent = this.moveForAction(combatant, selectedCandidate);
    if (selectedCandidate.resourceCost?.ability) {
      const ability = selectedCandidate.resourceCost.ability;
      combatant.abilityRecharges[ability] = 1;
      combatant.abilityUses[ability] = (combatant.abilityUses[ability] ?? 0) + 1;
    }

    if (selectedCandidate.type === 'move') {
      this.recordTurnLog(
        combatant,
        selectedCandidate,
        {
          events: movementEvent ? [movementEvent] : [`${combatant.getName()} holds position`],
          combatantUpdates: [],
          actionExecuted: !!movementEvent,
          damageDealt: 0,
        },
        actorHpBefore
      );
      return;
    }

    if (selectedCandidate.type === 'cast_spell') {
      const liveEnemies = this.state.combatants.filter(
        c => c.team !== combatant.team && this.combatResolver.isAlive(c)
      );
      const turnResult = this.executeCastSpell(combatant, selectedCandidate, liveEnemies);
      if (movementEvent) turnResult.events.unshift(movementEvent);
      this.recordTurnLog(combatant, selectedCandidate, turnResult, actorHpBefore);
    } else {
      const profile = combatant.profile;
      const liveEnemies = this.state.combatants.filter(
        c => c.team !== combatant.team && this.combatResolver.isAlive(c)
      );

      const isMultiattack =
        selectedCandidate.isMultiattack ||
        selectedCandidate.name.trim().toLowerCase() === 'multiattack';
      const isSaveAttack =
        !!selectedCandidate.saveDC ||
        !!selectedCandidate.hasSave ||
        !!selectedCandidate.inflictsConditions?.some(condition => condition.save);

      if (selectedCandidate.type === 'attack' && isSaveAttack && !isMultiattack) {
        const turnResult = this.executeSaveAttack(combatant, selectedCandidate, liveEnemies);
        if (movementEvent) turnResult.events.unshift(movementEvent);
        this.recordTurnLog(combatant, selectedCandidate, turnResult, actorHpBefore);
        return;
      }

      // Check for flanking: apply flanking conditions to enemies adjacent to allies
      this.applyFlanking(combatant);

      if (isMultiattack && profile?.hasMultiattack) {
        const attackResults: TurnResult[] = [];
        for (const { attack, count } of this.getMultiattackAttacks(combatant)) {
          for (let i = 0; i < count; i++) {
            const liveEnemies = this.state.combatants.filter(
              c => c.team !== combatant.team && this.combatResolver.isAlive(c)
            );
            if (liveEnemies.length === 0) break;

            const origTarget =
              selectedCandidate.targetIndex !== undefined
                ? this.state.combatants[selectedCandidate.targetIndex] ?? null
                : null;
            const useTarget =
              origTarget && this.combatResolver.isAlive(origTarget) ? origTarget : liveEnemies[0]!;

            const attackAction = this.toAttackCandidate(
              attack,
              this.state.combatants.indexOf(useTarget),
              selectedCandidate.score
            );
            attackResults.push(
              attackAction.hasSave
                ? this.executeSaveAttack(combatant, attackAction, liveEnemies)
                : this.executeAttack(combatant, attackAction)
            );
            if (this.isSimulationOver()) break;
          }
          if (this.isSimulationOver()) break;
        }

        const combinedResult = this.combineAttackResults(attackResults);
        if (movementEvent) combinedResult.events.unshift(movementEvent);
        if (attackResults.length === 0) {
          combinedResult.events.push(
            `${combatant.getName()} has no parsed attacks for Multiattack`
          );
        }
        this.recordTurnLog(combatant, selectedCandidate, combinedResult, actorHpBefore);
      } else if (isMultiattack) {
        this.recordTurnLog(
          combatant,
          selectedCandidate,
          {
            events: [`${combatant.getName()} has no usable Multiattack sequence`],
            combatantUpdates: [],
            actionExecuted: false,
            damageDealt: 0,
          },
          actorHpBefore
        );
      } else {
        const turnResult = this.executeAttack(combatant, selectedCandidate);
        if (movementEvent) turnResult.events.unshift(movementEvent);
        this.recordTurnLog(combatant, selectedCandidate, turnResult, actorHpBefore);
      }
    }
  }

  private refreshRechargeAbilities(combatant: SimulatorCombatant): void {
    for (const attack of combatant.profile?.attacks ?? []) {
      if (!attack.rechargeRoll || combatant.abilityRecharges[attack.name] !== 1) continue;
      const threshold = Number(attack.rechargeRoll.split(/[–-]/)[0]);
      if (this.diceRoller.rollSingleDie('d6') >= threshold) {
        combatant.abilityRecharges[attack.name] = 0;
      }
    }
  }

  private moveForAction(combatant: SimulatorCombatant, action: ActionCandidate): string | null {
    if (!action.targetPosition) return null;
    const destination = new Position(action.targetPosition.x, action.targetPosition.y);
    if (combatant.position.equals(destination)) return null;
    const origin = combatant.position;
    combatant.position = destination;
    return `${combatant.getName()} moves from ${origin.toString()} to ${destination.toString()}`;
  }

  /**
   * Apply flanking: check all enemies adjacent to this combatant's allies.
   * If a target is on opposite sides of two friendly combatants, mark flanked.
   */
  /**
   * Calculate which enemies are within range of a given combatant's reach.
   * Used for opportunity attacks and AoE targeting.
   */
  getEnemiesInRange(
    combatant: SimulatorCombatant,
    allCombatants: SimulatorCombatant[],
    range: number = 5
  ): SimulatorCombatant[] {
    const targets: SimulatorCombatant[] = [];

    for (const enemy of allCombatants) {
      if (enemy === combatant || enemy.currentHp <= 0) continue;

      const dist = combatant.position.distanceTo(enemy.position);
      if (dist <= range) {
        targets.push(enemy);
      }
    }

    return targets;
  }

  private applyFlanking(friendlyCombatant: SimulatorCombatant): void {
    const allies = this.state.combatants.filter(
      c =>
        c.team === friendlyCombatant.team &&
        this.combatResolver.isAlive(c) &&
        c !== friendlyCombatant
    );

    const enemies = this.state.combatants.filter(
      c => c.team !== friendlyCombatant.team && this.combatResolver.isAlive(c)
    );

    for (const enemy of enemies) {
      const adjacentAllies = allies.filter(ally =>
        ally.isAdjacentToFlanking(enemy, friendlyCombatant)
      );

      if (adjacentAllies.length > 0) {
        // Add flanking condition if not already present
        if (!enemy.hasCondition('flanked')) {
          enemy.addCondition(new Condition('flanked', 1, 'Flanking'));
        }
      } else {
        // Remove flanking condition if no adjacent allies
        const flankedIdx = enemy.conditions.findIndex(c => c.type === 'flanked' && c.duration > 0);
        if (flankedIdx !== -1) {
          enemy.removeCondition(flankedIdx);
        }
      }
    }
  }

  private buildMultiattackCandidate(
    combatant: SimulatorCombatant,
    enemies: SimulatorCombatant[]
  ): ActionCandidate | null {
    if (!combatant.profile?.hasMultiattack || combatant.profile.attacks.length === 0) {
      return null;
    }

    const sequence = this.getMultiattackAttacks(combatant);
    if (sequence.length === 0) return null;
    if (
      sequence.some(
        ({ attack }) => attack.rechargeRoll && combatant.abilityRecharges[attack.name] === 1
      )
    ) {
      return null;
    }

    const minimumRange = Math.min(...sequence.map(({ attack }) => this.getAttackRangeFeet(attack)));
    let expectedDamage = 0;
    let attackType: 'melee' | 'ranged' | 'spell' | 'ability' | undefined;
    const targetCount = sequence.reduce((total, item) => total + item.count, 0);
    let bestTarget: SimulatorCombatant | null = null;
    let bestPosition: Position | null = null;

    for (const enemy of enemies) {
      const position = this.findPositionWithinRange(combatant, enemy, minimumRange);
      if (!position) continue;

      let targetDamage = 0;
      for (const { attack, count } of sequence) {
        const targetAC = enemy.getAc();
        const hitChance = Math.max(
          0.05,
          Math.min(0.95, (21 - Math.max(0, targetAC - attack.attackBonus)) / 20)
        );
        const avgDmg = this.diceRoller.averageDamage(attack.damageExpression);
        const ad = attack.attackDetails;
        const saveBasedDamage = ad?.save
          ? avgDmg * 0.75 + (ad.inflictsConditions?.length ? 2 : 0)
          : avgDmg;
        const areaMultiplier = ad && (ad.targets === -1 || ad.targets === 'all') ? 2 : 1;
        const candidateDamage = hitChance * (ad?.save ? saveBasedDamage : avgDmg) * areaMultiplier;
        targetDamage += candidateDamage * count;
        if (!attackType && attack.attackDetails?.type) attackType = attack.attackDetails.type;
      }

      if (targetDamage > expectedDamage) {
        expectedDamage = targetDamage;
        bestTarget = enemy;
        bestPosition = position;
      }
    }
    if (!bestTarget || !bestPosition) return null;

    const multiattackBonus = sequence.length > 1 ? 12 : 6;
    const freeActionBonus = Math.max(0, combatant.profile.multiattackCount - 1) * 4;

    return {
      type: 'attack',
      name: 'Multiattack',
      targetIndex: this.state.combatants.indexOf(bestTarget),
      targetPosition: bestPosition.equals(combatant.position)
        ? undefined
        : { x: bestPosition.x, y: bestPosition.y },
      expectedDamage,
      damageExpression: 'multiattack',
      damageType: 'varies',
      attackBonus: combatant.profile.attacks[0]?.attackBonus ?? 0,
      score: expectedDamage + multiattackBonus + freeActionBonus,
      attackType,
      targetCount,
      isAreaAttack: false,
      isMultiattack: true,
    };
  }

  private getMultiattackAttacks(
    combatant: SimulatorCombatant
  ): Array<{ attack: ParsedAttack; count: number }> {
    const profile = combatant.profile;
    if (!profile || profile.attacks.length === 0) return [];

    const sequence = profile.multiattackSequence?.length
      ? profile.multiattackSequence
      : [{ attackName: profile.attacks[0]!.name, count: profile.multiattackCount }];
    const fallbackAttack = profile.attacks.reduce((best, attack) =>
      this.diceRoller.averageDamage(attack.damageExpression) >
      this.diceRoller.averageDamage(best.damageExpression)
        ? attack
        : best
    );

    return sequence.flatMap(step => {
      if (!Number.isInteger(step.count) || step.count <= 0) return [];
      const attack =
        profile.attacks.find(
          candidate =>
            this.normalizeAttackName(candidate.name) === this.normalizeAttackName(step.attackName)
        ) ?? fallbackAttack;
      return [{ attack, count: step.count }];
    });
  }

  private normalizeAttackName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/s$/, '');
  }

  private toAttackCandidate(
    attack: ParsedAttack,
    targetIndex: number,
    score: number
  ): ActionCandidate {
    return {
      type: 'attack',
      name: attack.name,
      targetIndex,
      damageExpression: attack.damageExpression,
      damageType: attack.damageType,
      attackBonus: attack.attackBonus,
      score,
      attackType: attack.attackDetails?.type,
      hasSave: !!attack.attackDetails?.save,
      saveDC: attack.attackDetails?.save?.dc,
      saveAbility: attack.attackDetails?.save?.ability as ActionCandidate['saveAbility'],
      inflictsConditions: attack.attackDetails?.inflictsConditions,
      damageOptions: attack.damageOptions,
      resourceCost: attack.rechargeRoll ? { ability: attack.name } : undefined,
      isAreaAttack: attack.attackDetails?.targets === -1 || attack.attackDetails?.targets === 'all',
      targetCount:
        typeof attack.attackDetails?.targets === 'number'
          ? attack.attackDetails.targets
          : undefined,
    };
  }

  private combineAttackResults(results: TurnResult[]): TurnResult {
    return {
      events: results.flatMap(result => result.events),
      combatantUpdates: results.flatMap(result => result.combatantUpdates),
      actionExecuted: results.some(result => result.actionExecuted),
      damageDealt: results.reduce((total, result) => total + (result.damageDealt ?? 0), 0),
      isCrit: results.some(result => result.isCrit),
    };
  }

  private buildActionCandidates(
    combatant: SimulatorCombatant,
    enemies: SimulatorCombatant[]
  ): ActionCandidate[] {
    const candidates: ActionCandidate[] = [];

    const multiattackCandidate = this.buildMultiattackCandidate(combatant, enemies);
    if (multiattackCandidate) {
      candidates.push(multiattackCandidate);
    }

    // Add attack candidates — score by expected damage, do NOT roll
    if (combatant.profile && combatant.profile.attacks.length > 0) {
      const multiattackAttackNames = new Set(
        multiattackCandidate
          ? this.getMultiattackAttacks(combatant).map(({ attack }) =>
              this.normalizeAttackName(attack.name)
            )
          : []
      );

      for (const attack of combatant.profile.attacks) {
        if (multiattackAttackNames.has(this.normalizeAttackName(attack.name))) continue;
        if (attack.rechargeRoll && combatant.abilityRecharges[attack.name] === 1) continue;

        for (const enemy of enemies) {
          const targetPosition = this.findPositionWithinRange(
            combatant,
            enemy,
            this.getAttackRangeFeet(attack)
          );
          if (!targetPosition) continue;

          const targetAC = enemy.getAc();
          const hitChance = Math.max(
            0.05,
            Math.min(0.95, (21 - Math.max(0, targetAC - attack.attackBonus)) / 20)
          );
          const avgDmg = this.diceRoller.averageDamage(attack.damageExpression);
          const ad = attack.attackDetails;
          const saveBasedDamage = ad?.save
            ? avgDmg * 0.75 + (ad.inflictsConditions?.length ? 2 : 0)
            : avgDmg;
          const conditionBonus = (ad?.inflictsConditions ?? []).reduce((total, condition) => {
            const normalized = condition.condition.toLowerCase();
            if (normalized.includes('grappled')) return total + 3;
            if (normalized.includes('restrained')) return total + 5;
            if (normalized.includes('prone')) return total + 2;
            if (normalized.includes('charmed')) return total + 4;
            if (normalized.includes('stunned') || normalized.includes('paralyzed'))
              return total + 8;
            if (normalized.includes('blinded')) return total + 2;
            return total + 1;
          }, 0);
          const areaMultiplier = ad && (ad.targets === -1 || ad.targets === 'all') ? 2 : 1;
          const expectedDmg = hitChance * (ad?.save ? saveBasedDamage : avgDmg) * areaMultiplier;
          const damageTypes = attack.damageOptions?.map(option => option.type) ?? [
            attack.damageType,
          ];

          candidates.push({
            type: 'attack',
            name: attack.name,
            targetIndex: this.state.combatants.indexOf(enemy),
            expectedDamage: expectedDmg,
            damageExpression: attack.damageExpression,
            damageType: attack.damageType,
            damageTypes,
            attackBonus: attack.attackBonus,
            score: expectedDmg + conditionBonus,
            targetPosition: targetPosition.equals(combatant.position)
              ? undefined
              : { x: targetPosition.x, y: targetPosition.y },
            attackType: ad ? ad.type : undefined,
            resourceCost: attack.rechargeRoll ? { ability: attack.name } : undefined,
            isAreaAttack: ad && (ad.targets === -1 || ad.targets === 'all'),
            targetCount: ad
              ? ad.targets === -1 || ad.targets === 'all'
                ? -1
                : ad.targets
              : undefined,
            inflictsConditions: ad?.inflictsConditions,
            saveDC: ad?.save?.dc,
            saveAbility: ad?.save?.ability as
              | 'str'
              | 'dex'
              | 'con'
              | 'int'
              | 'wis'
              | 'cha'
              | undefined,
            hasSave: !!ad?.save,
          });
        }
      }
    } else {
      // Fallback: stat-based estimate
      for (const enemy of enemies) {
        const strMod = Math.floor(((combatant.monster.str || 10) - 10) / 2);
        const dexMod = Math.floor(((combatant.monster.dex || 10) - 10) / 2);
        const pb = combatant.profile?.proficiencyBonus ?? 2;
        const attackBonus = Math.max(strMod, dexMod) + pb;
        const targetAC = enemy.getAc();
        const hitChance = Math.max(
          0.05,
          Math.min(0.95, (21 - Math.max(0, targetAC - attackBonus)) / 20)
        );
        const avgDmg = this.diceRoller.averageDamage('1d6');
        const expectedDmg = hitChance * avgDmg;
        const targetPosition = this.findPositionWithinRange(combatant, enemy, 5);
        if (!targetPosition) continue;
        candidates.push({
          type: 'attack',
          name: `Strike`,
          targetIndex: this.state.combatants.indexOf(enemy),
          expectedDamage: expectedDmg,
          damageExpression: '1d6',
          damageType: 'bludgeoning',
          attackBonus,
          score: expectedDmg,
          targetPosition: targetPosition.equals(combatant.position)
            ? undefined
            : { x: targetPosition.x, y: targetPosition.y },
          attackType: 'melee',
          targetCount: 1,
        });
      }
    }

    // Add spell candidates if available
    if (combatant.monster.spellcasting) {
      const spellcastingList = Array.isArray(combatant.monster.spellcasting)
        ? combatant.monster.spellcasting
        : [combatant.monster.spellcasting];

      for (const spellcasting of spellcastingList) {
        // Format 1: Standard spellcasting (slots by level)
        if (spellcasting?.spells && typeof spellcasting.spells === 'object') {
          for (let level = 0; level <= 9; level++) {
            const key = level as keyof typeof spellcasting.spells;
            const spellsAtLevel = spellcasting.spells[key]?.spells;

            if (Array.isArray(spellsAtLevel) && spellsAtLevel.length > 0) {
              const availableSlots =
                level === 0
                  ? 1
                  : (combatant.spellSlots[level]?.max ?? 0) -
                    (combatant.spellSlots[level]?.used ?? 0);

              if (availableSlots > 0) {
                for (const spell of spellsAtLevel) {
                  this.addSpellCandidates(
                    candidates,
                    combatant,
                    enemies,
                    spell,
                    level === 0 ? { isAtWill: true } : { spellSlot: level },
                    level
                  );
                }
              }
            }
          }
        }

        // Format 2: At-will innate spells
        if (spellcasting?.will && Array.isArray(spellcasting.will)) {
          for (const spell of spellcasting.will) {
            this.addSpellCandidates(candidates, combatant, enemies, spell, { isAtWill: true }, 0);
          }
        }

        // Format 3: Daily innate spells
        if (spellcasting?.daily && typeof spellcasting.daily === 'object') {
          for (const dailyKey in spellcasting.daily) {
            const dailySpells = (spellcasting.daily as any)[dailyKey];
            if (!Array.isArray(dailySpells)) continue;
            for (const spell of dailySpells) {
              if (!combatant.hasDailyUse(spell)) continue;
              this.addSpellCandidates(
                candidates,
                combatant,
                enemies,
                spell,
                { dailySpellKey: spell },
                0
              );
            }
          }
        }
      }
    }

    if (candidates.length === 0) {
      const moveCandidate = this.buildMovementCandidate(combatant, enemies);
      if (moveCandidate) candidates.push(moveCandidate);
    }

    return candidates;
  }

  private addSpellCandidates(
    candidates: ActionCandidate[],
    caster: SimulatorCombatant,
    enemies: SimulatorCombatant[],
    spellName: string,
    resourceCost: NonNullable<ActionCandidate['resourceCost']>,
    spellLevel: number
  ): void {
    const damage = this.spellDamageCandidate(spellName);
    if (!damage) return;

    const spell = this.lookupSpell(spellName);
    const spellData = this.lookupSpellData(spellName);
    const averageDamage = this.diceRoller.averageDamage(damage.expression);
    const score = spellData?.saveDC
      ? averageDamage * 0.75 + spellLevel + 1
      : averageDamage + spellLevel;
    const rangeFeet =
      spell?.range?.distance?.type === 'feet' ? spell.range.distance.amount : undefined;

    for (const enemy of enemies) {
      const targetPosition =
        rangeFeet === undefined
          ? caster.position
          : this.findPositionWithinRange(caster, enemy, rangeFeet);
      if (!targetPosition) continue;

      candidates.push({
        type: 'cast_spell',
        name: `Cast ${spellName}`,
        targetIndex: this.state.combatants.indexOf(enemy),
        targetPosition: targetPosition.equals(caster.position)
          ? undefined
          : { x: targetPosition.x, y: targetPosition.y },
        expectedDamage: spellData?.saveDC ? averageDamage * 0.75 : averageDamage,
        damageExpression: damage.expression,
        damageType: damage.type,
        resourceCost,
        score,
        hasSave: !!spellData?.saveDC,
        saveDC: spellData?.saveDC,
        saveAbility: spellData?.saveAbility,
        attackType: 'spell',
      });
    }
  }

  private getAttackRangeFeet(attack: ParsedAttack): number {
    if (attack.isRanged) {
      const range = attack.range?.match(/(\d+)(?:\/(\d+))?/);
      const parsed = Number(range?.[2] ?? range?.[1] ?? attack.attackDetails?.range);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : Number.POSITIVE_INFINITY;
    }
    return attack.reach || attack.attackDetails?.range || 5;
  }

  private findPositionWithinRange(
    combatant: SimulatorCombatant,
    target: SimulatorCombatant,
    rangeFeet: number
  ): Position | null {
    const map = this.state.map;
    const cellSize = map.cellSize || 5;
    const maxCells = rangeFeet / cellSize;
    if (combatant.position.distanceTo(target.position) <= maxCells) {
      return combatant.position.clone();
    }

    const movement = combatant.getSpeed() / cellSize;
    const reachable = this.movementResolver.getReachablePositions(
      combatant.position,
      map,
      movement,
      this.state.combatants.filter(other => other !== combatant)
    );
    return (
      reachable
        .filter(position => position.distanceTo(target.position) <= maxCells)
        .sort(
          (a, b) =>
            a.distanceTo(target.position) - b.distanceTo(target.position) ||
            a.distanceTo(combatant.position) - b.distanceTo(combatant.position)
        )[0] ?? null
    );
  }

  private buildMovementCandidate(
    combatant: SimulatorCombatant,
    enemies: SimulatorCombatant[]
  ): ActionCandidate | null {
    if (combatant.getSpeed() <= 0) return null;
    const movement = combatant.getSpeed() / this.state.map.cellSize;
    const reachable = this.movementResolver.getReachablePositions(
      combatant.position,
      this.state.map,
      movement,
      this.state.combatants.filter(other => other !== combatant)
    );
    let best: { enemy: SimulatorCombatant; position: Position; distance: number } | null = null;
    for (const enemy of enemies) {
      for (const position of reachable) {
        const distance = position.distanceTo(enemy.position);
        if (distance >= combatant.position.distanceTo(enemy.position)) continue;
        if (!best || distance < best.distance) best = { enemy, position, distance };
      }
    }
    if (!best) return null;
    return {
      type: 'move',
      name: 'Move into position',
      targetIndex: this.state.combatants.indexOf(best.enemy),
      targetPosition: { x: best.position.x, y: best.position.y },
      score: Math.max(1, combatant.position.distanceTo(best.enemy.position) - best.distance),
    };
  }

  /**
   * Look up a spell by name (case-insensitive, strips "Cast " prefix).
   */
  private lookupSpell(name: string): SimSpell | null {
    const key = name.toLowerCase().replace(/^cast\s+/i, '');
    return this.spellMap[key] ?? null;
  }

  /**
   * Look up spell data including save DC and save ability.
   */
  private lookupSpellData(name: string): {
    saveDC?: number;
    saveAbility?: 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
  } | null {
    const spell = this.lookupSpell(name);
    if (!spell) return null;

    if (spell.saveDC && spell.saveAbility) {
      return { saveDC: spell.saveDC, saveAbility: spell.saveAbility };
    }

    const text = spell.entries.map(e => (typeof e === 'string' ? e : JSON.stringify(e))).join(' ');
    const dcMatch = text.match(/DC (\d+)/i);
    if (dcMatch) {
      return { saveDC: parseInt(dcMatch[1] ?? '0', 10) };
    }
    const saveAbilityMatch = text.match(/(Str|Dex|Con|Int|Wis|Cha) Save/i);
    if (saveAbilityMatch) {
      const abilityMap: Record<string, 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'> = {
        Str: 'str',
        Dex: 'dex',
        Con: 'con',
        Int: 'int',
        Wis: 'wis',
        Cha: 'cha',
      };
      const ability = saveAbilityMatch[1] ? saveAbilityMatch[1].toLowerCase() : 'dex';
      return { saveAbility: abilityMap[ability] ?? 'dex' };
    }

    return null;
  }

  /**
   * Returns the damage expression + type for a spell, or null if the spell
   * deals no damage (control, utility, healing, etc.).
   */
  private spellDamageCandidate(spellName: string): { expression: string; type: string } | null {
    const spell = this.lookupSpell(spellName);
    if (!spell || !spell.damageInflict || spell.damageInflict.length === 0) return null;

    const damageType = spell.damageInflict[0] ?? 'untyped';
    const text = spell.entries.map(e => (typeof e === 'string' ? e : JSON.stringify(e))).join(' ');

    const tagMatch = text.match(/\{@(?:damage|dice)\s+([^}]+)\}/i);
    if (tagMatch) {
      return { expression: (tagMatch[1] ?? '1d6').replace(/\s+/g, ''), type: damageType };
    }

    const plainMatch = text.match(/(\d+d\d+(?:\s*[+-]\s*\d+)?)\s+(?:\w+\s+)?damage/i);
    if (plainMatch) {
      return { expression: (plainMatch[1] ?? '1d6').replace(/\s+/g, ''), type: damageType };
    }

    return { expression: `${Math.max(1, spell.level)}d6`, type: damageType };
  }

  private selectBestAction(candidates: ActionCandidate[]): ActionCandidate | null {
    if (candidates.length === 0) return null;
    return [...candidates].sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0] ?? null;
  }

  private executeAttack(combatant: SimulatorCombatant, action: ActionCandidate): TurnResult {
    if (action.targetIndex === undefined) {
      return { events: ['No target found'], combatantUpdates: [], actionExecuted: false };
    }

    const target = this.state.combatants[action.targetIndex];
    if (!target || !this.combatResolver.isAlive(target)) {
      return { events: ['Target is no longer alive'], combatantUpdates: [], actionExecuted: false };
    }

    const attackBonus =
      action.attackBonus ??
      Math.max(
        Math.floor(((combatant.monster.str || 10) - 10) / 2),
        Math.floor(((combatant.monster.dex || 10) - 10) / 2)
      ) + (combatant.profile?.proficiencyBonus ?? 2);
    const damageExpr = action.damageExpression ?? '1d6';
    const damageType = Array.isArray(action.damageType)
      ? action.damageType[0] ?? 'bludgeoning'
      : action.damageType ?? 'bludgeoning';

    // Determine if this is a ranged attack — prefer attackDetails type
    const isRanged =
      (action.attackType === 'ranged' ||
        combatant.profile?.attacks.some(
          a => a.name.toLowerCase() === (action.name ?? '').toLowerCase() && a.isRanged
        )) ??
      false;

    // Line of sight check for ranged attacks
    if (isRanged && this.state.map) {
      const hasLos = this.movementResolver.hasLineOfSight(
        new Position(combatant.position.x, combatant.position.y),
        new Position(target.position.x, target.position.y),
        this.state.map
      );
      if (!hasLos) {
        return {
          events: [
            `${combatant.getName()} has no line of sight to ${target.getName()} (ranged attack blocked)`,
          ],
          combatantUpdates: [],
          actionExecuted: false,
        };
      }
    }

    // Apply cover to target AC for ranged attacks
    let coverACBonus = 0;
    if (isRanged && this.state.map) {
      const cover = this.movementResolver.getCover(
        new Position(combatant.position.x, combatant.position.y),
        new Position(target.position.x, target.position.y),
        this.state.map
      );
      if (cover === CoverType.Half) coverACBonus = 2;
      else if (cover === CoverType.ThreeQuarters) coverACBonus = 5;
    }

    const targetHpBefore = target.currentHp;
    const result = this.combatResolver.resolveAttack(
      combatant,
      target,
      attackBonus,
      damageExpr,
      false,
      false,
      damageType,
      isRanged,
      this.state.map
    );
    const targetHpAfter = target.currentHp;

    let eventMsg: string;
    if (!result.isHit) {
      eventMsg = `${combatant.getName()} misses ${target.getName()}`;
      if (coverACBonus > 0 && this.state.map) {
        eventMsg += ' [blocked by cover]';
      }
    } else {
      const critStr = result.isCrit ? ' (CRIT!)' : '';
      const resistStr =
        result.resistanceApplied === 'immune'
          ? ' [IMMUNE]'
          : result.resistanceApplied === 'resist'
          ? ' [resist]'
          : result.resistanceApplied === 'vulnerable'
          ? ' [VULNERABLE]'
          : '';
      const flankingStr = result.hitAdvantage ? ' [flanking]' : '';
      eventMsg = `${combatant.getName()} hits ${target.getName()} for ${
        result.finalDamage
      } ${damageType} damage${critStr}${resistStr}${flankingStr}`;
    }

    return {
      events: [eventMsg],
      combatantUpdates: [],
      actionExecuted: result.isHit,
      damageDealt: result.finalDamage,
      targetName: target.getName(),
      targetHpBefore,
      targetHpAfter,
      isCrit: result.isCrit,
      damageBreakdown: result.damageBreakdown,
    };
  }

  private executeSaveAttack(
    combatant: SimulatorCombatant,
    action: ActionCandidate,
    enemies: SimulatorCombatant[]
  ): TurnResult {
    const candidateTargets = action.isAreaAttack
      ? enemies
      : action.targetIndex !== undefined
      ? [this.state.combatants[action.targetIndex] as SimulatorCombatant].filter(Boolean)
      : enemies;

    if (candidateTargets.length === 0) {
      return {
        events: [`No valid target for ${action.name}`],
        combatantUpdates: [],
        actionExecuted: false,
      };
    }

    const saveDC = action.saveDC ?? 10;
    const saveAbility = action.saveAbility ?? 'dex';
    const damageExpr = action.damageExpression ?? '1d6';
    const conditions = action.inflictsConditions ?? [];
    const saveResults = this.combatResolver.resolveSave(
      combatant,
      candidateTargets,
      saveDC,
      damageExpr,
      saveAbility as 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha',
      true,
      conditions.map(condition => condition.condition),
      conditions.map(condition => condition.escape ?? 1)
    );

    for (const target of candidateTargets) {
      const result = saveResults.find(r => r.targetName === target.getName());
      if (conditions.length > 0 && (!result || !result.succeeded)) {
        for (const condition of conditions) {
          this.combatResolver.applyCondition(
            target,
            condition.condition,
            condition.escape ?? 1,
            combatant.getName()
          );
        }
      }
    }

    const totalDamage = saveResults.reduce((sum, result) => sum + result.finalDamage, 0);
    const events = saveResults.map(
      result =>
        `${combatant.getName()} uses ${action.name} on ${result.targetName}` +
        (result.succeeded ? ' [save succeeded]' : ' [save failed]') +
        (result.conditionApplied ? ` [${result.conditionApplied}]` : '') +
        ` (${result.finalDamage} damage)`
    );

    return {
      events,
      combatantUpdates: [],
      actionExecuted: true,
      damageDealt: totalDamage,
      saveResult: saveResults[0]
        ? {
            targetName: saveResults[0].targetName,
            dc: saveResults[0].dc,
            rolled: saveResults[0].rolled,
            ability: saveResults[0].ability,
            succeeded: saveResults[0].succeeded,
            halfDamageOnSuccess: saveResults[0].halfDamageOnSuccess,
            baseDamage: saveResults[0].baseDamage,
            finalDamage: saveResults[0].finalDamage,
            conditionApplied: saveResults[0].conditionApplied,
          }
        : undefined,
    };
  }

  private executeCastSpell(
    combatant: SimulatorCombatant,
    action: ActionCandidate,
    enemies: SimulatorCombatant[]
  ): TurnResult {
    const isAtWill = action.resourceCost?.isAtWill === true;
    const dailySpellKey = action.resourceCost?.dailySpellKey;
    const spellLevel = action.resourceCost?.spellSlot ?? 0;

    // Consume the appropriate resource
    if (!isAtWill) {
      if (dailySpellKey) {
        if (!combatant.consumeDailyUse(dailySpellKey)) {
          return {
            events: [`${combatant.getName()} has no daily uses left of ${dailySpellKey}`],
            combatantUpdates: [],
            actionExecuted: false,
          };
        }
      } else if (spellLevel > 0) {
        const slots = combatant.spellSlots[spellLevel];
        if (!slots || slots.used >= slots.max) {
          return {
            events: [`${combatant.getName()} has no spell slots of level ${spellLevel}`],
            combatantUpdates: [],
            actionExecuted: false,
          };
        }
        slots.used++;
      }
    }

    const dmgType = Array.isArray(action.damageType)
      ? action.damageType[0] ?? 'untyped'
      : action.damageType ?? 'untyped';
    const damageExpr = action.damageExpression;
    const spellName = action.name.replace(/^Cast\s+/i, '');

    // PHASE 2: Spell save mechanics
    const hasSave = action.hasSave === true;

    if (hasSave && dmgType) {
      // Spell requires a saving throw — apply to all living enemies
      const saveDC =
        action.saveDC ??
        Math.max(
          8,
          spellLevel +
            Math.floor(combatant.monster.wis || 10) +
            (combatant.profile?.proficiencyBonus ?? 2)
        );
      const saveAbility = action.saveAbility ?? 'dex';
      const areaAttack = combatant.profile?.attacks.find(attack => attack.name === action.name);
      const areaRange = areaAttack ? this.getAttackRangeFeet(areaAttack) : Number.POSITIVE_INFINITY;

      // NEW: Prefer attackDetails for target determination
      const validTargets = action.isAreaAttack
        ? enemies.filter(
            target =>
              combatant.position.distanceTo(target.position) * this.state.map.cellSize <= areaRange
          )
        : action.targetIndex !== undefined
        ? [this.state.combatants[action.targetIndex] as SimulatorCombatant].filter(
            target => target && enemies.includes(target)
          )
        : enemies;

      if (validTargets.length === 0) {
        return {
          events: [`No valid target for ${spellName}`],
          combatantUpdates: [],
          actionExecuted: false,
        };
      }

      const saveResults = this.combatResolver.resolveSave(
        combatant,
        validTargets,
        saveDC,
        damageExpr || '1d6',
        saveAbility as 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha',
        true,
        undefined,
        undefined
      );

      const totalDamage = saveResults.reduce((sum, r) => sum + r.finalDamage, 0);
      combatant.totalDamageDealt += totalDamage;

      const events = saveResults.map(
        r =>
          `${combatant.getName()} casts ${spellName} on ${r.targetName}` +
          (r.succeeded ? ` [save succeeded]` : ` [save failed]`) +
          (r.conditionApplied ? ` [${r.conditionApplied}]` : '') +
          ` (${r.finalDamage} damage)`
      );

      // Use the first save result for single-target reporting
      const firstSaveResult = saveResults[0];
      return {
        events,
        combatantUpdates: [],
        actionExecuted: true,
        damageDealt: totalDamage,
        saveResult: firstSaveResult
          ? {
              targetName: firstSaveResult.targetName,
              dc: firstSaveResult.dc,
              rolled: firstSaveResult.rolled,
              ability: firstSaveResult.ability,
              succeeded: firstSaveResult.succeeded,
              halfDamageOnSuccess: firstSaveResult.halfDamageOnSuccess,
              baseDamage: firstSaveResult.baseDamage,
              finalDamage: firstSaveResult.finalDamage,
              conditionApplied: firstSaveResult.conditionApplied,
            }
          : undefined,
      };
    }

    // No save — direct damage to single target
    const target =
      action.targetIndex !== undefined ? this.state.combatants[action.targetIndex] : enemies[0];
    if (!target || !enemies.includes(target)) {
      return { events: [`No valid target for spell`], combatantUpdates: [], actionExecuted: false };
    }

    let damage = 0;
    let spellBreakdown: DamageRoll | undefined;
    if (damageExpr) {
      const shouldCrit = this.diceRoller.rng() < 0.05;
      const rollResult = this.diceRoller.parseDamageExpressionDetailed(damageExpr, shouldCrit);
      damage = rollResult.total;
      spellBreakdown = {
        expression: damageExpr,
        groups: rollResult.groups,
        modifier: rollResult.modifier,
        rawTotal: damage,
        total: damage,
        damageType: dmgType,
        isCrit: shouldCrit,
      };
    }
    const targetHpBefore = target.currentHp;
    target.takeDamage(damage);
    combatant.totalDamageDealt += damage;
    const targetHpAfter = target.currentHp;

    const eventMsg =
      damage > 0
        ? `${combatant.getName()} casts ${spellName} on ${target.getName()} for ${damage} ${dmgType} damage`
        : `${combatant.getName()} casts ${spellName} [no damage effect]`;
    return {
      events: [eventMsg],
      combatantUpdates: [],
      actionExecuted: true,
      damageDealt: damage,
      targetName: target.getName(),
      targetHpBefore,
      targetHpAfter,
      damageBreakdown: spellBreakdown,
    };
  }

  private recordTurnLog(
    actor: SimulatorCombatant,
    action: ActionCandidate,
    result: TurnResult,
    actorHpBefore: number
  ): void {
    const log: RoundLog = {
      round: this.currentRound,
      turn: this.state.turnCount,
      combatantId: actor.getName(),
      action,
      result,
    };
    this.roundLog.push(log);

    const turnEvent: TurnEvent = {
      round: this.currentRound,
      turnIndex: this.state.turnCount,
      combatantName: actor.getName(),
      combatantTeam: actor.team,
      actionTaken: {
        type: action.type,
        name: action.name,
        description: `${actor.getName()} used ${action.name}`,
      },
      outcome: {
        success: result.actionExecuted,
        damageDealt: result.damageDealt,
        isCrit: result.isCrit,
        targetName: result.targetName,
        targetHpBefore: result.targetHpBefore,
        targetHpAfter: result.targetHpAfter,
        hpBefore: actorHpBefore,
        hpAfter: actor.currentHp,
        events: result.events,
        damageBreakdown: result.damageBreakdown,
        saveResult: result.saveResult,
      },
    };
    this.turnEvents.push(turnEvent);
  }

  private isSimulationOver(): boolean {
    const alliesAlive = this.state.combatants.filter(
      c => c.team === 'allies' && this.combatResolver.isAlive(c)
    );
    const enemiesAlive = this.state.combatants.filter(
      c => c.team === 'enemies' && this.combatResolver.isAlive(c)
    );

    if (alliesAlive.length === 0 || enemiesAlive.length === 0) {
      return true;
    }

    if (this.currentRound >= this.config.roundLimit) {
      return true;
    }

    // Early termination: if one team has 0% HP remaining, the battle is decided
    // Skip further rounds when a team is fully wiped out and can't act
    const alliesMaxHp = this.state.combatants
      .filter(c => c.team === 'allies')
      .reduce((sum, c) => sum + c.getMaxHp(), 0);
    const enemiesMaxHp = this.state.combatants
      .filter(c => c.team === 'enemies')
      .reduce((sum, c) => sum + c.getMaxHp(), 0);

    const alliesCurrentHp = alliesAlive.reduce((sum, c) => sum + c.currentHp, 0);
    const enemiesCurrentHp = enemiesAlive.reduce((sum, c) => sum + c.currentHp, 0);

    // If allies have 0% HP and enemies still have members alive, allies are dead
    if (alliesMaxHp > 0 && alliesCurrentHp === 0 && enemiesAlive.length > 0) {
      return true;
    }
    // If enemies have 0% HP and allies still have members alive, enemies are dead
    if (enemiesMaxHp > 0 && enemiesCurrentHp === 0 && alliesAlive.length > 0) {
      return true;
    }

    // Additional early termination: if one team is reduced to a single combatant
    // with very low HP (< 10% of max) and the opposing team has 2+ combatants
    // with combined HP > 50% of opposing max, the likely outcome is inevitable loss.
    // This cuts off "torture rounds" that drain remaining HP one by one.
    if (this.currentRound >= 2) {
      // Wait at least 2 rounds to avoid premature exit
      const allyCombatants = this.state.combatants.filter(
        c => c.team === 'allies' && this.combatResolver.isAlive(c)
      );
      const enemyCombatants = this.state.combatants.filter(
        c => c.team === 'enemies' && this.combatResolver.isAlive(c)
      );

      if (allyCombatants.length <= 1 && enemyCombatants.length >= 2) {
        const allyTotalMax = allyCombatants.reduce((sum, c) => sum + c.getMaxHp(), 0);
        const allyTotalCurrent = allyCombatants.reduce((sum, c) => sum + c.currentHp, 0);
        const enemyTotalMax = enemyCombatants.reduce((sum, c) => sum + c.getMaxHp(), 0);

        if (allyTotalMax > 0 && allyTotalCurrent / allyTotalMax < 0.1 && enemyTotalMax > 0) {
          // Single low-HP ally vs 2+ enemies with HP — likely dead end
          return true;
        }
      }

      if (enemyCombatants.length <= 1 && allyCombatants.length >= 2) {
        const enemyTotalMax = enemyCombatants.reduce((sum, c) => sum + c.getMaxHp(), 0);
        const enemyTotalCurrent = enemyCombatants.reduce((sum, c) => sum + c.currentHp, 0);
        const allyTotalMax = allyCombatants.reduce((sum, c) => sum + c.getMaxHp(), 0);

        if (enemyTotalMax > 0 && enemyTotalCurrent / enemyTotalMax < 0.1 && allyTotalMax > 0) {
          return true;
        }
      }
    }

    return false;
  }

  private determineOutcome(): string {
    const alliesAlive = this.state.combatants.filter(
      c => c.team === 'allies' && this.combatResolver.isAlive(c)
    );
    const enemiesAlive = this.state.combatants.filter(
      c => c.team === 'enemies' && this.combatResolver.isAlive(c)
    );

    if (alliesAlive.length > 0 && enemiesAlive.length === 0) return 'allies_win';
    if (enemiesAlive.length > 0 && alliesAlive.length === 0) return 'enemies_win';
    if (this.currentRound >= this.config.roundLimit) return 'round_limit';
    return 'tie';
  }

  getRoundLog(): RoundLog[] {
    return this.roundLog;
  }

  getState(): SimulationState {
    return this.state;
  }

  getCurrentRound(): number {
    return this.currentRound;
  }

  /**
   * Enable profiling for the next simulation run.
   * Call this before executeSimulation() to collect timing data.
   */
  enableProfiling(): void {
    this.profiling = createProfiler();
  }

  /**
   * Get profiling data after a simulation run.
   * Returns null if profiling was not enabled.
   */
  getProfilingData(): ProfilingData | null {
    if (!this.profiling) return null;
    const totalMs = performance.now() - this.profiling.marks['sim_start']!;

    return {
      totalMs: Math.round(totalMs * 100) / 100,
      initMs: this.profiling.phaseDurations['init'] || 0,
      roundsMs: this.profiling.phaseDurations['rounds'] || 0,
      actionCandidatesMs: this.profiling.phaseDurations['buildActionCandidates'] || 0,
      attackResolveMs: this.profiling.phaseDurations['resolveAttack'] || 0,
      spellResolveMs: this.profiling.phaseDurations['executeCastSpell'] || 0,
      roundCount: this.currentRound,
      turnCount: this.state.turnCount,
      hotPaths: Object.entries(this.profiling.phaseDurations)
        .sort(([, a], [, b]) => b - a)
        .map(([name, totalMs]) => ({
          name,
          totalMs: Math.round(totalMs * 100) / 100,
          callCount: this.profiling!.callCounts[name] || 0,
        }))
        .filter(p => p.totalMs > 0),
    };
  }

  getStatistics(): SimulationStatistics {
    const alliesAlive = this.state.combatants.filter(
      c => c.team === 'allies' && this.combatResolver.isAlive(c)
    ).length;
    const enemiesAlive = this.state.combatants.filter(
      c => c.team === 'enemies' && this.combatResolver.isAlive(c)
    ).length;

    const winningTeam: string | null =
      alliesAlive > 0 && enemiesAlive === 0
        ? 'allies'
        : enemiesAlive > 0 && alliesAlive === 0
        ? 'enemies'
        : null;

    return {
      roundsCompleted: this.currentRound,
      winningTeam,
      totalRounds: this.currentRound,
      combatantsAlive: alliesAlive + enemiesAlive,
    };
  }
}
