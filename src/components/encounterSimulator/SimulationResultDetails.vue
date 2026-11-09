<template>
  <article class="result-detail">
    <header class="result-detail__header">
      <div>
        <p class="result-detail__eyebrow">{{ result.resourceMode }} resource mode</p>
        <h3>{{ outcomeLabel }}</h3>
        <p class="result-detail__seed">Seed: {{ result.seed }}</p>
      </div>
      <span class="result-detail__outcome" :class="`result-detail__outcome--${result.outcome}`">
        {{ outcomeLabel }}
      </span>
    </header>

    <section class="result-detail__metrics" aria-label="Simulation summary">
      <div class="result-detail__metric">
        <span>Rounds</span><strong>{{ result.totalRounds }}</strong>
      </div>
      <div class="result-detail__metric">
        <span>Turns</span><strong>{{ result.totalTurns }}</strong>
      </div>
      <div class="result-detail__metric">
        <span>Survivors</span><strong>{{ survivors }} / {{ result.finalCombatants.length }}</strong>
      </div>
      <div class="result-detail__metric">
        <span>Events</span><strong>{{ result.turnLog.length }}</strong>
      </div>
    </section>

    <details class="result-detail__section">
      <summary>Encounter setup</summary>
      <div class="result-detail__config">
        <p>
          <strong>Map:</strong> {{ result.config.map.width }} × {{ result.config.map.height }} ({{
            result.config.map.cellSize
          }}
          ft cells)
        </p>
        <p><strong>Round limit:</strong> {{ result.config.roundLimit }}</p>
        <p><strong>Resource mode:</strong> {{ result.config.resourceMode }}</p>
        <div class="result-detail__config-participants">
          <h4>Starting participants</h4>
          <ul>
            <li
              v-for="(participant, index) in result.config.combatants"
              :key="`${participant.monster.name}-${index}`"
            >
              <details class="result-detail__participant">
                <summary>
                  <strong>{{ participant.monster.name }}</strong>
                  <span class="result-detail__tag">{{ participant.team }}</span>
                  <span>{{ participant.role }}</span>
                  <span>Start: ({{ participant.position.x }}, {{ participant.position.y }})</span>
                </summary>
                <dl>
                  <div>
                    <dt>Source</dt>
                    <dd>{{ participant.monster.source ?? '—' }}</dd>
                  </div>
                  <div>
                    <dt>Size</dt>
                    <dd>{{ participant.monster.size ?? '—' }}</dd>
                  </div>
                  <div>
                    <dt>Type</dt>
                    <dd>{{ monsterType(participant.monster.type) }}</dd>
                  </div>
                  <div>
                    <dt>Challenge</dt>
                    <dd>{{ challengeRating(participant.monster.cr) }}</dd>
                  </div>
                  <div>
                    <dt>Armor class</dt>
                    <dd>{{ armorClass(participant.monster.ac) }}</dd>
                  </div>
                  <div>
                    <dt>Hit points</dt>
                    <dd>{{ hitPoints(participant.monster.hp) }}</dd>
                  </div>
                  <div>
                    <dt>Speed</dt>
                    <dd>{{ speedSummary(participant.monster.speed) }}</dd>
                  </div>
                  <div>
                    <dt>STR / DEX / CON</dt>
                    <dd>
                      {{ participant.monster.str ?? '—' }} / {{ participant.monster.dex ?? '—' }} /
                      {{ participant.monster.con ?? '—' }}
                    </dd>
                  </div>
                  <div>
                    <dt>INT / WIS / CHA</dt>
                    <dd>
                      {{ participant.monster.int ?? '—' }} / {{ participant.monster.wis ?? '—' }} /
                      {{ participant.monster.cha ?? '—' }}
                    </dd>
                  </div>
                </dl>
              </details>
            </li>
          </ul>
          <p>
            <strong>Map cells:</strong> {{ result.config.map.getAllCells().length }} ·
            <strong>Special terrain:</strong> {{ specialTerrainSummary }}
          </p>
        </div>
      </div>
    </details>

    <details class="result-detail__section">
      <summary>Initiative order</summary>
      <ol class="result-detail__initiative">
        <li v-for="combatant in initiativeOrder" :key="`${combatant.name}-initiative`">
          <strong>{{ combatant.initiative }}</strong>
          <span>{{ combatant.name }}</span>
          <span class="result-detail__tag">{{ combatant.team }}</span>
          <span>{{ combatant.died ? 'Defeated' : `${combatant.finalHp} HP remaining` }}</span>
        </li>
      </ol>
    </details>

    <section class="result-detail__section">
      <h4>Combatant performance</h4>
      <div class="result-detail__combatants">
        <article
          v-for="combatant in result.finalCombatants"
          :key="`${combatant.team}-${combatant.name}`"
          class="result-detail__combatant"
        >
          <header class="result-detail__combatant-header">
            <div>
              <h5>{{ combatant.name }}</h5>
              <span class="result-detail__tag">{{ combatant.team }}</span>
            </div>
            <strong :class="{ 'result-detail__defeated': combatant.died }">
              {{ combatant.died ? 'Defeated' : 'Survived' }}
            </strong>
          </header>
          <div
            class="result-detail__hp-track"
            role="progressbar"
            :aria-label="`${combatant.name} remaining HP`"
            :aria-valuenow="combatant.finalHp"
            :aria-valuemin="0"
            :aria-valuemax="combatant.maxHp"
          >
            <div :style="{ width: `${hpPercent(combatant)}%` }"></div>
          </div>
          <p class="result-detail__hp-label">{{ combatant.finalHp }} / {{ combatant.maxHp }} HP</p>

          <dl class="result-detail__stats">
            <div>
              <dt>Damage dealt</dt>
              <dd>{{ combatant.damageDealt }}</dd>
            </div>
            <div>
              <dt>Damage taken</dt>
              <dd>{{ combatant.damageTaken }}</dd>
            </div>
            <div>
              <dt>Kills</dt>
              <dd>{{ combatant.kills }}</dd>
            </div>
            <div>
              <dt>Initiative</dt>
              <dd>{{ combatant.initiative }}</dd>
            </div>
            <div>
              <dt>Hits</dt>
              <dd>{{ combatant.hitCount }}</dd>
            </div>
            <div>
              <dt>Misses</dt>
              <dd>{{ combatant.missCount }}</dd>
            </div>
            <div>
              <dt>Critical hits</dt>
              <dd>{{ combatant.critCount }}</dd>
            </div>
          </dl>

          <details v-if="combatant.actions.length" class="result-detail__subsection">
            <summary>
              Actions used ({{ combatant.actions.reduce((sum, action) => sum + action.count, 0) }})
            </summary>
            <ul class="result-detail__list">
              <li v-for="action in combatant.actions" :key="action.type">
                <span>{{ action.type }}</span
                ><strong>{{ action.count }}</strong>
              </li>
            </ul>
          </details>

          <details v-if="hasResources(combatant)" class="result-detail__subsection">
            <summary>Resources used</summary>
            <ul class="result-detail__list">
              <li
                v-for="(used, level) in combatant.resourcesUsed.spellSlots"
                :key="`slot-${level}`"
              >
                <span>Level {{ level }} spell slots</span><strong>{{ used }}</strong>
              </li>
              <li
                v-for="(used, spell) in combatant.resourcesUsed.dailySpellsUsed"
                :key="`daily-${spell}`"
              >
                <span>{{ spell }} uses</span><strong>{{ used }}</strong>
              </li>
              <li
                v-for="(used, ability) in combatant.resourcesUsed.abilityUses"
                :key="`ability-${ability}`"
              >
                <span>{{ ability }}</span
                ><strong>{{ used }}</strong>
              </li>
            </ul>
          </details>
        </article>
      </div>
    </section>

    <details
      v-if="result.turnLog.length"
      class="result-detail__section result-detail__turns"
      @toggle="onTurnLogToggle"
    >
      <summary>Turn-by-turn log ({{ result.turnLog.length }} events)</summary>
      <template v-if="turnLogExpanded">
        <ReplayViewer :turn-log="result.turnLog" />
        <ol class="result-detail__event-list">
          <li v-for="(event, index) in result.turnLog" :key="`${event.turnIndex}-${index}`">
            <details class="result-detail__event">
              <summary>
                <span class="result-detail__event-round">R{{ event.round + 1 }}</span>
                <span class="result-detail__tag">{{ event.combatantTeam }}</span>
                <strong>{{ event.combatantName }}</strong>
                <span>{{ event.actionTaken.name }}</span>
                <span>{{ event.outcome.damageDealt ?? 0 }} dmg</span>
                <span>{{ event.outcome.healingDone ?? 0 }} healed</span>
              </summary>
              <div class="result-detail__event-body">
                <p><strong>Action:</strong> {{ event.actionTaken.description }}</p>
                <p>
                  <strong>Result:</strong> {{ event.outcome.success ? 'Resolved' : 'Not resolved' }}
                  <span v-if="event.outcome.isCrit"> · Critical hit</span>
                </p>
                <p>
                  <strong>Actor HP:</strong> {{ event.outcome.hpBefore }} →
                  {{ event.outcome.hpAfter }}
                </p>
                <p v-if="event.outcome.targetName">
                  <strong>Target:</strong> {{ event.outcome.targetName }}
                  <span v-if="event.outcome.targetHpBefore !== undefined">
                    ({{ event.outcome.targetHpBefore }} → {{ event.outcome.targetHpAfter }} HP)
                  </span>
                </p>
                <div v-if="event.outcome.events.length">
                  <strong>Events</strong>
                  <ul>
                    <li v-for="(description, eventIndex) in event.outcome.events" :key="eventIndex">
                      {{ description }}
                    </li>
                  </ul>
                </div>
                <pre v-if="event.outcome.damageBreakdown || event.outcome.saveResult">{{
                  stringifySimulationData(
                    {
                      damageBreakdown: event.outcome.damageBreakdown,
                      saveResult: event.outcome.saveResult,
                    },
                    2
                  )
                }}</pre>
              </div>
            </details>
          </li>
        </ol>
      </template>
    </details>

    <details class="result-detail__section" @toggle="onRawJsonToggle">
      <summary>Full simulation JSON</summary>
      <pre v-if="rawJsonExpanded" class="result-detail__json">{{ formatJson(result) }}</pre>
    </details>
  </article>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue';
  import type { SimulationResultView } from './simulationSerialization';
  import ReplayViewer from './ReplayViewer.vue';
  import { stringifySimulationData } from './simulationSerialization';

  const props = defineProps<{ result: SimulationResultView }>();
  const turnLogExpanded = ref(false);
  const rawJsonExpanded = ref(false);

  const survivors = computed(
    () => props.result.finalCombatants.filter(combatant => !combatant.died).length
  );
  const initiativeOrder = computed(() =>
    [...props.result.finalCombatants].sort((a, b) => b.initiative - a.initiative)
  );
  const specialTerrainSummary = computed(() => {
    const terrain = props.result.config.map
      .getAllCells()
      .filter(cell => cell.type !== 'empty' || cell.elevation > 0)
      .map(cell => `${cell.type} @ (${cell.position.x}, ${cell.position.y})`);
    return terrain.length ? terrain.join(', ') : 'None';
  });
  const outcomeLabel = computed(() => {
    const labels: Record<SimulationResultView['outcome'], string> = {
      allies_win: 'Allies win',
      enemies_win: 'Enemies win',
      tie: 'Tie',
      round_limit: 'Round limit reached',
    };
    return labels[props.result.outcome];
  });

  function hpPercent(combatant: SimulationResultView['finalCombatants'][number]): number {
    return combatant.maxHp > 0
      ? Math.min(100, Math.max(0, (combatant.finalHp / combatant.maxHp) * 100))
      : 0;
  }

  function hasResources(combatant: SimulationResultView['finalCombatants'][number]): boolean {
    return (
      Object.values(combatant.resourcesUsed.spellSlots).some(Boolean) ||
      Object.values(combatant.resourcesUsed.dailySpellsUsed).some(Boolean) ||
      Object.values(combatant.resourcesUsed.abilityUses).some(Boolean)
    );
  }

  function monsterType(
    value: SimulationResultView['config']['combatants'][number]['monster']['type'] | undefined
  ): string {
    if (!value) return '—';
    return typeof value === 'string' ? value : value.type;
  }

  function challengeRating(
    value: SimulationResultView['config']['combatants'][number]['monster']['cr'] | undefined
  ): string {
    return !value ? '—' : typeof value === 'string' ? value : value.cr;
  }

  function armorClass(
    value:
      | SimulationResultView['config']['combatants'][number]['monster']['ac']
      | number
      | undefined
  ): string {
    if (typeof value === 'number') return String(value);
    if (!Array.isArray(value)) return '—';
    return value
      .map(entry =>
        typeof entry === 'number'
          ? String(entry)
          : typeof entry === 'string'
          ? entry
          : String(entry.ac ?? entry.special ?? '—')
      )
      .join(', ');
  }

  function hitPoints(
    value: SimulationResultView['config']['combatants'][number]['monster']['hp'] | undefined
  ): string {
    return !value
      ? '—'
      : typeof value === 'number'
      ? String(value)
      : `${value.average} (${value.formula})`;
  }

  function speedSummary(
    value: SimulationResultView['config']['combatants'][number]['monster']['speed'] | undefined
  ): string {
    return value
      ? Object.entries(value)
          .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
          .map(([movementType, distance]) => `${movementType} ${distance} ft`)
          .join(', ')
      : '—';
  }

  function onTurnLogToggle(event: Event): void {
    turnLogExpanded.value = (event.currentTarget as HTMLDetailsElement).open;
  }

  function onRawJsonToggle(event: Event): void {
    rawJsonExpanded.value = (event.currentTarget as HTMLDetailsElement).open;
  }

  function formatJson(value: unknown): string {
    return stringifySimulationData(value, 2);
  }
