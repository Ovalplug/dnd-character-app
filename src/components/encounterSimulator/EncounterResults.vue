<template>
  <section class="encounter-results" aria-labelledby="results-title">
    <header class="encounter-results__header">
      <div>
        <p class="encounter-results__eyebrow">Encounter analysis</p>
        <h2 id="results-title">Simulation results</h2>
        <p>
          Review outcomes by resource mode, inspect each combatant and turn, or export the complete
          simulation data.
        </p>
      </div>
      <button class="encounter-results__reset" type="button" @click="$emit('reset')">
        Reset results
      </button>
    </header>

    <section class="encounter-results__exports" aria-label="Export results">
      <div>
        <h3>Export</h3>
        <p>
          Full JSON includes every run and resource mode. A run export includes all three modes.
        </p>
      </div>
      <div class="encounter-results__export-actions">
        <button
          type="button"
          class="encounter-results__button encounter-results__button--primary"
          @click="downloadFullJson"
        >
          Download full JSON
        </button>
        <label v-if="batchRuns.length" class="encounter-results__select-label">
          Run
          <select v-model.number="selectedExportRun">
            <option v-for="run in batchRuns" :key="run.runIndex" :value="run.runIndex">
              Run {{ run.runIndex }}
            </option>
          </select>
        </label>
        <button type="button" class="encounter-results__button" @click="downloadSelectedRunJson">
          Download {{ batchRuns.length ? 'selected run' : 'split test' }} JSON
        </button>
        <button type="button" class="encounter-results__button" @click="downloadDetailedCsv">
          Download detailed CSV
        </button>
      </div>
    </section>

    <template v-if="batchRuns.length">
      <section v-if="batchStatistics" class="encounter-results__section">
        <div class="encounter-results__section-heading">
          <div>
            <h3>Batch overview</h3>
            <p>
              {{ batchRuns.length }} encounter run{{ batchRuns.length === 1 ? '' : 's' }} ·
              {{ batchStatistics.totalRuns }} total mode simulations
            </p>
          </div>
        </div>
        <div class="encounter-results__summary-grid">
          <article class="encounter-results__summary-card">
            <span>Ally win rate · all modes</span>
            <strong>{{ batchStatistics.allyWinRate.toFixed(1) }}%</strong>
          </article>
          <article class="encounter-results__summary-card">
            <span>Average rounds</span>
            <strong>{{ batchStatistics.averageRounds }}</strong>
          </article>
          <article class="encounter-results__summary-card">
            <span>Average turns</span>
            <strong>{{ batchStatistics.averageTurns }}</strong>
          </article>
          <article class="encounter-results__summary-card">
            <span>Completed encounters</span>
            <strong>{{ batchRuns.length }}</strong>
          </article>
        </div>
      </section>

      <section v-if="batchStatistics" class="encounter-results__section">
        <h3>Compare resource modes</h3>
        <div class="encounter-results__mode-grid">
          <article
            v-for="mode in resourceModes"
            :key="`aggregate-${mode}`"
            class="encounter-results__mode-card"
          >
            <h4>{{ modeLabel(mode) }}</h4>
            <dl>
              <div>
                <dt>Simulations</dt>
                <dd>{{ batchStatistics.perMode[mode].totalRuns }}</dd>
              </div>
              <div>
                <dt>Ally win rate</dt>
                <dd>{{ batchStatistics.perMode[mode].allyWinRate.toFixed(1) }}%</dd>
              </div>
              <div>
                <dt>Average rounds</dt>
                <dd>{{ batchStatistics.perMode[mode].averageRounds }}</dd>
              </div>
              <div>
                <dt>Average turns</dt>
                <dd>{{ batchStatistics.perMode[mode].averageTurns }}</dd>
              </div>
            </dl>
          </article>
        </div>
      </section>

      <details v-if="batchStatistics" class="encounter-results__section">
        <summary class="encounter-results__disclosure">Aggregate combatant performance</summary>
        <div class="encounter-results__aggregate-grid">
          <article
            v-for="combatant in batchStatistics.perCombatantStats"
            :key="`${combatant.team}-${combatant.name}`"
            class="encounter-results__aggregate-card"
          >
            <h4>
              {{ combatant.name }} <span>{{ combatant.team }}</span>
            </h4>
            <dl>
              <div>
                <dt>Avg. damage dealt</dt>
                <dd>{{ combatant.avgDamageDealt.toFixed(1) }}</dd>
              </div>
              <div>
                <dt>Avg. damage taken</dt>
                <dd>{{ combatant.avgDamageTaken.toFixed(1) }}</dd>
              </div>
              <div>
                <dt>Avg. kills</dt>
                <dd>{{ combatant.killRate.toFixed(2) }}</dd>
              </div>
              <div>
                <dt>Death rate</dt>
                <dd>{{ (combatant.deathRate * 100).toFixed(1) }}%</dd>
              </div>
            </dl>
            <details v-if="Object.keys(combatant.actions ?? {}).length">
              <summary>Action totals</summary>
              <ul>
                <li v-for="(count, action) in combatant.actions" :key="action">
                  {{ action }}: {{ count }}
                </li>
              </ul>
            </details>
            <details v-if="Object.keys(combatant.avgSpellSlotsUsed ?? {}).length">
              <summary>Average spell slots used</summary>
              <ul>
                <li v-for="(count, level) in combatant.avgSpellSlotsUsed" :key="level">
                  Level {{ level }}: {{ count }}
                </li>
              </ul>
            </details>
          </article>
        </div>
      </details>

      <section class="encounter-results__section">
        <div class="encounter-results__section-heading">
          <div>
            <h3>Individual runs</h3>
            <p>Open a run, select a resource mode, then inspect every result detail.</p>
          </div>
        </div>
        <div class="encounter-results__runs">
          <details
            v-for="run in batchRuns"
            :key="`run-${run.runIndex}`"
            class="encounter-results__run"
          >
            <summary>
              <span class="encounter-results__run-number">Run {{ run.runIndex }}</span>
              <span>{{ run.results.balanced.outcome.replace('_', ' ') }}</span>
              <span>{{ run.results.balanced.totalRounds }} rounds</span>
              <span>{{ run.results.balanced.totalTurns }} turns</span>
            </summary>
            <div class="encounter-results__run-content">
              <nav
                class="encounter-results__mode-tabs"
                :aria-label="`Run ${run.runIndex} resource modes`"
              >
                <button
                  v-for="mode in resourceModes"
                  :key="`${run.runIndex}-${mode}`"
                  type="button"
                  :aria-pressed="selectedModeForRun(run.runIndex) === mode"
                  @click="selectRunMode(run.runIndex, mode)"
                >
                  {{ modeLabel(mode) }}
                </button>
              </nav>
              <SimulationResultDetails :result="run.results[selectedModeForRun(run.runIndex)]" />
            </div>
          </details>
        </div>
      </section>
    </template>

    <section v-else-if="splitResults" class="encounter-results__section">
      <div class="encounter-results__section-heading">
        <div>
          <h3>Split test · three resource modes</h3>
          <p>Each mode uses the same base seed with a mode-specific random stream.</p>
        </div>
      </div>
      <nav class="encounter-results__mode-tabs" aria-label="Split test resource modes">
        <button
          v-for="mode in resourceModes"
          :key="`single-${mode}`"
          type="button"
          :aria-pressed="selectedSingleMode === mode"
          @click="selectedSingleMode = mode"
        >
          {{ modeLabel(mode) }}
        </button>
      </nav>
      <SimulationResultDetails :result="splitResults[selectedSingleMode]" />
    </section>
  </section>
