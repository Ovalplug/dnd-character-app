<template>
  <ToolPage title="Room generator" subtitle="Describe a room. Lock what you like and roll again.">
    <form class="dg-panel" @submit.prevent="generate">
      <label class="dg-field">
        <span>Theme</span>
        <select v-model="themeId">
          <option value="random">Random</option>
          <option v-for="theme in DUNGEON_THEMES" :key="theme.id" :value="theme.id">
            {{ theme.label }}
          </option>
        </select>
      </label>
      <button type="submit" class="dg-btn dg-btn--primary">Generate room</button>
    </form>

    <section v-if="room && outline" class="dg-panel">
      <svg
        class="room-preview"
        :viewBox="`-4 -4 ${outline.width * 16 + 8} ${outline.height * 16 + 8}`"
        role="img"
        :aria-label="`${shapeName} room, ${outline.width * 5} by ${outline.height * 5} feet`"
      >
        <path class="room-preview__floor" :d="outline.floor" />
        <path class="room-preview__walls" :d="outline.walls" />
        <circle
          v-for="[x, y] in outline.pillars"
          :key="`${x},${y}`"
          class="room-preview__pillar"
          :cx="x * 16"
          :cy="y * 16"
          r="4.5"
        />
      </svg>
      <div class="room-field">
        <p class="dg-muted">
          {{ shapeName }} · {{ outline.width * 5 }} × {{ outline.height * 5 }} ft
        </p>
        <label class="dg-check">
          <input v-model="shapeLocked" type="checkbox" aria-label="Lock shape" />
          Lock
        </label>
      </div>
      <div v-for="field in FIELDS" :key="field.key" class="room-field">
        <label class="dg-field">
          <span>{{ field.label }}</span>
          <textarea v-if="field.rows" v-model="room[field.key]" :rows="field.rows" />
          <input v-else v-model="room[field.key]" type="text" />
        </label>
        <label class="dg-check">
          <input v-model="locked[field.key]" type="checkbox" :aria-label="`Lock ${field.label}`" />
          Lock
        </label>
      </div>
      <CopyButton :text="roomText" />
    </section>
  </ToolPage>
</template>

<script setup lang="ts">
  import { computed, reactive, ref } from 'vue';
  import ToolPage from './ToolPage.vue';
  import CopyButton from './CopyButton.vue';
  import { pick } from './random';
  import { generateRoomDetails, type RoomDetails } from './roomBuilder';
  import { pillarPoints, rollRoomShape, roomPaths, shapeInfo } from './roomShapes';
  import { generateSpecial } from './specials';
  import { DUNGEON_THEMES, getTheme } from './themes';

  type RoomText = RoomDetails & { special: string };

  const FIELDS: { key: keyof RoomText; label: string; rows?: number }[] = [
    { key: 'name', label: 'Name' },
    { key: 'purpose', label: 'Purpose' },
    { key: 'description', label: 'Description', rows: 4 },
    { key: 'features', label: 'Features', rows: 4 },
    { key: 'special', label: 'Puzzle or oddity', rows: 3 },
  ];

  const themeId = ref('random');
  const room = ref<RoomText>();
  const shape = ref<ReturnType<typeof rollRoomShape>>();
  const shapeLocked = ref(false);
  const locked = reactive<Partial<Record<keyof RoomText, boolean>>>({});

  const shapeName = computed(() => shapeInfo(shape.value?.shape).label);
  const outline = computed(() => {
    if (!shape.value) return undefined;
    const placed = { ...shape.value, x: 0, y: 0 };
    return {
      ...roomPaths(placed, 16),
      pillars: pillarPoints(placed),
      width: placed.width,
      height: placed.height,
    };
  });

  function generate() {
    const theme =
      themeId.value === 'random' ? pick(DUNGEON_THEMES, Math.random) : getTheme(themeId.value);
    const next: RoomText = { ...generateRoomDetails(theme), special: generateSpecial() };
    for (const { key } of FIELDS) {
      if (locked[key] && room.value) next[key] = room.value[key];
    }
    room.value = next;
    if (!shapeLocked.value || !shape.value) shape.value = rollRoomShape(theme.shapes);
  }

  const roomText = () =>
    [
      outline.value &&
        `${shapeName.value}, ${outline.value.width * 5} × ${outline.value.height * 5} ft`,
      ...FIELDS.map(({ key, label }) => `${label}: ${room.value?.[key] ?? ''}`),
    ]
      .filter(Boolean)
      .join('\n');
</script>

<style scoped>
  .room-preview {
    justify-self: center;
    width: 100%;
    max-width: 14rem;
    max-height: 14rem;
  }

  .room-preview__floor {
    fill: color-mix(in srgb, var(--color-primary) 24%, var(--color-surface));
  }

  .room-preview__walls {
    fill: none;
    stroke: var(--color-primary);
    stroke-width: 2;
    stroke-linecap: square;
  }

  .room-preview__pillar {
    fill: var(--color-muted);
  }

  .room-field {
    display: flex;
    align-items: end;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .room-field .dg-field {
    flex: 1;
  }
</style>
