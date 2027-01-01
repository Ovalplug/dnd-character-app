<template>
  <div class="encounter-setup">
    <div class="encounter-setup__header">
      <h1 class="encounter-setup__title">Combat Encounter Simulator</h1>
      <p class="encounter-setup__subtitle">Design your tactical encounter and watch AI battle</p>
    </div>

    <!-- Tabs -->
    <div class="encounter-setup__tabs">
      <button
        v-for="tab in tabs"
        :key="tab"
        class="encounter-setup__tab"
        :class="{ 'encounter-setup__tab--active': activeTab === tab }"
        @click="activeTab = tab"
      >
        {{ tabLabels[tab] }}
      </button>
    </div>

    <!-- Tab Content -->
    <div class="encounter-setup__content">
      <!-- Step 1: Map -->
      <div v-show="activeTab === 'map'" class="encounter-setup__panel">
        <SimpleMapEditor @map-updated="onMapUpdated" />
      </div>

      <!-- Step 2: Teams -->
      <div v-show="activeTab === 'teams'" class="encounter-setup__panel">
        <p v-if="savedMonstersError" class="encounter-setup__load-error" role="alert">
          {{ savedMonstersError }}
        </p>
        <CombatantSelector :monsters="availableMonsters" @teams-selected="onTeamsSelected" />
      </div>

      <!-- Step 3: Settings -->
      <div v-show="activeTab === 'settings'" class="encounter-setup__panel">
        <div class="encounter-setup__settings">
          <div class="encounter-setup__setting-group">
            <label class="encounter-setup__label">Round Limit</label>
            <input
              v-model.number="simulationConfig.roundLimit"
              type="number"
              min="5"
              class="encounter-setup__input"
            />
          </div>

          <div class="encounter-setup__setting-group">
            <label class="encounter-setup__label">Random Seed (Optional)</label>
            <input
              v-model="simulationSeed"
              type="text"
              placeholder="Leave empty for random seed"
              class="encounter-setup__input"
            />
            <p class="encounter-setup__help-text">
              Use a seed to reproduce the same encounter. Share seeds to let others replay your
              battles.
            </p>
          </div>

          <div class="encounter-setup__setting-group">
            <label class="encounter-setup__label">Number of Batch Runs</label>
            <input
              v-model.number="numberOfRuns"
              type="number"
              min="1"
              max="50"
              class="encounter-setup__input"
            />
            <p class="encounter-setup__help-text">
              Run 1 = single simulation (3 modes). Run N = batch of N simulations (3N total).
            </p>
          </div>

          <div class="encounter-setup__setting-group">
            <label class="encounter-setup__label" for="preferred-resource-mode">
              Results Shown First
            </label>
            <select
              id="preferred-resource-mode"
              class="encounter-setup__select"
              :value="simulationStore.preferredResourceMode"
              @change="onPreferredModeChange"
            >
              <option value="low">Low</option>
              <option value="balanced">Balanced</option>
              <option value="max">Max</option>
            </select>
            <p class="encounter-setup__help-text">
              Only picks which resource mode's details open first. It does not change the
              simulation.
            </p>
          </div>

          <div class="encounter-setup__setting-info">
            <p>
              <strong>Note:</strong> Each run executes in all 3 resource modes (Low, Balanced, Max)
              for split testing analysis.
            </p>
          </div>

          <div class="encounter-setup__summary">
            <h3 class="encounter-setup__summary-title">Configuration Summary</h3>
            <div class="encounter-setup__summary-item">
              <span>Map:</span>
              <span>{{ mapConfig ? `${mapConfig.width}x${mapConfig.height}` : 'Not set' }}</span>
            </div>
            <div class="encounter-setup__summary-item">
              <span>Allies:</span>
              <span>{{ alliesCount }} combatants</span>
            </div>
            <div class="encounter-setup__summary-item">
              <span>Enemies:</span>
              <span>{{ enemiesCount }} combatants</span>
            </div>
            <div class="encounter-setup__summary-item">
              <span>Rounds:</span>
              <span>{{ simulationConfig.roundLimit }}</span>
            </div>
            <div class="encounter-setup__summary-item">
              <span>Seed:</span>
              <span>{{ simulationSeed || 'Random' }}</span>
            </div>
            <div class="encounter-setup__summary-item">
              <span>Batch Runs:</span>
              <span>{{ numberOfRuns }} ({{ numberOfRuns * 3 }} total with all modes)</span>
            </div>
            <div class="encounter-setup__summary-item">
              <span>Test Modes:</span>
              <span>Low, Balanced, Max (all 3)</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Step 4: Results -->
      <div v-show="activeTab === 'results'" class="encounter-setup__panel">
        <div v-if="isSimulating" class="encounter-setup__progress">
          <div class="encounter-setup__progress-bar">
            <div
              class="encounter-setup__progress-fill"
              :style="{ width: `${simulationProgress}%` }"
            ></div>
          </div>
          <p class="encounter-setup__progress-text">{{ simulationProgress }}% Complete</p>
        </div>

        <div v-else-if="simulationError" class="encounter-setup__error">
          <h3>Simulation Error</h3>
          <p>{{ simulationError }}</p>
          <button class="btn btn--secondary" @click="clearError">Dismiss</button>
        </div>
        <div v-else-if="batchStats || splitResults" class="encounter-setup__results-host">
          <EncounterResults
            :split-results="splitResults"
            :batch-runs="simulationStore.batchRuns"
            :batch-statistics="batchStats"
            :preferred-mode="simulationStore.preferredResourceMode"
            @reset="resetSimulationResults"
          />
        </div>
        <div v-else class="encounter-setup__empty">
          <p>Run simulation to see results</p>
        </div>
      </div>
    </div>

    <!-- Action Buttons -->
    <div class="encounter-setup__actions">
      <button class="btn btn--secondary" @click="previousTab" :disabled="activeTabIndex === 0">
        Previous
      </button>
      <button class="btn btn--primary" @click="nextTabOrRun" :disabled="!canProceed">
        {{ activeTabIndex === 3 ? 'Run Simulation' : 'Next' }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch, onMounted } from 'vue';
  import { useSimulationStore } from '../../stores/simulationStore';
  import { useDataStore } from '../../stores/dataStore';
  import { useCharacterStore } from '../../stores/characterStore';
  import { useCreatedContentStore } from '../../stores/createdContentStore';
  import SimpleMapEditor from './SimpleMapEditor.vue';
  import CombatantSelector from './CombatantSelector.vue';
  import EncounterResults from './EncounterResults.vue';
  import type {
    GameMap,
    SimulationConfig,
    Monster,
    CompositeRole,
    playerCharacter,
    ResourceMode,
  } from '../../types';
  import { Position } from '../../types';

  interface CombatantConfig {
    monster: Monster;
    role: CompositeRole;
  }

  /**
   * Convert a player character to a Monster-like format for simulator use
   */
  function playerCharacterToMonster(char: playerCharacter): Monster {
    return {
      name: char.name,
      source: 'PC',
      size: char.size,
      type: { type: 'Humanoid' },
      alignment: char.alignment ? [char.alignment] : [],
      ac: [char.acOverride ?? char.ac],
      hp: {
        average: char.maxHp,
        formula: `${char.maxHp}d1`,
      },
      speed: char.speed,
      str: char.abilityScores.str,
      dex: char.abilityScores.dex,
      con: char.abilityScores.con,
      int: char.abilityScores.int,
      wis: char.abilityScores.wis,
      cha: char.abilityScores.cha,
      save: {},
      skill: {} as any,
      passive: char.passivePerception ?? 10,
      languages: [],
      cr: '1/8',
      trait: [],
      action: [],
      reaction: [],
      legendary: [],
    } as Monster;
  }

  const tabs = ref<Array<'map' | 'teams' | 'settings' | 'results'>>([
    'teams',
    'map',
    'settings',
    'results',
  ]);
  const tabLabels: Record<string, string> = {
    map: 'Map',
    teams: 'Teams',
    settings: 'Settings',
    results: 'Results',
  };

  const activeTab = ref<'map' | 'teams' | 'settings' | 'results'>('teams');
  const simulationStore = useSimulationStore();
  const dataStore = useDataStore();
  const characterStore = useCharacterStore();
  const createdContentStore = useCreatedContentStore();
  const savedMonstersError = ref('');

  onMounted(async () => {
    try {
      await createdContentStore.load();
    } catch (error) {
      console.error('Failed to load saved monsters for simulator', error);
      savedMonstersError.value = 'Saved homebrew monsters could not be loaded.';
    }
  });

  /**
   * Auto-navigate to results tab when simulation completes
   */
  watch(
    () => simulationStore.isRunning,
    isRunning => {
      if (!isRunning && (splitResults.value || batchStats.value?.totalRuns)) {
        activeTab.value = 'results';
      }
    }
  );

  const mapConfig = ref<GameMap | null>(null);
  const alliesConfig = ref<CombatantConfig[]>([]);
  const enemiesConfig = ref<CombatantConfig[]>([]);
  const simulationConfig = ref<Partial<SimulationConfig>>({
    roundLimit: 9999,
    resourceMode: 'balanced' as const,
  });
  const numberOfRuns = ref(1);
  const simulationSeed = ref('');

  const availableMonsters = computed(() => {
    const monsters = dataStore.monsters || [];
    const characters = characterStore.characters || [];
    const convertedCharacters = characters.map(char => playerCharacterToMonster(char));
    const savedMonsters = createdContentStore.creations
      .filter(creation => creation.type === 'monster')
      .map(creation => creation.data);
    return [...monsters, ...savedMonsters, ...convertedCharacters];
  });
  const alliesCount = computed(() => alliesConfig.value.length);
  const enemiesCount = computed(() => enemiesConfig.value.length);
  const isSimulating = computed(() => simulationStore.isRunning);
  const simulationProgress = computed(() => simulationStore.currentProgress);
  const splitResults = computed(() => simulationStore.splitTestResults);
  const batchStats = computed(() => simulationStore.batchStatistics);
  const simulationError = computed(() => simulationStore.error);

  watch(
    [mapConfig, alliesConfig, enemiesConfig, simulationConfig, numberOfRuns, simulationSeed],
    () => {
      const hasStoredResults =
        !!simulationStore.currentSimulation ||
        !!simulationStore.splitTestResults ||
        simulationStore.batchRuns.length > 0 ||
        !!simulationStore.error;

      if (hasStoredResults) {
        simulationStore.clearCurrent();
      }
    },
    { deep: true }
  );

  const activeTabIndex = computed(() => {
    const idx = tabs.value.indexOf(activeTab.value);
    return idx >= 0 ? idx : 0;
  });

  const canProceed = computed(() => {
    switch (activeTab.value) {
      case 'map':
        return mapConfig.value !== null;
      case 'teams':
        return alliesCount.value > 0 && enemiesCount.value > 0;
      case 'settings':
        return true;
      case 'results':
        return !isSimulating.value;
      default:
        return false;
    }
  });

  function onMapUpdated(map: GameMap): void {
    mapConfig.value = map;
  }

  function onTeamsSelected(allies: CombatantConfig[], enemies: CombatantConfig[]): void {
    alliesConfig.value = allies;
    enemiesConfig.value = enemies;
  }

  function onPreferredModeChange(event: Event): void {
    const mode = (event.target as HTMLSelectElement).value as ResourceMode;
    simulationStore.setPreferredResourceMode(mode);
  }

  function previousTab(): void {
    const idx = activeTabIndex.value;
    if (idx > 0) {
      const prevTab = tabs.value[idx - 1];
      if (prevTab) activeTab.value = prevTab;
    }
  }

  function nextTabOrRun(): void {
    const idx = activeTabIndex.value;
    if (idx < tabs.value.length - 1) {
      const nextTab = tabs.value[idx + 1];
      if (nextTab) activeTab.value = nextTab;
    } else {
      runSimulation();
    }
  }

  async function runSimulation(): Promise<void> {
    if (!mapConfig.value || alliesCount.value === 0 || enemiesCount.value === 0) {
      return;
    }

    const config: SimulationConfig = {
      map: mapConfig.value as any,
      combatants: [
        ...alliesConfig.value.map(c => ({
          monster: c.monster,
          team: 'allies' as const,
          role: c.role,
          position: new Position(
            Math.floor(Math.random() * mapConfig.value!.width),
            Math.floor(Math.random() * mapConfig.value!.height)
          ),
        })),
        ...enemiesConfig.value.map(c => ({
          monster: c.monster,
          team: 'enemies' as const,
          role: c.role,
          position: new Position(
            Math.floor(Math.random() * mapConfig.value!.width),
            Math.floor(Math.random() * mapConfig.value!.height)
          ),
        })),
      ],
      resourceMode: 'balanced' as const,
      roundLimit: simulationConfig.value.roundLimit || 20,
    };

    const seed = simulationSeed.value || undefined;

    if (numberOfRuns.value > 1) {
      // Run batch simulation
      await simulationStore.runBatchSimulation(config, numberOfRuns.value, seed);
    } else {
      // Run single split test simulation
      await simulationStore.runSimulation(config, seed);
    }
  }

  function clearError(): void {
    simulationStore.clearCurrent();
  }

  function resetSimulationResults(): void {
    simulationStore.clearCurrent();
  }
