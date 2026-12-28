import { pick, rollInt, type Rng } from './random';
import type { Dungeon, DungeonPlayState } from '../../types';

const LOG_LIMIT = 200;

export function newPlayState(dungeon: Dungeon): DungeonPlayState {
  const start = dungeon.rooms.find(room => room.role === 'entrance') ?? dungeon.rooms[0]!;
  return {
    roomId: start.id,
    visited: [start.id],
    opened: [],
    defeated: [],
    traps: {},
    looted: [],
    damage: {},
    notes: '',
    log: [],
  };
}

/** Saved progress, made safe for a dungeon that may have been edited since. */
export function restorePlayState(dungeon: Dungeon, saved?: DungeonPlayState): DungeonPlayState {
  const fresh = newPlayState(dungeon);
  if (!saved) return fresh;
  const state = { ...fresh, ...saved };
  if (!dungeon.rooms.some(room => room.id === state.roomId)) state.roomId = fresh.roomId;
  if ((state.wandering ?? 0) >= dungeon.overview.wandering.length) delete state.wandering;
  return state;
}

export function addLog(state: DungeonPlayState, entry: string) {
  state.log = [entry, ...state.log].slice(0, LOG_LIMIT);
}

export const addOnce = (list: string[], id: string) => {
  if (!list.includes(id)) list.push(id);
};

export const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter(item => item !== id) : [...list, id];

/** Puts the party in a room, opening the door they came through. */
export function moveParty(
  state: DungeonPlayState,
  dungeon: Dungeon,
  roomId: string,
  corridorId?: string
) {
  const room = dungeon.rooms.find(item => item.id === roomId);
  if (!room) return;
  state.roomId = roomId;
  addOnce(state.visited, roomId);
  if (corridorId) addOnce(state.opened, corridorId);
  addLog(state, `Party moved to room ${room.number}: ${room.name}`);
}

export const damageKey = (areaId: string, name: string, source: string, index: number): string =>
  `${areaId}|${name}|${source}|${index}`;

/** Rolls dice written like `2d10` or `3d6 + 2`. */
export function rollFormula(formula: string, rng: Rng = Math.random): number | undefined {
  const match = formula.match(/(\d*)\s*d\s*(\d+)(?:\s*([+-])\s*(\d+))?/i);
  if (!match) return undefined;
  const [, count, sides, sign, modifier] = match;
  let total = sign ? Number(`${sign}${modifier}`) : 0;
  for (let i = 0; i < Math.min(100, Number(count || 1)); i++) {
    total += rollInt(1, Number(sides), rng);
  }
  return total;
}

/** A d6 check: on a 1, something from the wandering table turns up. */
export function checkWandering(
  dungeon: Dungeon,
  rng: Rng = Math.random
): { roll: number; index?: number } {
  const roll = rollInt(1, 6, rng);
  const table = dungeon.overview.wandering;
  if (roll !== 1 || !table.length) return { roll };
  return { roll, index: pick([...table.keys()], rng) };
}

/** The dungeon with dealt-with content removed, so that the map only marks what is left. */
export function remainingDungeon(dungeon: Dungeon, state: DungeonPlayState): Dungeon {
  const strip = <T extends Dungeon['rooms'][number] | Dungeon['corridors'][number]>(
    area: T
  ): T => ({
    ...area,
    locked: false,
    encounter: state.defeated.includes(area.id) ? undefined : area.encounter,
    trap: state.traps[area.id] === 'disarmed' ? undefined : area.trap,
    treasure: state.looted.includes(area.id) ? undefined : area.treasure,
  });
  return {
    ...dungeon,
    rooms: dungeon.rooms.map(strip),
    corridors: dungeon.corridors.map(strip),
  };
}
