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
            'map__room--unexplored': play && !play.visited.includes(room.id),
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
        <path class="map__floor" :d="shapes.get(room.id)!.floor" />
        <path class="map__walls" :d="shapes.get(room.id)!.walls" />
        <circle
          v-for="[x, y] in shapes.get(room.id)!.pillars"
          :key="`${x},${y}`"
          class="map__pillar"
          :cx="x * CELL"
          :cy="y * CELL"
          :r="CELL * 0.28"
        />
        <text
          class="map__number"
          :x="shapes.get(room.id)!.label.x"
          :y="shapes.get(room.id)!.label.y"
        >
          {{ room.number }}
        </text>
        <text
          v-if="!playerView && markers(room)"
          class="map__markers"
          :x="shapes.get(room.id)!.label.x"
          :y="shapes.get(room.id)!.label.y + CELL"
        >
          {{ markers(room) }}
        </text>
      </g>

      <rect
        v-for="door in doors"
        :key="door.key"
        class="map__door"
        :class="[`map__door--${door.kind}`, { 'map__door--opened': door.opened }]"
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
        <g v-for="label in doorLabels" :key="label.key" class="map__label">
          <circle :cx="label.x" :cy="label.y" :r="CELL * 0.6" />
          <text :x="label.x" :y="label.y">{{ label.text }}</text>
        </g>
      </template>

      <g v-if="party" class="map__party" role="img" aria-label="The party is here">
        <circle :cx="party.x" :cy="party.y" :r="CELL * 0.65" />
        <text :x="party.x" :y="party.y">P</text>
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
  import { computed } from 'vue';
  import { doorWall, roomDoors } from './doors';
  import type { Cell } from './dungeonLayout';
  import { labelPoint, pillarPoints, roomPaths } from './roomShapes';
  import type { AreaContent, Dungeon, DungeonCorridor, DungeonRoom } from '../../types';

  const CELL = 16;

  const props = defineProps<{
    dungeon: Dungeon;
    selectedId?: string;
    playerView: boolean;
    zoom: number;
    /** Shows where the party is and what they have explored. */
    play?: { roomId: string; visited: string[]; opened: string[] };
  }>();
  const emit = defineEmits<{ select: [id: string] }>();

  // Players should not learn about secret passages from the map.
  const corridors = computed(() =>
    props.playerView
      ? props.dungeon.corridors.filter(corridor => corridor.door !== 'secret')
      : props.dungeon.corridors
  );

  const shapes = computed(
    () =>
      new Map(
        props.dungeon.rooms.map(room => {
          const label = labelPoint(room);
          return [
            room.id,
            {
              ...roomPaths(room, CELL),
              pillars: pillarPoints(room),
              label: { x: label.x * CELL, y: label.y * CELL },
            },
          ];
        })
      )
  );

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
    const wall = doorWall([x, y], room);
    if (wall === 'east' || wall === 'west') {
      const edge = wall === 'east' ? x : x + 1;
      return { x: edge * CELL - thin / 2, y: y * CELL + 2, width: thin, height: CELL - 4 };
    }
    const edge = wall === 'south' ? y : y + 1;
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
            opened: !!props.play?.opened.includes(corridor.id),
            rect: doorRect(cell, room),
          },
        ];
      });
    })
  );

  // Letter the doors of the selected room to match the list beside the map.
  const doorLabels = computed(() => {
    const labels = new Map<string, { key: string; text: string; x: number; y: number }>();
    for (const { cell, letter } of roomDoors(props.dungeon, props.selectedId ?? '')) {
      if (!cell) continue;
      const key = String(cell);
      const existing = labels.get(key);
      if (existing) existing.text += letter;
      else {
        const [x, y] = cell;
        labels.set(key, { key, text: letter, x: (x + 0.5) * CELL, y: (y + 0.5) * CELL });
      }
    }
    return [...labels.values()];
  });

  const party = computed(() => {
    const shape = props.play && shapes.value.get(props.play.roomId);
    return shape && { x: shape.label.x, y: shape.label.y - CELL };
  });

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

  .map__room .map__floor {
    fill: color-mix(in srgb, var(--color-primary) 24%, var(--color-surface));
  }

  .map__walls {
    fill: none;
    stroke: var(--color-primary);
    stroke-width: 2;
    stroke-linecap: square;
  }

  .map__pillar {
    fill: var(--color-muted);
  }

  .map__room--entrance .map__walls {
    stroke: var(--color-accent);
    stroke-width: 3;
  }

  .map__room--boss .map__walls {
    stroke: var(--color-danger);
    stroke-width: 3;
  }

  .map__area--locked .map__walls,
  .map__area--locked rect {
    stroke: var(--color-accent);
    stroke-dasharray: 5 3;
  }

  .map__area--selected rect,
  .map__area--selected .map__floor,
  .map__room:focus-visible .map__floor,
  .map__corridor:focus-visible rect {
    fill: color-mix(in srgb, var(--color-accent) 55%, var(--color-surface));
  }

  .map__door {
    fill: var(--color-accent);
    pointer-events: none;
  }

  .map__door--locked,
  .map__door--stuck,
  .map__door--barred,
  .map__door--portcullis {
    fill: var(--color-danger);
  }

  .map__door--arcane {
    fill: var(--color-primary);
  }

  .map__door--secret,
  .map__door--curtain {
    fill: var(--color-muted);
  }

  .map__door--opened {
    fill: var(--color-bg);
    stroke: var(--color-accent);
    stroke-width: 1;
  }

  .map__label,
  .map__party {
    pointer-events: none;
  }

  .map__label circle {
    fill: var(--color-surface);
    stroke: var(--color-accent);
    stroke-width: 2;
  }

  .map__party circle {
    fill: var(--color-accent);
    stroke: var(--color-text);
    stroke-width: 2;
  }

  .map__label text,
  .map__party text {
    fill: var(--color-text);
    font-size: 11px;
    font-weight: 700;
    text-anchor: middle;
    dominant-baseline: central;
  }

  .map__party text {
    fill: var(--color-bg);
  }

  .map__room--unexplored {
    opacity: 0.5;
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
