<template>
  <div class="treasure">
    <label class="dg-field">
      <span>Container or location</span>
      <input v-model="treasure.container" type="text" />
    </label>
    <div class="treasure__coins">
      <label v-for="kind in COIN_KINDS" :key="kind" class="dg-field">
        <span>{{ kind.toUpperCase() }}</span>
        <input v-model.number="treasure.coins[kind]" type="number" min="0" />
      </label>
    </div>
    <p class="dg-muted">Coins are worth about {{ treasureGoldValue(treasure) }} gp.</p>
    <label class="dg-field">
      <span>Gems, art and trinkets (one per line)</span>
      <textarea v-model="treasure.valuables" rows="3" />
    </label>

    <ul v-if="treasure.items.length" class="dg-list">
      <li v-for="(item, index) in treasure.items" :key="`${item.name}-${index}`">
        <div>
          <button type="button" class="dg-link" @click="viewing = item">{{ item.name }}</button>
          <span class="dg-muted"> {{ item.rarity }} · {{ item.source }}</span>
        </div>
        <button
          type="button"
          class="dg-btn dg-btn--danger"
          :aria-label="`Remove ${item.name}`"
          @click="treasure.items.splice(index, 1)"
        >
          ✕
        </button>
      </li>
    </ul>

    <div class="dg-row">
      <label class="dg-field">
        <span>Reroll size</span>
        <select v-model="size">
          <option v-for="item in TREASURE_SIZES" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>
      <button type="button" class="dg-btn" :disabled="!poolStore.ready" @click="reroll">
        Reroll treasure
      </button>
      <button type="button" class="dg-btn" :disabled="!poolStore.ready" @click="openPicker">
        Add magic item
      </button>
      <CopyButton :text="() => treasureToText(treasure)" />
    </div>

    <PopOut v-if="picking" title="Add item" @close="picking = false">
      <label class="dg-field">
        <span>Search by name</span>
        <input v-model="search" type="search" placeholder="Potion of healing" />
      </label>
      <ul class="dg-list treasure__results">
        <li v-for="item in results" :key="`${item.name}-${item.source}`">
          <div>
            <strong>{{ item.name }}</strong>
            <span class="dg-muted"> {{ item.rarity ?? 'none' }} · {{ item.source }}</span>
          </div>
          <button type="button" class="dg-btn" @click="add(item)">Add</button>
        </li>
      </ul>
      <p v-if="!results.length" class="dg-muted">No items match.</p>
    </PopOut>

    <PopOut v-if="viewing" :title="viewing.name" @close="viewing = undefined">
      <SingleItem v-if="viewedItem" :item="viewedItem" />
      <p v-else>This item is not in the enabled sources.</p>
    </PopOut>
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue';
  import PopOut from '../PopOut.vue';
  import SingleItem from '../resources/SingleItem.vue';
  import CopyButton from './CopyButton.vue';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import { treasureToText } from './dungeonText';
  import {
    COIN_KINDS,
    TREASURE_SIZES,
    generateTreasure,
    treasureGoldValue,
  } from './treasureBuilder';
  import './dungeonTools.css';
  import type { DungeonTreasure, Item, TreasureItem, TreasureSize } from '../../types';

  const props = defineProps<{ level: number }>();
  const treasure = defineModel<DungeonTreasure>({ required: true });

  const poolStore = useMonsterPoolStore();
  const size = ref<TreasureSize>('cache');
  const picking = ref(false);
  const search = ref('');
  const viewing = ref<TreasureItem>();

  const viewedItem = computed(() =>
    poolStore.items.find(
      item => item.name === viewing.value?.name && item.source === viewing.value?.source
    )
  );
  const results = computed(() => {
    const query = search.value.trim().toLowerCase();
    return poolStore.items.filter(item => item.name.toLowerCase().includes(query)).slice(0, 60);
  });

  function reroll() {
    treasure.value = generateTreasure(props.level, size.value, poolStore.items);
  }

  function openPicker() {
    search.value = '';
    picking.value = true;
  }

  function add(item: Item) {
    treasure.value.items.push({
      name: item.name,
      source: item.source,
      rarity: item.rarity?.toLowerCase() ?? 'none',
    });
    picking.value = false;
  }

  onMounted(() => void poolStore.ensureLoaded());
</script>

<style scoped>
  .treasure {
    display: grid;
    gap: 0.6rem;
    min-width: 0;
  }

  .treasure select {
    text-transform: capitalize;
  }

  .treasure__coins {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.4rem;
  }

  .treasure__results {
    margin-top: 0.75rem;
  }
</style>
