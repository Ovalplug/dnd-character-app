<template>
  <div class="trap">
    <div class="dg-fields">
      <label class="dg-field">
        <span>Trap name</span>
        <input v-model="trap.name" type="text" />
      </label>
      <label class="dg-field">
        <span>Severity</span>
        <select v-model="trap.severity">
          <option v-for="item in TRAP_SEVERITIES" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>
    </div>
    <label class="dg-field">
      <span>Trigger</span>
      <textarea v-model="trap.trigger" rows="2" />
    </label>
    <label class="dg-field">
      <span>Effect</span>
      <textarea v-model="trap.effect" rows="2" />
    </label>
    <div class="dg-fields">
      <label class="dg-field">
        <span>Save DC</span>
        <input v-model.number="trap.saveDc" type="number" min="1" />
      </label>
      <label class="dg-field">
        <span>Save ability</span>
        <select v-model="trap.saveAbility">
          <option v-for="key in ABILITY_KEYS" :key="key" :value="key">
            {{ ABILITY_NAMES[key] }}
          </option>
        </select>
      </label>
      <label class="dg-field">
        <span>Damage</span>
        <input v-model="trap.damage" type="text" />
      </label>
      <label class="dg-field">
        <span>Damage type</span>
        <input v-model="trap.damageType" type="text" />
      </label>
      <label class="dg-field">
        <span>Detect DC</span>
        <input v-model.number="trap.detectDc" type="number" min="1" />
      </label>
      <label class="dg-field">
        <span>Disable DC</span>
        <input v-model.number="trap.disableDc" type="number" min="1" />
      </label>
    </div>
    <label class="dg-field">
      <span>How to spot it</span>
      <textarea v-model="trap.detection" rows="2" />
    </label>
    <label class="dg-field">
      <span>How to disable it</span>
      <textarea v-model="trap.countermeasure" rows="2" />
    </label>
    <div class="dg-row">
      <button type="button" class="dg-btn" @click="trap = generateTrap(level, trap.severity)">
        Reroll trap
      </button>
      <CopyButton :text="() => trapToText(trap)" />
    </div>
  </div>
</template>

<script setup lang="ts">
  import CopyButton from './CopyButton.vue';
  import { ABILITY_KEYS, ABILITY_NAMES } from '../creation/monsterBuilder';
  import { trapToText } from './dungeonText';
  import { TRAP_SEVERITIES, generateTrap } from './trapBuilder';
  import './dungeonTools.css';
  import type { DungeonTrap } from '../../types';

  defineProps<{ level: number }>();
  const trap = defineModel<DungeonTrap>({ required: true });
</script>

<style scoped>
  .trap {
    display: grid;
    gap: 0.6rem;
    min-width: 0;
  }

  .trap select {
    text-transform: capitalize;
  }
</style>
