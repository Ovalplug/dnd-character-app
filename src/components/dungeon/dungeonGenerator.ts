import { v4 as uuidv4 } from 'uuid';
import {
  DIFFICULTIES,
  generateEncounter,
  type EncounterStyle,
  type MonsterCandidate,
} from './encounterBuilder';
import {
  cellKey,
  cellSet,
  containsCell,
  findSpot,
  fitsRoom,
  planLinks,
  roomDistances,
  routeCorridor,
  type Link,
  type Rect,
} from './dungeonLayout';
import { chance, pick, rollInt, type Rng } from './random';
import { generateCorridorDetails, generateDungeonName, generateRoomDetails } from './roomBuilder';
import { DUNGEON_THEMES, getTheme, type DungeonTheme } from './themes';
import { generateTrap } from './trapBuilder';
import { generateTreasure } from './treasureBuilder';
import type {
  AreaContent,
  ContentDensity,
  Dungeon,
  DungeonCorridor,
  DungeonLength,
  DungeonOptions,
  DungeonOverview,
  DungeonRoom,
  EncounterDifficulty,
  Item,
  PlannedEncounter,
  RoomRole,
  TrapSeverity,
  TreasureSize,
} from '../../types';

export type GenerationContext = { pool: MonsterCandidate[]; items: Item[] };

export const LENGTHS: Record<DungeonLength, { rooms: number; width: number; height: number }> = {
  small: { rooms: 6, width: 32, height: 24 },
  medium: { rooms: 10, width: 42, height: 32 },
  large: { rooms: 16, width: 54, height: 40 },
};

const ENCOUNTER_CHANCE: Record<ContentDensity, number> = {
  none: 0,
  low: 0.35,
  normal: 0.6,
  high: 0.85,
};
const TRAP_CHANCE: Record<ContentDensity, number> = { none: 0, low: 0.1, normal: 0.2, high: 0.4 };
const TREASURE_CHANCE: Record<ContentDensity, number> = {
  none: 0,
  low: 0.2,
  normal: 0.4,
  high: 0.65,
};

export const MIN_ROOM_SIZE = 3;
export const MAX_ROOM_SIZE = 14;

