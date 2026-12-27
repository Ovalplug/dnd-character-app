import { pick, rollInt, type Rng } from './random';
import type { RoomRole, RoomShape } from '../../types';

export type ShapedRoom = {
  x: number;
  y: number;
  width: number;
  height: number;
  shape?: RoomShape;
  variant?: number;
};

// Below these sizes a shape is drawn as a plain rectangle.
export const ROOM_SHAPES: { id: RoomShape; label: string; width: number; height: number }[] = [
  { id: 'rectangle', label: 'Rectangle', width: 3, height: 3 },
  { id: 'pillared', label: 'Pillared hall', width: 5, height: 5 },
  { id: 'alcoves', label: 'Alcoved chamber', width: 5, height: 5 },
  { id: 'octagon', label: 'Octagon', width: 4, height: 4 },
  { id: 'round', label: 'Round', width: 5, height: 5 },
  { id: 'ring', label: 'Ring around a shaft', width: 6, height: 6 },
  { id: 'diamond', label: 'Diamond', width: 5, height: 5 },
  { id: 'cross', label: 'Cross', width: 5, height: 5 },
  { id: 'l', label: 'L-shaped', width: 4, height: 4 },
  { id: 't', label: 'T-shaped', width: 5, height: 5 },
  { id: 'u', label: 'U-shaped', width: 6, height: 6 },
  { id: 'cave', label: 'Irregular cavern', width: 5, height: 5 },
];

export const shapeInfo = (shape: RoomShape = 'rectangle') =>
  ROOM_SHAPES.find(item => item.id === shape) ?? ROOM_SHAPES[0]!;

/** Shapes whose outline changes with the variant. The rest look the same however turned. */
export const canTurn = (shape: RoomShape = 'rectangle'): boolean =>
  shape === 'l' || shape === 't' || shape === 'u' || shape === 'cave';

function seeded(seed: number): Rng {
  // Spread neighbouring seeds apart so that each redraw looks different.
  let state = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) | 0;
    return (state >>> 8) / 0x1000000;
  };
}

/** Which cells of the bounding box are floor, before any rotation. */
function baseShape(shape: RoomShape, w: number, h: number): (x: number, y: number) => boolean {
  const cx = (x: number) => (x + 0.5 - w / 2) / (w / 2);
  const cy = (y: number) => (y + 0.5 - h / 2) / (h / 2);
  const armX = Math.max(1, Math.floor(w / 4));
  const armY = Math.max(1, Math.floor(h / 4));
  switch (shape) {
    case 'round':
      return (x, y) => cx(x) ** 2 + cy(y) ** 2 <= 1.08;
    case 'diamond':
      return (x, y) => Math.abs(cx(x)) + Math.abs(cy(y)) <= 1.2;
    case 'octagon': {
      const cut = Math.max(1, Math.floor(Math.min(w, h) / 3.5));
      return (x, y) => Math.min(x, w - 1 - x) + Math.min(y, h - 1 - y) >= cut;
    }
    case 'cross':
      return (x, y) => (x >= armX && x < w - armX) || (y >= armY && y < h - armY);
    case 'l':
      return (x, y) => !(x >= Math.ceil(w / 2) && y < Math.floor(h / 2));
    case 't':
      return (x, y) => y < Math.ceil(h / 2) || (x >= armX && x < w - armX);
    case 'u': {
      const side = Math.max(2, Math.floor(w / 3));
      return (x, y) => !(x >= side && x < w - side && y < Math.floor(h / 2));
    }
    case 'ring': {
      const bandX = Math.max(2, Math.floor(w / 3));
      const bandY = Math.max(2, Math.floor(h / 3));
      return (x, y) => !(x >= bandX && x < w - bandX && y >= bandY && y < h - bandY);
    }
    case 'alcoves':
      return (x, y) => {
        const sideEdge = x === 0 || x === w - 1;
        const endEdge = y === 0 || y === h - 1;
        if (sideEdge && endEdge) return false;
        if (sideEdge) return y % 2 === 1;
        if (endEdge) return x % 2 === 1;
        return true;
      };
    default:
      return () => true;
  }
}

function caveShape(w: number, h: number, seed: number): (x: number, y: number) => boolean {
  const rng = seeded(seed);
  const depth = Math.min(2, Math.floor((Math.min(w, h) - 3) / 2));
  // A wandering edge looks more natural than independent notches.
  const edge = (length: number) => {
    let value = rollInt(0, depth, rng);
    return Array.from({ length }, () => {
      value = Math.min(depth, Math.max(0, value + rollInt(-1, 1, rng)));
      return value;
    });
  };
  const left = edge(h);
  const right = edge(h);
  const top = edge(w);
  const bottom = edge(w);
  return (x, y) => x >= left[y]! && x < w - right[y]! && y >= top[x]! && y < h - bottom[x]!;
}

/** Drops any floor that cannot be walked to from the biggest connected area. */
function largestArea(mask: Uint8Array, w: number): Uint8Array {
  let best: number[] = [];
  const seen = new Set<number>();
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen.has(start)) continue;
    const area = [start];
    seen.add(start);
    for (let i = 0; i < area.length; i++) {
      const cell = area[i]!;
      const column = cell % w;
      const neighbours = [cell - w, cell + w];
      if (column > 0) neighbours.push(cell - 1);
      if (column < w - 1) neighbours.push(cell + 1);
      for (const next of neighbours) {
        if (mask[next] && !seen.has(next)) {
          seen.add(next);
          area.push(next);
        }
      }
    }
    if (area.length > best.length) best = area;
  }
  const result = new Uint8Array(mask.length);
  best.forEach(cell => (result[cell] = 1));
  return result;
}

