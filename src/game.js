// Lantern Hedge — game state, movement, tools and the run clock.
//
// A run: gather 3 sunseeds, open the golden gate, step through. The clock
// and the step counter never stop while a garden is live; thorns add
// seconds, shears cut hedges, oil keeps the lantern (and the map) bright.

import { GARDENS, SEEDS_TO_OPEN, formatTime, formatPar } from './levels.js';
import { growGarden, tileAt, TILE_HEDGE, TILE_FLOOR, cellCentre, findRoute, cellDistances } from './maze.js';
import { drawStage, TILE_PX } from './render.js';
import { drawMinimap, minimapGeometry } from './minimap.js';
import { GardenSounds } from './audio.js';
import { stageShot } from './shots.js';

const stage = document.getElementById('stage');
const stageCtx = stage.getContext('2d');
const minimap = document.getElementById('minimap');
const minimapCtx = minimap.getContext('2d');
const sounds = new GardenSounds();
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');

const els = Object.fromEntries(
  ['level-name', 'stat-time', 'stat-par', 'stat-steps', 'stat-seeds', 'stat-objective',
   'oil-fill', 'stat-oil', 'stat-score', 'stat-mapped', 'map-pct', 'tool-shears',
   'tool-flies', 'garden-list', 'garden-progress', 'overlay', 'overlay-kicker',
   'overlay-title', 'overlay-body', 'overlay-fine', 'btn-start', 'banner',
   'banner-kicker', 'banner-title', 'banner-body', 'foot-best', 'btn-sound']
    .map((id) => [id, document.getElementById(id)]),
);

const state = {
  levelIndex: 0,
  maze: null,
  explored: null,
  player: { x: 1.5, y: 1.5, dirX: 1, dirY: 0, moving: false, walkPhase: 0 },
  playerCell: { cx: 0, cy: 0 },
  camera: { x: 1.5, y: 1.5 },
  phase: 'title', // title | playing | paused | finished
  time: 0,
  steps: 0,
  stepCarry: 0,
  seeds: 0,
  gateOpen: false,
  oil: 1,
  score: 0,
  fireflies: 0,
  shearsHeld: 0,
  route: [],
  particles: [],
  floaters: [],
  animT: 0,
  bannerUntil: 0,
  thornCooldown: 0,
  bumpCooldown: 0,
  bests: GARDENS.map(() => null),
  totalScore: 0,
};

const keys = new Set();
let lastFrame = performance.now();
let hudClock = 0;

function loadGarden(index) {
  state.levelIndex = index;
  state.maze = growGarden(GARDENS[index]);
  state.explored = new Uint8Array(state.maze.wide * state.maze.tall);
  const start = cellCentre(state.maze.start.cx, state.maze.start.cy);
  state.player.x = start.x;
  state.player.y = start.y;
  state.player.dirX = 1;
  state.player.dirY = 0;
  state.player.moving = false;
  state.camera.x = start.x;
  state.camera.y = start.y;
  state.time = 0;
  state.steps = 0;
  state.stepCarry = 0;
  state.seeds = 0;
  state.gateOpen = false;
  state.oil = 1;
  state.score = 0;
  state.fireflies = 0;
  state.shearsHeld = 0;
  state.route = [];
  state.particles = [];
  state.floaters = [];
  revealAroundPlayer();
  syncPlayerCell();
  refreshHud(true);
  refreshGardenList();
}

function syncPlayerCell() {
  const { wide, tall } = state.maze;
  state.playerCell = {
    cx: Math.min(wide - 1, Math.max(0, Math.floor((state.player.x - 0.5) / 2))),
    cy: Math.min(tall - 1, Math.max(0, Math.floor((state.player.y - 0.5) / 2))),
  };
}

