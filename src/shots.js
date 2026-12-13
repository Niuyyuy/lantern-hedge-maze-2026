// Deterministic screenshot staging. Each ?shot= scene is a real state of
// the game — same maze, same keeper, same map — frozen at a moment that
// shows the maze, the marked gate, the filling map and the counted run.

import { cellCentre, cellDistances, findRoute, tileAt, TILE_FLOOR } from './maze.js';

export function stageShot(state, name, api) {
  if (name === 'mid') return stageMid(state, api);
  if (name === 'exit') return stageExit(state, api);
  if (name === 'finish') return stageFinish(state, api);
  return stageStart(state, api);
}

function placeKeeper(state, api, cx, cy, dirX = 1, dirY = 0) {
  const centre = cellCentre(cx, cy);
  state.player.x = centre.x;
  state.player.y = centre.y;
  state.player.dirX = dirX;
  state.player.dirY = dirY;
  state.player.moving = true;
  state.player.walkPhase = 2.1;
  api.syncPlayerCell();
  api.revealAroundPlayer();
  frameCamera(state);
}

function frameCamera(state) {
  const halfW = 868 / 46 / 2;
  const halfH = 624 / 46 / 2;
  state.camera.x = clamp(state.player.x, halfW - 1.2, state.maze.cols - halfW + 1.2);
  state.camera.y = clamp(state.player.y, halfH - 1.2, state.maze.rows - halfH + 1.2);
}

function clamp(value, lo, hi) {
  return hi < lo ? (lo + hi) / 2 : Math.min(Math.max(value, lo), hi);
}

// Ink every cell whose walking distance from the start is within reach —
// the map looks exactly as it would after a real run to that depth.
function inkToDepth(state, depth) {
  const dist = cellDistances(state.maze, state.maze.start.cx, state.maze.start.cy);
  for (let i = 0; i < dist.length; i++) {
    if (dist[i] >= 0 && dist[i] <= depth) state.explored[i] = 1;
  }
  return dist;
}

function cellAtDepth(state, dist, wanted) {
  let best = null;
  let bestGap = Infinity;
  for (let cy = 0; cy < state.maze.tall; cy++) {
    for (let cx = 0; cx < state.maze.wide; cx++) {
      const d = dist[cy * state.maze.wide + cx];
      if (d < 0) continue;
      const gap = Math.abs(d - wanted);
      if (gap < bestGap) { bestGap = gap; best = { cx, cy, d }; }
    }
  }
  return best;
}

function seedItemsByDepth(state, dist) {
  return state.maze.items
    .filter((item) => item.kind === 'seed')
    .sort((a, b) => dist[a.cy * state.maze.wide + a.cx] - dist[b.cy * state.maze.wide + b.cx]);
}

function routeTo(state, cx, cy) {
  const route = findRoute(state.maze, state.playerCell.cx, state.playerCell.cy, cx, cy);
  state.route = route && route.length > 1 ? route.slice(1) : [];
  if (state.route.length) {
    const next = state.route[0];
    const dx = next.x - state.player.x;
    const dy = next.y - state.player.y;
    const length = Math.hypot(dx, dy) || 1;
    state.player.dirX = dx / length;
    state.player.dirY = dy / length;
  }
}

function stageStart(state, api) {
  // The cover scene: already deep into garden 1 — map half inked, one
  // sunseed in the satchel, chalk route dotted toward the next one.
  api.loadGarden(0);
  const dist = cellDistances(state.maze, state.maze.start.cx, state.maze.start.cy);
  const maxDepth = Math.max(...dist);
  inkToDepth(state, Math.round(maxDepth * 0.58));
  const here = cellAtDepth(state, dist, Math.round(maxDepth * 0.46));
  placeKeeper(state, api, here.cx, here.cy);
  const seeds = seedItemsByDepth(state, dist);
  seeds[0].taken = true;
  state.seeds = 1;
  let fliesTaken = 0;
  for (const item of state.maze.items) {
    if (item.kind === 'firefly' && fliesTaken < 4) { item.taken = true; fliesTaken++; }
  }
  routeTo(state, seeds[1].cx, seeds[1].cy);
  state.phase = 'playing';
  state.time = 41.6;
  state.steps = 96;
  state.oil = 0.79;
  state.score = 265;
  state.fireflies = 4;
  api.els.overlay.classList.add('hidden');
  api.els.banner.classList.add('hidden');
}

