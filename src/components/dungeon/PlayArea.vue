<template>
  <div class="play-area">
    <div class="dg-row dg-row--between">
      <h2>{{ heading }}</h2>
      <template v-if="room">
        <span v-if="room.id === state.roomId" class="dg-badge">Party is here</span>
        <button v-else type="button" class="dg-btn" @click="move(room.id)">Move party here</button>
      </template>
    </div>

    <p v-if="area.description" class="play-area__read">{{ area.description }}</p>

    <template v-if="room">
      <ul v-if="features.length" class="play-area__features">
        <li v-for="feature in features" :key="feature">{{ feature }}</li>
      </ul>
      <p v-if="room.special" class="play-area__text">
        <strong>Puzzle or oddity:</strong> {{ room.special }}
      </p>
    </template>
    <p v-if="area.notes" class="play-area__text"><strong>DM notes:</strong> {{ area.notes }}</p>

    <section v-if="room" class="dg-section">
      <h3>🚪 Doors ({{ doors.length }})</h3>
      <DoorCard
        v-for="door in doors"
        :key="door.corridor.id"
        :door="door"
        :sharing="sharingDoorway(doors, door)"
        :status="doorStatus(door.corridor)"
        :trap-gone="state.traps[door.corridor.id] === 'disarmed'"
        :encounter-gone="state.defeated.includes(door.corridor.id)"
      >
        <button
          v-if="door.corridor.door !== 'open'"
          type="button"
          class="dg-btn"
          @click="toggleDoor(door.corridor)"
        >
          {{ doorAction(door.corridor) }}
        </button>
        <button
          type="button"
          class="dg-btn dg-btn--primary"
          :disabled="isBlocked(door.corridor)"
          @click="move(door.other.id, door.corridor.id)"
        >
          Go to room {{ door.other.number }} →
        </button>
        <button type="button" class="dg-btn" @click="emit('select', door.corridor.id)">
          View corridor
        </button>
      </DoorCard>
    </section>

    <section v-else-if="corridor" class="dg-section">
      <h3>
        🚪 <span class="play-area__kind">{{ corridor.door }}</span>
      </h3>
      <p class="play-area__text">{{ DOOR_INFO[corridor.door].summary }}</p>
      <div class="dg-row">
        <span v-if="doorStatus(corridor)" class="dg-badge">{{ doorStatus(corridor) }}</span>
        <button
          v-if="corridor.door !== 'open'"
          type="button"
          class="dg-btn"
          @click="toggleDoor(corridor)"
        >
          {{ doorAction(corridor) }}
        </button>
        <button type="button" class="dg-btn" @click="emit('select', corridor.from)">
          View room {{ numberOf(corridor.from) }}
        </button>
        <button type="button" class="dg-btn" @click="emit('select', corridor.to)">
          View room {{ numberOf(corridor.to) }}
        </button>
      </div>
    </section>

    <section v-if="area.encounter" class="dg-section">
      <h3>⚔ Encounter</h3>
      <PlayEncounter
        v-model:state="state"
        :area-id="areaId"
        :encounter="area.encounter"
        :name="`${dungeon.name}: ${heading}`"
      />
    </section>

    <section v-if="area.trap" class="dg-section">
      <div class="dg-row dg-row--between">
        <h3>⚠ Trap</h3>
        <span v-if="state.traps[areaId]" class="dg-badge">{{ state.traps[areaId] }}</span>
      </div>
      <p class="play-area__text play-area__pre">{{ trapToText(area.trap) }}</p>
      <div class="dg-row">
        <button
          type="button"
          class="dg-btn"
          :class="{ 'dg-btn--active': state.traps[areaId] === 'sprung' }"
          @click="setTrap('sprung')"
        >
          Sprung
        </button>
        <button
          type="button"
          class="dg-btn"
          :class="{ 'dg-btn--active': state.traps[areaId] === 'disarmed' }"
          @click="setTrap('disarmed')"
        >
          Disarmed
        </button>
        <button type="button" class="dg-btn" @click="rollDamage">Roll damage</button>
        <strong v-if="damage" role="status">{{ damage }}</strong>
      </div>
    </section>

    <section v-if="area.treasure" class="dg-section">
      <h3>★ Treasure</h3>
      <p class="play-area__text play-area__pre">{{ treasureToText(area.treasure) }}</p>
      <div class="dg-row">
        <button
          type="button"
          class="dg-btn"
          :class="{ 'dg-btn--active': looted }"
          :aria-pressed="looted"
          @click="toggleLoot"
        >
          {{ looted ? '✔ Looted' : 'Mark looted' }}
        </button>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
  import { computed, ref } from 'vue';
  import DoorCard from './DoorCard.vue';
  import PlayEncounter from './PlayEncounter.vue';
  import { DOOR_INFO, roomDoors, sharingDoorway } from './doors';
  import { trapToText, treasureToText } from './dungeonText';
  import { addLog, moveParty, rollFormula, toggle } from './playState';
  import './dungeonTools.css';
  import type { Dungeon, DungeonCorridor, DungeonPlayState } from '../../types';

  const props = defineProps<{ dungeon: Dungeon; areaId: string }>();
  const state = defineModel<DungeonPlayState>('state', { required: true });
  const emit = defineEmits<{ select: [id: string] }>();

  const damage = ref('');

  const room = computed(() => props.dungeon.rooms.find(item => item.id === props.areaId));
  const corridor = computed(() => props.dungeon.corridors.find(item => item.id === props.areaId));
  const area = computed(() => (room.value ?? corridor.value)!);
  const doors = computed(() => roomDoors(props.dungeon, props.areaId));
  const features = computed(
    () => room.value?.features.split('\n').filter(line => line.trim()) ?? []
  );
  const numberOf = (id: string) => props.dungeon.rooms.find(item => item.id === id)?.number;
  const heading = computed(() =>
    room.value
      ? `Room ${room.value.number}: ${room.value.name}`
      : `Corridor ${numberOf(corridor.value!.from)}–${numberOf(corridor.value!.to)}`
  );
  const looted = computed(() => state.value.looted.includes(props.areaId));

  const isOpened = (item: DungeonCorridor) => state.value.opened.includes(item.id);
  const isBlocked = (item: DungeonCorridor) => !!DOOR_INFO[item.door].action && !isOpened(item);
  const doorStatus = (item: DungeonCorridor) =>
    item.door === 'open' ? '' : isOpened(item) ? 'open' : 'closed';
  const doorAction = (item: DungeonCorridor) =>
    isOpened(item) ? 'Close' : DOOR_INFO[item.door].action ?? 'Open';

  function toggleDoor(item: DungeonCorridor) {
    addLog(
      state.value,
      `${item.door} door between rooms ${numberOf(item.from)} and ${numberOf(item.to)} ${
        isOpened(item) ? 'closed' : 'opened'
      }`
    );
    state.value.opened = toggle(state.value.opened, item.id);
  }

  function move(roomId: string, corridorId?: string) {
    moveParty(state.value, props.dungeon, roomId, corridorId);
    emit('select', roomId);
  }

  function setTrap(result: 'sprung' | 'disarmed') {
    if (state.value.traps[props.areaId] === result) delete state.value.traps[props.areaId];
    else {
      state.value.traps[props.areaId] = result;
      addLog(state.value, `${area.value.trap!.name} ${result}`);
    }
  }

  function rollDamage() {
    const { name, damage: formula, damageType } = area.value.trap!;
    const total = rollFormula(formula);
    damage.value =
      total === undefined ? `Cannot roll “${formula}”` : `${total} ${damageType} damage`;
    if (total !== undefined) addLog(state.value, `${name} dealt ${damage.value}`);
  }

  function toggleLoot() {
    addLog(state.value, `${heading.value}: treasure ${looted.value ? 'put back' : 'looted'}`);
    state.value.looted = toggle(state.value.looted, props.areaId);
  }
</script>

<style scoped>
  .play-area {
    display: grid;
    gap: 0.75rem;
    min-width: 0;
  }

  .play-area__read {
    margin: 0;
    padding: 0.75rem;
    border-left: 4px solid var(--color-accent);
    border-radius: 8px;
    background: var(--color-bg);
    font-size: 1.05rem;
  }

  .play-area__features,
  .play-area__text {
    margin: 0;
  }

  .play-area__pre {
    white-space: pre-line;
  }

  .play-area__kind {
    text-transform: capitalize;
  }
</style>