// Ink spreads in a lantern-lit disc, a little further along open passages.
function revealAroundPlayer() {
  const { maze } = state;
  const radius = 2.35 + state.oil * 0.85;
  const pc = state.playerCell;
  for (let cy = Math.max(0, pc.cy - 4); cy <= Math.min(maze.tall - 1, pc.cy + 4); cy++) {
    for (let cx = Math.max(0, pc.cx - 4); cx <= Math.min(maze.wide - 1, pc.cx + 4); cx++) {
      const dx = cx - pc.cx;
      const dy = cy - pc.cy;
      if (dx * dx + dy * dy <= radius * radius) state.explored[cy * maze.wide + cx] = 1;
    }
  }
}

function mappedPercent() {
  let inked = 0;
  for (const cell of state.explored) inked += cell;
  return Math.round((inked / state.explored.length) * 100);
}

function refreshHud(force = false) {
  const garden = GARDENS[state.levelIndex];
  els['level-name'].textContent = `Garden ${state.levelIndex + 1} · ${garden.name}`;
  els['stat-time'].textContent = formatTime(state.time);
  els['stat-par'].textContent = `par ${formatPar(garden.parSeconds)}`;
  els['stat-steps'].textContent = String(state.steps);
  els['stat-seeds'].textContent = [0, 1, 2].map((i) => (i < state.seeds ? '●' : '○')).join(' ');
  els['stat-objective'].textContent = state.gateOpen ? 'gate open — go!' : `${SEEDS_TO_OPEN - state.seeds} to open the gate`;
  els['oil-fill'].style.width = `${Math.round(state.oil * 100)}%`;
  els['stat-oil'].textContent = state.oil > 0.55 ? 'bright' : state.oil > 0.25 ? 'flickering' : 'guttering — find oil';
  els['stat-score'].textContent = String(state.score + state.totalScore);
  const mapped = mappedPercent();
  els['stat-mapped'].textContent = `mapped ${mapped}%`;
  els['map-pct'].textContent = `${mapped}% mapped`;
  els['tool-shears'].textContent = state.shearsHeld > 0
    ? `${state.shearsHeld} pair${state.shearsHeld > 1 ? 's' : ''} ready — face a hedge`
    : 'none yet — dead ends hide them';
  els['tool-flies'].textContent = `${state.fireflies} gathered · +25 each`;
  if (force) els['garden-progress'].textContent = `${state.levelIndex + 1} / ${GARDENS.length}`;
}

function refreshGardenList() {
  els['garden-list'].innerHTML = GARDENS.map((garden, i) => {
    const best = state.bests[i];
    const cls = i === state.levelIndex ? 'current' : best ? 'done' : '';
    const mark = best ? '✓' : i === state.levelIndex ? '✦' : '·';
    return `<li class="${cls}"><span>${mark} ${garden.name}</span><span class="best">${best ? formatTime(best) : `par ${formatPar(garden.parSeconds)}`}</span></li>`;
  }).join('');
}

function showBanner(kicker, title, body, seconds = 2.6) {
  els['banner-kicker'].textContent = kicker;
  els['banner-title'].textContent = title;
  els['banner-body'].textContent = body;
  els.banner.classList.remove('hidden');
  state.bannerUntil = state.animT + seconds;
}

function burst(x, y, colour, count = 16, speed = 1.6) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed * (0.4 + Math.random() * 0.8),
      vy: Math.sin(angle) * speed * (0.4 + Math.random() * 0.8) - 0.5,
      life: 0.85, maxLife: 0.85,
      size: 2 + Math.random() * 3,
      colour,
    });
  }
}

function floater(x, y, text, colour = '#ffe3a1') {
  state.floaters.push({ x, y, text, colour, life: 1.5 });
}

// Circle-versus-hedge collision, resolved per axis so the keeper slides
// along walls instead of sticking to them.
function collides(x, y) {
  const radius = 0.3;
  const x0 = Math.floor(x - radius);
  const x1 = Math.floor(x + radius);
  const y0 = Math.floor(y - radius);
  const y1 = Math.floor(y + radius);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (tileAt(state.maze, tx, ty) !== TILE_HEDGE) continue;
      const nearX = Math.min(Math.max(x, tx), tx + 1);
      const nearY = Math.min(Math.max(y, ty), ty + 1);
      const dx = x - nearX;
      const dy = y - nearY;
      if (dx * dx + dy * dy < radius * radius) return true;
    }
  }
  return false;
}