function stageMid(state, api) {
  api.loadGarden(1);
  const dist = cellDistances(state.maze, state.maze.start.cx, state.maze.start.cy);
  const maxDepth = Math.max(...dist);
  const here = cellAtDepth(state, dist, Math.round(maxDepth * 0.52));
  inkToDepth(state, here.d + 6);
  placeKeeper(state, api, here.cx, here.cy);
  const seeds = seedItemsByDepth(state, dist);
  seeds[0].taken = true;
  seeds[1].taken = true;
  let fliesTaken = 0;
  for (const item of state.maze.items) {
    if (item.kind === 'firefly' && fliesTaken < 5) { item.taken = true; fliesTaken++; }
  }
  state.seeds = 2;
  routeTo(state, seeds[2].cx, seeds[2].cy);
  state.phase = 'playing';
  state.time = 58.4;
  state.steps = 137;
  state.oil = 0.68;
  state.score = 485;
  state.fireflies = 5;
  state.shearsHeld = 1;
  api.els.overlay.classList.add('hidden');
  api.els.banner.classList.add('hidden');
}

function stageExit(state, api) {
  api.loadGarden(2);
  const dist = cellDistances(state.maze, state.maze.start.cx, state.maze.start.cy);
  const maxDepth = Math.max(...dist);
  inkToDepth(state, Math.round(maxDepth * 0.88));
  for (const item of state.maze.items) {
    if (item.kind === 'seed') item.taken = true;
  }
  state.seeds = 3;
  state.gateOpen = true;
  // Stand on the gate's doorstep: an open neighbour cell of the gate.
  const gate = state.maze.gate;
  const doorstep = [[-1, 0], [0, 1], [1, 0], [0, -1]]
    .map(([dx, dy]) => ({ cx: gate.cx + dx, cy: gate.cy + dy, dx, dy }))
    .find(({ cx, cy, dx, dy }) => cx >= 0 && cy >= 0 && cx < state.maze.wide && cy < state.maze.tall
      && tileAt(state.maze, gate.cx * 2 + 1 + dx, gate.cy * 2 + 1 + dy) === TILE_FLOOR)
    || { cx: gate.cx, cy: gate.cy };
  placeKeeper(state, api, doorstep.cx, doorstep.cy, gate.cx - doorstep.cx, gate.cy - doorstep.cy);
  state.route = [cellCentre(gate.cx, gate.cy)];
  state.phase = 'playing';
  state.time = 141.7;
  state.steps = 289;
  state.oil = 0.44;
  state.score = 920;
  state.fireflies = 9;
  state.shearsHeld = 1;
  api.els.overlay.classList.add('hidden');
  // No banner here: the open gate and its sign carry the scene.
  api.els.banner.classList.add('hidden');
}

function stageFinish(state, api) {
  api.loadGarden(0);
  const dist = cellDistances(state.maze, state.maze.start.cx, state.maze.start.cy);
  const maxDepth = Math.max(...dist);
  inkToDepth(state, Math.round(maxDepth * 0.92));
  for (const item of state.maze.items) {
    if (item.kind === 'seed') item.taken = true;
  }
  state.seeds = 3;
  state.gateOpen = true;
  placeKeeper(state, api, state.maze.gate.cx, state.maze.gate.cy, 0, -1);
  state.player.moving = false;
  state.time = 68.2;
  state.steps = 174;
  state.oil = 0.57;
  state.score = 610;
  state.fireflies = 7;
  api.finishGarden();
}
