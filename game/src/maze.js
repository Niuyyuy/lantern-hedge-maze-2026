// Maze growing and route-finding.
//
// A garden is a grid of cells joined by carved passages. For movement and
// drawing it is expanded into tiles: odd/odd tiles are cell floors, the
// tiles between cells are either hedge or open passage, and even/even
// tiles are hedge posts. One tile is one unit of player space.

import { makeRng } from './random.js';

export const TILE_HEDGE = 1;
export const TILE_FLOOR = 0;

export function growGarden(garden) {
  const rng = makeRng(garden.seed);
  const wide = garden.cellsWide;
  const tall = garden.cellsTall;
  const cols = wide * 2 + 1;
  const rows = tall * 2 + 1;
  const tiles = new Uint8Array(cols * rows).fill(TILE_HEDGE);
  const at = (x, y) => y * cols + x;
  const carve = (x, y) => { tiles[at(x, y)] = TILE_FLOOR; };

  // Recursive-backtracker spanning tree over the cells.
  const visited = new Uint8Array(wide * tall);
  const stack = [[0, tall - 1]];
  visited[(tall - 1) * wide] = 1;
  carve(1, (tall - 1) * 2 + 1);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < wide && ny < tall && !visited[ny * wide + nx]);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = rng.pick(options);
    visited[ny * wide + nx] = 1;
    carve(cx * 2 + 1 + dx, cy * 2 + 1 + dy); // the hedge between the cells
    carve(nx * 2 + 1, ny * 2 + 1);
    stack.push([nx, ny]);
  }

  // Knock extra holes so the garden has loops: a wrong turn can become a
  // shortcut instead of a dead end, and shears are a choice, not a key.
  let loops = garden.loops;
  let guard = 0;
  while (loops > 0 && guard++ < 4000) {
    const cx = rng.int(0, wide - 1);
    const cy = rng.int(0, tall - 1);
    const [dx, dy] = rng.pick(dirs);
    const nx = cx + dx;
    const ny = cy + dy;
    if (nx < 0 || ny < 0 || nx >= wide || ny >= tall) continue;
    const tx = cx * 2 + 1 + dx;
    const ty = cy * 2 + 1 + dy;
    if (tiles[at(tx, ty)] === TILE_FLOOR) continue;
    carve(tx, ty);
    loops--;
  }

  const start = { cx: 0, cy: tall - 1 };
  const gate = { cx: wide - 1, cy: 0 };
  const maze = {
    garden, wide, tall, cols, rows, tiles, start, gate,
    items: [], thorns: new Set(),
  };
  placeTreasures(maze, rng);
  return maze;
}

export function tileAt(maze, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= maze.cols || ty >= maze.rows) return TILE_HEDGE;
  return maze.tiles[ty * maze.cols + tx];
}

export function cellCentre(cx, cy) {
  return { x: cx * 2 + 1.5, y: cy * 2 + 1.5 };
}

export function cellOfPoint(x, y) {
  return {
    cx: Math.min(Math.max(Math.floor((x - 0.5) / 2), 0), 999),
    cy: Math.min(Math.max(Math.floor((y - 0.5) / 2), 0), 999),
  };
}

// Breadth-first distances over cells, through open passages.
export function cellDistances(maze, fromCx, fromCy) {
  const { wide, tall } = maze;
  const dist = new Int32Array(wide * tall).fill(-1);
  const queue = [[fromCx, fromCy]];
  dist[fromCy * wide + fromCx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [cx, cy] = queue[head];
    const d = dist[cy * wide + cx];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= wide || ny >= tall) continue;
      if (dist[ny * wide + nx] !== -1) continue;
      if (tileAt(maze, cx * 2 + 1 + dx, cy * 2 + 1 + dy) === TILE_HEDGE) continue;
      dist[ny * wide + nx] = d + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

// A walkable route between two cells as tile-space waypoints (cell centres),
// or null when hedges block every way.
export function findRoute(maze, fromCx, fromCy, toCx, toCy) {
  const { wide, tall } = maze;
  const prev = new Int32Array(wide * tall).fill(-2);
  const queue = [[fromCx, fromCy]];
  prev[fromCy * wide + fromCx] = -1;
  for (let head = 0; head < queue.length; head++) {
    const [cx, cy] = queue[head];
    if (cx === toCx && cy === toCy) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= wide || ny >= tall) continue;
      if (prev[ny * wide + nx] !== -2) continue;
      if (tileAt(maze, cx * 2 + 1 + dx, cy * 2 + 1 + dy) === TILE_HEDGE) continue;
      prev[ny * wide + nx] = cy * wide + cx;
      queue.push([nx, ny]);
    }
  }
  if (prev[toCy * wide + toCx] === -2) return null;
  const cells = [];
  let cursor = toCy * wide + toCx;
  while (cursor !== -1) {
    cells.push({ cx: cursor % wide, cy: Math.floor(cursor / wide) });
    cursor = prev[cursor];
  }
  cells.reverse();
  return cells.map(({ cx, cy }) => cellCentre(cx, cy));
}