function movePlayer(dx, dy, dt) {
  const p = state.player;
  const beforeX = p.x;
  const beforeY = p.y;
  if (!collides(p.x + dx, p.y)) p.x += dx;
  if (!collides(p.x, p.y + dy)) p.y += dy;
  const travelled = Math.hypot(p.x - beforeX, p.y - beforeY);
  p.moving = travelled > 0.001;
  if (p.moving) {
    p.walkPhase += dt * 11;
    state.stepCarry += travelled;
    while (state.stepCarry >= 0.92) {
      state.stepCarry -= 0.92;
      state.steps++;
      sounds.step();
    }
    syncPlayerCell();
    revealAroundPlayer();
  }
  return travelled;
}

function update(dt) {
  state.animT += dt;
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 1.1 * dt;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const item of state.floaters) {
    item.y -= dt * 0.55;
    item.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.bannerUntil && state.animT > state.bannerUntil) {
    els.banner.classList.add('hidden');
    state.bannerUntil = 0;
  }
  if (state.phase !== 'playing') return;

  const garden = GARDENS[state.levelIndex];
  state.time += dt;
  state.oil = Math.max(0, state.oil - dt / garden.oilSeconds);
  state.thornCooldown = Math.max(0, state.thornCooldown - dt);
  state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);

  let inputX = 0;
  let inputY = 0;
  if (keys.has('arrowleft') || keys.has('a')) inputX -= 1;
  if (keys.has('arrowright') || keys.has('d')) inputX += 1;
  if (keys.has('arrowup') || keys.has('w')) inputY -= 1;
  if (keys.has('arrowdown') || keys.has('s')) inputY += 1;

  const hurrying = keys.has('shift');
  const onThorns = state.maze.thorns.has(Math.floor(state.player.y) * state.maze.cols + Math.floor(state.player.x));
  let speed = hurrying ? 6.4 : 4.35;
  if (state.oil <= 0) speed *= 0.72;
  if (onThorns) speed *= 0.55;

  if (inputX || inputY) {
    state.route = [];
    const length = Math.hypot(inputX, inputY);
    inputX /= length;
    inputY /= length;
    state.player.dirX = inputX;
    state.player.dirY = inputY;
    const moved = movePlayer(inputX * speed * dt, inputY * speed * dt, dt);
    if (moved < speed * dt * 0.25 && state.bumpCooldown <= 0) {
      sounds.bump();
      state.bumpCooldown = 0.35;
    }
  } else if (state.route.length) {
    strollRoute(speed, dt);
  } else {
    state.player.moving = false;
  }

  if (onThorns && state.player.moving && state.thornCooldown <= 0) {
    state.time += 2;
    state.thornCooldown = 1.1;
    sounds.thorn();
    floater(state.player.x, state.player.y - 0.9, '+2s thorns!', '#f0a08c');
    burst(state.player.x, state.player.y, '#b3543f', 8, 1.1);
  }

  collectItems();
  checkGate();

  // Camera glides after the keeper, clamped so the hedge fills the frame.
  const targetX = clampCamera(state.player.x, stage.width, state.maze.cols);
  const targetY = clampCamera(state.player.y, stage.height, state.maze.rows);
  const ease = 1 - Math.pow(0.0015, dt);
  state.camera.x += (targetX - state.camera.x) * ease;
  state.camera.y += (targetY - state.camera.y) * ease;

  hudClock += dt;
  if (hudClock > 0.08) {
    hudClock = 0;
    refreshHud();
  }
}

function clampCamera(value, pixels, tiles) {
  const half = pixels / TILE_PX / 2;
  if (tiles <= half * 2) return tiles / 2;
  return Math.min(Math.max(value, half - 1.2), tiles - half + 1.2);
}

