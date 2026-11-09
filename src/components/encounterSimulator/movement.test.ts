import { describe, it, expect } from 'vitest';
import { CoverType, MovementResolver } from './movement';
import type { MovePath } from './movement';
import { GameMap, Position } from './emulatorTyping';

describe('movement pure targets', () => {
  it('CoverType constants', () => {
    expect(CoverType.None).toBe(0);
    expect(CoverType.Half).toBe(2);
    expect(CoverType.ThreeQuarters).toBe(5);
    expect(CoverType.Total).toBe(999);
  });
  it('MovePath interface usage', () => {
    const p: MovePath = { positions: [] as any, movementCost: 5, reachable: true };
    expect(p.movementCost).toBe(5);
    expect(p.reachable).toBe(true);
  });

  it('does not count difficult terrain as normal movement', () => {
    const map = new GameMap(3, 3, 5);
    for (let y = 0; y < 3; y++) {
      for (let x = 0; x < 3; x++) {
        map.setCell(new Position(x, y), 'empty');
      }
    }
    map.setCell(new Position(1, 0), 'difficult_terrain');

    const resolver = new MovementResolver(() => 0.5);
    const reachable = resolver.getReachablePositions(new Position(0, 0), map, 1);

    expect(reachable).not.toContainEqual(new Position(1, 0));
    expect(reachable).toContainEqual(new Position(1, 1));
  });
});
