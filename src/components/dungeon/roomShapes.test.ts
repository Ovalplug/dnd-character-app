import seedrandom from 'seedrandom';
import { describe, expect, it } from 'vitest';
import { ROOM_SHAPES, shapeMask } from './roomShapes';
import { DEFAULT_OPTIONS, generateDungeon } from './dungeonGenerator';
import { DUNGEON_THEMES } from './themes';
import { TRAP_TEMPLATES, generateTrap } from './trapBuilder';

/** Floor cells reachable from the first one by stepping between neighbours. */
function reachable(mask: Uint8Array, width: number): number {
  const first = mask.indexOf(1);
  const seen = new Set([first]);
  const queue = [first];
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i]!;
    const column = cell % width;
    const next = [cell - width, cell + width];
    if (column > 0) next.push(cell - 1);
    if (column < width - 1) next.push(cell + 1);
    for (const n of next) {
      if (mask[n] && !seen.has(n)) {
        seen.add(n);
        queue.push(n);
      }
    }
  }
  return seen.size;
}

describe('room shapes', () => {
  it('give four different outlines when an L, T or U is turned', () => {
    for (const shape of ['l', 't', 'u'] as const) {
      const outlines = [0, 1, 2, 3].map(turn => shapeMask(shape, 7, 7, turn).join(''));
      expect(new Set(outlines).size, shape).toBe(4);
    }
  });

  it('redraws a cavern differently each time', () => {
    const outlines = [0, 1, 2, 3, 4, 5].map(seed => shapeMask('cave', 9, 9, seed).join(''));
    expect(new Set(outlines).size).toBe(6);
  });

  it('always give one connected floor, at any size and turn', () => {
    for (const { id } of ROOM_SHAPES) {
      for (let width = 3; width <= 14; width++) {
        for (let height = 3; height <= 14; height++) {
          for (let variant = 0; variant < 8; variant++) {
            const mask = shapeMask(id, width, height, variant);
            const floor = mask.reduce((total, cell) => total + cell, 0);
            expect(floor, `${id} ${width}x${height} v${variant}`).toBeGreaterThan(0);
            expect(reachable(mask, width), `${id} ${width}x${height} v${variant}`).toBe(floor);
          }
        }
      }
    }
  });
});

describe('variety', () => {
  const context = { pool: [], items: [] };
  const build = (seed: string, extra = {}) =>
    generateDungeon(
      { ...DEFAULT_OPTIONS, theme: 'crypt', ...extra },
      context,
      undefined,
      seedrandom(seed)
    );

  it('builds the requested number of rooms in several shapes', () => {
    const dungeon = build('many', { length: 'custom', roomCount: 60 });
    expect(dungeon.rooms).toHaveLength(60);
    expect(new Set(dungeon.rooms.map(room => room.shape)).size).toBeGreaterThan(4);
    expect(dungeon.corridors.every(corridor => corridor.cells.length > 0)).toBe(true);
  });

  it('gives a linear layout exactly one route between rooms', () => {
    const dungeon = build('line', { layout: 'linear' });
    expect(dungeon.corridors).toHaveLength(dungeon.rooms.length - 1);
  });

  it('does not repeat traps while unused ones remain', () => {
    const rng = seedrandom('traps');
    const used: string[] = [];
    const total = Object.values(TRAP_TEMPLATES).flat().length;
    for (let i = 0; i < total; i++) {
      used.push(generateTrap(3, 'dangerous', rng, { avoid: used }).name);
    }
    expect(new Set(used).size).toBe(total);
  });

  it('only rolls traps of the requested kind', () => {
    const names = TRAP_TEMPLATES.magical.map(trap => trap.name);
    for (let i = 0; i < 20; i++) {
      const trap = generateTrap(3, 'setback', seedrandom(`m${i}`), { kind: 'magical' });
      expect(names).toContain(trap.name);
    }
  });

  it('fills every theme list', () => {
    for (const theme of DUNGEON_THEMES) {
      expect(theme.purposes.length, theme.id).toBeGreaterThanOrEqual(14);
      expect(theme.features.length, theme.id).toBeGreaterThanOrEqual(12);
    }
  });
});