function strollRoute(speed, dt) {
  const target = state.route[0];
  const dx = target.x - state.player.x;
  const dy = target.y - state.player.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.12) {
    state.route.shift();
    return;
  }
  state.player.dirX = dx / distance;
  state.player.dirY = dy / distance;
  const step = Math.min(distance, speed * dt);
  movePlayer((dx / distance) * step, (dy / distance) * step, dt);
}

function collectItems() {
  for (const item of state.maze.items) {
    if (item.taken) continue;
    const centre = cellCentre(item.cx, item.cy);
    if (Math.hypot(state.player.x - centre.x, state.player.y - centre.y) > 0.72) continue;
    item.taken = true;
    if (item.kind === 'seed') {
      state.seeds++;
      state.score += 150;
      sounds.seed(state.seeds);
      burst(centre.x, centre.y, '#ffd968', 26, 2.2);
      floater(centre.x, centre.y - 1, `Sunseed ${state.seeds} of ${SEEDS_TO_OPEN}`);
      if (state.seeds >= SEEDS_TO_OPEN && !state.gateOpen) {
        state.gateOpen = true;
        sounds.gateOpen();
        showBanner('THE GATE IS OPEN', 'Follow the golden light', 'Three sunseeds hum in your satchel. The compass chevron points home.');
      } else {
        showBanner('SUNSEED GATHERED', `${state.seeds} of ${SEEDS_TO_OPEN} in the satchel`, 'The gate sockets kindle, one by one.', 1.8);
      }
    } else if (item.kind === 'oil') {
      state.oil = Math.min(1, state.oil + 0.45);
      state.score += 40;
      sounds.oil();
      burst(centre.x, centre.y, '#7fd4c1', 14, 1.4);
      floater(centre.x, centre.y - 1, '+ oil', '#a9e8da');
    } else if (item.kind === 'shears') {
      state.shearsHeld++;
      state.score += 60;
      sounds.shearsPickup();
      burst(centre.x, centre.y, '#dfe7ef', 14, 1.4);
      floater(centre.x, centre.y - 1, 'Shears! Space snips a hedge', '#e8eef5');
    } else if (item.kind === 'firefly') {
      state.fireflies++;
      state.score += 25;
      sounds.firefly();
      burst(centre.x, centre.y, '#fff3a1', 10, 1.1);
      floater(centre.x, centre.y - 0.9, '+25');
    }
    refreshHud();
  }
}

function checkGate() {
  if (!state.gateOpen) return;
  const gate = cellCentre(state.maze.gate.cx, state.maze.gate.cy);
  if (Math.hypot(state.player.x - gate.x, state.player.y - gate.y) < 0.78) finishGarden();
}

function finishGarden() {
  const garden = GARDENS[state.levelIndex];
  state.phase = 'finished';
  state.route = [];
  const timeBonus = Math.max(0, Math.round((garden.parSeconds - state.time) * 6));
  const mapBonus = mappedPercent() * 2;
  state.score += 300 + timeBonus + mapBonus;
  const previousBest = state.bests[state.levelIndex];
  const isBest = !previousBest || state.time < previousBest;
  if (isBest) state.bests[state.levelIndex] = state.time;
  sounds.win();
  const gate = cellCentre(state.maze.gate.cx, state.maze.gate.cy);
  burst(gate.x, gate.y, '#ffd968', 60, 3);
  burst(gate.x, gate.y, '#79bd7d', 36, 2.2);
  refreshHud(true);
  refreshGardenList();

  const stars = state.time <= garden.parSeconds ? 3 : state.time <= garden.parSeconds * 1.45 ? 2 : 1;
  const last = state.levelIndex >= GARDENS.length - 1;
  els['overlay-kicker'].textContent = last ? 'THE WHOLE HEDGE, MAPPED' : `GARDEN ${state.levelIndex + 1} COMPLETE`;
  els['overlay-title'].textContent = last ? 'Keeper of the Lantern Hedge' : 'Through the golden gate';
  els['overlay-body'].innerHTML =
    `<div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>` +
    `<div class="result-grid">` +
    `<div><strong>${formatTime(state.time)}</strong><span>TIME · PAR ${formatPar(garden.parSeconds)}</span></div>` +
    `<div><strong>${state.steps}</strong><span>STEPS</span></div>` +
    `<div><strong>${mappedPercent()}%</strong><span>MAPPED</span></div>` +
    `<div><strong>${state.score}</strong><span>GARDEN SCORE</span></div></div>` +
    (isBest ? 'A new best time for this garden. ' : '') +
    (last ? 'Five gardens, five gates — the hedge keeps your ink.' : GARDENS[state.levelIndex + 1].note);
  els['overlay-fine'].textContent = `Fireflies ${state.fireflies} · oil left ${Math.round(state.oil * 100)}% · total score ${state.totalScore + state.score}`;
  els['btn-start'].textContent = last ? 'Walk the hedge again' : `Enter ${GARDENS[state.levelIndex + 1].name}`;
  els['foot-best'].textContent = `${garden.name} best: ${formatTime(state.bests[state.levelIndex])} · par ${formatPar(garden.parSeconds)}`;
  els.overlay.classList.remove('hidden');
}

