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
  private legendaryActionsRemaining = new Map<SimulatorCombatant, number>();
  private lairActionsUsed = new Set<SimulatorCombatant>();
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
      this.legendaryActionsRemaining.set(
        combatant,
        combatant.monster.legendary?.length
          ? this.parser.getLegendaryActionLimit(combatant.monster)
          : 0
      );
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
    this.lairActionsUsed.clear();
    let lairActionsTriggered = false;
    for (const combatant of this.state.combatants) {
      if (!this.combatResolver.isAlive(combatant)) {
        continue;
      }

      if (!lairActionsTriggered && combatant.initiative < 20) {
        this.executeLairActions();
        lairActionsTriggered = true;
      }

      this.executeTurn(combatant);
      this.executeLegendaryActionsAfterTurn(combatant);

      if (!lairActionsTriggered && combatant.initiative === 20) {
        this.executeLairActions();
        lairActionsTriggered = true;
      }

      if (this.isSimulationOver()) {
        break;
      }
    }
    if (!lairActionsTriggered && !this.isSimulationOver()) this.executeLairActions();
  }

  private executeTurn(combatant: SimulatorCombatant): void {
    combatant.resetTurnState();
    const legendaryLimit = this.parser.getLegendaryActionLimit(combatant.monster);
    this.legendaryActionsRemaining.set(
      combatant,
      combatant.monster.legendary?.length ? legendaryLimit : 0
    );
    this.refreshRechargeAbilities(combatant);
    if (
      combatant.hasCondition('incapacitated') ||
      combatant.hasCondition('stunned') ||
      combatant.hasCondition('paralyzed') ||
      combatant.hasCondition('unconscious')
    ) {
      this.resolveEndOfTurnConditions(combatant);
      this.cleanupBrokenConcentration();
      return;
    }
    this.executeTurnActions(combatant);
    this.executeBonusAction(combatant);
    this.resolveEndOfTurnConditions(combatant);
    this.cleanupBrokenConcentration();
  }

  private executeTurnActions(combatant: SimulatorCombatant): void {
    if (combatant.actionTaken) return;
    const enemies = this.state.combatants.filter(
      c => c.team !== combatant.team && this.combatResolver.isAlive(c)
    );
    if (enemies.length === 0) return;

    const candidates = this.buildActionCandidates(combatant, enemies);
    if (candidates.length === 0) return;

    const selectedCandidate = this.selectBestAction(candidates);
    if (!selectedCandidate) return;

    if (selectedCandidate.type === 'move') {
      const actorHpBefore = combatant.currentHp;
      const movementEvents = this.moveForAction(combatant, selectedCandidate);
      this.state.turnCount++;
      combatant.recordAction(selectedCandidate.type);
      this.recordTurnLog(
        combatant,
        selectedCandidate,
        {
          events:
            movementEvents.length > 0 ? movementEvents : [`${combatant.getName()} holds position`],
          combatantUpdates: [],
          actionExecuted: movementEvents.length > 0,
          damageDealt: 0,
        },
        actorHpBefore
      );
      return;
    }
    this.state.turnCount++;
    combatant.actionTaken = true;
    combatant.recordAction(selectedCandidate.type);
    const actorHpBefore = combatant.currentHp;
    const movementEvents = this.moveForAction(combatant, selectedCandidate);
    if (selectedCandidate.resourceCost?.ability) {
      const ability = selectedCandidate.resourceCost.ability;
      combatant.abilityRecharges[ability] = 1;
      combatant.abilityUses[ability] = (combatant.abilityUses[ability] ?? 0) + 1;
    }

    if (!this.combatResolver.isAlive(combatant)) {
      this.recordTurnLog(
        combatant,
        selectedCandidate,
        {
          events: [...movementEvents, `${combatant.getName()} cannot act after the reaction`],
          combatantUpdates: [],
          actionExecuted: false,
          damageDealt: 0,
        },
        actorHpBefore
      );
      return;
    }

    if (selectedCandidate.type === 'dash') {
      this.recordTurnLog(
        combatant,
        selectedCandidate,
        {
          events:
            movementEvents.length > 0
              ? movementEvents
              : [`${combatant.getName()} cannot move to improve its position`],
          combatantUpdates: [],
          actionExecuted: movementEvents.length > 0,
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
      turnResult.events.unshift(...movementEvents);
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
        turnResult.events.unshift(...movementEvents);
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
        combinedResult.events.unshift(...movementEvents);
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
        turnResult.events.unshift(...movementEvents);
        this.recordTurnLog(combatant, selectedCandidate, turnResult, actorHpBefore);
      }
    }
  }

  private executeBonusAction(combatant: SimulatorCombatant): void {
    if (combatant.bonusActionTaken || !this.combatResolver.isAlive(combatant)) return;
    const candidate = this.buildSpecialActionCandidates(combatant, 'bonus').sort(
      (a, b) => b.score - a.score
    )[0];
    if (!candidate) return;

    combatant.bonusActionTaken = true;
    this.executeSpecialAction(combatant, candidate);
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

  private moveForAction(combatant: SimulatorCombatant, action: ActionCandidate): string[] {
    if (!action.targetPosition) return [];
    const destination = new Position(action.targetPosition.x, action.targetPosition.y);
    if (combatant.position.equals(destination)) return [];
    const origin = combatant.position;
    const path = this.movementResolver.findPath(
      origin,
      destination,
      this.state.map,
      this.state.combatants.filter(other => other !== combatant)
    );
    const movementMultiplier = action.type === 'dash' ? 2 : 1;
    const remainingMovement =
      (combatant.getSpeed() * movementMultiplier) / this.state.map.cellSize -
      combatant.movementUsed;
    if (!path.reachable || path.movementCost > remainingMovement) return [];
    const opportunityAttacks = this.combatResolver.checkOpportunityAttacks(
      combatant,
      origin,
      destination,
      this.state.combatants,
      this.state.map
    );
    const events = opportunityAttacks
      .filter(result => result.triggered)
      .map(
        result =>
          `${result.targetName} makes an opportunity attack against ${result.combatantName}` +
          (result.isHit ? ` for ${result.finalDamage} damage` : ' and misses')
      );
    if (!this.combatResolver.isAlive(combatant)) return events;
    combatant.position = destination;
    combatant.movementUsed += path.movementCost;
    events.push(
      `${combatant.getName()} moves from ${origin.toString()} to ${destination.toString()}`
    );
    return events;
  }

  private executeLegendaryActionsAfterTurn(actingCombatant: SimulatorCombatant): void {
    for (const legendaryCombatant of this.state.combatants) {
      if (
        legendaryCombatant === actingCombatant ||
        !this.combatResolver.isAlive(legendaryCombatant)
      ) {
        continue;
      }

      const available = this.legendaryActionsRemaining.get(legendaryCombatant) ?? 0;
      if (available <= 0) continue;

      const candidate = this.buildSpecialActionCandidates(legendaryCombatant, 'legendary')
        .filter(action => available >= (action.specialActionCost ?? 1))
        .sort((a, b) => b.score - a.score)[0];
      if (!candidate) continue;

      const cost = candidate.specialActionCost ?? 1;
      this.legendaryActionsRemaining.set(legendaryCombatant, available - cost);
      this.executeSpecialAction(legendaryCombatant, candidate);
      if (this.isSimulationOver()) return;
    }
  }

  private executeLairActions(): void {
    for (const combatant of this.state.combatants) {
      if (
        this.lairActionsUsed.has(combatant) ||
        !combatant.monster.lairActions?.length ||
        !this.combatResolver.isAlive(combatant)
      ) {
        continue;
      }
      const candidate = this.buildSpecialActionCandidates(combatant, 'lair').sort(
        (a, b) => b.score - a.score
      )[0];
      if (!candidate) continue;
      this.lairActionsUsed.add(combatant);
      this.executeSpecialAction(combatant, candidate);
      if (this.isSimulationOver()) return;
    }
  }

  private buildSpecialActionCandidates(
    combatant: SimulatorCombatant,
    type: 'bonus' | 'legendary' | 'lair'
  ): ActionCandidate[] {
    const abilities = this.parser
      .parseMonsterActions(combatant.monster)
      .filter(ability => ability.type === type);
    const candidates: ActionCandidate[] = [];
    for (const ability of abilities) {
      if (/^(bonus|legendary|lair) actions?$/i.test(ability.name)) continue;
      const attack = ability.attack;
      const text = ability.entries.join(' ');
      const damage = attack
        ? { expression: attack.damageExpression, type: attack.damageType }
        : this.extractDamage(text);
      const conditions = this.extractConditions(text);
      const save = this.extractSave(text);
      if (!attack && !damage && conditions.length === 0) continue;
      const targets = this.state.combatants.filter(
        target => target.team !== combatant.team && this.combatResolver.isAlive(target)
      );
      for (const target of targets) {
        const targetPosition = attack
          ? this.findPositionWithinRange(combatant, target, this.getAttackRangeFeet(attack))
          : combatant.position;
        if (!targetPosition) continue;
        const cost = ability.actionCost || 1;
        const expectedDamage = damage
          ? this.diceRoller.averageDamage(damage.expression) * (save ? 0.75 : 0.6)
          : 0;
        candidates.push({
          type: 'action_other',
          name: ability.name,
          targetIndex: this.state.combatants.indexOf(target),
          targetPosition: targetPosition.equals(combatant.position)
            ? undefined
            : { x: targetPosition.x, y: targetPosition.y },
          damageExpression: damage?.expression,
          damageType: damage?.type,
          attackBonus: attack?.attackBonus,
          attackType: attack?.attackDetails?.type ?? (attack?.isRanged ? 'ranged' : 'melee'),
          expectedDamage,
          score:
            expectedDamage +
            conditions.reduce((sum, condition) => sum + this.conditionScore(condition), 0),
          hasSave:
            !!save ||
            conditions.length > 0 ||
            !!attack?.attackDetails?.save ||
            (!!damage && !!ability.dc),
          saveDC: ability.dc ?? attack?.attackDetails?.save?.dc ?? this.getSpellSaveDC(combatant),
          saveAbility:
            save?.ability ??
            (attack?.attackDetails?.save?.ability?.slice(0, 3).toLowerCase() as
              | ActionCandidate['saveAbility']
              | undefined),
          isAreaAttack: /\beach creature\b|\ball creatures\b/i.test(text),
          effectAreaRadiusFeet: this.extractAreaRadius(text),
          inflictsConditions: conditions.map(condition => ({ condition })),
          conditionsOnFail: conditions,
          specialActionType: type,
          specialActionText: text,
          specialActionCost: cost,
        });
      }
    }
    return candidates;
  }

  private executeSpecialAction(combatant: SimulatorCombatant, action: ActionCandidate): void {
    const actorHpBefore = combatant.currentHp;
    const enemies = this.state.combatants.filter(
      target => target.team !== combatant.team && this.combatResolver.isAlive(target)
    );
    const targets = action.isAreaAttack
      ? enemies.filter(
          target =>
            action.targetIndex === undefined ||
            target.position.distanceTo(
              this.state.combatants[action.targetIndex]?.position ?? target.position
            ) *
              this.state.map.cellSize <=
              (action.effectAreaRadiusFeet ?? Number.POSITIVE_INFINITY)
        )
      : action.targetIndex === undefined
      ? []
      : [this.state.combatants[action.targetIndex]].filter(
          (target): target is SimulatorCombatant => !!target && enemies.includes(target)
        );
    const movementEvents = this.moveForAction(combatant, action);
    let result: TurnResult;
    if (!this.combatResolver.isAlive(combatant)) {
      result = {
        events: [`${combatant.getName()} cannot complete ${action.name} after a reaction`],
        combatantUpdates: [],
        actionExecuted: false,
        damageDealt: 0,
      };
    } else if (targets.length === 0) {
      result = {
        events: [`${action.name} has no valid targets`],
        combatantUpdates: [],
        actionExecuted: false,
        damageDealt: 0,
      };
    } else if (action.hasSave || action.inflictsConditions?.length) {
      result = this.executeSaveAttack(combatant, action, targets);
    } else if (action.attackBonus !== undefined && action.damageExpression) {
      result = this.executeAttack(combatant, action);
    } else {
      result = {
        events: [`${combatant.getName()} uses ${action.name}`],
        combatantUpdates: [],
        actionExecuted: true,
        damageDealt: 0,
      };
    }
    result.events.unshift(...movementEvents);
    if (action.specialActionType !== 'bonus') this.state.turnCount++;
    combatant.recordAction('action_other');
    combatant.abilityUses[action.name] = (combatant.abilityUses[action.name] ?? 0) + 1;
    this.recordTurnLog(combatant, action, result, actorHpBefore);
  }

  private extractDamage(text: string): { expression: string; type: string } | null {
    const tag = text.match(/\{@damage\s+([^}]+)\}(?:\s+(\w+))?/i);
    if (tag) {
      return {
        expression: (tag[1] ?? '1d6').replace(/\s+/g, ''),
        type: (tag[2] ?? 'untyped').toLowerCase(),
      };
    }
    const dice = text.match(/\d+\s*\(\s*(\d+d\d+(?:\s*[+-]\s*\d+)?)\s*\)\s*(\w+)\s+damage/i);
    if (!dice) return null;
    return {
      expression: (dice[1] ?? '1d6').replace(/\s+/g, ''),
      type: (dice[2] ?? 'untyped').toLowerCase(),
    };
  }

  private extractConditions(text: string): string[] {
    const conditions = [
      'blinded',
      'charmed',
      'frightened',
      'grappled',
      'incapacitated',
      'paralyzed',
      'petrified',
      'poisoned',
      'prone',
      'restrained',
      'stunned',
      'unconscious',
    ];
    return conditions.filter(condition => new RegExp(`\\b${condition}\\b`, 'i').test(text));
  }

  private extractSave(text: string): { ability: ActionCandidate['saveAbility'] } | null {
    const match = text.match(
      /\b(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma)\s+saving throw/i
    );
    if (!match) return null;
    const ability = match[1]?.slice(0, 3).toLowerCase();
    return {
      ability: ability as ActionCandidate['saveAbility'],
    };
  }

  private extractAreaRadius(text: string): number | undefined {
    const within = text.match(/\bwithin\s+(\d+)\s+feet\b/i);
    if (within) return Number(within[1]);
    const shape = text.match(/(\d+)[ -]foot (square|cube|sphere|radius|cone|line)/i);
    if (!shape?.[1]) return undefined;
    return /square|cube/i.test(shape[2] ?? '') ? Number(shape[1]) / 2 : Number(shape[1]);
  }

  private conditionScore(condition: string): number {
    if (condition === 'paralyzed' || condition === 'stunned') return 9;
    if (condition === 'restrained' || condition === 'frightened') return 6;
    if (condition === 'blinded' || condition === 'prone') return 4;
    return 2;
  }

  private resolveEndOfTurnConditions(combatant: SimulatorCombatant): void {
    for (let index = combatant.conditions.length - 1; index >= 0; index--) {
      const condition = combatant.conditions[index];
      if (!condition || condition.duration < 0) continue;
      if (condition.saveDC && condition.saveAbility) {
        const score = combatant.monster[condition.saveAbility] ?? 10;
        const modifier = Math.floor((score - 10) / 2);
        if (this.diceRoller.rollD20(modifier) >= condition.saveDC) {
          combatant.removeCondition(index);
          continue;
        }
      }
      if (!condition.decrementDuration()) combatant.removeCondition(index);
    }
  }

  private cleanupBrokenConcentration(): void {
    for (const caster of this.state.combatants) {
      for (const target of this.state.combatants) {
        target.conditions = target.conditions.filter(
          condition =>
            !condition.concentrationSpell ||
            condition.source !== caster.getName() ||
            caster.concentratingOn?.name === condition.concentrationSpell
        );
      }
    }
  }

  private breakConcentration(caster: SimulatorCombatant): void {
    const activeSpell = caster.concentratingOn?.name;
    if (!activeSpell) return;
    for (const target of this.state.combatants) {
      target.conditions = target.conditions.filter(
        condition =>
          condition.source !== caster.getName() || condition.concentrationSpell !== activeSpell
      );
    }
    caster.concentratingOn = null;
  }

  private triggerReaction(defender: SimulatorCombatant, attacker: SimulatorCombatant): string[] {
    if (defender.reactionUsed || !this.combatResolver.isAlive(defender)) return [];
    const ability = this.parser
      .parseMonsterActions(defender.monster)
      .find(
        candidate =>
          candidate.type === 'reaction' &&
          candidate.attack &&
          /\bwhen\b.*\b(hit|hits|damaged|damage|attack|attacked)\b/i.test(
            candidate.entries.join(' ')
          )
      );
    if (!ability?.attack) return [];

    if (
      defender.position.distanceTo(attacker.position) * this.state.map.cellSize >
      this.getAttackRangeFeet(ability.attack)
    ) {
      return [];
    }
    defender.reactionUsed = true;
    const result = this.combatResolver.resolveAttack(
      defender,
      attacker,
      ability.attack.attackBonus,
      ability.attack.damageExpression,
      false,
      false,
      ability.attack.damageType,
      ability.attack.isRanged,
      this.state.map
    );
    return [
      result.isHit
        ? `${defender.getName()} reacts with ${ability.name}, dealing ${result.finalDamage} damage`
        : `${defender.getName()} reacts with ${ability.name} and misses`,
    ];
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
      const needsLineOfSight = sequence.some(
        ({ attack }) => attack.isRanged || attack.attackDetails?.type === 'ranged'
      );
      const position = this.findPositionWithinRange(
        combatant,
        enemy,
        minimumRange,
        needsLineOfSight
      );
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
      score: expectedDamage,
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
            this.getAttackRangeFeet(attack),
            attack.isRanged || attack.attackDetails?.type === 'ranged'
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
      const dashCandidate = this.buildDashCandidate(combatant, enemies);
      if (dashCandidate) candidates.push(dashCandidate);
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
    const spell = this.lookupSpell(spellName);
    if (!spell) return;
    const effectiveSpellLevel = resourceCost.spellSlot ?? spell.level ?? spellLevel;
    const healingExpression = this.spellHealingExpression(spellName, effectiveSpellLevel);
    const conditions = spell.conditionInflict ?? [];
    if (!damage && !healingExpression && conditions.length === 0) return;
    const spellData = this.lookupSpellData(spellName);
    const averageDamage = damage ? this.diceRoller.averageDamage(damage.expression) : 0;
    const averageHealing = healingExpression
      ? this.diceRoller.averageDamage(healingExpression) + this.getSpellcastingModifier(caster)
      : 0;
    const hasSave = !!spellData?.saveDC || !!spellData?.saveAbility;
    const expectedDamagePerTarget = averageDamage * (hasSave ? 0.75 : 1);
    const damageScore =
      expectedDamagePerTarget +
      effectiveSpellLevel +
      (resourceCost.dailySpellKey || resourceCost.spellSlot ? 4 : 0);
    const conditionScore =
      conditions.length > 0
        ? this.conditionScore(conditions[0] ?? '') + (spellData?.saveDC ? 2 : 0)
        : 0;
    const rangeFeet =
      spell.range?.distance?.type === 'feet'
        ? spell.range.distance.amount
        : spell.range?.distance?.type === 'touch'
        ? 5
        : undefined;
    const spellText = spell.entries
      .map(entry => (typeof entry === 'string' ? entry : JSON.stringify(entry)))
      .join(' ');
    const areaMatch = spellText.match(/(\d+)[ -]foot(?:-| )(square|cube|sphere|radius|cone)/i);
    const areaRadius =
      areaMatch?.[1] && areaMatch[2]
        ? Number(areaMatch[1]) * (areaMatch[2].toLowerCase() === 'radius' ? 1 : 0.5)
        : undefined;
    const isAreaSpell = !!areaMatch;
    const targets = healingExpression
      ? this.state.combatants.filter(
          target =>
            target.team === caster.team &&
            target.currentHp >= 0 &&
            target.currentHp < target.getMaxHp()
        )
      : enemies;

    for (const enemy of targets) {
      const targetPosition =
        rangeFeet === undefined
          ? caster.position
          : healingExpression
          ? this.findPositionWithinRange(caster, enemy, rangeFeet)
          : this.findPositionWithinRange(caster, enemy, rangeFeet);
      if (!targetPosition) continue;

      const areaTargets = isAreaSpell
        ? enemies.filter(
            target =>
              targetPosition.distanceTo(target.position) * this.state.map.cellSize <=
              (areaRadius ?? 0)
          ).length
        : 1;
      const targetMultiplier = Math.max(1, areaTargets);
      const expectedDamage = expectedDamagePerTarget * targetMultiplier;
      candidates.push({
        type: 'cast_spell',
        name: `Cast ${spellName}`,
        targetIndex: this.state.combatants.indexOf(enemy),
        targetPosition: targetPosition.equals(caster.position)
          ? undefined
          : { x: targetPosition.x, y: targetPosition.y },
        expectedDamage,
        expectedHealing: averageHealing,
        damageExpression: damage?.expression,
        damageType: damage?.type,
        resourceCost,
        score: healingExpression
          ? averageHealing
          : conditions.length > 0
          ? conditionScore
          : damageScore * targetMultiplier,
        hasSave:
          (conditions.length > 0 || !!spellData?.saveDC || !!spellData?.saveAbility) &&
          !healingExpression,
        saveDC:
          spellData?.saveDC ??
          (conditions.length > 0 || spellData?.saveAbility
            ? this.getSpellSaveDC(caster)
            : undefined),
        saveAbility:
          spellData?.saveAbility ??
          (conditions.length > 0 ? this.getSpellSaveAbility(spell) : undefined),
        conditionsOnFail: conditions,
        effectDuration: this.spellDurationRounds(spell),
        effectAreaRadiusFeet: areaRadius,
        requiresConcentration: !!spell.duration?.some(duration => duration.concentration),
        healingExpression: healingExpression ?? undefined,
        effectSpellName: spell.name,
        attackType: 'spell',
        isAreaAttack: isAreaSpell,
        targetCount: isAreaSpell ? -1 : 1,
      });
    }
  }

  private spellHealingExpression(spellName: string, slotLevel: number): string | null {
    const spell = this.lookupSpell(spellName);
    if (!spell) return null;
    const text = spell.entries
      .map(entry => (typeof entry === 'string' ? entry : JSON.stringify(entry)))
      .join(' ');
    const match = text.match(
      /(?:regains?|regain)\s+(?:hit points equal to\s+)?((?:\d+d\d+)(?:\s*[+-]\s*\d+)?)/i
    );
    if (!match?.[1]) return null;
    let expression = match[1].replace(/\s+/g, '');
    const higherLevelText =
      spell.entriesHigherLevel
        ?.map(entry => (typeof entry === 'string' ? entry : JSON.stringify(entry)))
        .join(' ') ?? '';
    const higherLevelDice = higherLevelText.match(/healing increases by\s+(\d+d\d+)/i)?.[1];
    if (slotLevel > spell.level && higherLevelDice) {
      const dice = expression.match(/(\d+)d(\d+)/i);
      const additionalDice = higherLevelDice.match(/(\d+)d(\d+)/i);
      if (dice && additionalDice && dice[2] === additionalDice[2]) {
        expression = `${Number(dice[1]) + Number(additionalDice[1]) * (slotLevel - spell.level)}d${
          dice[2]
        }`;
      }
    }
    return expression;
  }

  private spellDurationRounds(spell: SimSpell): number {
    const duration = spell.duration?.[0];
    if (!duration || duration.type === 'instant') return 1;
    const amount = duration.duration?.amount ?? 1;
    switch (duration.duration?.type) {
      case 'round':
        return amount;
      case 'minute':
        return amount * 10;
      case 'hour':
        return amount * 600;
      default:
        return 10;
    }
  }

  private getSpellSaveAbility(spell: SimSpell | null): ActionCandidate['saveAbility'] {
    if (!spell) return undefined;
    const ability = spell.savingThrow?.[0]?.slice(0, 3).toLowerCase();
    return ['str', 'dex', 'con', 'int', 'wis', 'cha'].includes(ability ?? '')
      ? (ability as ActionCandidate['saveAbility'])
      : undefined;
  }

  private getSpellcastingModifier(combatant: SimulatorCombatant): number {
    const spellcasting = Array.isArray(combatant.monster.spellcasting)
      ? combatant.monster.spellcasting[0]
      : undefined;
    const abilities = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
    const ability =
      abilities.find(value => value === spellcasting?.ability?.toLowerCase()) ??
      (['int', 'wis', 'cha'] as const).reduce((best, value) =>
        combatant.monster[value] > combatant.monster[best] ? value : best
      );
    return Math.floor(((combatant.monster[ability] ?? 10) - 10) / 2);
  }

  private getSpellSaveDC(combatant: SimulatorCombatant): number {
    const spellcasting = Array.isArray(combatant.monster.spellcasting)
      ? combatant.monster.spellcasting
      : [];
    const header = spellcasting
      .flatMap(entry => entry.headerEntries ?? [])
      .map(entry => (typeof entry === 'string' ? entry : JSON.stringify(entry)))
      .join(' ');
    const match = header.match(/(?:spell save )?DC\s+(\d+)/i);
    return Number(
      match?.[1] ??
        8 + (combatant.profile?.proficiencyBonus ?? 2) + this.getSpellcastingModifier(combatant)
    );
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
    rangeFeet: number,
    requiresLineOfSight = false
  ): Position | null {
    const map = this.state.map;
    const cellSize = map.cellSize || 5;
    const maxCells = rangeFeet / cellSize;
    const isValidPosition = (position: Position) =>
      position.distanceTo(target.position) <= maxCells &&
      (!requiresLineOfSight ||
        this.movementResolver.hasLineOfSight(position, target.position, map));
    if (isValidPosition(combatant.position)) {
      return combatant.position.clone();
    }

    const movement = combatant.getSpeed() / cellSize - combatant.movementUsed;
    const reachable = this.movementResolver.getReachablePositions(
      combatant.position,
      map,
      movement,
      this.state.combatants.filter(other => other !== combatant)
    );
    return (
      reachable
        .filter(isValidPosition)
        .sort(
          (a, b) =>
            a.distanceTo(target.position) - b.distanceTo(target.position) ||
            a.distanceTo(combatant.position) - b.distanceTo(combatant.position)
        )[0] ?? null
    );
  }

  private buildDashCandidate(
    combatant: SimulatorCombatant,
    enemies: SimulatorCombatant[]
  ): ActionCandidate | null {
    const movement = (combatant.getSpeed() * 2) / this.state.map.cellSize - combatant.movementUsed;
    if (movement <= 0) return null;
    const reachable = this.movementResolver.getReachablePositions(
      combatant.position,
      this.state.map,
      movement,
      this.state.combatants.filter(other => other !== combatant)
    );
    let best: { enemy: SimulatorCombatant; position: Position; score: number } | null = null;
    for (const enemy of enemies) {
      const currentDistance = combatant.position.distanceTo(enemy.position);
      const currentlyVisible = this.movementResolver.hasLineOfSight(
        combatant.position,
        enemy.position,
        this.state.map
      );
      for (const position of reachable) {
        const distance = position.distanceTo(enemy.position);
        const opensLineOfSight =
          !currentlyVisible &&
          this.movementResolver.hasLineOfSight(position, enemy.position, this.state.map);
        const score = Math.max(0, currentDistance - distance) + (opensLineOfSight ? 2 : 0);
        if (score <= 0 || (best && score <= best.score)) continue;
        best = { enemy, position, score };
      }
    }
    if (!best) return null;
    return {
      type: 'dash',
      name: 'Dash toward enemy',
      targetIndex: this.state.combatants.indexOf(best.enemy),
      targetPosition: { x: best.position.x, y: best.position.y },
      score: best.score,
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
    const saveAbilityMatch = text.match(
      /(Str(?:ength)?|Dex(?:terity)?|Con(?:stitution)?|Int(?:elligence)?|Wis(?:dom)?|Cha(?:risma)?)\s+(?:saving throw|save)/i
    );
    if (saveAbilityMatch) {
      const abilityMap: Record<string, 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'> = {
        str: 'str',
        dex: 'dex',
        con: 'con',
        int: 'int',
        wis: 'wis',
        cha: 'cha',
      };
      const ability = saveAbilityMatch[1]?.slice(0, 3).toLowerCase() ?? 'dex';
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

    const taggedExpressions = Array.from(text.matchAll(/\{@(?:damage|dice)\s+([^}]+)\}/gi))
      .map(match => match[1]?.replace(/\s+/g, ''))
      .filter((expression): expression is string => !!expression);
    const plainExpressions = Array.from(
      text.matchAll(
        /(?:\((\d+d\d+(?:\s*[+-]\s*\d+)*)\)\s+(?:[\w-]+\s+)?damage|(\d+d\d+(?:\s*[+-]\s*\d+)?)\s+(?:[\w-]+\s+)?damage)/gi
      )
    )
      .map(match => (match[1] ?? match[2])?.replace(/\s+/g, ''))
      .filter((expression): expression is string => !!expression);
    const expressions = taggedExpressions.length > 0 ? taggedExpressions : plainExpressions;
    if (expressions.length > 0) {
      return { expression: expressions.join('+'), type: damageType };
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
    const damageExpr = action.damageExpression ?? '0';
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
    const reactionEvents = result.isHit ? this.triggerReaction(target, combatant) : [];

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
      events: [eventMsg, ...reactionEvents],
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
    const areaCenter =
      action.targetIndex !== undefined ? this.state.combatants[action.targetIndex] : undefined;
    const candidateTargets = action.isAreaAttack
      ? enemies.filter(
          target =>
            !areaCenter ||
            areaCenter.position.distanceTo(target.position) * this.state.map.cellSize <=
              (action.effectAreaRadiusFeet ?? Number.POSITIVE_INFINITY)
        )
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
      saveAbility,
      true,
      conditions.map(condition => condition.condition),
      conditions.map(condition => action.effectDuration ?? condition.escape ?? 1)
    );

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

    if (action.healingExpression) {
      const target =
        action.targetIndex !== undefined ? this.state.combatants[action.targetIndex] : undefined;
      if (!target || target.team !== combatant.team || target.currentHp < 0) {
        return {
          events: [`No valid ally for ${spellName}`],
          combatantUpdates: [],
          actionExecuted: false,
          damageDealt: 0,
        };
      }
      const hpBefore = target.currentHp;
      const amount = Math.max(
        0,
        this.diceRoller.parseDamageExpression(action.healingExpression) +
          this.getSpellcastingModifier(combatant)
      );
      target.heal(amount);
      const healing = target.currentHp - hpBefore;
      return {
        events: [
          `${combatant.getName()} casts ${spellName} on ${target.getName()}, restoring ${healing} HP`,
        ],
        combatantUpdates: [],
        actionExecuted: true,
        damageDealt: 0,
        healingDone: healing,
        targetName: target.getName(),
        targetHpBefore: hpBefore,
        targetHpAfter: target.currentHp,
      };
    }

    if ((hasSave && dmgType) || action.conditionsOnFail?.length) {
      // Spell requires a saving throw — apply to all living enemies
      const saveDC = action.saveDC ?? this.getSpellSaveDC(combatant);
      const saveAbility =
        action.saveAbility ?? this.getSpellSaveAbility(this.lookupSpell(spellName)) ?? 'dex';
      const areaCenter =
        action.targetIndex !== undefined ? this.state.combatants[action.targetIndex] : undefined;
      const areaRadiusCells =
        (action.effectAreaRadiusFeet ?? Number.POSITIVE_INFINITY) / this.state.map.cellSize;

      // NEW: Prefer attackDetails for target determination
      const validTargets = action.isAreaAttack
        ? enemies.filter(
            target =>
              !!areaCenter && areaCenter.position.distanceTo(target.position) <= areaRadiusCells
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

      const targetHpBefore = validTargets[0]?.currentHp;
      const saveResults = this.combatResolver.resolveSave(
        combatant,
        validTargets,
        saveDC,
        damageExpr || '0',
        saveAbility as 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha',
        true,
        action.conditionsOnFail,
        action.effectDuration ?? 1
      );

      const totalDamage = saveResults.reduce((sum, r) => sum + r.finalDamage, 0);
      combatant.totalDamageDealt += totalDamage;
      if (action.requiresConcentration) {
        this.breakConcentration(combatant);
        combatant.concentratingOn = {
          name: action.effectSpellName ?? spellName,
          level: spellLevel,
        };
      }
      if (action.conditionsOnFail?.length) {
        for (const target of validTargets) {
          for (const condition of target.conditions) {
            if (
              condition.source === combatant.getName() &&
              action.conditionsOnFail.includes(condition.type)
            ) {
              condition.saveDC = saveDC;
              condition.saveAbility = saveAbility ?? 'dex';
              condition.concentrationSpell = action.requiresConcentration
                ? action.effectSpellName ?? spellName
                : undefined;
            }
          }
        }
      }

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
        healingDone: 0,
        targetName: saveResults[0]?.targetName,
        targetHpBefore,
        targetHpAfter: validTargets[0]?.currentHp,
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
        healingDone: result.healingDone,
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
