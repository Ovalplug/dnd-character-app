<template>
  <ToolPage title="Encounter generator" subtitle="Build a fight sized to your party.">
    <form class="dg-panel" @submit.prevent="generate">
      <div class="dg-fields">
        <label class="dg-field">
          <span>Party level</span>
          <input v-model.number="party.level" type="number" min="1" max="20" required />
        </label>
        <label class="dg-field">
          <span>Characters</span>
          <input v-model.number="party.size" type="number" min="1" max="10" required />
        </label>
        <label class="dg-field">
          <span>Difficulty</span>
          <select v-model="difficulty">
            <option v-for="item in DIFFICULTIES" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
        <label class="dg-field">
          <span>Environment</span>
          <select v-model="environment">
            <option value="">Any</option>
            <option v-for="item in ENVIRONMENTS" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
      </div>
      <CreatureTypePicker v-model="creatureTypes" hint="Pick none to allow any type." />
      <label class="dg-field">
        <span>Encounter name</span>
        <input v-model="name" type="text" placeholder="Roadside ambush" />
      </label>
      <button type="submit" class="dg-btn dg-btn--primary" :disabled="!poolStore.ready">
        {{ poolStore.ready ? 'Generate encounter' : 'Loading monsters…' }}
      </button>
      <p v-if="poolStore.loadError" class="dg-error" role="alert">{{ poolStore.loadError }}</p>
      <p v-if="warning" class="dg-error" role="alert">{{ warning }}</p>
    </form>

    <section v-if="encounter" class="dg-panel">
      <h2>{{ name || 'Encounter' }}</h2>
      <EncounterEditor
        :key="generation"
        v-model="encounter"
        :party="party"
        :name="name || 'Generated encounter'"
        :creature-types="creatureTypes"
        :environments="environment ? [environment] : []"
      />
      <CopyButton :text="() => encounterToText(encounter!)" />
    </section>
  </ToolPage>
</template>

<script setup lang="ts">
  import { onMounted, reactive, ref } from 'vue';
  import ToolPage from './ToolPage.vue';
  import CopyButton from './CopyButton.vue';
  import CreatureTypePicker from './CreatureTypePicker.vue';
  import EncounterEditor from './EncounterEditor.vue';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import { encounterToText } from './dungeonText';
  import { DIFFICULTIES, generateEncounter } from './encounterBuilder';
  import type { EncounterDifficulty, PartyProfile, PlannedEncounter } from '../../types';

  const ENVIRONMENTS = [
    'arctic',
    'coastal',
    'desert',
    'forest',
    'grassland',
    'hill',
    'mountain',
    'swamp',
    'underdark',
    'underwater',
    'urban',
  ];

  const poolStore = useMonsterPoolStore();
  const party = reactive<PartyProfile>({ level: 3, size: 4 });
  const difficulty = ref<EncounterDifficulty>('moderate');
  const environment = ref('');
  const creatureTypes = ref<string[]>([]);
  const name = ref('');
  const encounter = ref<PlannedEncounter>();
  const generation = ref(0);
  const warning = ref('');

  function generate() {
    let pool = poolStore.pool;
    if (environment.value) {
      pool = pool.filter(monster => monster.environment.includes(environment.value));
    }
    const next = generateEncounter({
      pool,
      party,
      difficulty: difficulty.value,
      creatureTypes: creatureTypes.value,
      // Locked creatures from the last roll carry over.
      keep: encounter.value?.monsters.filter(monster => monster.locked),
    });
    if (!next.monsters.length) {
      warning.value = 'Nothing matches those choices. Try more types or a higher difficulty.';
      return;
    }
    encounter.value = next;
    warning.value = '';
    generation.value++;
  }

  onMounted(() => void poolStore.ensureLoaded());
</script>

<style scoped>
  select {
    text-transform: capitalize;
  }
</style>
