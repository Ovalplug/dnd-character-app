<template>
  <ToolPage
    title="Dungeon creator"
    subtitle="Generate a complete dungeon, then edit and lock the parts you like."
  >
    <details class="dg-panel" :open="settingsOpen" @toggle="onToggle">
      <summary class="settings-summary">Dungeon settings</summary>
      <form class="settings" @submit.prevent="generate">
        <div class="dg-fields">
          <label class="dg-field">
            <span>Dungeon type</span>
            <select v-model="options.theme">
              <option value="random">Random</option>
              <option v-for="theme in DUNGEON_THEMES" :key="theme.id" :value="theme.id">
                {{ theme.label }}
              </option>
            </select>
          </label>
          <label class="dg-field">
            <span>Size</span>
            <select v-model="options.length">
              <option v-for="(size, key) in LENGTHS" :key="key" :value="key">
                {{ key }} ({{ size.rooms }} rooms)
              </option>
              <option value="custom">custom</option>
            </select>
          </label>
          <label v-if="options.length === 'custom'" class="dg-field">
            <span>Number of rooms</span>
            <input
              v-model.number="options.roomCount"
              type="number"
              :min="ROOM_COUNT_LIMITS.min"
              :max="ROOM_COUNT_LIMITS.max"
              required
            />
          </label>
          <label class="dg-field">
            <span>Layout</span>
            <select v-model="options.layout">
              <option v-for="style in LAYOUT_STYLES" :key="style.id" :value="style.id">
                {{ style.label }}
              </option>
            </select>
          </label>
          <label class="dg-field">
            <span>Party level</span>
            <input v-model.number="options.partyLevel" type="number" min="1" max="20" required />
          </label>
          <label class="dg-field">
            <span>Characters</span>
            <input v-model.number="options.partySize" type="number" min="1" max="10" required />
          </label>
          <label class="dg-field">
            <span>Difficulty</span>
            <select v-model="options.difficulty">
              <option value="mixed">mixed</option>
              <option v-for="item in DIFFICULTIES" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>
          <label v-for="density in DENSITY_FIELDS" :key="density.key" class="dg-field">
            <span>{{ density.label }}</span>
            <select v-model="options[density.key]">
              <option v-for="item in DENSITIES" :key="item" :value="item">{{ item }}</option>
            </select>
          </label>
        </div>
        <CreatureTypePicker
          v-model="options.creatureTypes"
          hint="Pick none to use the creatures that suit the dungeon type."
        />
        <div class="dg-row">
          <button type="submit" class="dg-btn dg-btn--primary" :disabled="!poolStore.ready">
            {{ locked ? 'Regenerate unlocked areas' : 'Generate dungeon' }}
          </button>
          <button type="button" class="dg-btn" :disabled="!poolStore.ready" @click="surprise">
            🎲 Surprise me
          </button>
          <span v-if="!poolStore.ready && !poolStore.loadError" class="dg-muted">
            Loading monsters and items…
          </span>
        </div>
      </form>
    </details>

    <p v-if="poolStore.loadError" class="dg-error" role="alert">{{ poolStore.loadError }}</p>
    <p v-if="message" class="dg-muted" role="status">{{ message }}</p>

    <template v-if="dungeon">
      <div class="dg-panel">
        <label class="dg-field">
          <span>Dungeon name</span>
          <input v-model="dungeon.name" type="text" />
        </label>
        <div class="dg-row">
          <button type="button" class="dg-btn dg-btn--primary" :disabled="saving" @click="save">
            {{ recordId ? 'Save changes' : 'Save dungeon' }}
          </button>
          <template v-if="recordId">
            <button type="button" class="dg-btn dg-btn--primary" :disabled="saving" @click="play">
              ▶ Play
            </button>
            <button type="button" class="dg-btn" @click="exporting = true">Export PDF</button>
          </template>
          <CopyButton :text="() => dungeonToText(dungeon!)" />
          <button type="button" class="dg-btn" :disabled="!undoStack.length" @click="undo">
            Undo generate
          </button>
          <button type="button" class="dg-btn" @click="setAllLocks(true)">Lock all</button>
          <button type="button" class="dg-btn" @click="setAllLocks(false)">Unlock all</button>
          <span v-if="dirty" class="dg-muted">Unsaved changes</span>
        </div>
      </div>

      <div class="workspace" :class="{ 'workspace--player': playerView }">
        <section class="dg-panel workspace__map">
          <div class="dg-row dg-row--between">
            <div class="dg-row">
              <button
                type="button"
                class="dg-btn"
                aria-label="Zoom out"
                :disabled="zoom <= 0.25"
                @click="zoom -= 0.25"
              >
                −
              </button>
              <button
                type="button"
                class="dg-btn"
                aria-label="Zoom in"
                :disabled="zoom >= 3"
                @click="zoom += 0.25"
              >
                +
              </button>
              <button
                type="button"
                class="dg-btn"
                :class="{ 'dg-btn--active': playerView }"
                :aria-pressed="playerView"
                @click="playerView = !playerView"
              >
                Player view
              </button>
            </div>
            <button
              v-if="!playerView"
              type="button"
              class="dg-btn"
              :disabled="!poolStore.ready"
              @click="addLooseRoom"
            >
              Add room
            </button>
          </div>
          <DungeonMap
            :dungeon="dungeon"
            :selected-id="playerView ? undefined : selectedId"
            :player-view="playerView"
            :zoom="zoom"
            @select="select"
          />
          <p class="dg-muted">
            1 square = 5 ft
            <template v-if="!playerView">
              · ⚔ encounter · ⚠ trap · ★ treasure · S secret door
            </template>
          </p>
          <nav v-if="!playerView" class="dg-row" aria-label="Rooms and corridors">
            <button
              type="button"
              class="dg-btn"
              :class="{ 'dg-btn--active': !selectedId }"
              @click="select(undefined)"
            >
              Overview
            </button>
            <button
              v-for="room in dungeon.rooms"
              :key="room.id"
              type="button"
              class="dg-btn"
              :class="{ 'dg-btn--active': room.id === selectedId }"
              :title="room.name"
              @click="select(room.id)"
            >
              {{ room.number }}{{ room.locked ? ' 🔒' : '' }}
            </button>
          </nav>
        </section>

        <section v-if="!playerView" ref="detail" class="dg-panel workspace__detail">
          <AreaPanel
            v-if="selectedId"
            :key="`${generation}-${selectedId}`"
            v-model:dungeon="dungeon"
            :area-id="selectedId"
            @select="select"
          />
          <OverviewPanel v-else :key="generation" v-model:dungeon="dungeon" />
        </section>
      </div>
      <ExportPdfDialog v-if="exporting" :dungeon="dungeon" @close="exporting = false" />
    </template>
  </ToolPage>