</script>

<style scoped>
  .result-detail {
    display: grid;
    gap: 1rem;
    min-width: 0;
  }

  .result-detail__header,
  .result-detail__combatant-header,
  .result-detail__event summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
  }

  .result-detail__header h3,
  .result-detail__header p,
  .result-detail__combatant h5,
  .result-detail__section h4 {
    margin: 0;
  }

  .result-detail__eyebrow,
  .result-detail__seed {
    color: var(--color-muted);
    font-size: 0.875rem;
  }

  .result-detail__outcome,
  .result-detail__tag {
    display: inline-flex;
    align-items: center;
    min-height: 28px;
    padding: 0.25rem 0.625rem;
    border-radius: 999px;
    background: var(--color-surface);
    color: var(--color-primary);
    font-size: 0.75rem;
    font-weight: 700;
    text-transform: capitalize;
  }

  .result-detail__outcome--allies_win {
    background: var(--color-primary);
    color: var(--color-surface);
  }

  .result-detail__outcome--enemies_win,
  .result-detail__defeated {
    color: var(--color-danger);
  }

  .result-detail__metrics,
  .result-detail__stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
    gap: 0.625rem;
    margin: 0;
  }

  .result-detail__metric,
  .result-detail__stats > div,
  .result-detail__combatant,
  .result-detail__section {
    min-width: 0;
    padding: 0.875rem;
    border: 1px solid var(--color-muted);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .result-detail__metric {
    display: grid;
    gap: 0.25rem;
  }

  .result-detail__metric span,
  .result-detail__stats dt {
    color: var(--color-muted);
    font-size: 0.75rem;
  }

  .result-detail__metric strong {
    font-size: 1.25rem;
  }

  .result-detail__section > summary,
  .result-detail__subsection > summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    cursor: pointer;
    color: var(--color-primary);
    font-weight: 700;
  }

  .result-detail__config p {
    margin: 0.5rem 0;
  }

  .result-detail__config-participants ul,
  .result-detail__initiative,
  .result-detail__list,
  .result-detail__event-list {
    display: grid;
    gap: 0.5rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .result-detail__config-participants li,
  .result-detail__initiative li,
  .result-detail__list li {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 0.625rem;
    border-radius: 8px;
    background: var(--color-bg);
  }

  .result-detail__participant {
    display: grid;
    width: 100%;
    gap: 0.5rem;
  }

  .result-detail__participant summary {
    min-height: 44px;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    cursor: pointer;
  }

  .result-detail__participant dl {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
    gap: 0.5rem;
    margin: 0;
  }

  .result-detail__participant dl > div {
    padding: 0.5rem;
    border-radius: 6px;
    background: var(--color-surface);
  }

  .result-detail__participant dt {
    color: var(--color-muted);
    font-size: 0.75rem;
  }

  .result-detail__participant dd {
    margin: 0.2rem 0 0;
    font-weight: 600;
  }

  .result-detail__initiative li > span:last-child {
    margin-left: auto;
  }

  .result-detail__combatants {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));
    gap: 0.75rem;
    margin-top: 0.75rem;
  }

  .result-detail__combatant-header > div {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .result-detail__hp-track {
    height: 8px;
    margin-top: 0.75rem;
    overflow: hidden;
    border-radius: 999px;
    background: var(--color-bg);
  }

  .result-detail__hp-track div {
    height: 100%;
    background: var(--color-accent);
  }

  .result-detail__hp-label {
    margin: 0.25rem 0 0.75rem;
    color: var(--color-muted);
    font-size: 0.875rem;
  }

  .result-detail__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .result-detail__stats dd {
    margin: 0.25rem 0 0;
    font-weight: 700;
  }

  .result-detail__subsection {
    margin-top: 0.5rem;
  }

  .result-detail__event-list {
    margin-top: 0.75rem;
  }

  .result-detail__event {
    border: 1px solid var(--color-muted);
    border-radius: 8px;
    background: var(--color-bg);
  }

  .result-detail__event summary {
    min-height: 44px;
    justify-content: flex-start;
    flex-wrap: wrap;
    padding: 0.5rem;
    cursor: pointer;
  }

  .result-detail__event-round {
    color: var(--color-primary);
    font-weight: 700;
  }

  .result-detail__event-body {
    padding: 0.75rem;
    border-top: 1px solid var(--color-muted);
    overflow-wrap: anywhere;
  }

  .result-detail__event-body p {
    margin: 0.5rem 0;
  }

  .result-detail__event-body pre,
  .result-detail__json {
    max-height: 24rem;
    overflow: auto;
    padding: 0.75rem;
    border-radius: 8px;
    background: var(--color-bg);
    font-size: 0.75rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .result-detail__json {
    max-height: 40rem;
  }
</style>