const cache = new Map<string, Uint8Array>();

export function shapeMask(
  shape: RoomShape = 'rectangle',
  width: number,
  height: number,
  variant = 0
): Uint8Array {
  const key = `${shape}|${width}|${height}|${variant}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const info = shapeInfo(shape);
  const actual = width < info.width || height < info.height ? 'rectangle' : info.id;
  // L shapes flip both ways. T and U shapes flip, then swap axes and flip again.
  const turn = ((variant % 4) + 4) % 4;
  const sideways = (actual === 't' || actual === 'u') && turn >= 2;
  const flipX = actual === 'l' && turn % 2 === 1;
  const flipY = actual === 'l' ? turn >= 2 : turn % 2 === 1;
  const w = sideways ? height : width;
  const h = sideways ? width : height;
  const isFloor = actual === 'cave' ? caveShape(w, h, variant) : baseShape(actual, w, h);

  let mask: Uint8Array = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const column = sideways ? y : x;
      const row = sideways ? x : y;
      if (isFloor(flipX ? w - 1 - column : column, flipY ? h - 1 - row : row)) {
        mask[y * width + x] = 1;
      }
    }
  }
  if (actual === 'cave') mask = largestArea(mask, width);
  cache.set(key, mask);
  return mask;
}

/** True when the map cell is part of the room's floor. */
export function containsCell(room: ShapedRoom, x: number, y: number): boolean {
  const dx = x - room.x;
  const dy = y - room.y;
  if (dx < 0 || dy < 0 || dx >= room.width || dy >= room.height) return false;
  return !!shapeMask(room.shape, room.width, room.height, room.variant)[dy * room.width + dx];
}

export function floorCells(room: ShapedRoom): [number, number][] {
  const mask = shapeMask(room.shape, room.width, room.height, room.variant);
  const cells: [number, number][] = [];
  mask.forEach((floor, index) => {
    if (floor) cells.push([room.x + (index % room.width), room.y + Math.floor(index / room.width)]);
  });
  return cells;
}

/** SVG paths for the floor and for the walls around it. */
export function roomPaths(room: ShapedRoom, size: number): { floor: string; walls: string } {
  let floor = '';
  let walls = '';
  for (const [x, y] of floorCells(room)) {
    const left = x * size;
    const top = y * size;
    floor += `M${left} ${top}h${size}v${size}h${-size}z`;
    if (!containsCell(room, x, y - 1)) walls += `M${left} ${top}h${size}`;
    if (!containsCell(room, x, y + 1)) walls += `M${left} ${top + size}h${size}`;
    if (!containsCell(room, x - 1, y)) walls += `M${left} ${top}v${size}`;
    if (!containsCell(room, x + 1, y)) walls += `M${left + size} ${top}v${size}`;
  }
  return { floor, walls };
}

/** Grid corners where pillars stand, in map cells. */
export function pillarPoints(room: ShapedRoom): [number, number][] {
  const info = shapeInfo('pillared');
  if (room.shape !== 'pillared' || room.width < info.width || room.height < info.height) return [];
  const points: [number, number][] = [];
  for (let x = 2; x <= room.width - 2; x += 2) {
    for (let y = 2; y <= room.height - 2; y += 2) {
      // Keep the middle clear for the room number and the markers under it.
      const across = Math.abs(x - room.width / 2);
      const down = y - room.height / 2;
      if (across < 1.5 && down > -1.5 && down < 2) continue;
      points.push([room.x + x, room.y + y]);
    }
  }
  return points;
}

/** Where to write the room number: the middle, or the nearest floor to it. */
export function labelPoint(room: ShapedRoom): { x: number; y: number } {
  const middle = { x: room.x + room.width / 2, y: room.y + room.height / 2 };
  // The shaft in a ring room is the clearest place for its number.
  if (room.shape === 'ring' || containsCell(room, Math.floor(middle.x), Math.floor(middle.y))) {
    return middle;
  }
  const distance = ([x, y]: [number, number]) => Math.hypot(x + 0.5 - middle.x, y + 0.5 - middle.y);
  const [x, y] = floorCells(room).sort((a, b) => distance(a) - distance(b))[0]!;
  return { x: x + 0.5, y: y + 0.5 };
}

export function rollRoomShape(
  preferred: RoomShape[],
  role: RoomRole = 'normal',
  rng: Rng = Math.random
): { shape: RoomShape; variant: number; width: number; height: number } {
  // Mostly shapes that suit the theme, with the odd surprise.
  let shape = rng() < 0.8 && preferred.length ? pick(preferred, rng) : pick(ROOM_SHAPES, rng).id;
  const variant = rollInt(0, 999, rng);

  let width: number;
  let height: number;
  const size = rng();
  if (role === 'boss') {
    [width, height] = [rollInt(8, 11, rng), rollInt(7, 10, rng)];
  } else if (size < 0.2) {
    [width, height] = [rollInt(3, 5, rng), rollInt(3, 5, rng)];
  } else if (size < 0.75) {
    [width, height] = [rollInt(5, 8, rng), rollInt(4, 7, rng)];
  } else if (size < 0.9) {
    [width, height] = [rollInt(8, 11, rng), rollInt(7, 9, rng)];
  } else {
    // A long hall or gallery, running either way.
    const long = rollInt(10, 13, rng);
    const narrow = rollInt(3, 5, rng);
    [width, height] = rng() < 0.5 ? [long, narrow] : [narrow, long];
    shape = narrow === 5 && rng() < 0.5 ? 'pillared' : 'rectangle';
  }
  const info = shapeInfo(shape);
  return {
    shape,
    variant,
    width: Math.max(width, info.width),
    height: Math.max(height, info.height),
  };
}
