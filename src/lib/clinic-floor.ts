import type { Person } from '../data/hospital';

export type Point = { x: number; y: number };
export const entrance = { x: 500, y: 546 };
// The floor artwork is 1000 × 625 in game coordinates. A point is the
// player's shoe position. Pins sit over equipment, goals on the nearby floor.
export const desks = {
  xiuxia: { pin: [138, 108], x: 246, y: 209 },
  wei: { pin: [500, 76], x: 500, y: 177 },
  zhao: { pin: [848, 108], x: 746, y: 211 },
  chen: { pin: [105, 319], x: 250, y: 339 },
  li: { pin: [895, 319], x: 749, y: 338 },
  zhou: { pin: [156, 503], x: 330, y: 466 },
  xiaolu: { pin: [810, 504], x: 664, y: 466 },
} satisfies Record<Person, Point & { pin: [number, number] }>;

export function walkable({ x, y }: Point) {
  if (x < 224 || x > 768 || y < 145 || y > 586) return false;
  if (y < 192 && (x < 355 || x > 645)) return false;
  if (y > 547 && (x < 433 || x > 564)) return false;
  if (y > 420 && (x < 316 || x > 682)) return false;
  // Allow a little extra space to walk around the canopy.
  return ((x - 497) / 76) ** 2 + ((y - 302) / 84) ** 2 >= 1;
}

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function nearby(point: Point) {
  let nearest: Person | null = null;
  let best = 104;
  for (const key of Object.keys(desks) as Person[]) {
    const d = distance(point, desks[key]);
    if (d < best) {
      nearest = key;
      best = d;
    }
  }
  return nearest;
}

// Substep on slow frames, sliding along the edge instead of tunnelling through
// a desk when a diagonal movement collides.
export function move(p: Point, dx: number, dy: number) {
  const count = Math.ceil(Math.hypot(dx, dy) / 3);
  let { x, y } = p;
  for (let i = 0; i < count; i++) {
    if (walkable({ x: x + dx / count, y })) x += dx / count;
    if (walkable({ x, y: y + dy / count })) y += dy / count;
  }
  return { x, y };
}

// Visibility graph for the handful of fixed obstacles. Only computed on a
// tap or when the objective changes, never on every animation frame.
const corners: Point[] = [
  [370, 201],
  [620, 201],
  [370, 401],
  [620, 401],
  [420, 204],
  [575, 204],
  [423, 395],
  [575, 395],
  [455, 504],
  [545, 504],
  [328, 400],
  [666, 400],
].map(([x, y]) => ({ x, y }));
function visible(a: Point, b: Point) {
  const n = Math.ceil(distance(a, b) / 2);
  for (let i = 1; i < n; i++) {
    if (!walkable({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })) return false;
  }
  return true;
}
export function route(from: Point, to: Point): Point[] {
  if (!walkable(to)) return [];
  if (visible(from, to)) return [to];
  const points = [from, to, ...corners];
  const cost = points.map(() => Infinity);
  const prev = points.map(() => -1);
  const seen = new Set<number>();
  cost[0] = 0;
  while (true) {
    let i = -1;
    for (let j = 0; j < points.length; j++) {
      if (!seen.has(j) && cost[j] < (i === -1 ? Infinity : cost[i])) i = j;
    }
    if (i < 0) return [];
    if (i === 1) break;
    seen.add(i);
    for (let j = 0; j < points.length; j++) {
      const next = cost[i] + distance(points[i], points[j]);
      if (!seen.has(j) && next < cost[j] && visible(points[i], points[j])) {
        cost[j] = next;
        prev[j] = i;
      }
    }
  }
  const output: Point[] = [];
  for (let i = 1; i > 0; i = prev[i]) output.unshift(points[i]);
  return output;
}
