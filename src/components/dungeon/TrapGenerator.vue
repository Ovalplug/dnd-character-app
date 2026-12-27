<template>
  <ToolPage title="Trap generator" subtitle="Roll a trap scaled to your party, then tweak it.">
    <form class="dg-panel" @submit.prevent="generate">
      <div class="dg-fields">
        <label class="dg-field">
          <span>Party level</span>
          <input v-model.number="level" type="number" min="1" max="20" required />
        </label>
        <label class="dg-field">
          <span>Severity</span>
          <select v-model="severity">
            <option v-for="item in TRAP_SEVERITIES" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
        <label class="dg-field">
          <span>Kind</span>
          <select v-model="kind">
            <option value="">Any</option>
            <option v-for="item in TRAP_KINDS" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
      </div>
      <button type="submit" class="dg-btn dg-btn--primary">Generate trap</button>
    </form>

    <section v-if="trap" class="dg-panel">
      <h2>{{ trap.name }}</h2>
      <TrapEditor v-model="trap" :level="level" />
    </section>
  </ToolPage>
</template>

<script setup lang="ts">
  import { ref } from 'vue';
  import ToolPage from './ToolPage.vue';
  import TrapEditor from './TrapEditor.vue';
  import { TRAP_KINDS, TRAP_SEVERITIES, generateTrap } from './trapBuilder';
  import type { DungeonTrap, TrapKind, TrapSeverity } from '../../types';

  const level = ref(3);
  const severity = ref<TrapSeverity>('dangerous');
  const kind = ref<TrapKind | ''>('');
  const trap = ref<DungeonTrap>();

  function generate() {
    trap.value = generateTrap(level.value, severity.value, Math.random, {
      kind: kind.value || undefined,
      // Never the same trap twice in a row.
      avoid: trap.value ? [trap.value.name] : [],
    });
  }
</script>

<style scoped>
  select {
    text-transform: capitalize;
  }
</style>
