import { shuffle, rollInt, type Rng } from './random';
import { containsCell, floorCells, type ShapedRoom } from './roomShapes';

export { containsCell };
export type Rect = ShapedRoom;
export type LinkRoom = Rect & { id: string };
export type Cell = [number, number];
export type Link = [string, string];

export const cellKey = (x: number, y: number) => `${x},${y}`;

export const cellSet = (paths: Cell[][]): Set<string> =>
  new Set(paths.flatMap(cells => cells.map(([x, y]) => cellKey(x, y))));

/** True when the cell shares a wall with the room's floor. */
export const touchesRoom = (room: Rect, x: number, y: number): boolean =>
  containsCell(room, x - 1, y) ||
  containsCell(room, x + 1, y) ||
  containsCell(room, x, y - 1) ||
  containsCell(room, x, y + 1);

/** Rooms stay inside the border and keep at least `gap` empty cells between each other. */
export function fitsRoom(
  room: Rect,
  others: Rect[],
  width: number,
  height: number,
  blocked: Set<string> = new Set(),
  gap = 1
): boolean {
  if (room.x < 1 || room.y < 1) return false;
  if (room.x + room.width > width - 1 || room.y + room.height > height - 1) return false;
  const overlaps = others.some(
    other =>
      room.x - gap < other.x + other.width &&
      room.x + room.width + gap > other.x &&
      room.y - gap < other.y + other.height &&
      room.y + room.height + gap > other.y
  );
  if (overlaps) return false;
  for (let x = room.x - 1; x <= room.x + room.width; x++) {
    for (let y = room.y - 1; y <= room.y + room.height; y++) {
      if (blocked.has(cellKey(x, y))) return false;
    }
  }
  return true;
}

export function findSpot(
  size: { width: number; height: number },
  others: Rect[],
  width: number,
  height: number,
  blocked: Set<string>,
  rng: Rng,
  gap = 1
): Rect | undefined {
  const maxX = width - size.width - 1;
  const maxY = height - size.height - 1;
  if (maxX < 1 || maxY < 1) return undefined;
  for (let attempt = 0; attempt < 250; attempt++) {
    const room = { ...size, x: rollInt(1, maxX, rng), y: rollInt(1, maxY, rng) };
    if (fitsRoom(room, others, width, height, blocked, gap)) return room;
  }
  return undefined;
}

const DIRECTIONS: Cell[] = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];
const NO_DIRECTION = 4;

class MinHeap {
  private items: [number, number][] = [];

  push(cost: number, state: number) {
    const items = this.items;
    items.push([cost, state]);
    let index = items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (items[parent]![0] <= items[index]![0]) break;
      [items[parent], items[index]] = [items[index]!, items[parent]!];
      index = parent;
    }
  }

  pop(): [number, number] | undefined {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length && last) {
      items[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let smallest = index;
        if (left < items.length && items[left]![0] < items[smallest]![0]) smallest = left;
        if (right < items.length && items[right]![0] < items[smallest]![0]) smallest = right;
        if (smallest === index) break;
        [items[smallest], items[index]] = [items[index]!, items[smallest]!];
        index = smallest;
      }
    }
    return top;
  }
}