</script>

<style scoped>
  .encounter-setup__load-error {
    margin: 0 0 0.75rem;
    color: var(--color-danger);
  }

  .encounter-setup {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    padding: 1.5rem;
    background: var(--color-bg);
    min-height: 100vh;
  }

  .encounter-setup__header {
    text-align: center;
  }

  .encounter-setup__title {
    margin: 0;
    font-size: 2rem;
    color: var(--color-primary);
  }

  .encounter-setup__subtitle {
    margin: 0.5rem 0 0;
    color: var(--color-muted);
  }

  .encounter-setup__tabs {
    display: flex;
    gap: 0.5rem;
    border-bottom: 2px solid var(--color-muted);
    overflow-x: auto;
  }

  .encounter-setup__tab {
    padding: 0.75rem 1rem;
    background: transparent;
    border: none;
    border-bottom: 2px solid transparent;
    cursor: pointer;
    color: var(--color-muted);
    font-weight: 500;
    transition: all 0.2s;
  }

  .encounter-setup__tab--active {
    color: var(--color-primary);
    border-bottom-color: var(--color-primary);
  }

  .encounter-setup__tab:active:not(.encounter-setup__tab--active) {
    color: var(--color-text);
  }

  .encounter-setup__content {
    flex: 1;
    min-height: 400px;
  }

  .encounter-setup__panel {
    animation: fadeIn 0.2s ease-in;
  }

  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .encounter-setup__settings {
    display: flex;
    flex-direction: column;
    gap: 2rem;
    padding: 1rem;
    background: var(--color-surface);
    border-radius: var(--radius);
  }

  .encounter-setup__setting-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .encounter-setup__setting-info {
    padding: 1rem;
    background: var(--color-surface);
    border-left: 3px solid var(--color-accent);
    border-radius: 4px;
  }

  .encounter-setup__setting-info p {
    margin: 0;
    font-size: 0.875rem;
    color: var(--color-text);
  }

  .encounter-setup__label {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--color-text);
  }

  .encounter-setup__input,
  .encounter-setup__select {
    padding: 0.75rem;
    background: var(--color-bg);
    border: 1px solid var(--color-muted);
    border-radius: 4px;
    color: var(--color-text);
    font-size: 1rem;
  }

  .encounter-setup__summary {
    padding: 1rem;
    background: var(--color-bg);
    border-radius: 4px;
    border-left: 3px solid var(--color-accent);
  }

  .encounter-setup__summary-title {
    margin: 0 0 0.75rem;
    font-size: 0.875rem;
    color: var(--color-primary);
  }

  .encounter-setup__summary-item {
    display: flex;
    justify-content: space-between;
    padding: 0.5rem 0;
    font-size: 0.875rem;
    border-bottom: 1px solid var(--color-muted);
  }

  .encounter-setup__summary-item:last-child {
    border-bottom: none;
  }

  .encounter-setup__progress {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 2rem;
    text-align: center;
  }

  .encounter-setup__progress-bar {
    height: 8px;
    background: var(--color-muted);
    border-radius: 4px;
    overflow: hidden;
  }

  .encounter-setup__progress-fill {
    height: 100%;
    background: var(--color-accent);
    transition: width 0.2s;
  }

  .encounter-setup__progress-text {
    color: var(--color-text);
    font-weight: 500;
  }

  .encounter-setup__error {
    padding: 1.5rem;
    background: var(--color-surface);
    border-radius: var(--radius);
    border-left: 4px solid var(--color-danger);
  }

  .encounter-setup__error h3 {
    margin: 0 0 0.5rem;
    color: var(--color-danger);
  }

  .encounter-setup__error p {
    margin: 0 0 1rem;
    color: var(--color-text);
  }

  .encounter-setup__help-text {
    margin: 0.5rem 0 0;
    font-size: 0.75rem;
    color: var(--color-muted);
    font-style: italic;
  }

  .encounter-setup__empty {
    padding: 3rem 1rem;
    text-align: center;
    color: var(--color-muted);
  }

  .encounter-setup__actions {
    display: flex;
    gap: 1rem;
    justify-content: flex-end;
  }

  .btn {
    padding: 0.75rem 1.5rem;
    border: none;
    border-radius: var(--radius);
    cursor: pointer;
    font-weight: 500;
    transition: all 0.2s;
    min-width: 120px;
  }

  .btn--primary {
    background: var(--color-accent);
    color: var(--color-text);
  }

  .btn--secondary {
    background: var(--color-primary);
    color: var(--color-surface);
  }

  .btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  @media (max-width: 640px) {
    .encounter-setup {
      padding: 1rem;
    }

    .encounter-setup__tabs {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      overflow: visible;
    }

    .encounter-setup__tab {
      padding: 0.65rem 0.25rem;
      font-size: 0.8rem;
      white-space: nowrap;
    }

    .encounter-setup__title {
      font-size: 1.5rem;
    }

    .encounter-setup__actions {
      flex-direction: column;
    }

    .btn {
      min-width: unset;
      width: 100%;
    }
  }
</style>
