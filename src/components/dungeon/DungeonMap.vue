<template>
  <div class="map">
    <svg
      :viewBox="`0 0 ${dungeon.width * CELL} ${dungeon.height * CELL}`"
      :style="{ width: `${zoom * 100}%`, minWidth: `${dungeon.width * 11 * zoom}px` }"
      role="group"
      :aria-label="`Map of ${dungeon.name}`"
    >
      <defs>
        <pattern id="dungeon-grid" :width="CELL" :height="CELL" patternUnits="userSpaceOnUse">
          <path :d="`M ${CELL} 0 H 0 V ${CELL}`" class="map__gridline" />
        </pattern>
      </defs>
      <rect class="map__rock" width="100%" height="100%" />
      <rect fill="url(#dungeon-grid)" width="100%" height="100%" />

      <g
        v-for="corridor in corridors"
        :key="corridor.id"
        class="map__corridor"
        :class="{
          'map__area--selected': corridor.id === selectedId,
          'map__area--locked': !playerView && corridor.locked,
        }"
        role="button"
        tabindex="0"
        :aria-label="corridorLabel(corridor)"
        :data-area="corridor.id"
        @click="emit('select', corridor.id)"
        @keydown.enter.prevent="emit('select', corridor.id)"
        @keydown.space.prevent="emit('select', corridor.id)"
      >
        <rect
          v-for="[x, y] in corridor.cells"
          :key="`${x},${y}`"
          :x="x * CELL"
          :y="y * CELL"
          :width="CELL"
          :height="CELL"
        />
      </g>

      <g
        v-for="room in dungeon.rooms"
        :key="room.id"
        class="map__room"
        :class="[
          playerView ? '' : `map__room--${room.role}`,
          {
            'map__area--selected': room.id === selectedId,
            'map__area--locked': !playerView && room.locked,
          },
        ]"
        role="button"
        tabindex="0"
        :aria-label="`Room ${room.number}: ${playerView ? '' : room.name}`"
        :data-area="room.id"
        @click="emit('select', room.id)"
        @keydown.enter.prevent="emit('select', room.id)"
        @keydown.space.prevent="emit('select', room.id)"
      >
        <rect
          :x="room.x * CELL"
          :y="room.y * CELL"
          :width="room.width * CELL"
          :height="room.height * CELL"
        />
        <text class="map__number" :x="centre(room).x" :y="centre(room).y">
          {{ room.number }}
        </text>
        <text
          v-if="!playerView && markers(room)"
          class="map__markers"
          :x="centre(room).x"
          :y="centre(room).y + CELL"
        >
          {{ markers(room) }}
        </text>
      </g>

      <rect
        v-for="door in doors"
        :key="door.key"
        class="map__door"
        :class="`map__door--${door.kind}`"
        v-bind="door.rect"
      />

      <template v-if="!playerView">
        <text
          v-for="marker in corridorMarkers"
          :key="marker.id"
          class="map__markers"
          :x="marker.x"
          :y="marker.y"
          @click="emit('select', marker.id)"
        >
          {{ marker.text }}
        </text>
      </template>
    </svg>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { containsCell, type Cell } from './dungeonLayout';
  import type { AreaContent, Dungeon, DungeonCorridor, DungeonRoom } from '../../types';

  const CELL = 16;

  const props = defineProps<{
    dungeon: Dungeon;
    selectedId?: string;
    playerView: boolean;
    zoom: number;
  }>();
  const emit = defineEmits<{ select: [id: string] }>();

  // Players should not learn about secret passages from the map.
  const corridors = computed(() =>
    props.playerView
      ? props.dungeon.corridors.filter(corridor => corridor.door !== 'secret')
      : props.dungeon.corridors
  );

  const centre = (room: DungeonRoom) => ({
    x: (room.x + room.width / 2) * CELL,
    y: (room.y + room.height / 2) * CELL,
  });

  function markers(area: AreaContent & { locked: boolean }): string {
    return [
      area.encounter ? '⚔' : '',
      area.trap ? '⚠' : '',
      area.treasure ? '★' : '',
      area.locked ? '🔒' : '',
    ]
      .filter(Boolean)
      .join(' ');
  }

  const roomNumber = (id: string) => props.dungeon.rooms.find(room => room.id === id)?.number;

  const corridorLabel = (corridor: DungeonCorridor) =>
    `Corridor from room ${roomNumber(corridor.from)} to room ${roomNumber(corridor.to)}`;

  function doorRect([x, y]: Cell, room: DungeonRoom) {
    const thin = 4;
    if (containsCell(room, x - 1, y) || containsCell(room, x + 1, y)) {
      const edge = containsCell(room, x - 1, y) ? x : x + 1;
      return { x: edge * CELL - thin / 2, y: y * CELL + 2, width: thin, height: CELL - 4 };
    }
    const edge = containsCell(room, x, y - 1) ? y : y + 1;
    return { x: x * CELL + 2, y: edge * CELL - thin / 2, width: CELL - 4, height: thin };
  }

  const doors = computed(() =>
    corridors.value.flatMap(corridor => {
      if (corridor.door === 'open') return [];
      return [
        { roomId: corridor.from, cell: corridor.cells[0] },
        { roomId: corridor.to, cell: corridor.cells[corridor.cells.length - 1] },
      ].flatMap(({ roomId, cell }) => {
        const room = props.dungeon.rooms.find(item => item.id === roomId);
        if (!room || !cell) return [];
        return [
          {
            key: `${corridor.id}-${roomId}`,
            // Players see a locked or stuck door as an ordinary one.
            kind: props.playerView ? 'wooden' : corridor.door,
            rect: doorRect(cell, room),
          },
        ];
      });
    })
  );

  const corridorMarkers = computed(() =>
    props.dungeon.corridors.flatMap(corridor => {
      const cell = corridor.cells[Math.floor(corridor.cells.length / 2)];
      const text = [markers(corridor), corridor.door === 'secret' ? 'S' : '']
        .filter(Boolean)
        .join(' ');
      if (!cell || !text) return [];
      return [{ id: corridor.id, text, x: (cell[0] + 0.5) * CELL, y: (cell[1] + 0.5) * CELL }];
    })
  );
