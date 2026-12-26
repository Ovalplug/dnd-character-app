import seedrandom from 'seedrandom';
import { describe, expect, it } from 'vitest';
import { buildMonsterPool, encounterXp, generateEncounter, xpBudget } from './encounterBuilder';
import { containsCell, fitsRoom, roomDistances, touchesRoom } from './dungeonLayout';
import {
  DEFAULT_OPTIONS,
  addRoom,
  generateDungeon,
  removeRoom,
  setRoomGeometry,
  type GenerationContext,
} from './dungeonGenerator';
import { dungeonToText } from './dungeonText';
import type { Dungeon, DungeonOptions, Monster } from '../../types';

const monster = (name: string, cr: string, type: string, extra: Partial<Monster> = {}) =>
  ({ name, source: 'MM', cr, type, ...extra } as unknown as Monster);

const context: GenerationContext = {
  pool: buildMonsterPool([
    monster('Skeleton', '1/4', 'undead'),
    monster('Ghoul', '1', 'undead'),
    monster('Wight', '3', 'undead'),
    monster('Wraith', '5', 'undead'),
    monster('Goblin', '1/4', 'humanoid'),
    monster('Strahd', '15', 'undead', { isNpc: true }),
  ]),
  items: [],
};

const options: DungeonOptions = {
  ...DEFAULT_OPTIONS,
  theme: 'crypt',
  encounters: 'high',
  traps: 'high',
};

const build = (seed: string, previous?: Dungeon, extra: Partial<DungeonOptions> = {}) =>
  generateDungeon({ ...options, ...extra }, context, previous, seedrandom(seed));

/** Every room must be reachable and no two rooms or corridors may collide with rooms. */
function expectSoundLayout(dungeon: Dungeon) {
  const links = dungeon.corridors.map(c => [c.from, c.to] as [string, string]);
  expect(roomDistances(dungeon.rooms[0]!.id, links).size).toBe(dungeon.rooms.length);

  dungeon.rooms.forEach(room => {
    const others = dungeon.rooms.filter(other => other !== room);
    expect(fitsRoom(room, others, dungeon.width, dungeon.height)).toBe(true);
  });

  for (const corridor of dungeon.corridors) {
    const from = dungeon.rooms.find(room => room.id === corridor.from)!;
    const to = dungeon.rooms.find(room => room.id === corridor.to)!;
    expect(corridor.cells.length).toBeGreaterThan(0);
    expect(touchesRoom(from, ...corridor.cells[0]!)).toBe(true);
    expect(touchesRoom(to, ...corridor.cells[corridor.cells.length - 1]!)).toBe(true);
    for (const [x, y] of corridor.cells) {
      expect(dungeon.rooms.some(room => containsCell(room, x, y))).toBe(false);
    }
  }
}

describe('encounter builder', () => {
  it('leaves named NPCs out of the random pool', () => {
    expect(context.pool.map(item => item.name)).not.toContain('Strahd');
  });

  it('respects creature types and stays near the budget', () => {
    const party = { level: 3, size: 4 };
    for (let i = 0; i < 30; i++) {
      const encounter = generateEncounter(
        { pool: context.pool, party, difficulty: 'high', creatureTypes: ['Undead'] },
        seedrandom(`enc-${i}`)
      );
      expect(encounter.monsters.map(m => m.name)).not.toContain('Goblin');
      const xp = encounterXp(encounter.monsters);
      expect(xp).toBeGreaterThan(0);
      expect(xp).toBeLessThanOrEqual(xpBudget(party, 'high'));
    }
  });

  it('keeps locked monsters when rerolling', () => {
    const keep = [{ name: 'Wight', source: 'MM', cr: '3', count: 1, locked: true }];
    const encounter = generateEncounter(
      { pool: context.pool, party: { level: 5, size: 4 }, difficulty: 'high', keep },
      seedrandom('keep')
    );
    expect(encounter.monsters[0]).toMatchObject({ name: 'Wight', locked: true });
  });

  it('returns nothing rather than swapping in another creature type', () => {
    const encounter = generateEncounter(
      {
        pool: context.pool,
        party: { level: 3, size: 4 },
        difficulty: 'high',
        creatureTypes: ['Dragon'],
      },
      seedrandom('none')
    );
    expect(encounter.monsters).toEqual([]);
  });
});

describe('dungeon generator', () => {
  it('builds connected, non-overlapping layouts for every size', () => {
    for (const length of ['small', 'medium', 'large'] as const) {
      for (let i = 0; i < 8; i++) {
        const dungeon = build(`${length}-${i}`, undefined, { length });
        expectSoundLayout(dungeon);
        expect(dungeon.rooms.filter(room => room.role === 'boss')).toHaveLength(1);
        expect(dungeon.rooms.filter(room => room.role === 'entrance')).toHaveLength(1);
        expect(new Set(dungeon.rooms.map(room => room.number)).size).toBe(dungeon.rooms.length);
      }
    }
  });

  it('keeps locked rooms, corridors and overview exactly when regenerating', () => {
    const first = build('lock');
    first.overview.locked = true;
    first.rooms[1]!.locked = true;
    first.rooms[1]!.notes = 'keep me';
    const corridor = first.corridors[0]!;
    corridor.locked = true;

    for (let i = 0; i < 8; i++) {
      const next = build(`again-${i}`, first, { theme: 'random' });
      expectSoundLayout(next);
      expect(next.theme).toBe('crypt');
      expect(next.name).toBe(first.name);
      expect(next.overview).toEqual(first.overview);
      expect(next.rooms.find(room => room.id === first.rooms[1]!.id)).toEqual(first.rooms[1]);
      expect(next.corridors.find(item => item.id === corridor.id)).toEqual(corridor);
      for (const id of [corridor.from, corridor.to]) {
        const before = first.rooms.find(room => room.id === id)!;
        const after = next.rooms.find(room => room.id === id)!;
        const { x, y, width, height, number } = before;
        expect(after).toMatchObject({ x, y, width, height, number });
      }
    }
  });

  it('keeps a locked room when the dungeon is made smaller', () => {
    const first = build('shrink', undefined, { length: 'large' });
    const last = first.rooms[first.rooms.length - 1]!;
    last.locked = true;
    const next = build('shrunk', first, { length: 'small' });
    expect(next.rooms.find(room => room.id === last.id)).toEqual(last);
    expectSoundLayout(next);
  });

  it('adds, moves and removes rooms without breaking the layout', () => {
    const dungeon = build('edit');
    const added = addRoom(dungeon, context, dungeon.rooms[0]!.id, seedrandom('add'))!;
    expectSoundLayout(dungeon);

    const moved = dungeon.rooms.some(room =>
      [-1, 1].some(dx => setRoomGeometry(dungeon, room.id, { ...room, x: room.x + dx }))
    );
    expect(moved).toBe(true);
    expectSoundLayout(dungeon);

    expect(removeRoom(dungeon, added.id, seedrandom('remove'))).toBe(true);
    expectSoundLayout(dungeon);
  });

  it('will not move or remove a room held by a locked corridor', () => {
    const dungeon = build('anchor');
    const corridor = dungeon.corridors[0]!;
    corridor.locked = true;
    const room = dungeon.rooms.find(item => item.id === corridor.from)!;
    expect(setRoomGeometry(dungeon, room.id, { ...room, x: room.x + 1 })).toBe(false);
    expect(removeRoom(dungeon, room.id)).toBe(false);
  });

  it('writes every room into the text export', () => {
    const dungeon = build('text');
    const text = dungeonToText(dungeon);
    dungeon.rooms.forEach(room => expect(text).toContain(`### ${room.number}. ${room.name}`));
  });
});
