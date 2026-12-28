<template>
  <article class="door" :class="{ 'door--blocked': info.action }">
    <div class="dg-row">
      <span class="door__letter" aria-hidden="true">{{ door.letter }}</span>
      <div class="door__title">
        <strong>
          <span class="door__kind">{{ door.corridor.door }}</span>
          {{ door.corridor.door === 'open' ? 'way' : 'door' }}
        </strong>
        <span class="dg-muted">
          <template v-if="door.wall">{{ door.wall }} wall · </template>to room
          {{ door.other.number }}: {{ door.other.name }}
        </span>
      </div>
      <span v-if="status" class="dg-badge">{{ status }}</span>
    </div>
    <p class="door__text">{{ info.summary }}</p>
    <p v-if="sharing" class="dg-muted">Same doorway as {{ sharing }}.</p>
    <p v-if="door.corridor.description" class="dg-muted">Beyond: {{ door.corridor.description }}</p>
    <p v-if="door.corridor.notes" class="dg-muted">Notes: {{ door.corridor.notes }}</p>
    <p v-if="door.corridor.trap && !trapGone" class="door__hazard">
      ⚠ Trap in this corridor: {{ door.corridor.trap.name }}
    </p>
    <p v-if="door.corridor.encounter && !encounterGone" class="door__hazard">
      ⚔ Encounter in this corridor: {{ encounterSummary(door.corridor.encounter) }}
    </p>
    <div class="dg-row">
      <slot />
    </div>
  </article>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { encounterSummary } from './dungeonText';
  import { DOOR_INFO, type RoomDoor } from './doors';
  import './dungeonTools.css';

  const props = defineProps<{
    door: RoomDoor;
    /** Letters of other doors drawn on the same square. */
    sharing?: string;
    status?: string;
    trapGone?: boolean;
    encounterGone?: boolean;
  }>();

  const info = computed(() => DOOR_INFO[props.door.corridor.door]);
</script>

<style scoped>
  .door {
    display: grid;
    gap: 0.4rem;
    min-width: 0;
    padding: 0.6rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 30%, transparent);
    border-left: 5px solid var(--color-accent);
    border-radius: 8px;
    background: var(--color-bg);
  }

  .door--blocked {
    border-left-color: var(--color-danger);
  }

  .door__letter {
    display: inline-grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    flex: none;
    border: 2px solid var(--color-accent);
    border-radius: 50%;
    font-weight: 700;
  }

  .door__title {
    display: grid;
    flex: 1;
    min-width: 0;
  }

  .door__kind {
    text-transform: capitalize;
  }

  .door__text,
  .door__hazard {
    margin: 0;
    font-size: 0.9rem;
  }

  .door__hazard {
    color: var(--color-danger);
    font-weight: 700;
  }
</style>