</script>

<style scoped>
  .map {
    max-height: 70vh;
    overflow: auto;
    border: 1px solid color-mix(in srgb, var(--color-primary) 30%, transparent);
    border-radius: 8px;
  }

  .map svg {
    display: block;
    height: auto;
  }

  .map__rock {
    fill: var(--color-bg);
  }

  .map__gridline {
    fill: none;
    stroke: color-mix(in srgb, var(--color-muted) 18%, transparent);
  }

  .map__room,
  .map__corridor {
    cursor: pointer;
    outline: none;
  }

  .map__corridor rect {
    fill: color-mix(in srgb, var(--color-muted) 45%, var(--color-surface));
  }

  .map__room rect {
    fill: color-mix(in srgb, var(--color-primary) 24%, var(--color-surface));
    stroke: var(--color-primary);
    stroke-width: 2;
  }

  .map__room--entrance rect {
    stroke: var(--color-accent);
    stroke-width: 3;
  }

  .map__room--boss rect {
    stroke: var(--color-danger);
    stroke-width: 3;
  }

  .map__area--locked rect {
    stroke: var(--color-accent);
    stroke-dasharray: 5 3;
  }

  .map__area--selected rect,
  .map__room:focus-visible rect,
  .map__corridor:focus-visible rect {
    fill: color-mix(in srgb, var(--color-accent) 55%, var(--color-surface));
  }

  .map__door {
    fill: var(--color-accent);
    pointer-events: none;
  }

  .map__door--locked,
  .map__door--stuck,
  .map__door--portcullis {
    fill: var(--color-danger);
  }

  .map__door--secret {
    fill: var(--color-muted);
  }

  .map__number,
  .map__markers {
    fill: var(--color-text);
    text-anchor: middle;
    dominant-baseline: central;
    user-select: none;
  }

  .map__number {
    font-size: 16px;
    font-weight: 700;
  }

  .map__markers {
    font-size: 11px;
    cursor: pointer;
  }
</style>