export const DEFAULT_OPTIONS: DungeonOptions = {
  theme: 'random',
  creatureTypes: [],
  partyLevel: 3,
  partySize: 4,
  length: 'medium',
  difficulty: 'mixed',
  encounters: 'normal',
  traps: 'normal',
  treasure: 'normal',
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export function randomOptions(rng: Rng = Math.random): DungeonOptions {
  const densities: ContentDensity[] = ['low', 'normal', 'normal', 'high'];
  return {
    theme: pick(DUNGEON_THEMES, rng).id,
    creatureTypes: [],
    partyLevel: rollInt(1, 20, rng),
    partySize: rollInt(3, 6, rng),
    length: pick<DungeonLength>(['small', 'medium', 'large'], rng),
    difficulty: pick<EncounterDifficulty | 'mixed'>(['mixed', ...DIFFICULTIES], rng),
    encounters: pick(densities, rng),
    traps: pick(densities, rng),
    treasure: pick(densities, rng),
  };
}

export function encounterDifficulty(
  options: DungeonOptions,
  role: RoomRole,
  rng: Rng = Math.random
): EncounterDifficulty {
  const base =
    options.difficulty === 'mixed'
      ? pick<EncounterDifficulty>(['low', 'moderate', 'moderate', 'high'], rng)
      : options.difficulty;
  if (role !== 'boss') return base;
  if (options.difficulty === 'mixed') return 'high';
  return DIFFICULTIES[Math.min(DIFFICULTIES.length - 1, DIFFICULTIES.indexOf(base) + 1)]!;
}

export const creatureTypesFor = (options: DungeonOptions, theme: DungeonTheme): string[] =>
  options.creatureTypes.length ? options.creatureTypes : theme.creatureTypes;

export function rollEncounter(
  options: DungeonOptions,
  theme: DungeonTheme,
  context: GenerationContext,
  role: RoomRole = 'normal',
  rng: Rng = Math.random,
  difficulty = encounterDifficulty(options, role, rng),
  style: EncounterStyle | undefined = role === 'boss' ? 'boss' : undefined
): PlannedEncounter | undefined {
  const request = {
    pool: context.pool,
    party: { level: options.partyLevel, size: options.partySize },
    difficulty,
    environments: theme.environments,
    style,
  };
  let encounter = generateEncounter(
    { ...request, creatureTypes: creatureTypesFor(options, theme) },
    rng
  );
  // Theme defaults can be widened, but an explicit creature choice is always respected.
  if (!encounter.monsters.length && !options.creatureTypes.length) {
    encounter = generateEncounter(request, rng);
  }
  return encounter.monsters.length ? encounter : undefined;
}

export const trapSeverity = (rng: Rng = Math.random): TrapSeverity =>
  pick<TrapSeverity>(['setback', 'dangerous', 'dangerous', 'deadly'], rng);

export function rollRoomContent(
  role: RoomRole,
  options: DungeonOptions,
  theme: DungeonTheme,
  context: GenerationContext,
  rng: Rng = Math.random
): AreaContent {
  const content: AreaContent = {};
  const encounterChance =
    role === 'boss' ? 1 : ENCOUNTER_CHANCE[options.encounters] * (role === 'entrance' ? 0.2 : 1);
  if (options.encounters !== 'none' && chance(encounterChance, rng)) {
    content.encounter = rollEncounter(options, theme, context, role, rng);
  }
  if (chance(TRAP_CHANCE[options.traps] * (role === 'entrance' ? 0.5 : 1), rng)) {
    content.trap = generateTrap(options.partyLevel, trapSeverity(rng), rng);
  }
  const treasureChance =
    role === 'boss' ? 1 : role === 'entrance' ? 0 : TREASURE_CHANCE[options.treasure];
  if (options.treasure !== 'none' && chance(treasureChance, rng)) {
    const size: TreasureSize = role === 'boss' ? 'hoard' : chance(0.6, rng) ? 'cache' : 'pouch';
    content.treasure = generateTreasure(options.partyLevel, size, context.items, rng);
  }
  return content;
}

export function rollCorridorContent(
  options: DungeonOptions,
  theme: DungeonTheme,
  context: GenerationContext,
  rng: Rng = Math.random
): AreaContent {
  const content: AreaContent = {};
  if (chance(ENCOUNTER_CHANCE[options.encounters] * 0.12, rng)) {
    content.encounter = rollEncounter(options, theme, context, 'normal', rng, 'low');
  }
  if (chance(TRAP_CHANCE[options.traps] * 0.6, rng)) {
    content.trap = generateTrap(options.partyLevel, trapSeverity(rng), rng);
  }
  return content;
}

export function generateOverview(
  options: DungeonOptions,
  theme: DungeonTheme,
  context: GenerationContext,
  rng: Rng = Math.random
): DungeonOverview {
  const wandering =
    options.encounters === 'none'
      ? []
      : Array.from({ length: 4 }, () =>
          rollEncounter(options, theme, context, 'normal', rng, 'low', 'group')
        ).filter((encounter): encounter is PlannedEncounter => !!encounter);
  return {
    hook: pick(theme.hooks, rng),
    history: pick(theme.histories, rng),
    atmosphere: `Light: ${pick(theme.sights, rng)}. Sound: ${pick(
      theme.sounds,
      rng
    )}. Smell: ${pick(theme.smells, rng)}.`,
    wandering,
    locked: false,
  };
}

const roomSize = (role: RoomRole, rng: Rng) =>
  role === 'boss'
    ? { width: rollInt(7, 9, rng), height: rollInt(6, 8, rng) }
    : { width: rollInt(4, 7, rng), height: rollInt(3, 6, rng) };

const toLinks = (corridors: DungeonCorridor[]): Link[] =>
  corridors.map(corridor => [corridor.from, corridor.to]);

const blankRoom = ({ x, y, width, height }: Rect, role: RoomRole): DungeonRoom => ({
  x,
  y,
  width,
  height,
  id: uuidv4(),
  number: 0,
  role,
  name: '',
  purpose: '',
  description: '',
  features: '',
  notes: '',
  locked: false,
});

export const hasLocks = (dungeon: Dungeon): boolean =>
  dungeon.overview.locked ||
  dungeon.rooms.some(room => room.locked) ||
  dungeon.corridors.some(corridor => corridor.locked);

export function generateDungeon(
  options: DungeonOptions,
  context: GenerationContext,
  previous?: Dungeon,
  rng: Rng = Math.random
): Dungeon {
  const keepIdentity = !!previous && hasLocks(previous);
  const theme = getTheme(
    options.theme !== 'random'
      ? options.theme
      : keepIdentity
      ? previous.theme
      : pick(DUNGEON_THEMES, rng).id
  );

  const lockedCorridors = clone(previous?.corridors.filter(corridor => corridor.locked) ?? []);
  const anchored = new Set(lockedCorridors.flatMap(corridor => [corridor.from, corridor.to]));
  const kept = clone(
    previous?.rooms.filter(room => room.locked || anchored.has(room.id)) ?? []
  ).map(room =>
    // Rooms held only by a locked corridor keep their place but get new contents.
    room.locked ? room : { ...blankRoom(room, room.role), id: room.id, number: room.number }
  );
  const blocked = cellSet(lockedCorridors.map(corridor => corridor.cells));

  const size = LENGTHS[options.length];
  let width = size.width;
  let height = size.height;
  for (const room of kept) {
    width = Math.max(width, room.x + room.width + 1);
    height = Math.max(height, room.y + room.height + 1);
  }
  for (const corridor of lockedCorridors) {
    for (const [x, y] of corridor.cells) {
      width = Math.max(width, x + 2);
      height = Math.max(height, y + 2);
    }
  }

  const rooms: DungeonRoom[] = [...kept];
  const target = Math.max(size.rooms, kept.length);
  let needsBoss = !kept.some(room => room.role === 'boss');
  for (let failures = 0; rooms.length < target && failures < 12; ) {
    const role: RoomRole = needsBoss ? 'boss' : 'normal';
    const dimensions = roomSize(role, rng);
    const spot =
      findSpot(dimensions, rooms, width, height, blocked, rng, 2) ??
      findSpot(dimensions, rooms, width, height, blocked, rng, 1);
    if (!spot) {
      failures++;
      if (failures % 3 === 0) {
        width += 4;
        height += 3;
      }
      continue;
    }
    rooms.push(blankRoom(spot, role));
    needsBoss = false;
  }

  const existingLinks = toLinks(lockedCorridors);
  const newLinks = planLinks(rooms, existingLinks, rng, Math.floor(rooms.length / 5));
  const byId = new Map(rooms.map(room => [room.id, room]));
  const carved = new Set(blocked);
  const newCorridors: DungeonCorridor[] = newLinks.map(([from, to]) => {
    const cells = routeCorridor(byId.get(from)!, byId.get(to)!, rooms, width, height, carved);
    cells.forEach(([x, y]) => carved.add(cellKey(x, y)));
    return {
      id: uuidv4(),
      from,
      to,
      cells,
      ...generateCorridorDetails(theme, rng),
      ...rollCorridorContent(options, theme, context, rng),
      notes: '',
      locked: false,
    };
  });

  const links = [...existingLinks, ...newLinks];
  const boss = rooms.find(room => room.role === 'boss') ?? rooms[0]!;
  let entrance = rooms.find(room => room.role === 'entrance');
  if (!entrance) {
    const fromBoss = roomDistances(boss.id, links);
    entrance = rooms
      .filter(room => !room.locked && room !== boss)
      .sort((a, b) => (fromBoss.get(b.id) ?? 0) - (fromBoss.get(a.id) ?? 0))[0];
    if (entrance) entrance.role = 'entrance';
  }

  const usedNumbers = new Set(kept.map(room => room.number));
  const fromEntrance = roomDistances(entrance?.id ?? boss.id, links);
  let number = 1;
  [...rooms]
    .filter(room => !room.number)
    .sort((a, b) => (fromEntrance.get(a.id) ?? 99) - (fromEntrance.get(b.id) ?? 99))
    .forEach(room => {
      while (usedNumbers.has(number)) number++;
      room.number = number;
      usedNumbers.add(number);
    });
  rooms.sort((a, b) => a.number - b.number);

  const usedPurposes = rooms.filter(room => room.locked).map(room => room.purpose);
  for (const room of rooms) {
    if (room.locked) continue;
    Object.assign(room, generateRoomDetails(theme, room.role, rng, usedPurposes));
    Object.assign(room, rollRoomContent(room.role, options, theme, context, rng));
    usedPurposes.push(room.purpose);
  }

  return {
    name: keepIdentity ? previous.name : generateDungeonName(theme, rng),
    theme: theme.id,
    options: clone(options),
    width,
    height,
    overview: previous?.overview.locked
      ? clone(previous.overview)
      : generateOverview(options, theme, context, rng),
    rooms,
    corridors: [...lockedCorridors, ...newCorridors],
  };
}

// --- Manual edits. These change the dungeon in place. ---

/** A locked corridor fixes the position of the rooms at both ends. */
export const isAnchored = (dungeon: Dungeon, roomId: string): boolean =>
  dungeon.corridors.some(
    corridor => corridor.locked && (corridor.from === roomId || corridor.to === roomId)
  );

const lockedCells = (dungeon: Dungeon) =>
  cellSet(dungeon.corridors.filter(corridor => corridor.locked).map(corridor => corridor.cells));

function route(dungeon: Dungeon, corridor: DungeonCorridor) {
  const from = dungeon.rooms.find(room => room.id === corridor.from);
  const to = dungeon.rooms.find(room => room.id === corridor.to);
  if (!from || !to) return;
  const others = dungeon.corridors.filter(other => other !== corridor).map(other => other.cells);
  corridor.cells = routeCorridor(
    from,
    to,
    dungeon.rooms,
    dungeon.width,
    dungeon.height,
    cellSet(others)
  );
}

export function setRoomGeometry(dungeon: Dungeon, roomId: string, rect: Rect): boolean {
  const room = dungeon.rooms.find(item => item.id === roomId);
  if (!room || isAnchored(dungeon, roomId)) return false;
  const sizes = [rect.width, rect.height];
  if (sizes.some(value => value < MIN_ROOM_SIZE || value > MAX_ROOM_SIZE)) return false;
  const others = dungeon.rooms.filter(item => item.id !== roomId);
  if (!fitsRoom(rect, others, dungeon.width, dungeon.height, lockedCells(dungeon))) return false;

  Object.assign(room, { x: rect.x, y: rect.y, width: rect.width, height: rect.height });
  for (const corridor of dungeon.corridors) {
    if (corridor.locked) continue;
    const affected =
      corridor.from === roomId ||
      corridor.to === roomId ||
      corridor.cells.some(([x, y]) => containsCell(room, x, y));
    if (affected) route(dungeon, corridor);
  }
  return true;
}

export function connectRooms(
  dungeon: Dungeon,
  from: string,
  to: string,
  rng: Rng = Math.random
): DungeonCorridor | undefined {
  const exists = dungeon.corridors.some(
    corridor =>
      (corridor.from === from && corridor.to === to) ||
      (corridor.from === to && corridor.to === from)
  );
  if (from === to || exists) return undefined;
  const corridor: DungeonCorridor = {
    id: uuidv4(),
    from,
    to,
    cells: [],
    ...generateCorridorDetails(getTheme(dungeon.theme), rng),
    notes: '',
    locked: false,
  };
  dungeon.corridors.push(corridor);
  const added = dungeon.corridors[dungeon.corridors.length - 1]!;
  route(dungeon, added);
  return added;
}

export function addRoom(
  dungeon: Dungeon,
  context: GenerationContext,
  connectTo?: string,
  rng: Rng = Math.random
): DungeonRoom | undefined {
  const theme = getTheme(dungeon.theme);
  const dimensions = roomSize('normal', rng);
  const blocked = cellSet(dungeon.corridors.map(corridor => corridor.cells));
  const anchor = dungeon.rooms.find(room => room.id === connectTo);
  const gapTo = (rect: Rect) =>
    anchor ? Math.abs(rect.x - anchor.x) + Math.abs(rect.y - anchor.y) : 0;

  const spots: Rect[] = [];
  for (let attempt = 0; attempt < 8; attempt++) {
    const spot = findSpot(dimensions, dungeon.rooms, dungeon.width, dungeon.height, blocked, rng);
    if (spot) spots.push(spot);
  }
  let spot = spots.sort((a, b) => gapTo(a) - gapTo(b))[0];
  if (!spot) {
    // No space left: widen the map and place the room in the new strip.
    spot = { ...dimensions, x: dungeon.width, y: 1 };
    dungeon.width += dimensions.width + 2;
    dungeon.height = Math.max(dungeon.height, dimensions.height + 2);
  }

  const used = new Set(dungeon.rooms.map(room => room.number));
  let number = 1;
  while (used.has(number)) number++;
  const room = blankRoom(spot, 'normal');
  Object.assign(
    room,
    { number },
    generateRoomDetails(
      theme,
      'normal',
      rng,
      dungeon.rooms.map(item => item.purpose)
    ),
    rollRoomContent('normal', dungeon.options, theme, context, rng)
  );
  dungeon.rooms.push(room);
  dungeon.rooms.sort((a, b) => a.number - b.number);

  const nearest =
    anchor ??
    dungeon.rooms
      .filter(item => item.id !== room.id)
      .sort(
        (a, b) =>
          Math.abs(a.x - room.x) +
          Math.abs(a.y - room.y) -
          Math.abs(b.x - room.x) -
          Math.abs(b.y - room.y)
      )[0];
  if (nearest) connectRooms(dungeon, nearest.id, room.id, rng);
  return room;
}

export function removeRoom(dungeon: Dungeon, roomId: string, rng: Rng = Math.random): boolean {
  const room = dungeon.rooms.find(item => item.id === roomId);
  if (!room || room.locked || isAnchored(dungeon, roomId) || dungeon.rooms.length <= 1) {
    return false;
  }
  dungeon.rooms = dungeon.rooms.filter(item => item.id !== roomId);
  dungeon.corridors = dungeon.corridors.filter(
    corridor => corridor.from !== roomId && corridor.to !== roomId
  );
  planLinks(dungeon.rooms, toLinks(dungeon.corridors), rng).forEach(([from, to]) =>
    connectRooms(dungeon, from, to, rng)
  );
  return true;
}

export function removeCorridor(dungeon: Dungeon, corridorId: string): boolean {
  const corridor = dungeon.corridors.find(item => item.id === corridorId);
  if (!corridor || corridor.locked) return false;
  dungeon.corridors = dungeon.corridors.filter(item => item.id !== corridorId);
  return true;
}