// Space: snip the hedge tile the keeper faces, if shears are in hand.
function snipHedge() {
  if (state.phase !== 'playing') return;
  const p = state.player;
  const tx = Math.floor(p.x + p.dirX * 0.95);
  const ty = Math.floor(p.y + p.dirY * 0.95);
  const inside = tx > 0 && ty > 0 && tx < state.maze.cols - 1 && ty < state.maze.rows - 1;
  if (!inside || tileAt(state.maze, tx, ty) !== TILE_HEDGE) {
    floater(p.x, p.y - 1, 'Face a hedge to snip it', '#cfd8c2');
    return;
  }
  if (state.shearsHeld <= 0) {
    floater(p.x, p.y - 1, 'No shears — check dead ends', '#f0a08c');
    sounds.bump();
    return;
  }
  state.shearsHeld--;
  state.maze.tiles[ty * state.maze.cols + tx] = TILE_FLOOR;
  state.score += 30;
  sounds.snip();
  burst(tx + 0.5, ty + 0.5, '#4c9a58', 30, 2.4);
  floater(tx + 0.5, ty - 0.4, 'Snip! Shortcut cut', '#bfe3b8');
  revealAroundPlayer();
  refreshHud();
}

function startRun() {
  sounds.wake();
  if (state.phase === 'finished') {
    state.totalScore += state.score;
    const next = state.levelIndex >= GARDENS.length - 1 ? 0 : state.levelIndex + 1;
    if (next === 0) state.totalScore = 0;
    loadGarden(next);
  }
  state.phase = 'playing';
  els.overlay.classList.add('hidden');
  const garden = GARDENS[state.levelIndex];
  showBanner(`GARDEN ${state.levelIndex + 1}`, garden.name, garden.note, 2.4);
  refreshHud(true);
}

function togglePause() {
  sounds.ui();
  if (state.phase === 'playing') {
    state.phase = 'paused';
    els['overlay-kicker'].textContent = 'PAUSED';
    els['overlay-title'].textContent = 'The lantern waits';
    els['overlay-body'].textContent = `Time ${formatTime(state.time)} · steps ${state.steps} · sunseeds ${state.seeds} of ${SEEDS_TO_OPEN}. The clock is stopped with you.`;
    els['overlay-fine'].textContent = 'Press P or the button to walk on.';
    els['btn-start'].textContent = 'Walk on';
    els.overlay.classList.remove('hidden');
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    els.overlay.classList.add('hidden');
  }
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(key)) event.preventDefault();
  sounds.wake();
  if (key === ' ') { snipHedge(); return; }
  if (key === 'p' || key === 'escape') { togglePause(); return; }
  if (key === 'r' && state.phase !== 'title') { loadGarden(state.levelIndex); state.phase = 'playing'; els.overlay.classList.add('hidden'); return; }
  if (key === 'enter' && state.phase !== 'playing') { startRun(); return; }
  keys.add(key === 'shift' ? 'shift' : key);
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