</template>

<script setup lang="ts">
  import { ref, watch } from 'vue';
  import type { ResourceMode } from '../../types';
  import { stringifySimulationData } from './simulationSerialization';
  import type { SimulationResultView } from './simulationSerialization';
  import SimulationResultDetails from './SimulationResultDetails.vue';

  interface SplitResults {
    low: SimulationResultView;
    balanced: SimulationResultView;
    max: SimulationResultView;
  }

  interface BatchRun {
    runIndex: number;
    results: SplitResults;
  }

  interface CombatantAggregate {
    name: string;
    team: string;
    avgDamageDealt: number;
    avgDamageTaken: number;
    killRate: number;
    deathRate: number;
    actions?: Record<string, number>;
    avgSpellSlotsUsed?: Record<number, number>;
  }

  interface ModeStatistics {
    totalRuns: number;
    allyWinRate: number;
    averageRounds: number;
    averageTurns: number;
    perCombatantStats: CombatantAggregate[];
  }

  interface BatchStatistics extends ModeStatistics {
    perMode: Record<ResourceMode, ModeStatistics>;
  }

  const props = defineProps<{
    splitResults: SplitResults | null;
    batchRuns: BatchRun[];
    batchStatistics: BatchStatistics | null;
    preferredMode: ResourceMode;
  }>();

  defineEmits<{ reset: [] }>();

  const resourceModes: ResourceMode[] = ['low', 'balanced', 'max'];
  const selectedModeByRun = ref<Record<number, ResourceMode>>({});
  const selectedSingleMode = ref<ResourceMode>(props.preferredMode);
  const selectedExportRun = ref(1);

  watch(
    () => props.preferredMode,
    mode => {
      if (!props.splitResults) selectedSingleMode.value = mode;
    }
  );
  watch(
    () => props.batchRuns,
    runs => {
      if (runs.length && !runs.some(run => run.runIndex === selectedExportRun.value)) {
        selectedExportRun.value = runs[0]!.runIndex;
      }
    },
    { immediate: true }
  );

  function selectedModeForRun(runIndex: number): ResourceMode {
    return selectedModeByRun.value[runIndex] ?? props.preferredMode;
  }

  function selectRunMode(runIndex: number, mode: ResourceMode): void {
    selectedModeByRun.value[runIndex] = mode;
  }

  function modeLabel(mode: ResourceMode): string {
    return mode.charAt(0).toUpperCase() + mode.slice(1);
  }

  function fullExport(): object {
    if (props.batchRuns.length) {
      return {
        format: 'dnd-character-simulator/v1',
        type: 'batch-simulation',
        exportedAt: new Date().toISOString(),
        batchStatistics: props.batchStatistics,
        runs: props.batchRuns,
      };
    }
    return {
      format: 'dnd-character-simulator/v1',
      type: 'split-test',
      exportedAt: new Date().toISOString(),
      results: props.splitResults,
    };
  }

  function downloadFullJson(): void {
    downloadJson(fullExport(), 'encounter-simulation-full');
  }

  function downloadSelectedRunJson(): void {
    if (props.batchRuns.length) {
      const selectedRun = props.batchRuns.find(run => run.runIndex === selectedExportRun.value);
      if (!selectedRun) return;
      downloadJson(
        {
          format: 'dnd-character-simulator/v1',
          type: 'encounter-run',
          exportedAt: new Date().toISOString(),
          runIndex: selectedRun.runIndex,
          results: selectedRun.results,
        },
        `encounter-run-${selectedRun.runIndex}`
      );
      return;
    }
    if (props.splitResults) {
      downloadJson(
        {
          format: 'dnd-character-simulator/v1',
          type: 'split-test-run',
          exportedAt: new Date().toISOString(),
          runIndex: 1,
          results: props.splitResults,
        },
        'encounter-split-test-run-1'
      );
    }
  }

  function downloadJson(value: object, filename: string): void {
    const blob = new Blob([stringifySimulationData(value, 2)], {
      type: 'application/json;charset=utf-8',
    });
    downloadBlob(blob, `${filename}.json`);
  }

  function downloadDetailedCsv(): void {
    const runs = props.batchRuns.length
      ? props.batchRuns
      : props.splitResults
      ? [{ runIndex: 1, results: props.splitResults }]
      : [];
    if (runs.length === 0) return;

    const headers = [
      'Record Type',
      'Run',
      'Mode',
      'Seed',
      'Outcome',
      'Rounds',
      'Turns',
      'Combatant',
      'Team',
      'Initiative',
      'Max HP',
      'Final HP',
      'Defeated',
      'Damage Dealt',
      'Damage Taken',
      'Kills',
      'Hits',
      'Misses',
      'Critical Hits',
      'Actions',
      'Resources Used',
      'Turn Index',
      'Round',
      'Action Type',
      'Action',
      'Success',
      'Target',
      'Damage',
      'Healing',
      'Actor HP Before',
      'Actor HP After',
      'Target HP Before',
      'Target HP After',
      'Events',
      'Full Record JSON',
    ] as const;
    const rows: unknown[][] = [Array.from(headers)];
    const csvRow = (fields: Partial<Record<(typeof headers)[number], unknown>>): unknown[] =>
      headers.map(header => fields[header] ?? '');

    if (props.batchStatistics) {
      rows.push(
        csvRow({
          'Record Type': 'batch-aggregate',
          Mode: 'all',
          Rounds: props.batchStatistics.averageRounds,
          Turns: props.batchStatistics.averageTurns,
          'Full Record JSON': JSON.stringify(props.batchStatistics),
        })
      );

      for (const mode of resourceModes) {
        const modeStats = props.batchStatistics.perMode[mode];
        rows.push(
          csvRow({
            'Record Type': 'mode-aggregate',
            Mode: mode,
            Rounds: modeStats.averageRounds,
            Turns: modeStats.averageTurns,
            'Full Record JSON': JSON.stringify(modeStats),
          })
        );
      }

      for (const combatant of props.batchStatistics.perCombatantStats) {
        rows.push(
          csvRow({
            'Record Type': 'combatant-aggregate',
            Combatant: combatant.name,
            Team: combatant.team,
            'Damage Dealt': combatant.avgDamageDealt,
            'Damage Taken': combatant.avgDamageTaken,
            Kills: combatant.killRate,
            'Full Record JSON': JSON.stringify(combatant),
          })
        );
      }
    }

    for (const run of runs) {
      for (const mode of resourceModes) {
        const result = run.results[mode];
        rows.push(
          csvRow({
            'Record Type': 'simulation',
            Run: run.runIndex,
            Mode: mode,
            Seed: result.seed,
            Outcome: result.outcome,
            Rounds: result.totalRounds,
            Turns: result.totalTurns,
            'Full Record JSON': stringifySimulationData(result),
          })
        );
        for (const combatant of result.finalCombatants) {
          rows.push(
            csvRow({
              'Record Type': 'combatant',
              Run: run.runIndex,
              Mode: mode,
              Seed: result.seed,
              Outcome: result.outcome,
              Rounds: result.totalRounds,
              Turns: result.totalTurns,
              Combatant: combatant.name,
              Team: combatant.team,
              Initiative: combatant.initiative,
              'Max HP': combatant.maxHp,
              'Final HP': combatant.finalHp,
              Defeated: combatant.died,
              'Damage Dealt': combatant.damageDealt,
              'Damage Taken': combatant.damageTaken,
              Kills: combatant.kills,
              Hits: combatant.hitCount,
              Misses: combatant.missCount,
              'Critical Hits': combatant.critCount,
              Actions: JSON.stringify(combatant.actions),
              'Resources Used': JSON.stringify(combatant.resourcesUsed),
              'Full Record JSON': JSON.stringify(combatant),
            })
          );
        }
        for (const event of result.turnLog) {
          rows.push(
            csvRow({
              'Record Type': 'turn',
              Run: run.runIndex,
              Mode: mode,
              Seed: result.seed,
              Outcome: result.outcome,
              Rounds: result.totalRounds,
              Turns: result.totalTurns,
              Combatant: event.combatantName,
              Team: event.combatantTeam,
              'Turn Index': event.turnIndex,
              Round: event.round + 1,
              'Action Type': event.actionTaken.type,
              Action: event.actionTaken.name,
              Success: event.outcome.success,
              Target: event.outcome.targetName,
              Damage: event.outcome.damageDealt ?? 0,
              Healing: event.outcome.healingDone ?? 0,
              'Actor HP Before': event.outcome.hpBefore,
              'Actor HP After': event.outcome.hpAfter,
              'Target HP Before': event.outcome.targetHpBefore,
              'Target HP After': event.outcome.targetHpAfter,
              Events: JSON.stringify(event.outcome.events),
              'Full Record JSON': JSON.stringify(event),
            })
          );
        }
      }
    }

    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
    downloadBlob(
      new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' }),
      'encounter-simulation-detailed.csv'
    );
  }

  function csvCell(value: unknown): string {
    let text =
      typeof value === 'string'
        ? value
        : value === null || value === undefined
        ? ''
        : String(value);
    if (/^\s*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  function downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
</script>

<style scoped>
  .encounter-results {
    display: grid;
    gap: 1rem;
    width: 100%;
    min-width: 0;
  }

  .encounter-results__header,
  .encounter-results__section-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
  }

  .encounter-results__header h2,
  .encounter-results__header p,
  .encounter-results__section h3,
  .encounter-results__section-heading p {
    margin: 0;
  }

  .encounter-results__header h2 {
    color: var(--color-primary);
    font-size: clamp(1.4rem, 3vw, 2rem);
  }

  .encounter-results__header p,
  .encounter-results__section-heading p,
  .encounter-results__eyebrow,
  .encounter-results__exports p {
    color: var(--color-muted);
  }

  .encounter-results__eyebrow {
    margin: 0 0 0.25rem;
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .encounter-results__reset,
  .encounter-results__button,
  .encounter-results__mode-tabs button,
  .encounter-results__select-label select {
    min-height: 44px;
    border: 1px solid var(--color-muted);
    border-radius: 10px;
    padding: 0.625rem 0.875rem;
    background: var(--color-surface);
    color: var(--color-text);
    font: inherit;
    font-weight: 600;
  }

  .encounter-results__reset,
  .encounter-results__button,
  .encounter-results__mode-tabs button {
    cursor: pointer;
  }

  .encounter-results__button--primary {
    background: var(--color-primary);
    color: var(--color-surface);
  }

  .encounter-results__exports,
  .encounter-results__section {
    min-width: 0;
    padding: clamp(0.75rem, 2vw, 1.25rem);
    border: 1px solid var(--color-muted);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .encounter-results__exports {
    display: grid;
    gap: 0.75rem;
  }

  .encounter-results__exports h3,
  .encounter-results__exports p {
    margin: 0;
  }

  .encounter-results__exports p {
    margin-top: 0.25rem;
    font-size: 0.875rem;
  }

  .encounter-results__export-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 0.5rem;
  }

  .encounter-results__select-label {
    display: grid;
    gap: 0.25rem;
    color: var(--color-muted);
    font-size: 0.75rem;
    font-weight: 700;
  }

  .encounter-results__summary-grid,
  .encounter-results__mode-grid,
  .encounter-results__aggregate-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .encounter-results__summary-card,
  .encounter-results__mode-card,
  .encounter-results__aggregate-card {
    min-width: 0;
    padding: 0.875rem;
    border-radius: 10px;
    background: var(--color-bg);
  }

  .encounter-results__summary-card {
    display: grid;
    gap: 0.25rem;
  }

  .encounter-results__summary-card span,
  .encounter-results__mode-card dt,
  .encounter-results__aggregate-card dt {
    color: var(--color-muted);
    font-size: 0.8rem;
  }

  .encounter-results__summary-card strong {
    color: var(--color-primary);
    font-size: 1.5rem;
  }

  .encounter-results__mode-card h4,
  .encounter-results__aggregate-card h4 {
    margin: 0 0 0.625rem;
    color: var(--color-primary);
    text-transform: capitalize;
  }

  .encounter-results__mode-card dl,
  .encounter-results__aggregate-card dl {
    display: grid;
    gap: 0.5rem;
    margin: 0;
  }

  .encounter-results__mode-card dl > div,
  .encounter-results__aggregate-card dl > div {
    display: flex;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .encounter-results__mode-card dd,
  .encounter-results__aggregate-card dd {
    margin: 0;
    font-weight: 700;
    text-align: right;
  }

  .encounter-results__aggregate-card h4 span {
    margin-left: 0.25rem;
    color: var(--color-muted);
    font-size: 0.75rem;
    font-weight: 500;
    text-transform: capitalize;
  }

  .encounter-results__aggregate-card details {
    margin-top: 0.5rem;
  }

  .encounter-results__aggregate-card summary,
  .encounter-results__disclosure {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    color: var(--color-primary);
    font-weight: 700;
  }

  .encounter-results__runs {
    display: grid;
    gap: 0.625rem;
    margin-top: 0.75rem;
  }

  .encounter-results__run {
    min-width: 0;
    overflow: hidden;
    border: 1px solid var(--color-muted);
    border-radius: 12px;
    background: var(--color-bg);
  }

  .encounter-results__run > summary {
    min-height: 56px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    padding: 0.75rem;
    cursor: pointer;
    font-size: 0.875rem;
  }

  .encounter-results__run-number {
    color: var(--color-primary);
    font-weight: 800;
  }

  .encounter-results__run-content {
    display: grid;
    gap: 0.875rem;
    padding: clamp(0.75rem, 2vw, 1rem);
    border-top: 1px solid var(--color-muted);
  }

  .encounter-results__mode-tabs {
    display: flex;
    gap: 0.5rem;
    overflow-x: auto;
  }

  .encounter-results__mode-tabs button {
    flex: 1 0 auto;
  }

  .encounter-results__mode-tabs button[aria-pressed='true'] {
    border-color: var(--color-primary);
    background: var(--color-primary);
    color: var(--color-surface);
  }

  @media (min-width: 900px) {
    .encounter-results__exports {
      grid-template-columns: minmax(200px, 0.7fr) 1.3fr;
      align-items: center;
    }
  }

  @media (max-width: 600px) {
    .encounter-results__header,
    .encounter-results__section-heading {
      flex-direction: column;
    }

    .encounter-results__reset,
    .encounter-results__export-actions > *,
    .encounter-results__select-label,
    .encounter-results__select-label select {
      width: 100%;
    }

    .encounter-results__export-actions {
      display: grid;
      grid-template-columns: 1fr;
    }

    .encounter-results__run > summary {
      align-items: flex-start;
      flex-direction: column;
      gap: 0.25rem;
    }
  }
</style>
