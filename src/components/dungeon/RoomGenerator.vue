<template>
  <ToolPage title="Room generator" subtitle="Describe a room. Lock what you like and roll again.">
    <form class="dg-panel" @submit.prevent="generate">
      <label class="dg-field">
        <span>Theme</span>
        <select v-model="themeId">
          <option v-for="theme in DUNGEON_THEMES" :key="theme.id" :value="theme.id">
            {{ theme.label }}
          </option>
        </select>
      </label>
      <button type="submit" class="dg-btn dg-btn--primary">Generate room</button>
    </form>

    <section v-if="room" class="dg-panel">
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
  import { reactive, ref } from 'vue';
  import ToolPage from './ToolPage.vue';
  import CopyButton from './CopyButton.vue';
  import { generateRoomDetails, type RoomDetails } from './roomBuilder';
  import { DUNGEON_THEMES, getTheme } from './themes';

  const FIELDS: { key: keyof RoomDetails; label: string; rows?: number }[] = [
    { key: 'name', label: 'Name' },
    { key: 'purpose', label: 'Purpose' },
    { key: 'description', label: 'Description', rows: 4 },
    { key: 'features', label: 'Features', rows: 4 },
  ];

  const themeId = ref(DUNGEON_THEMES[0]!.id);
  const room = ref<RoomDetails>();
  const locked = reactive<Partial<Record<keyof RoomDetails, boolean>>>({});

  function generate() {
    const next = generateRoomDetails(getTheme(themeId.value));
    for (const { key } of FIELDS) {
      if (locked[key] && room.value) next[key] = room.value[key];
    }
    room.value = next;
  }

  const roomText = () =>
    room.value ? FIELDS.map(({ key, label }) => `${label}: ${room.value![key]}`).join('\n') : '';
</script>

<style scoped>
  .room-field {
    display: flex;
    align-items: end;
    gap: 0.5rem;
  }

  .room-field .dg-field {
    flex: 1;
  }
</style>
