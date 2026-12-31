<template>
  <div class="encounter">
    <div class="dg-row">
      <span v-if="rating !== 'none'" class="dg-badge">{{ rating }}</span>
      <span class="dg-muted">
        {{ xp.toLocaleString() }} XP · moderate budget
        {{ xpBudget(party, 'moderate').toLocaleString() }} XP
      </span>
    </div>

    <ul v-if="encounter.monsters.length" class="dg-list">
      <li v-for="(monster, index) in encounter.monsters" :key="`${monster.name}-${index}`">
        <div class="encounter__name">
          <button type="button" class="dg-link" @click="viewing = monster">
            {{ monster.name }}
          </button>
          <span class="dg-muted">CR {{ monster.cr }} · {{ monster.source }}</span>
        </div>
        <div class="dg-row">
          <button
            type="button"
            class="dg-btn"
            :aria-label="`One fewer ${monster.name}`"
            :disabled="monster.count <= 1"
            @click="monster.count--"
          >
            −
          </button>
          <strong aria-label="Count">{{ monster.count }}</strong>
          <button
            type="button"
            class="dg-btn"
            :aria-label="`One more ${monster.name}`"
            @click="monster.count++"
          >
            +
          </button>
          <label class="dg-check">
            <input v-model="monster.locked" type="checkbox" :aria-label="`Keep ${monster.name}`" />
            Keep
          </label>
          <button
            type="button"
            class="dg-btn dg-btn--danger"
            :aria-label="`Remove ${monster.name}`"
            @click="encounter.monsters.splice(index, 1)"
          >
            ✕
          </button>
        </div>
      </li>
    </ul>
    <p v-else class="dg-muted">No creatures yet. Add one or reroll.</p>

    <label class="dg-field">
      <span>Tactics</span>
      <textarea v-model="encounter.tactics" rows="2" />
    </label>

    <div class="dg-row">
      <label class="dg-field encounter__difficulty">
        <span>Reroll difficulty</span>
        <select v-model="rerollDifficulty">
          <option v-for="item in DIFFICULTIES" :key="item" :value="item">{{ item }}</option>
        </select>
      </label>
      <button type="button" class="dg-btn" :disabled="!poolStore.ready" @click="reroll">
        Reroll encounter
      </button>
      <button type="button" class="dg-btn" :disabled="!poolStore.ready" @click="openPicker">
        Add monster
      </button>
      <button
        type="button"
        class="dg-btn"
        :disabled="sending || !poolStore.ready || !encounter.monsters.length"
        @click="send"
      >
        Send to Encounters
      </button>
    </div>
    <p v-if="message" class="dg-muted" role="status">{{ message }}</p>

    <PopOut v-if="picking" title="Add monster" @close="picking = false">
      <label class="dg-field">
        <span>Search by name</span>
        <input v-model="search" type="search" placeholder="Goblin" />
      </label>
      <ul class="dg-list encounter__results">
        <li v-for="item in results" :key="monsterKey(item)">
          <div class="encounter__name">
            <strong>{{ item.name }}</strong>
            <span class="dg-muted">CR {{ monsterCr(item) ?? '—' }} · {{ item.source }}</span>
          </div>
          <button type="button" class="dg-btn" @click="add(item)">Add</button>
        </li>
      </ul>
      <p v-if="!results.length" class="dg-muted">No monsters match.</p>
    </PopOut>

    <PopOut v-if="viewing" :title="viewing.name" @close="viewing = undefined">
      <SingleMonster
        v-if="viewedMonster"
        :monster="viewedMonster"
        :fluff="viewedFluff"
        :spells="dataStore.spells"
      />
      <p v-else>This monster is no longer in your library.</p>
    </PopOut>
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue';
  import { v4 as uuidv4 } from 'uuid';
  import PopOut from '../PopOut.vue';
  import SingleMonster from '../resources/SingleMonster.vue';
  import { useDataStore } from '../../stores/dataStore';
  import { toEncounterCreatures, useEncounterStore } from '../../stores/encounterStore';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import {
    DIFFICULTIES,
    encounterXp,
    generateEncounter,
    monsterCr,
    monsterKey,
    rateEncounter,
    xpBudget,
  } from './encounterBuilder';
  import './dungeonTools.css';
  import type {
    EncounterDifficulty,
    Monster,
    PartyProfile,
    PlannedEncounter,
    PlannedMonster,
  } from '../../types';

  const props = defineProps<{
    party: PartyProfile;
    /** Name used when saved to the encounter list. */
    name: string;
    creatureTypes?: string[];
    environments?: string[];
  }>();
  const encounter = defineModel<PlannedEncounter>({ required: true });

  const dataStore = useDataStore();
  const encounterStore = useEncounterStore();
  const poolStore = useMonsterPoolStore();

  const xp = computed(() => encounterXp(encounter.value.monsters));
  const rating = computed(() => rateEncounter(xp.value, props.party));
  const rerollDifficulty = ref<EncounterDifficulty>(
    rating.value === 'none' ? 'moderate' : rating.value
  );

  const message = ref('');
  const sending = ref(false);
  const picking = ref(false);
  const search = ref('');
  const viewing = ref<PlannedMonster>();
  const viewedMonster = computed(() => viewing.value && poolStore.find(viewing.value));
  const viewedFluff = computed(() => {
    const monster = viewedMonster.value;
    if (!monster) return undefined;
    if (monster.lore) {
      return { name: monster.name, source: monster.source, entries: monster.lore };
    }
    return dataStore.monsterFluff.find(
      fluff => fluff.name === monster.name && fluff.source === monster.source
    );
  });

  const results = computed(() => {
    const query = search.value.trim().toLowerCase();
    return poolStore.monsters
      .filter(monster => monster.name.toLowerCase().includes(query))
      .slice(0, 60);
  });

  function reroll() {
    const request = {
      pool: poolStore.pool,
      party: props.party,
      difficulty: rerollDifficulty.value,
      environments: props.environments,
      keep: encounter.value.monsters.filter(monster => monster.locked),
    };
    const next = generateEncounter({ ...request, creatureTypes: props.creatureTypes });
    if (!next.monsters.length) {
      message.value = 'No creatures of those types fit this party. Try a higher difficulty.';
      return;
    }
    message.value = '';
    encounter.value = next;
  }

  function openPicker() {
    search.value = '';
    picking.value = true;
  }

  function add(monster: Monster) {
    const existing = encounter.value.monsters.find(
      item => item.name === monster.name && item.source === monster.source
    );
    if (existing) existing.count++;
    else {
      encounter.value.monsters.push({
        name: monster.name,
        source: monster.source,
        cr: monsterCr(monster) ?? '0',
        count: 1,
      });
    }
    picking.value = false;
  }

  async function send() {
    sending.value = true;
    const missing: string[] = [];
    const creatures = encounter.value.monsters.flatMap(planned => {
      const monster = poolStore.find(planned);
      if (!monster) missing.push(planned.name);
      return monster ? toEncounterCreatures(monster, planned.count) : [];
    });
    try {
      const now = Date.now();
      await encounterStore.addEncounter({
        id: uuidv4(),
        name: props.name,
        createdAt: now,
        updatedAt: now,
        monsters: creatures,
        players: [],
      });
      message.value = missing.length
        ? `Saved "${props.name}" without: ${missing.join(', ')}.`
        : `Saved "${props.name}". Find it under Encounters.`;
    } catch (error) {
      console.error('Failed to save encounter', error);
      message.value = 'Could not save the encounter. Try again.';
    } finally {
      sending.value = false;
    }
  }

  onMounted(() => void poolStore.ensureLoaded());
</script>

<style scoped>
  .encounter {
    display: grid;
    gap: 0.6rem;
    min-width: 0;
  }

  .encounter__name {
    display: grid;
    min-width: 0;
  }

  .encounter__difficulty select {
    text-transform: capitalize;
  }

  .encounter__results {
    margin-top: 0.75rem;
  }
</style>