</template>

<script setup lang="ts">
  import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
  import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router';
  import { v4 as uuidv4 } from 'uuid';
  import ToolPage from './ToolPage.vue';
  import AreaPanel from './AreaPanel.vue';
  import CopyButton from './CopyButton.vue';
  import CreatureTypePicker from './CreatureTypePicker.vue';
  import DungeonMap from './DungeonMap.vue';
  import ExportPdfDialog from './ExportPdfDialog.vue';
  import OverviewPanel from './OverviewPanel.vue';
  import { useCreatedContentStore } from '../../stores/createdContentStore';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import {
    DEFAULT_OPTIONS,
    LAYOUT_STYLES,
    LENGTHS,
    ROOM_COUNT_LIMITS,
    addRoom,
    generateDungeon,
    hasLocks,
    randomOptions,
  } from './dungeonGenerator';
  import { dungeonToText } from './dungeonText';
  import { DIFFICULTIES } from './encounterBuilder';
  import { DUNGEON_THEMES } from './themes';
  import type { ContentDensity, Dungeon, DungeonOptions } from '../../types';

  const DENSITIES: ContentDensity[] = ['none', 'low', 'normal', 'high'];
  const DENSITY_FIELDS = [
    { key: 'encounters', label: 'Encounters' },
    { key: 'traps', label: 'Traps' },
    { key: 'treasure', label: 'Treasure' },
    { key: 'specials', label: 'Puzzles & oddities' },
  ] as const;

  const route = useRoute();
  const router = useRouter();
  const contentStore = useCreatedContentStore();
  const poolStore = useMonsterPoolStore();

  const options = reactive<DungeonOptions>({ ...DEFAULT_OPTIONS, creatureTypes: [] });
  const dungeon = ref<Dungeon>();
  const recordId = ref(typeof route.params.id === 'string' ? route.params.id : '');
  const createdAt = ref(Date.now());
  const savedSnapshot = ref('');
  const undoStack = ref<string[]>([]);
  const generation = ref(0);
  const selectedId = ref<string>();
  const playerView = ref(false);
  const zoom = ref(1);
  const settingsOpen = ref(!recordId.value);
  const saving = ref(false);
  const exporting = ref(false);
  const message = ref('');
  const detail = ref<HTMLElement>();

  const dirty = computed(
    () => !!dungeon.value && JSON.stringify(dungeon.value) !== savedSnapshot.value
  );
  const locked = computed(() => !!dungeon.value && hasLocks(dungeon.value));
  const context = () => ({ pool: poolStore.pool, items: poolStore.items });

  const clampWhole = (value: number, max: number) =>
    Math.min(max, Math.max(1, Math.round(value) || 1));

  function generate() {
    options.partyLevel = clampWhole(options.partyLevel, 20);
    options.partySize = clampWhole(options.partySize, 10);
    options.roomCount = Math.max(
      ROOM_COUNT_LIMITS.min,
      clampWhole(options.roomCount ?? 12, ROOM_COUNT_LIMITS.max)
    );
    if (dungeon.value) {
      undoStack.value = [...undoStack.value.slice(-9), JSON.stringify(dungeon.value)];
    }
    dungeon.value = generateDungeon(options, context(), dungeon.value);
    if (!dungeon.value.rooms.some(room => room.id === selectedId.value)) {
      selectedId.value = undefined;
    }
    generation.value++;
    settingsOpen.value = false;
    message.value = '';
  }

  function surprise() {
    Object.assign(options, randomOptions());
    generate();
  }

  function undo() {
    const previous = undoStack.value[undoStack.value.length - 1];
    if (!previous) return;
    undoStack.value = undoStack.value.slice(0, -1);
    dungeon.value = JSON.parse(previous) as Dungeon;
    Object.assign(options, dungeon.value.options);
    selectedId.value = undefined;
    generation.value++;
  }

  function setAllLocks(value: boolean) {
    if (!dungeon.value) return;
    dungeon.value.overview.locked = value;
    dungeon.value.rooms.forEach(room => (room.locked = value));
    dungeon.value.corridors.forEach(corridor => (corridor.locked = value));
  }

  async function select(id: string | undefined) {
    if (playerView.value) return;
    selectedId.value = id;
    // On narrow screens the editor sits below the map.
    if (id && window.matchMedia('(max-width: 959px)').matches) {
      await nextTick();
      detail.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function addLooseRoom() {
    if (!dungeon.value) return;
    const room = addRoom(dungeon.value, context());
    if (room) void select(room.id);
  }

  function onToggle(event: Event) {
    settingsOpen.value = (event.target as HTMLDetailsElement).open;
  }

  async function save() {
    if (!dungeon.value) return;
    saving.value = true;
    message.value = '';
    const snapshot = JSON.stringify(dungeon.value);
    const data = JSON.parse(snapshot) as Dungeon;
    const id = recordId.value || uuidv4();
    try {
      // Editing a dungeon must not wipe the progress of a run in play.
      const existing = await contentStore.getById(id);
      await contentStore.save({
        id,
        type: 'dungeon',
        name: data.name.trim() || 'Unnamed dungeon',
        createdAt: createdAt.value,
        updatedAt: Date.now(),
        data,
        play: existing?.type === 'dungeon' ? existing.play : undefined,
      });
      savedSnapshot.value = snapshot;
      recordId.value = id;
      await router.replace(`/create/dungeon/${id}`);
      message.value = 'Dungeon saved to your homebrew library.';
    } catch (error) {
      console.error('Failed to save dungeon', error);
      message.value = 'Could not save this dungeon. Try again.';
    } finally {
      saving.value = false;
    }
  }

  async function play() {
    if (dirty.value) await save();
    // A failed save leaves the changes in place, with its message on screen.
    if (!dirty.value) await router.push(`/create/dungeon/${recordId.value}/play`);
  }

  async function loadSaved(id: string) {
    try {
      const saved = await contentStore.getById(id);
      if (!saved || saved.type !== 'dungeon') {
        message.value = 'Saved dungeon not found.';
        recordId.value = '';
        settingsOpen.value = true;
        return;
      }
      createdAt.value = saved.createdAt;
      dungeon.value = saved.data;
      savedSnapshot.value = JSON.stringify(saved.data);
      Object.assign(options, saved.data.options);
    } catch (error) {
      console.error('Failed to load saved dungeon', error);
      message.value = 'Could not load this dungeon. Try again.';
    }
  }

  function warnBeforeUnload(event: BeforeUnloadEvent) {
    if (dirty.value) event.preventDefault();
  }

  onBeforeRouteLeave(
    () => !dirty.value || window.confirm('Leave without saving your dungeon changes?')
  );

  onMounted(() => {
    window.addEventListener('beforeunload', warnBeforeUnload);
    void poolStore.ensureLoaded();
    if (recordId.value) void loadSaved(recordId.value);
  });
  onBeforeUnmount(() => window.removeEventListener('beforeunload', warnBeforeUnload));
</script>

<style scoped>
  .settings-summary {
    min-height: 44px;
    padding: 0.6rem 0;
    color: var(--color-primary);
    font-weight: 700;
    cursor: pointer;
  }

  .settings {
    display: grid;
    gap: 0.75rem;
  }

  .settings select {
    text-transform: capitalize;
  }

  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    gap: 1rem;
  }

  .workspace__detail {
    scroll-margin-top: 0.5rem;
  }

  @media (min-width: 960px) {
    .workspace:not(.workspace--player) {
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
    }

    .workspace__map {
      position: sticky;
      top: 0.5rem;
    }
  }
</style>
