<template>
  <div class="area">
    <div class="dg-row dg-row--between">
      <h2>{{ heading }}</h2>
      <div class="dg-row">
        <button
          type="button"
          class="dg-btn"
          :class="{ 'dg-btn--active': area.locked }"
          :aria-pressed="area.locked"
          @click="area.locked = !area.locked"
        >
          {{ area.locked ? '🔒 Locked' : '🔓 Lock' }}
        </button>
        <button
          type="button"
          class="dg-btn"
          :disabled="area.locked || !poolStore.ready"
          @click="reroll"
        >
          Reroll {{ room ? 'room' : 'corridor' }}
        </button>
      </div>
    </div>

    <template v-if="room">
      <section class="dg-section">
        <h3>🚪 Doors ({{ doors.length }})</h3>
        <p v-if="!doors.length" class="dg-muted">No way in or out yet.</p>
        <DoorCard
          v-for="door in doors"
          :key="door.corridor.id"
          :door="door"
          :sharing="sharingDoorway(doors, door)"
        >
          <label class="dg-field">
            <span>Door type (both ends)</span>
            <select v-model="door.corridor.door" :aria-label="`Type of door ${door.letter}`">
              <option v-for="kind in DOOR_KINDS" :key="kind" :value="kind">{{ kind }}</option>
            </select>
          </label>
          <button type="button" class="dg-btn" @click="emit('select', door.corridor.id)">
            Edit corridor
          </button>
          <button type="button" class="dg-btn" @click="emit('select', door.other.id)">
            Room {{ door.other.number }} →
          </button>
        </DoorCard>
      </section>

      <label class="dg-field">
        <span>Name</span>
        <input v-model="room.name" type="text" />
      </label>
      <div class="dg-fields">
        <label class="dg-field">
          <span>Purpose</span>
          <input v-model="room.purpose" type="text" />
        </label>
        <label class="dg-field">
          <span>Role</span>
          <select :value="room.role" @change="setRole">
            <option value="normal">Normal room</option>
            <option value="entrance">Entrance</option>
            <option value="boss">Boss room</option>
          </select>
        </label>
        <label class="dg-field">
          <span>Shape</span>
          <select :value="room.shape ?? 'rectangle'" :disabled="anchored" @change="setShape">
            <option v-for="shape in ROOM_SHAPES" :key="shape.id" :value="shape.id">
              {{ shape.label }}
            </option>
          </select>
        </label>
      </div>
      <label class="dg-field">
        <span>Description (read aloud)</span>
        <textarea v-model="room.description" rows="4" />
      </label>
      <label class="dg-field">
        <span>Features (one per line)</span>
        <textarea v-model="room.features" rows="3" />
      </label>
      <label class="dg-field">
        <span>Puzzle or oddity (DM only)</span>
        <textarea v-model="room.special" rows="3" />
      </label>
      <div class="dg-row">
        <button type="button" class="dg-btn" @click="rollSpecial">
          {{ room.special ? 'Another puzzle or oddity' : 'Add puzzle or oddity' }}
        </button>
      </div>
      <label class="dg-field">
        <span>DM notes</span>
        <textarea v-model="room.notes" rows="2" />
      </label>
    </template>

    <template v-else-if="corridor">
      <label class="dg-field">
        <span>Door</span>
        <select v-model="corridor.door">
          <option v-for="kind in DOOR_KINDS" :key="kind" :value="kind">{{ kind }}</option>
        </select>
      </label>
      <p class="dg-muted">{{ DOOR_INFO[corridor.door].summary }}</p>
      <label class="dg-field">
        <span>Description (read aloud)</span>
        <textarea v-model="corridor.description" rows="3" />
      </label>
      <label class="dg-field">
        <span>DM notes</span>
        <textarea v-model="corridor.notes" rows="2" />
      </label>
    </template>

    <section class="dg-section">
      <div class="dg-row dg-row--between">
        <h3>⚔ Encounter</h3>
        <button
          v-if="area.encounter"
          type="button"
          class="dg-btn dg-btn--danger"
          @click="delete area.encounter"
        >
          Remove
        </button>
        <button
          v-else
          type="button"
          class="dg-btn"
          :disabled="!poolStore.ready"
          @click="addEncounter"
        >
          Add encounter
        </button>
      </div>
      <EncounterEditor
        v-if="area.encounter"
        v-model="area.encounter"
        :party="party"
        :name="`${dungeon.name}: ${heading}`"
        :creature-types="creatureTypes"
        :environments="theme.environments"
      />
    </section>

    <section class="dg-section">
      <div class="dg-row dg-row--between">
        <h3>⚠ Trap</h3>
        <button
          v-if="area.trap"
          type="button"
          class="dg-btn dg-btn--danger"
          @click="delete area.trap"
        >
          Remove
        </button>
        <button
          v-else
          type="button"
          class="dg-btn"
          @click="area.trap = generateTrap(party.level, trapSeverity())"
        >
          Add trap
        </button>
      </div>
      <TrapEditor v-if="area.trap" v-model="area.trap" :level="party.level" />
    </section>

    <section class="dg-section">
      <div class="dg-row dg-row--between">
        <h3>★ Treasure</h3>
        <button
          v-if="area.treasure"
          type="button"
          class="dg-btn dg-btn--danger"
          @click="delete area.treasure"
        >
          Remove
        </button>
        <button
          v-else
          type="button"
          class="dg-btn"
          :disabled="!poolStore.ready"
          @click="area.treasure = generateTreasure(party.level, 'cache', poolStore.items)"
        >
          Add treasure
        </button>
      </div>
      <TreasureEditor v-if="area.treasure" v-model="area.treasure" :level="party.level" />
    </section>

    <section v-if="room" class="dg-section">
      <h3>Map</h3>
      <p v-if="anchored" class="dg-muted">
        A locked corridor holds this room in place. Unlock it to move or resize.
      </p>
      <div class="dg-row">
        <button
          v-for="step in STEPS"
          :key="step.label"
          type="button"
          class="dg-btn"
          :aria-label="step.label"
          :disabled="anchored"
          @click="reshape(step)"
        >
          {{ step.icon }}
        </button>
        <button
          type="button"
          class="dg-btn"
          :disabled="anchored || !canTurn(room.shape)"
          @click="turnShape"
        >
          ⟳ Turn / redraw
        </button>
      </div>
      <p class="dg-muted">Size {{ room.width * 5 }} × {{ room.height * 5 }} ft</p>
    </section>

    <section class="dg-section">
      <h3>Connections</h3>
      <div v-if="corridor" class="dg-row">
        <button type="button" class="dg-btn" @click="emit('select', corridor.from)">
          Go to room {{ numberOf(corridor.from) }}
        </button>
        <button type="button" class="dg-btn" @click="emit('select', corridor.to)">
          Go to room {{ numberOf(corridor.to) }}
        </button>
      </div>
      <div v-if="room && unconnected.length" class="dg-row">
        <label class="dg-field">
          <span>New corridor to</span>
          <select v-model="connectTo">
            <option value="">Choose a room</option>
            <option v-for="item in unconnected" :key="item.id" :value="item.id">
              {{ item.number }}. {{ item.name }}
            </option>
          </select>
        </label>
        <button type="button" class="dg-btn" :disabled="!connectTo" @click="connect">
          Connect
        </button>
      </div>
      <div class="dg-row">
        <button
          v-if="room"
          type="button"
          class="dg-btn"
          :disabled="!poolStore.ready"
          @click="addConnected"
        >
          Add room here
        </button>
        <button
          type="button"
          class="dg-btn dg-btn--danger"
          :disabled="area.locked || anchored"
          @click="remove"
        >
          Delete {{ room ? 'room' : 'corridor' }}
        </button>
      </div>
    </section>

    <p v-if="message" class="dg-error" role="status">{{ message }}</p>
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue';
  import DoorCard from './DoorCard.vue';
  import EncounterEditor from './EncounterEditor.vue';
  import TrapEditor from './TrapEditor.vue';
  import TreasureEditor from './TreasureEditor.vue';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import { DOOR_INFO, roomDoors, sharingDoorway } from './doors';
  import {
    addRoom,
    connectRooms,
    creatureTypesFor,
    encounterDifficulty,
    isAnchored,
    removeCorridor,
    removeRoom,
    rollCorridorContent,
    rollEncounter,
    rollRoomContent,
    setRoomGeometry,
    trapSeverity,
    usedContent,
  } from './dungeonGenerator';
  import { DOOR_KINDS, generateCorridorDetails, generateRoomDetails } from './roomBuilder';
  import { ROOM_SHAPES, canTurn, shapeInfo } from './roomShapes';
  import { generateSpecial } from './specials';
  import { getTheme } from './themes';
  import { generateTrap } from './trapBuilder';
  import { generateTreasure } from './treasureBuilder';
  import './dungeonTools.css';
  import type { Dungeon, RoomRole, RoomShape } from '../../types';

  const STEPS = [
    { label: 'Move left', icon: '←', x: -1, y: 0, width: 0, height: 0 },
    { label: 'Move up', icon: '↑', x: 0, y: -1, width: 0, height: 0 },
    { label: 'Move down', icon: '↓', x: 0, y: 1, width: 0, height: 0 },
    { label: 'Move right', icon: '→', x: 1, y: 0, width: 0, height: 0 },
    { label: 'Narrower', icon: 'W−', x: 0, y: 0, width: -1, height: 0 },
    { label: 'Wider', icon: 'W+', x: 0, y: 0, width: 1, height: 0 },
    { label: 'Shorter', icon: 'H−', x: 0, y: 0, width: 0, height: -1 },
    { label: 'Taller', icon: 'H+', x: 0, y: 0, width: 0, height: 1 },
  ];

  const props = defineProps<{ areaId: string }>();
  const dungeon = defineModel<Dungeon>('dungeon', { required: true });
  const emit = defineEmits<{ select: [id: string | undefined] }>();

  const poolStore = useMonsterPoolStore();
  const connectTo = ref('');
  const message = ref('');

  const room = computed(() => dungeon.value.rooms.find(item => item.id === props.areaId));
  const corridor = computed(() => dungeon.value.corridors.find(item => item.id === props.areaId));
  const area = computed(() => (room.value ?? corridor.value)!);
  const theme = computed(() => getTheme(dungeon.value.theme));
  const party = computed(() => ({
    level: dungeon.value.options.partyLevel,
    size: dungeon.value.options.partySize,
  }));
  const creatureTypes = computed(() => creatureTypesFor(dungeon.value.options, theme.value));
  const context = () => ({ pool: poolStore.pool, items: poolStore.items });

  const numberOf = (id: string) => dungeon.value.rooms.find(item => item.id === id)?.number;
  const heading = computed(() =>
    room.value
      ? `Room ${room.value.number}`
      : `Corridor ${numberOf(corridor.value!.from)}–${numberOf(corridor.value!.to)}`
  );
  const anchored = computed(() => !!room.value && isAnchored(dungeon.value, room.value.id));

  const doors = computed(() => roomDoors(dungeon.value, props.areaId));
  const unconnected = computed(() =>
    dungeon.value.rooms.filter(
      item => item.id !== props.areaId && !doors.value.some(door => door.other.id === item.id)
    )
  );

  function reroll() {
    const target = area.value;
    delete target.encounter;
    delete target.trap;
    delete target.treasure;
    if (room.value) delete room.value.special;
    const { options } = dungeon.value;
    const used = usedContent(dungeon.value.rooms, dungeon.value.corridors);
    if (room.value) {
      const purposes = dungeon.value.rooms.map(item => item.purpose);
      Object.assign(
        target,
        generateRoomDetails(theme.value, room.value.role, Math.random, purposes),
        rollRoomContent(room.value.role, options, theme.value, context(), Math.random, used)
      );
    } else {
      Object.assign(
        target,
        generateCorridorDetails(theme.value),
        rollCorridorContent(options, theme.value, context(), Math.random, used)
      );
    }
  }

  function rollSpecial() {
    if (!room.value) return;
    const used = usedContent(dungeon.value.rooms);
    room.value.special = generateSpecial(Math.random, used.specials);
  }

  /** Changes the room's outline, if its corridors can be redrawn to match. */
  function applyShape(shape: RoomShape, variant: number) {
    const current = room.value!;
    const info = shapeInfo(shape);
    const changed = setRoomGeometry(dungeon.value, current.id, {
      x: current.x,
      y: current.y,
      width: Math.max(current.width, info.width),
      height: Math.max(current.height, info.height),
      shape,
      variant,
    });
    message.value = changed ? '' : 'There is no space for that shape here.';
  }

  function setShape(event: Event) {
    const select = event.target as HTMLSelectElement;
    applyShape(select.value as RoomShape, room.value!.variant ?? 0);
    select.value = room.value!.shape ?? 'rectangle';
  }

  const turnShape = () =>
    applyShape(room.value!.shape ?? 'rectangle', (room.value!.variant ?? 0) + 1);

  function addEncounter() {
    const { options } = dungeon.value;
    const role = room.value?.role ?? 'normal';
    // An empty encounter still lets the DM add creatures by hand.
    area.value.encounter = rollEncounter(
      options,
      theme.value,
      context(),
      role,
      Math.random,
      encounterDifficulty(options, role)
    ) ?? { monsters: [], tactics: '' };
  }

  function setRole(event: Event) {
    const role = (event.target as HTMLSelectElement).value as RoomRole;
    if (role !== 'normal') {
      dungeon.value.rooms.forEach(item => {
        if (item.role === role) item.role = 'normal';
      });
    }
    if (room.value) room.value.role = role;
  }

  function reshape(step: (typeof STEPS)[number]) {
    const current = room.value!;
    const moved = setRoomGeometry(dungeon.value, current.id, {
      x: current.x + step.x,
      y: current.y + step.y,
      width: current.width + step.width,
      height: current.height + step.height,
    });
    message.value = moved ? '' : 'There is no space for that.';
  }

  function connect() {
    connectRooms(dungeon.value, props.areaId, connectTo.value);
    connectTo.value = '';
  }

  function addConnected() {
    const added = addRoom(dungeon.value, context(), props.areaId);
    if (added) emit('select', added.id);
  }

  function remove() {
    const label = heading.value.toLowerCase();
    if (!window.confirm(`Delete ${label} and everything in it?`)) return;
    const removed = room.value
      ? removeRoom(dungeon.value, props.areaId)
      : removeCorridor(dungeon.value, props.areaId);
    if (removed) emit('select', undefined);
    else message.value = 'This cannot be deleted.';
  }

  onMounted(() => void poolStore.ensureLoaded());
</script>

<style scoped>
  .area {
    display: grid;
    gap: 0.75rem;
    min-width: 0;
  }

  select {
    text-transform: capitalize;
  }
</style>
