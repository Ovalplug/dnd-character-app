import seedrandom from 'seedrandom';
import { describe, expect, it } from 'vitest';
import { roomDoors } from './doors';
import { DEFAULT_OPTIONS, generateDungeon } from './dungeonGenerator';
import { buildDungeonPdf } from './dungeonPdf';
import { moveParty, remainingDungeon, restorePlayState, rollFormula } from './playState';
import { containsCell } from './roomShapes';

const build = (seed: string) =>
  generateDungeon(
    { ...DEFAULT_OPTIONS, theme: 'crypt', treasure: 'high' },
    { pool: [], items: [] },
    undefined,
    seedrandom(seed)
  );

describe('room doors', () => {
  it('lists every corridor of a room with the wall its door is on', () => {
    const step = { north: [0, 1], south: [0, -1], east: [-1, 0], west: [1, 0] } as const;
    for (let i = 0; i < 6; i++) {
      const dungeon = build(`doors-${i}`);
      for (const room of dungeon.rooms) {
        const doors = roomDoors(dungeon, room.id);
        const corridors = dungeon.corridors.filter(c => c.from === room.id || c.to === room.id);
        expect(doors.map(door => door.letter).join('')).toBe(
          'ABCDEFGHIJ'.slice(0, corridors.length)
        );
        // Stepping back through the wall from the door square lands on the room's floor.
        for (const { cell, wall } of doors) {
          const [dx, dy] = step[wall!];
          expect(containsCell(room, cell![0] + dx, cell![1] + dy)).toBe(true);
        }
      }
    }
  });
});

describe('play state', () => {
  it('starts at the entrance and recovers when that room has since been removed', () => {
    const dungeon = build('play');
    const entrance = dungeon.rooms.find(room => room.role === 'entrance')!;
    const state = restorePlayState(dungeon, {
      ...restorePlayState(dungeon),
      roomId: 'gone',
      notes: 'kept',
    });
    expect(state.roomId).toBe(entrance.id);
    expect(state.notes).toBe('kept');
  });

  it('opens the door the party walks through', () => {
    const dungeon = build('walk');
    const state = restorePlayState(dungeon);
    const door = roomDoors(dungeon, state.roomId)[0]!;
    moveParty(state, dungeon, door.other.id, door.corridor.id);
    expect(state.roomId).toBe(door.other.id);
    expect(state.visited).toContain(door.other.id);
    expect(state.opened).toEqual([door.corridor.id]);
  });

  it('stops marking content once it has been dealt with, without changing the dungeon', () => {
    const dungeon = build('done');
    const room = dungeon.rooms.find(item => item.treasure)!;
    const state = { ...restorePlayState(dungeon), looted: [room.id] };
    const remaining = remainingDungeon(dungeon, state);
    expect(remaining.rooms.find(item => item.id === room.id)!.treasure).toBeUndefined();
    expect(room.treasure).toBeDefined();
  });

  it('rolls damage formulas within their range', () => {
    for (let i = 0; i < 20; i++) {
      const total = rollFormula('2d6 + 3', seedrandom(`roll-${i}`))!;
      expect(total).toBeGreaterThanOrEqual(5);
      expect(total).toBeLessThanOrEqual(15);
    }
    expect(rollFormula('a lot')).toBeUndefined();
  });
});

describe('dungeon PDF', () => {
  const dungeon = build('pdf');
  dungeon.rooms[0]!.notes = 'Secret lever';
  dungeon.corridors[0]!.door = 'secret';
  const output = (content: 'map' | 'notes' | 'both', playerMap = false) => {
    const doc = buildDungeonPdf(dungeon, { content, playerMap });
    return { pages: doc.getNumberOfPages(), text: doc.output() };
  };

  it('writes the map, the notes, or both', () => {
    const map = output('map');
    const notes = output('notes');
    expect(map.pages).toBe(1);
    expect(map.text).not.toContain('Secret lever');
    expect(notes.text).toContain('Secret lever');
    expect(output('both').pages).toBe(notes.pages + 1);
  });

  it('keeps secrets and markers off the player map', () => {
    expect(output('map').text).toContain('secret door');
    const player = output('map', true).text;
    expect(player).not.toContain('secret door');
    expect(player).not.toContain('encounter');
  });
});
