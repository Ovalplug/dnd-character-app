import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import {
  makeGameMap,
  makeMonster,
  makePosition,
} from '../components/encounterSimulator/__tests__/fixtures';
import type { SimulationConfig } from '../types';
import { useDataStore } from './dataStore';
import { useSimulationStore } from './simulationStore';

describe('simulation store', () => {
  it('makes spell data available to batch simulations', async () => {
    // Node's experimental localStorage shadows jsdom's and is unusable without a file.
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    setActivePinia(createPinia());
    useDataStore().spells = [
      {
        name: 'Fire Bolt',
        level: 0,
        damageInflict: ['fire'],
        entries: ['{@damage 8d6} fire damage'],
        range: { distance: { type: 'feet', amount: 120 } },
      },
    ];

    const config: SimulationConfig = {
      map: makeGameMap(10, 10),
      combatants: [
        {
          monster: makeMonster('Wizard', {
            int: 18,
            spellcasting: [
              {
                name: 'Spellcasting',
                headerEntries: [],
                spells: { 0: { spells: ['Fire Bolt'] } },
              },
            ],
          }),
          team: 'allies',
          role: 'DamageDealer',
          position: makePosition(1, 1),
        },
        {
          monster: makeMonster('Target', { hp: 100, ac: [{ ac: 10 }] }),
          team: 'enemies',
          role: 'Tank',
          position: makePosition(3, 1),
        },
      ],
      resourceMode: 'balanced',
      roundLimit: 1,
    };

    const runs = await useSimulationStore().runBatchSimulation(config, 1, 'batch-spell-test');
    const wizardTurn = runs?.[0]?.results.low.turnLog.find(turn => turn.combatantName === 'Wizard');

    expect(wizardTurn?.actionTaken.type).toBe('cast_spell');
    expect(wizardTurn?.actionTaken.name).toBe('Cast Fire Bolt');
  });
});