// Shortest walking distance in cells from the start to the gate — the
// spine every par time is judged against.
export function solutionLength(maze) {
  const dist = cellDistances(maze, maze.start.cx, maze.start.cy);
  return dist[maze.gate.cy * maze.wide + maze.gate.cx];
}

function deadEnds(maze) {
  const ends = [];
  for (let cy = 0; cy < maze.tall; cy++) {
    for (let cx = 0; cx < maze.wide; cx++) {
      let open = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (tileAt(maze, cx * 2 + 1 + dx, cy * 2 + 1 + dy) === TILE_FLOOR) open++;
      }
      if (open === 1) ends.push({ cx, cy });
    }
  }
  return ends;
}

// Sunseeds sit far from the start and far from each other, so the route to
// the gate bends through the whole garden. Tools and oil favour dead ends:
// a wrong turn should pay something back.
function placeTreasures(maze, rng) {
  const { garden, wide, tall } = maze;
  const fromStart = cellDistances(maze, maze.start.cx, maze.start.cy);
  const taken = new Set([maze.start.cy * wide + maze.start.cx, maze.gate.cy * wide + maze.gate.cx]);
  const claim = (cx, cy) => taken.add(cy * wide + cx);
  const free = (cx, cy) => !taken.has(cy * wide + cx);

  const farCells = [];
  for (let cy = 0; cy < tall; cy++) {
    for (let cx = 0; cx < wide; cx++) {
      if (free(cx, cy)) farCells.push({ cx, cy, d: fromStart[cy * wide + cx] });
    }
  }
  farCells.sort((a, b) => b.d - a.d);

  const seeds = [];
  for (const cell of farCells) {
    if (seeds.length >= 3) break;
    const spread = seeds.every((s) => Math.abs(s.cx - cell.cx) + Math.abs(s.cy - cell.cy) >= Math.floor(wide / 3));
    if (!spread) continue;
    seeds.push(cell);
    claim(cell.cx, cell.cy);
    maze.items.push({ kind: 'seed', cx: cell.cx, cy: cell.cy, taken: false });
  }
  // Extremely defensive: a tiny garden still gets its three seeds.
  for (const cell of farCells) {
    if (seeds.length >= 3) break;
    if (!free(cell.cx, cell.cy)) continue;
    seeds.push(cell);
    claim(cell.cx, cell.cy);
    maze.items.push({ kind: 'seed', cx: cell.cx, cy: cell.cy, taken: false });
  }

  const ends = rng.shuffle(deadEnds(maze).filter(({ cx, cy }) => free(cx, cy)));
  const scatter = (kind, count, pool) => {
    let placed = 0;
    for (const cell of pool) {
      if (placed >= count) break;
      if (!free(cell.cx, cell.cy)) continue;
      claim(cell.cx, cell.cy);
      maze.items.push({ kind, cx: cell.cx, cy: cell.cy, taken: false });
      placed++;
    }
    return placed;
  };
  const anywhere = rng.shuffle(farCells.filter(({ cx, cy }) => free(cx, cy) && fromStart[cy * wide + cx] > 3));
  scatter('shears', garden.shears, ends.concat(anywhere));
  scatter('oil', garden.oilFlasks, ends.concat(anywhere));
  scatter('firefly', garden.fireflies, anywhere);

  // Thorns grow on passage tiles a hurried route is likely to cross: never
  // beside the start, never on the gate's doorstep.
  let thornGuard = 0;
  while (maze.thorns.size < garden.thorns && thornGuard++ < 3000) {
    const cx = rng.int(0, wide - 1);
    const cy = rng.int(0, tall - 1);
    if (fromStart[cy * wide + cx] < 5) continue;
    if (cx === maze.gate.cx && cy === maze.gate.cy) continue;
    const tx = cx * 2 + 1;
    const ty = cy * 2 + 1;
    if (maze.items.some((item) => item.cx === cx && item.cy === cy)) continue;
    maze.thorns.add(ty * maze.cols + tx);
  }
}
