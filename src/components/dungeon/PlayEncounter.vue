<template>
  <div class="fight">
    <div class="dg-row">
      <label class="dg-field fight__amount">
        <span>HP amount</span>
        <input v-model.number="amount" type="number" min="0" />
      </label>
      <p class="dg-muted">{{ standing }} of {{ creatures.length }} still standing</p>
    </div>

    <ul v-if="creatures.length" class="dg-list">
      <li v-for="creature in creatures" :key="creature.key">
        <div class="fight__name" :class="{ 'fight__name--down': creature.down }">
          <button type="button" class="dg-link" @click="viewing = creature.planned">
            {{ creature.label }}
          </button>
          <span class="dg-muted">
            <template v-if="creature.max">{{ creature.hp }} / {{ creature.max }} HP</template>
            <template v-else>HP unknown</template>
            · CR {{ creature.planned.cr }}
          </span>
        </div>
        <div v-if="creature.max" class="dg-row">
          <button
            type="button"
            class="dg-btn dg-btn--danger"
            :aria-label="`Damage ${creature.label}`"
            :disabled="!creature.hp"
            @click="change(creature, 1)"
          >
            Damage
          </button>
          <button
            type="button"
            class="dg-btn"
            :aria-label="`Heal ${creature.label}`"
            :disabled="creature.hp === creature.max"
            @click="change(creature, -1)"
          >
            Heal
          </button>
        </div>
      </li>
    </ul>
    <p v-else class="dg-muted">No creatures listed.</p>
    <p v-if="encounter.tactics" class="dg-muted">Tactics: {{ encounter.tactics }}</p>

    <div class="dg-row">
      <button
        type="button"
        class="dg-btn"
        :class="{ 'dg-btn--active': defeated }"
        :aria-pressed="defeated"
        @click="toggleDefeated"
      >
        {{ defeated ? '✔ Defeated' : 'Mark defeated' }}
      </button>
      <button
        type="button"
        class="dg-btn"
        :disabled="sending || !poolStore.ready || !creatures.length"
        @click="runInTracker"
      >
        Run in combat tracker
      </button>
    </div>
    <p v-if="message" class="dg-error" role="alert">{{ message }}</p>

    <PopOut v-if="viewing" :title="viewing.name" @close="viewing = undefined">
      <SingleMonster v-if="viewedMonster" :monster="viewedMonster" :spells="dataStore.spells" />
      <p v-else>This monster is no longer in your library.</p>
    </PopOut>
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import { v4 as uuidv4 } from 'uuid';
  import PopOut from '../PopOut.vue';
  import SingleMonster from '../resources/SingleMonster.vue';
  import { useDataStore } from '../../stores/dataStore';
  import { averageHp, toEncounterCreatures, useEncounterStore } from '../../stores/encounterStore';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import { addLog, addOnce, damageKey, toggle } from './playState';
  import './dungeonTools.css';
  import type { DungeonPlayState, PlannedEncounter, PlannedMonster } from '../../types';

  const props = defineProps<{ areaId: string; encounter: PlannedEncounter; name: string }>();
  const state = defineModel<DungeonPlayState>('state', { required: true });

  const router = useRouter();
  const dataStore = useDataStore();
  const encounterStore = useEncounterStore();
  const poolStore = useMonsterPoolStore();

  const amount = ref(5);
  const sending = ref(false);
  const message = ref('');
  const viewing = ref<PlannedMonster>();
  const viewedMonster = computed(() => viewing.value && poolStore.find(viewing.value));

  const creatures = computed(() =>
    props.encounter.monsters.flatMap(planned => {
      const monster = poolStore.find(planned);
      const max = monster ? averageHp(monster) : 0;
      return Array.from({ length: planned.count }, (_, index) => {
        const key = damageKey(props.areaId, planned.name, planned.source, index);
        const hp = Math.max(0, max - (state.value.damage[key] ?? 0));
        return {
          key,
          planned,
          max,
          hp,
          down: !!max && !hp,
          label: planned.count > 1 ? `${planned.name} ${index + 1}` : planned.name,
        };
      });
    })
  );
  const standing = computed(() => creatures.value.filter(creature => !creature.down).length);
  const defeated = computed(() => state.value.defeated.includes(props.areaId));

  function change(creature: (typeof creatures.value)[number], direction: 1 | -1) {
    const value = Math.max(0, Math.round(amount.value) || 0);
    const taken = creature.max - creature.hp + value * direction;
    state.value.damage[creature.key] = Math.min(creature.max, Math.max(0, taken));
    if (direction === 1 && creature.hp && taken >= creature.max) {
      addLog(state.value, `${creature.label} went down`);
      if (!standing.value) addOnce(state.value.defeated, props.areaId);
    }
  }

  function toggleDefeated() {
    addLog(state.value, `${props.name}: ${defeated.value ? 'not yet defeated' : 'defeated'}`);
    state.value.defeated = toggle(state.value.defeated, props.areaId);
  }

  async function runInTracker() {
    sending.value = true;
    message.value = '';
    // Damage already dealt carries over to the tracker.
    const fighters = props.encounter.monsters.flatMap(planned => {
      const monster = poolStore.find(planned);
      if (!monster) return [];
      const mine = creatures.value.filter(creature => creature.planned === planned);
      return toEncounterCreatures(monster, planned.count).map((fighter, index) => ({
        ...fighter,
        currentHp: mine[index]?.hp ?? fighter.currentHp,
      }));
    });
    try {
      const id = uuidv4();
      const now = Date.now();
      await encounterStore.addEncounter({
        id,
        name: props.name,
        createdAt: now,
        updatedAt: now,
        monsters: fighters,
        players: [],
      });
      await router.push({ path: '/encounter/run', query: { id } });
    } catch (error) {
      console.error('Failed to start encounter', error);
      message.value = 'Could not open the combat tracker. Try again.';
    } finally {
      sending.value = false;
    }
  }
</script>

<style scoped>
  .fight {
    display: grid;
    gap: 0.6rem;
    min-width: 0;
  }

  .fight__amount {
    width: 7rem;
  }

  .fight__name {
    display: grid;
    min-width: 0;
  }

  .fight__name--down {
    text-decoration: line-through;
    opacity: 0.6;
  }
</style>
