<template>
  <ToolPage title="Treasure generator" subtitle="Coins, valuables and magic items for any level.">
    <form class="dg-panel" @submit.prevent="generate">
      <div class="dg-fields">
        <label class="dg-field">
          <span>Party level</span>
          <input v-model.number="level" type="number" min="1" max="20" required />
        </label>
        <label class="dg-field">
          <span>Size</span>
          <select v-model="size">
            <option v-for="item in TREASURE_SIZES" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
      </div>
      <button type="submit" class="dg-btn dg-btn--primary" :disabled="!poolStore.ready">
        {{ poolStore.ready ? 'Generate treasure' : 'Loading items…' }}
      </button>
      <p v-if="poolStore.loadError" class="dg-error" role="alert">{{ poolStore.loadError }}</p>
    </form>

    <section v-if="treasure" class="dg-panel">
      <h2>Treasure</h2>
      <TreasureEditor v-model="treasure" :level="level" />
    </section>
  </ToolPage>
</template>

<script setup lang="ts">
  import { onMounted, ref } from 'vue';
  import ToolPage from './ToolPage.vue';
  import TreasureEditor from './TreasureEditor.vue';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import { TREASURE_SIZES, generateTreasure } from './treasureBuilder';
  import type { DungeonTreasure, TreasureSize } from '../../types';

  const poolStore = useMonsterPoolStore();
  const level = ref(3);
  const size = ref<TreasureSize>('cache');
  const treasure = ref<DungeonTreasure>();

  function generate() {
    treasure.value = generateTreasure(level.value, size.value, poolStore.items);
  }

  onMounted(() => void poolStore.ensureLoaded());
</script>

<style scoped>
  select {
    text-transform: capitalize;
  }
</style>
