import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { useDataStore } from './dataStore';
import { useCreatedContentStore } from './createdContentStore';
import { buildMonsterPool, monsterKey } from '../components/dungeon/encounterBuilder';
import type { Monster } from '../types';

/** Official and homebrew monsters, shared by the encounter and dungeon tools. */
export const useMonsterPoolStore = defineStore('monsterPool', () => {
  const dataStore = useDataStore();
  const contentStore = useCreatedContentStore();
  const ready = ref(false);
  const loadError = ref('');
  let loading: Promise<void> | undefined;

  const monsters = computed<Monster[]>(() => [
    ...dataStore.monsters.filter(monster => dataStore.enabledSources[monster.source] !== false),
    ...contentStore.monsters.flatMap(creation =>
      creation.type === 'monster' ? [creation.data] : []
    ),
  ]);
  const byKey = computed(() => new Map(monsters.value.map(item => [monsterKey(item), item])));
  const pool = computed(() => buildMonsterPool(monsters.value));
  const items = computed(() => dataStore.filteredItems);

  // A saved encounter may use a source that has since been switched off.
  const find = (monster: { name: string; source: string }): Monster | undefined =>
    byKey.value.get(monsterKey(monster)) ??
    dataStore.monsters.find(item => item.name === monster.name && item.source === monster.source);

  async function load() {
    loadError.value = '';
    try {
      if (!dataStore.loaded) await dataStore.init();
      await contentStore.load();
      ready.value = true;
    } catch (error) {
      console.error('Failed to load monster data', error);
      loadError.value = 'Monster data could not load. Reload the page to try again.';
    }
  }

  function ensureLoaded() {
    loading = (loading ?? load()).finally(() => {
      if (!ready.value) loading = undefined;
    });
    return loading;
  }

  return { ready, loadError, monsters, pool, items, find, ensureLoaded };
});
