<template>
  <div class="overview">
    <div class="dg-row dg-row--between">
      <h2>Overview</h2>
      <div class="dg-row">
        <button
          type="button"
          class="dg-btn"
          :class="{ 'dg-btn--active': overview.locked }"
          :aria-pressed="overview.locked"
          @click="overview.locked = !overview.locked"
        >
          {{ overview.locked ? '🔒 Locked' : '🔓 Lock' }}
        </button>
        <button
          type="button"
          class="dg-btn"
          :disabled="overview.locked || !poolStore.ready"
          @click="reroll"
        >
          Reroll overview
        </button>
      </div>
    </div>
    <p class="dg-muted">
      {{ theme.label }} · {{ dungeon.rooms.length }} rooms · party of
      {{ dungeon.options.partySize }} at level {{ dungeon.options.partyLevel }}. Select a room or
      corridor on the map to edit it.
    </p>
    <label class="dg-field">
      <span>Adventure hook</span>
      <textarea v-model="overview.hook" rows="3" />
    </label>
    <label class="dg-field">
      <span>History</span>
      <textarea v-model="overview.history" rows="3" />
    </label>
    <label class="dg-field">
      <span>Atmosphere</span>
      <textarea v-model="overview.atmosphere" rows="3" />
    </label>

    <section v-if="overview.wandering.length" class="dg-section">
      <h3>Wandering monsters (d{{ overview.wandering.length }})</h3>
      <details
        v-for="(encounter, index) in overview.wandering"
        :key="index"
        class="overview__wander"
      >
        <summary>{{ index + 1 }}. {{ summary(encounter) }}</summary>
        <EncounterEditor
          v-model="overview.wandering[index]!"
          :party="party"
          :name="`${dungeon.name}: wandering ${index + 1}`"
          :creature-types="creatureTypesFor(dungeon.options, theme)"
          :environments="theme.environments"
        />
      </details>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted } from 'vue';
  import EncounterEditor from './EncounterEditor.vue';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import { creatureTypesFor, generateOverview } from './dungeonGenerator';
  import { getTheme } from './themes';
  import './dungeonTools.css';
  import type { Dungeon, PlannedEncounter } from '../../types';

  const dungeon = defineModel<Dungeon>('dungeon', { required: true });
  const poolStore = useMonsterPoolStore();

  const overview = computed(() => dungeon.value.overview);
  const theme = computed(() => getTheme(dungeon.value.theme));
  const party = computed(() => ({
    level: dungeon.value.options.partyLevel,
    size: dungeon.value.options.partySize,
  }));

  const summary = (encounter: PlannedEncounter) =>
    encounter.monsters.map(monster => `${monster.count} × ${monster.name}`).join(', ') ||
    'No creatures';

  function reroll() {
    dungeon.value.overview = generateOverview(dungeon.value.options, theme.value, {
      pool: poolStore.pool,
      items: poolStore.items,
    });
  }

  onMounted(() => void poolStore.ensureLoaded());
</script>

<style scoped>
  .overview {
    display: grid;
    gap: 0.75rem;
    min-width: 0;
  }

  .overview__wander summary {
    min-height: 44px;
    padding: 0.6rem 0;
    cursor: pointer;
  }
</style>
