import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { reactive } from 'vue';
import type { ResourceMode, SimulationResult } from '../../types';
import { makeGameMap, makeMonster, makePosition } from './__tests__/fixtures';
import EncounterResults from './EncounterResults.vue';
import SimulationResultDetails from './SimulationResultDetails.vue';

function makeResult(resourceMode: ResourceMode, seed = `seed-${resourceMode}`): SimulationResult {
  return {
    seed,
    config: {
      map: makeGameMap(2, 2),
      combatants: [
        {
          monster: makeMonster('Test combatant'),
          team: 'allies',
          role: 'DamageDealer',
          position: makePosition(0, 0),
        },
      ],
      resourceMode,
      roundLimit: 20,
    },
    resourceMode,
    outcome: 'allies_win',
    totalRounds: 2,
    totalTurns: 3,
    finalCombatants: [
      {
        name: 'Test combatant',
        team: 'allies',
        maxHp: 30,
        finalHp: 22,
        initiative: 18,
        damageTaken: 8,
        damageDealt: 12,
        kills: 1,
        died: false,
        hitCount: 2,
        missCount: 1,
        critCount: 0,
        actions: [{ type: 'attack', count: 2 }],
        resourcesUsed: {
          spellSlots: { 1: 1 },
          dailySpellsUsed: {},
          abilityUses: {},
        },
      },
    ],
    turnLog: [
      {
        round: 0,
        turnIndex: 1,
        combatantName: 'Test combatant',
        combatantTeam: 'allies',
        actionTaken: {
          type: 'attack',
          name: 'Test strike',
          description: 'Test combatant attacks a target',
        },
        outcome: {
          success: true,
          damageDealt: 12,
          healingDone: 0,
          targetName: 'Target',
          targetHpBefore: 20,
          targetHpAfter: 8,
          hpBefore: 30,
          hpAfter: 30,
          events: ['Test combatant hits Target for 12 damage'],
        },
      },
    ],
  };
}

function makeSplitResults() {
  return {
    low: makeResult('low'),
    balanced: makeResult('balanced'),
    max: makeResult('max'),
  };
}

function makeBatchStatistics() {
  const emptyModeStats = {
    totalRuns: 2,
    allyWinRate: 50,
    averageRounds: 2,
    averageTurns: 3,
    perCombatantStats: [],
  };
  return {
    ...emptyModeStats,
    perCombatantStats: [
      {
        name: 'Test combatant',
        team: 'allies',
        avgDamageDealt: 12,
        avgDamageTaken: 8,
        killRate: 1,
        deathRate: 0,
        actions: { attack: 2 },
        avgSpellSlotsUsed: { 1: 1 },
      },
    ],
    perMode: {
      low: emptyModeStats,
      balanced: emptyModeStats,
      max: emptyModeStats,
    },
  };
}

function makeBatchRuns() {
  return [
    { runIndex: 1, results: makeSplitResults() },
    {
      runIndex: 2,
      results: {
        low: makeResult('low', 'second-low'),
        balanced: makeResult('balanced', 'second-balanced'),
        max: makeResult('max', 'second-max'),
      },
    },
  ];
}

describe('encounter results', () => {
  let capturedBlob: Blob | null;
  let createObjectURL: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    capturedBlob = null;
    createObjectURL = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:test';
    });
    vi.stubGlobal('URL', {
      createObjectURL,
      revokeObjectURL: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows complete combatant and turn detail for a selected mode', async () => {
    const wrapper = mount(SimulationResultDetails, {
      props: { result: makeResult('balanced') },
    });
    const turnLog = wrapper.get('.result-detail__turns');
    (turnLog.element as HTMLDetailsElement).open = true;
    await turnLog.trigger('toggle');

    expect(wrapper.text()).toContain('Encounter setup');
    expect(wrapper.text()).toContain('Initiative order');
    expect(wrapper.text()).toContain('Test combatant');
    expect(wrapper.text()).toContain('Test strike');
    expect(wrapper.text()).toContain('Test combatant hits Target for 12 damage');
    expect(wrapper.text()).toContain('Level 1 spell slots');
  });

  it('exports the complete split simulation with serializable map cells', async () => {
    const wrapper = mount(EncounterResults, {
      props: {
        splitResults: reactive(makeSplitResults()),
        batchRuns: [],
        batchStatistics: null,
        preferredMode: 'balanced',
      },
    });

    await wrapper.get('.encounter-results__button--primary').trigger('click');
    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(capturedBlob).not.toBeNull();
    const data = JSON.parse(await capturedBlob!.text());

    expect(data.type).toBe('split-test');
    expect(data.results.low.config.map.cells).toHaveLength(4);
    expect(data.results.balanced.turnLog[0].actionTaken.name).toBe('Test strike');
    expect(data.results.max.seed).toBe('seed-max');
  });

  it('switches existing split results when the preferred mode changes', async () => {
    const wrapper = mount(EncounterResults, {
      props: {
        splitResults: makeSplitResults(),
        batchRuns: [],
        batchStatistics: null,
        preferredMode: 'balanced',
      },
    });

    await wrapper.setProps({ preferredMode: 'low' });

    expect(wrapper.getComponent(SimulationResultDetails).props('result').resourceMode).toBe('low');
  });

  it('exports the selected run with every resource mode', async () => {
    const wrapper = mount(EncounterResults, {
      props: {
        splitResults: null,
        batchRuns: makeBatchRuns(),
        batchStatistics: makeBatchStatistics(),
        preferredMode: 'balanced',
      },
    });

    await wrapper.get('select').setValue(2);
    await wrapper.get('.encounter-results__export-actions button:nth-of-type(2)').trigger('click');
    const data = JSON.parse(await capturedBlob!.text());

    expect(data.type).toBe('encounter-run');
    expect(data.runIndex).toBe(2);
    expect(data.results.low.seed).toBe('second-low');
    expect(data.results.balanced.seed).toBe('second-balanced');
    expect(data.results.max.seed).toBe('second-max');
  });

  it('exports detailed CSV rows for combatants and every turn', async () => {
    const wrapper = mount(EncounterResults, {
      props: {
        splitResults: null,
        batchRuns: makeBatchRuns().slice(0, 1),
        batchStatistics: makeBatchStatistics(),
        preferredMode: 'balanced',
      },
    });

    await wrapper.get('.encounter-results__export-actions button:last-child').trigger('click');
    const csv = await capturedBlob!.text();

    expect(csv).toContain('Record Type');
    expect(csv).toContain('combatant');
    expect(csv).toContain('turn');
    expect(csv).toContain('Test strike');
    expect(csv).toContain('Test combatant hits Target for 12 damage');
  });
});
