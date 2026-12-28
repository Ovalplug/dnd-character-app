import { containsCell } from './roomShapes';
import type { Cell } from './dungeonLayout';
import type { DoorKind, Dungeon, DungeonCorridor, DungeonRoom } from '../../types';

export type Wall = 'north' | 'east' | 'south' | 'west';

export type RoomDoor = {
  corridor: DungeonCorridor;
  /** The room at the far end. */
  other: DungeonRoom;
  /** The corridor cell just outside the door. */
  cell?: Cell;
  wall?: Wall;
  /** Matches the label drawn on the map. */
  letter: string;
};

/** Suggested rules for each door. `action` names what gets the party past one that stops them. */
export const DOOR_INFO: Record<DoorKind, { summary: string; action?: string }> = {
  // Basic doors
  open: {
    summary: 'Open passage with no door.',
  },
  curtain: {
    summary: 'Heavy curtain. Blocks sight but not sound.',
  },
  wooden: {
    summary: 'Unlocked wooden door. To break: DC 15 Strength, AC 15, 18 HP.',
  },
  iron: {
    summary: 'Unlocked iron door, heavy and loud. To break: DC 22 Strength, AC 19, 30 HP.',
  },
  stone: {
    summary: 'Stone slab. DC 15 Strength to shove open, AC 17, 40 HP.',
  },
  portcullis: {
    summary: 'Seen and shot through. Find the lever, or DC 20 Strength to lift. AC 19, 27 HP.',
    action: 'Raise',
  },
  barred: {
    summary: 'Barred from one side. From the other, DC 20 Strength to force.',
    action: 'Unbar',
  },
  locked: {
    summary: 'Locked. DC 15 Dexterity (Thieves’ Tools) to pick, DC 18 Strength to force.',
    action: 'Unlock',
  },
  stuck: {
    summary: 'Unlocked but jammed. DC 15 Strength (Athletics) to force, and it is noisy.',
    action: 'Force',
  },
  arcane: {
    summary: 'Magically sealed. DC 15 Intelligence (Arcana) for the key, or Knock / Dispel Magic.',
    action: 'Unseal',
  },
  secret: {
    summary: 'Hidden. DC 15 Wisdom (Perception) or Intelligence (Investigation) to find.',
    action: 'Reveal',
  },
  // Additional physical doors
  reinforced: {
    summary: 'Reinforced wooden door with iron bands. DC 20 Strength to break, AC 17, 27 HP.',
    action: 'Break',
  },
  rusted_iron: {
    summary: 'Heavily rusted iron door. DC 18 Strength to force open. Makes considerable noise.',
    action: 'Force',
  },
  double: {
    summary: 'Large double doors. Unlocked, but heavy. DC 15 Strength to open quietly.',
    action: 'Open',
  },
  hatch: {
    summary: 'Floor or ceiling hatch. May be concealed beneath debris or furniture.',
    action: 'Open',
  },
  trapdoor: {
    summary: 'Concealed floor entrance. DC 15 Perception or Investigation to find.',
    action: 'Reveal',
  },
  sliding: {
    summary: 'Heavy sliding door running along a track. DC 15 Strength to move if jammed.',
    action: 'Slide',
  },
  heavy_wooden: {
    summary: 'Thick oak door, often reinforced. DC 18 Strength to break, AC 16, 25 HP.',
    action: 'Break',
  },
  grate: {
    summary:
      'Metal grate allowing visibility and airflow. DC 15 Strength to bend or force. AC 18, 20 HP.',
    action: 'Force',
  },

  // Mechanically interesting doors
  pressure_sealed: {
    summary:
      'Sealed by pressure or a mechanical locking system. Requires finding and operating the release mechanism.',
    action: 'Release',
  },
  timed_lock: {
    summary: 'Lock disengages periodically. Requires timing the mechanism or finding its controls.',
    action: 'Disable',
  },
  trapped: {
    summary: 'Door contains a concealed trap triggered when opened. DC 15 Perception to detect.',
    action: 'Disarm',
  },
  alarm: {
    summary: 'Opening the door triggers a loud alarm unless disabled first.',
    action: 'Disable',
  },
  one_way: {
    summary: 'Opens only from one side. The opposite side has no visible handle or mechanism.',
    action: 'Bypass',
  },
  illusion: {
    summary:
      'Appears to be a solid wall or ordinary doorway. DC 15 Investigation to recognise the illusion.',
    action: 'Disbelieve',
  },
  living: {
    summary:
      'A living wooden or organic door that reacts to touch. May require persuasion, magic or feeding.',
    action: 'Appease',
  },
  runic: {
    summary: 'Inscribed with magical runes. Opening it requires solving its magical condition.',
    action: 'Solve',
  },

  // Magical doors
  elemental: {
    summary:
      'Sealed by an elemental barrier. Requires an appropriate elemental interaction or dispelling magic.',
    action: 'Dispel',
  },
  warded: {
    summary: 'Protected by an arcane ward. DC 17 Intelligence (Arcana) to disable.',
    action: 'Disable',
  },
  illusionary: {
    summary: 'Magical doorway concealing the true passage or its appearance.',
    action: 'Reveal',
  },
  teleporting: {
    summary:
      'Passing through transports creatures to another location. Destination may be unknown.',
    action: 'Traverse',
  },
  cursed: {
    summary: 'Opening the door places a curse on whoever touches it.',
    action: 'Unseal',
  },
  sentient: {
    summary: 'An intelligent door that speaks and demands something before opening.',
    action: 'Negotiate',
  },
};

/** Which wall of the room a neighbouring corridor cell is on. */
export function doorWall([x, y]: Cell, room: DungeonRoom): Wall {
  if (containsCell(room, x - 1, y)) return 'east';
  if (containsCell(room, x + 1, y)) return 'west';
  return containsCell(room, x, y - 1) ? 'south' : 'north';
}

const CLOCKWISE: Wall[] = ['north', 'east', 'south', 'west'];

function around(door: Omit<RoomDoor, 'letter'>): number {
  if (!door.cell || !door.wall) return Number.MAX_SAFE_INTEGER;
  const [x, y] = door.cell;
  const along = { north: x, east: y, south: -x, west: -y }[door.wall];
  return CLOCKWISE.indexOf(door.wall) * 10000 + along;
}

/** Letters of the other doors that open from the same square. */
export function sharingDoorway(doors: RoomDoor[], door: RoomDoor): string {
  return doors
    .filter(other => other !== door && String(other.cell) === String(door.cell))
    .map(other => other.letter)
    .join(', ');
}

/** Every way out of a room, lettered clockwise from the north wall. */
export function roomDoors(dungeon: Dungeon, roomId: string): RoomDoor[] {
  const rooms = new Map(dungeon.rooms.map(room => [room.id, room]));
  const room = rooms.get(roomId);
  if (!room) return [];
  return dungeon.corridors
    .flatMap(corridor => {
      const outward = corridor.from === roomId;
      if (!outward && corridor.to !== roomId) return [];
      const other = rooms.get(outward ? corridor.to : corridor.from);
      if (!other) return [];
      const cell = corridor.cells[outward ? 0 : corridor.cells.length - 1];
      return [{ corridor, other, cell, wall: cell && doorWall(cell, room) }];
    })
    .sort((a, b) => around(a) - around(b))
    .map((door, index) => ({ ...door, letter: String.fromCharCode(65 + index) }));
}