/** Cheapest path of floor cells from one room's wall to another's, avoiding every room. */
export function routeCorridor(
  from: Rect,
  to: Rect,
  rooms: Rect[],
  width: number,
  height: number,
  existing: Set<string> = new Set()
): Cell[] {
  const inside = new Uint8Array(width * height);
  const nearRoom = new Uint8Array(width * height);
  for (const room of rooms) {
    // The two ends may be entered through the empty corners of their own outline.
    const isEnd = room === from || room === to;
    for (let x = room.x - 1; x <= room.x + room.width; x++) {
      for (let y = room.y - 1; y <= room.y + room.height; y++) {
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const boxed =
          x >= room.x && x < room.x + room.width && y >= room.y && y < room.y + room.height;
        if (isEnd ? containsCell(room, x, y) : boxed) inside[y * width + x] = 1;
        else nearRoom[y * width + x] = 1;
      }
    }
  }
  const isOpen = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && !inside[y * width + x];

  const best = new Float64Array(width * height * 5).fill(Infinity);
  const previous = new Int32Array(width * height * 5).fill(-1);
  const heap = new MinHeap();

  const seed = (x: number, y: number, direction: number, offset: number) => {
    if (!isOpen(x, y)) return;
    const state = (y * width + x) * 5 + direction;
    const cost = 1 + offset * 0.1;
    if (cost < best[state]!) {
      best[state] = cost;
      heap.push(cost, state);
    }
  };
  const midX = from.x + (from.width - 1) / 2;
  const midY = from.y + (from.height - 1) / 2;
  for (const [x, y] of floorCells(from)) {
    seed(x, y - 1, 0, Math.abs(x - midX));
    seed(x, y + 1, 1, Math.abs(x - midX));
    seed(x - 1, y, 2, Math.abs(y - midY));
    seed(x + 1, y, 3, Math.abs(y - midY));
  }

  const goal = new Set<number>();
  for (const [x, y] of floorCells(to)) {
    for (const [dx, dy] of DIRECTIONS) {
      if (isOpen(x + dx, y + dy)) goal.add((y + dy) * width + x + dx);
    }
  }

  for (let entry = heap.pop(); entry; entry = heap.pop()) {
    const [cost, state] = entry;
    if (cost > best[state]!) continue;
    const cell = Math.floor(state / 5);
    const x = cell % width;
    const y = Math.floor(cell / width);
    if (goal.has(cell)) {
      const path: Cell[] = [];
      for (let node = state; node >= 0; node = previous[node]!) {
        const index = Math.floor(node / 5);
        path.push([index % width, Math.floor(index / width)]);
      }
      return path.reverse();
    }
    const direction = state % 5;
    DIRECTIONS.forEach(([dx, dy], next) => {
      const nx = x + dx;
      const ny = y + dy;
      if (!isOpen(nx, ny)) return;
      const index = ny * width + nx;
      let step = existing.has(cellKey(nx, ny)) ? 0.6 : 1;
      if (nearRoom[index]) step += 0.6;
      if (direction !== next && direction !== NO_DIRECTION) step += 0.5;
      const nextState = index * 5 + next;
      if (cost + step < best[nextState]!) {
        best[nextState] = cost + step;
        previous[nextState] = state;
        heap.push(cost + step, nextState);
      }
    });
  }
  return [];
}

const distance = (a: Rect, b: Rect) =>
  Math.abs(a.x + a.width / 2 - b.x - b.width / 2) +
  Math.abs(a.y + a.height / 2 - b.y - b.height / 2);

/** Room ids in the order found by always walking to the nearest room not yet visited. */
export function chainOrder(rooms: LinkRoom[], start: string): string[] {
  const left = new Map(rooms.map(room => [room.id, room]));
  let current = left.get(start) ?? rooms[0];
  const order: string[] = [];
  while (current) {
    order.push(current.id);
    left.delete(current.id);
    const from: LinkRoom = current;
    current = [...left.values()].sort((a, b) => distance(from, a) - distance(from, b))[0];
  }
  return order;
}

/**
 * New links that make every room reachable, plus a few short loops. A `chain` of room ids
 * is followed first, which gives a mostly straight run from one end to the other.
 */
export function planLinks(
  rooms: LinkRoom[],
  existing: Link[],
  rng: Rng,
  loops = 0,
  chain: string[] = []
): Link[] {
  const parent = new Map(rooms.map(room => [room.id, room.id]));
  const find = (id: string): string => {
    const next = parent.get(id) ?? id;
    return next === id ? id : find(next);
  };
  const union = (a: string, b: string) => parent.set(find(a), find(b));
  const pairKey = (a: string, b: string) => [a, b].sort().join('|');

  const used = new Set(existing.map(([a, b]) => pairKey(a, b)));
  existing.forEach(([a, b]) => union(a, b));

  const pairs = rooms
    .flatMap((a, index) => rooms.slice(index + 1).map(b => ({ a, b, length: distance(a, b) })))
    .sort((left, right) => left.length - right.length);

  const links: Link[] = [];
  const join = (a: string, b: string) => {
    if (find(a) === find(b)) return;
    union(a, b);
    used.add(pairKey(a, b));
    links.push([a, b]);
  };
  chain.slice(1).forEach((id, index) => join(chain[index]!, id));
  pairs.forEach(({ a, b }) => join(a.id, b.id));

  const spare = pairs.filter(({ a, b }) => !used.has(pairKey(a.id, b.id)));
  shuffle(spare.slice(0, rooms.length), rng)
    .slice(0, loops)
    .forEach(({ a, b }) => links.push([a.id, b.id]));
  return links;
}

/** Number of corridors between `start` and each reachable room. */
export function roomDistances(start: string, links: Link[]): Map<string, number> {
  const distances = new Map([[start, 0]]);
  const queue = [start];
  for (let index = 0; index < queue.length; index++) {
    const id = queue[index]!;
    for (const [a, b] of links) {
      const next = a === id ? b : b === id ? a : undefined;
      if (next !== undefined && !distances.has(next)) {
        distances.set(next, distances.get(id)! + 1);
        queue.push(next);
      }
    }
  }
  return distances;
}
