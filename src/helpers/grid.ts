/**
 * Grid conventions (matching previous years): `grid[y][x]`, y grows downwards,
 * points are `{ x, y }` objects, and string keys are `"x,y"`.
 */
export type Point = { x: number; y: number };

export const UP: Point = { x: 0, y: -1 };
export const RIGHT: Point = { x: 1, y: 0 };
export const DOWN: Point = { x: 0, y: 1 };
export const LEFT: Point = { x: -1, y: 0 };

/** Orthogonal directions clockwise starting up, so `DIRS4[(d + 1) % 4]` turns right. */
export const DIRS4: readonly Point[] = [UP, RIGHT, DOWN, LEFT];

/** All 8 surrounding directions. */
export const DIRS8: readonly Point[] = [
  { x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 },
  { x: -1, y: 0 }, { x: 1, y: 0 },
  { x: -1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 1 },
];

export const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });
export const scale = (p: Point, n: number): Point => ({ x: p.x * n, y: p.y * n });
export const eq = (a: Point, b: Point) => a.x === b.x && a.y === b.y;
export const turnRight = ({ x, y }: Point): Point => ({ x: -y, y: x });
export const turnLeft = ({ x, y }: Point): Point => ({ x: y, y: -x });
export const manhattan = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** Stable string key for using points in Sets/Maps. */
export const key = ({ x, y }: Point) => `${x},${y}`;
export const fromKey = (k: string): Point => {
  const [x, y] = k.split(',').map(Number);
  return { x, y };
};

export const inBounds = <T>(grid: T[][], { x, y }: Point) =>
  y >= 0 && y < grid.length && x >= 0 && x < grid[y].length;

export const at = <T>(grid: T[][], { x, y }: Point): T | undefined => grid[y]?.[x];

export function neighbors<T>(grid: T[][], p: Point, dirs: readonly Point[] = DIRS4): Point[] {
  return dirs.map((d) => add(p, d)).filter((n) => inBounds(grid, n));
}

/** Iterate every cell as [point, value]. */
export function* cells<T>(grid: T[][]): Generator<[Point, T]> {
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) yield [{ x, y }, grid[y][x]];
  }
}

export function findInGrid<T>(grid: T[][], value: T): Point | undefined {
  for (const [p, v] of cells(grid)) if (v === value) return p;
  return undefined;
}

/** Map of "x,y" -> value, handy for sparse grids or when cells hold extra state. */
export function gridToMap<T>(grid: T[][]): Map<string, T> {
  const map = new Map<string, T>();
  for (const [p, v] of cells(grid)) map.set(key(p), v);
  return map;
}

export const printGrid = (grid: unknown[][]) => console.log(grid.map((row) => row.join('')).join('\n'));

export const transpose = <T>(grid: T[][]): T[][] => grid[0].map((_, x) => grid.map((row) => row[x]));