// Click a visible path and the keeper strolls there along the maze —
// keyboard input always takes back control instantly.
stage.addEventListener('pointerdown', (event) => {
  sounds.wake();
  if (state.phase !== 'playing') return;
  const rect = stage.getBoundingClientRect();
  const worldX = state.camera.x + ((event.clientX - rect.left) * (stage.width / rect.width) - stage.width / 2) / TILE_PX;
  const worldY = state.camera.y + ((event.clientY - rect.top) * (stage.height / rect.height) - stage.height / 2) / TILE_PX;
  const target = {
    cx: Math.min(state.maze.wide - 1, Math.max(0, Math.floor((worldX - 0.5) / 2))),
    cy: Math.min(state.maze.tall - 1, Math.max(0, Math.floor((worldY - 0.5) / 2))),
  };
  const route = findRoute(state.maze, state.playerCell.cx, state.playerCell.cy, target.cx, target.cy);
  if (route && route.length > 1) {
    state.route = route.slice(1);
    const end = cellCentre(target.cx, target.cy);
    burst(end.x, end.y, '#ffe3a1', 8, 0.9);
  } else {
    floater(state.player.x, state.player.y - 1, 'No path there — hedges block it', '#f0a08c');
  }
});

// Clicking the parchment strolls to any inked cell — the map you filled
// becomes the route planner. Unexplored ink stays a mystery.
minimap.addEventListener('pointerdown', (event) => {
  sounds.wake();
  if (state.phase !== 'playing') return;
  const rect = minimap.getBoundingClientRect();
  const mx = (event.clientX - rect.left) * (minimap.width / rect.width);
  const my = (event.clientY - rect.top) * (minimap.height / rect.height);
  const { scale, originX, originY } = minimapGeometry(state.maze, minimap.width, minimap.height);
  const target = {
    cx: Math.min(state.maze.wide - 1, Math.max(0, Math.floor(((mx - originX) / scale - 0.5) / 2))),
    cy: Math.min(state.maze.tall - 1, Math.max(0, Math.floor(((my - originY) / scale - 0.5) / 2))),
  };
  if (!state.explored[target.cy * state.maze.wide + target.cx]) {
    floater(state.player.x, state.player.y - 1, 'That ink is not earned yet', '#cfd8c2');
    return;
  }
  const route = findRoute(state.maze, state.playerCell.cx, state.playerCell.cy, target.cx, target.cy);
  if (route && route.length > 1) state.route = route.slice(1);
});

els['btn-start'].addEventListener('click', () => {
  if (state.phase === 'paused') togglePause();
  else startRun();
});
document.getElementById('btn-pause').addEventListener('click', togglePause);
document.getElementById('btn-restart').addEventListener('click', () => {
  if (state.phase === 'title') return;
  loadGarden(state.levelIndex);
  state.phase = 'playing';
  els.overlay.classList.add('hidden');
});
els['btn-sound'].addEventListener('click', () => {
  sounds.enabled = !sounds.enabled;
  els['btn-sound'].classList.toggle('off', !sounds.enabled);
  if (sounds.enabled) { sounds.wake(); sounds.firefly(); }
});

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (!shotName) update(dt);
  else state.animT = 4.2; // frozen, deterministic light for screenshots
  drawStage(stageCtx, state);
  drawMinimap(minimapCtx, state);
  requestAnimationFrame(frame);
}

loadGarden(0);
if (shotName) {
  stageShot(state, shotName, { loadGarden, revealAroundPlayer, syncPlayerCell, refreshHud, showBanner, finishGarden, els });
  refreshHud(true);
  refreshGardenList();
}
requestAnimationFrame(frame);

// A tiny handle for play-testing in the console; harmless in the entry.
window.lanternHedge = { state, loadGarden, cellDistances };
