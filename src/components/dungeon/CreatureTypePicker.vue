<template>
  <fieldset class="types">
    <legend>Creature types</legend>
    <p class="dg-muted">{{ hint }}</p>
    <div class="dg-row">
      <button
        v-for="type in CREATURE_TYPES"
        :key="type"
        type="button"
        class="dg-btn"
        :class="{ 'dg-btn--active': selected.includes(type.toLowerCase()) }"
        :aria-pressed="selected.includes(type.toLowerCase())"
        @click="toggle(type.toLowerCase())"
      >
        {{ type }}
      </button>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
  import { CREATURE_TYPES } from '../creation/monsterBuilder';

  defineProps<{ hint: string }>();
  const selected = defineModel<string[]>({ required: true });

  function toggle(type: string) {
    selected.value = selected.value.includes(type)
      ? selected.value.filter(item => item !== type)
      : [...selected.value, type];
  }
</script>

<style scoped>
  .types {
    display: grid;
    gap: 0.4rem;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }

  .types legend {
    color: var(--color-muted);
    font-size: 0.8rem;
    font-weight: 700;
  }
</style>
