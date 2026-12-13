// Drawing the garden: stone paths, leafy hedges, the lantern keeper, the
// golden gate, and the warm pool of light that follows the player.

import { TILE_HEDGE, tileAt, cellCentre } from './maze.js';
import { tileNoise } from './random.js';

export const TILE_PX = 46;

const PALETTE = {
  soil: '#132219',
  stoneA: '#8d8271',
  stoneB: '#7c7261',
  stoneEdge: '#5d5546',
  hedgeDark: '#173d24',
  hedge: '#1f5230',
  hedgeLight: '#2e7040',
  leaf: '#4c9a58',
  leafPale: '#79bd7d',
  gold: '#f2c14e',
  goldSoft: '#ffe3a1',
  cream: '#fff3cf',
};

export function drawStage(ctx, state) {
  const { width, height } = ctx.canvas;
  const cam = state.camera;
  const toX = (wx) => (wx - cam.x) * TILE_PX + width / 2;
  const toY = (wy) => (wy - cam.y) * TILE_PX + height / 2;

  ctx.fillStyle = PALETTE.soil;
  ctx.fillRect(0, 0, width, height);
  drawGround(ctx, state, toX, toY);
  drawRoute(ctx, state, toX, toY);
  drawGate(ctx, state, toX, toY);
  drawItems(ctx, state, toX, toY);
  drawThorns(ctx, state, toX, toY);
  drawHedges(ctx, state, toX, toY);
  drawAmbientFireflies(ctx, state, toX, toY);
  drawParticles(ctx, state, toX, toY);
  drawKeeper(ctx, state, toX, toY);
  drawLanternLight(ctx, state, toX, toY);
  drawFloaters(ctx, state, toX, toY);
  drawGateCompass(ctx, state, toX, toY);
  drawGateSign(ctx, state, toX, toY);
}

function visibleTiles(state, ctx) {
  const halfW = ctx.canvas.width / TILE_PX / 2 + 1;
  const halfH = ctx.canvas.height / TILE_PX / 2 + 1;
  return {
    x0: Math.floor(state.camera.x - halfW), x1: Math.ceil(state.camera.x + halfW),
    y0: Math.floor(state.camera.y - halfH), y1: Math.ceil(state.camera.y + halfH),
  };
}

function drawGround(ctx, state, toX, toY) {
  const { maze } = state;
  const view = visibleTiles(state, ctx);
  for (let ty = view.y0; ty <= view.y1; ty++) {
    for (let tx = view.x0; tx <= view.x1; tx++) {
      const px = toX(tx);
      const py = toY(ty);
      if (tileAt(maze, tx, ty) === TILE_HEDGE) {
        ctx.fillStyle = '#0e1d13';
        ctx.fillRect(px, py, TILE_PX + 1, TILE_PX + 1);
        continue;
      }
      const n = tileNoise(tx, ty, 3);
      ctx.fillStyle = n > 0.5 ? PALETTE.stoneA : PALETTE.stoneB;
      ctx.fillRect(px, py, TILE_PX + 1, TILE_PX + 1);
      // Flagstone seams and a worn centre stone.
      ctx.strokeStyle = 'rgba(70,62,48,.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 3, py + 3, TILE_PX - 6, TILE_PX - 6);
      ctx.fillStyle = `rgba(255,244,214,${0.05 + n * 0.07})`;
      ctx.beginPath();
      ctx.ellipse(px + TILE_PX * (0.32 + n * 0.36), py + TILE_PX * 0.52, TILE_PX * 0.2, TILE_PX * 0.13, n, 0, Math.PI * 2);
      ctx.fill();
      if (n > 0.82) { // a tuft of grass in the seam
        ctx.strokeStyle = '#4c7a45';
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(px + TILE_PX / 2 + i * 4, py + TILE_PX - 6);
          ctx.quadraticCurveTo(px + TILE_PX / 2 + i * 7, py + TILE_PX - 15, px + TILE_PX / 2 + i * 9, py + TILE_PX - 20);
          ctx.stroke();
        }
      }
    }
  }
  // The start is a ring of pale stones, so the way back is always findable.
  const start = cellCentre(maze.start.cx, maze.start.cy);
  ctx.strokeStyle = 'rgba(255,243,207,.75)';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.arc(toX(start.x), toY(start.y), TILE_PX * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  label(ctx, 'START', toX(start.x), toY(start.y) + TILE_PX * 1.08, 11, 'rgba(255,243,207,.8)');
}

function drawHedges(ctx, state, toX, toY) {
  const { maze } = state;
  const view = visibleTiles(state, ctx);
  for (let ty = view.y0; ty <= view.y1; ty++) {
    for (let tx = view.x0; tx <= view.x1; tx++) {
      if (tileAt(maze, tx, ty) !== TILE_HEDGE) continue;
      const px = toX(tx);
      const py = toY(ty);
      const n = tileNoise(tx, ty, 7);
      const grad = ctx.createLinearGradient(px, py, px, py + TILE_PX);
      grad.addColorStop(0, PALETTE.hedgeLight);
      grad.addColorStop(0.45, PALETTE.hedge);
      grad.addColorStop(1, PALETTE.hedgeDark);
      ctx.fillStyle = grad;
      roundRect(ctx, px + 1, py + 1, TILE_PX - 2, TILE_PX - 2, 9);
      ctx.fill();
      // Leaf speckle, fixed per tile so the hedge does not shimmer.
      for (let i = 0; i < 9; i++) {
        const lx = px + 5 + tileNoise(tx, ty, 20 + i) * (TILE_PX - 10);
        const ly = py + 5 + tileNoise(tx, ty, 40 + i) * (TILE_PX - 12);
        ctx.fillStyle = i % 3 === 0 ? PALETTE.leafPale : PALETTE.leaf;
        ctx.globalAlpha = 0.5 + tileNoise(tx, ty, 60 + i) * 0.5;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 4.6, 2.7, tileNoise(tx, ty, 80 + i) * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (n > 0.9) { // the odd blossom
        ctx.fillStyle = '#e8a7bf';
        ctx.beginPath();
        ctx.arc(px + TILE_PX * 0.7, py + TILE_PX * 0.3, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PALETTE.goldSoft;
        ctx.beginPath();
        ctx.arc(px + TILE_PX * 0.7, py + TILE_PX * 0.3, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawGate(ctx, state, toX, toY) {
  const { maze, gateOpen, animT } = state;
  const c = cellCentre(maze.gate.cx, maze.gate.cy);
  const px = toX(c.x);
  const py = toY(c.y);
  const pulse = 0.72 + Math.sin(animT * 2.4) * 0.14;
  // Pillar of light, visible down the corridor.
  const beam = ctx.createLinearGradient(px, py - TILE_PX * 3.6, px, py + TILE_PX);
  beam.addColorStop(0, 'rgba(255,227,161,0)');
  beam.addColorStop(1, `rgba(255,211,106,${gateOpen ? 0.62 : 0.36})`);
  ctx.fillStyle = beam;
  ctx.fillRect(px - TILE_PX * 0.78, py - TILE_PX * 3.6, TILE_PX * 1.56, TILE_PX * 4.6);
  // A round halo so the exit reads even as a thumbnail.
  const halo = ctx.createRadialGradient(px, py, 0, px, py, TILE_PX * 2.1);
  halo.addColorStop(0, `rgba(255,214,110,${gateOpen ? 0.5 : 0.3})`);
  halo.addColorStop(1, 'rgba(255,214,110,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(px, py, TILE_PX * 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Stone arch with a golden door.
  ctx.fillStyle = '#7d7159';
  roundRect(ctx, px - TILE_PX * 1.04, py - TILE_PX * 1.18, TILE_PX * 0.38, TILE_PX * 2.34, 8); ctx.fill();
  roundRect(ctx, px + TILE_PX * 0.66, py - TILE_PX * 1.18, TILE_PX * 0.38, TILE_PX * 2.34, 8); ctx.fill();
  roundRect(ctx, px - TILE_PX * 1.1, py - TILE_PX * 1.38, TILE_PX * 2.2, TILE_PX * 0.4, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,227,161,.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, px - TILE_PX * 1.1, py - TILE_PX * 1.38, TILE_PX * 2.2, TILE_PX * 0.4, 10); ctx.stroke();
  const doorGrad = ctx.createLinearGradient(px, py - TILE_PX, px, py + TILE_PX);
  if (gateOpen) {
    doorGrad.addColorStop(0, '#fff6d8');
    doorGrad.addColorStop(1, '#f7b733');
  } else {
    doorGrad.addColorStop(0, '#8a6a24');
    doorGrad.addColorStop(1, '#5f4712');
  }
  ctx.fillStyle = doorGrad;
  roundRect(ctx, px - TILE_PX * 0.65, py - TILE_PX * 0.98, TILE_PX * 1.3, TILE_PX * 2.14, 26);
  ctx.fill();
  ctx.strokeStyle = gateOpen ? '#fff3cf' : 'rgba(242,193,78,.8)';
  ctx.lineWidth = 3;
  roundRect(ctx, px - TILE_PX * 0.65, py - TILE_PX * 0.98, TILE_PX * 1.3, TILE_PX * 2.14, 26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,64,10,.8)';
  ctx.lineWidth = 3;
  for (const off of [-0.28, 0, 0.28]) {
    ctx.beginPath();
    ctx.moveTo(px + TILE_PX * off, py - TILE_PX * 0.8);
    ctx.lineTo(px + TILE_PX * off, py + TILE_PX * 1.0);
    ctx.stroke();
  }
  // Seed sockets across the lintel: filled as sunseeds are gathered.
  for (let i = 0; i < 3; i++) {
    const sx = px + (i - 1) * TILE_PX * 0.48;
    const sy = py - TILE_PX * 1.18;
    ctx.beginPath();
    ctx.arc(sx, sy, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = i < state.seeds ? PALETTE.goldSoft : 'rgba(30,24,10,.75)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = PALETTE.goldSoft;
  ctx.beginPath();
  ctx.arc(px, py - TILE_PX * 0.1, gateOpen ? 20 : 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// The gate sign is drawn last, on its own plate, and steps sideways away
// from the keeper so the two never sit on top of each other.
function drawGateSign(ctx, state, toX, toY) {
  const c = cellCentre(state.maze.gate.cx, state.maze.gate.cy);
  const px = toX(c.x);
  const py = toY(c.y);
  if (px < -90 || py < -90 || px > ctx.canvas.width + 90 || py > ctx.canvas.height + 90) return;
  const keeperX = toX(state.player.x);
  const keeperY = toY(state.player.y);
  let signX = px;
  let signY = py + TILE_PX * 1.62;
  if (Math.abs(keeperX - px) < TILE_PX * 2.6 && Math.abs(keeperY - signY) < TILE_PX * 1.9) {
    signX = px + (keeperX <= px ? TILE_PX * 1.9 : -TILE_PX * 1.9);
  }
  signX = Math.min(Math.max(signX, 118), ctx.canvas.width - 118);
  signY = Math.min(Math.max(signY, 24), ctx.canvas.height - 24);
  label(ctx, state.gateOpen ? '✦ GOLDEN GATE — OPEN ✦' : 'GOLDEN GATE · 3 SUNSEEDS', signX, signY, 15, PALETTE.goldSoft, true);
}

function drawItems(ctx, state, toX, toY) {
  for (const item of state.maze.items) {
    if (item.taken) continue;
    const c = cellCentre(item.cx, item.cy);
    const px = toX(c.x);
    const py = toY(c.y) + Math.sin(state.animT * 2.6 + item.cx * 1.7 + item.cy) * 3;
    if (px < -60 || py < -60 || px > ctx.canvas.width + 60 || py > ctx.canvas.height + 60) continue;
    if (item.kind === 'seed') drawSunseed(ctx, px, py, state.animT);
    else if (item.kind === 'oil') drawOilFlask(ctx, px, py);
    else if (item.kind === 'shears') drawShears(ctx, px, py);
    else if (item.kind === 'firefly') drawFirefly(ctx, px, py, state.animT + item.cx);
  }
}

function glowDot(ctx, px, py, radius, colour) {
  const grad = ctx.createRadialGradient(px, py, 0, px, py, radius);
  grad.addColorStop(0, colour);
  grad.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(px, py, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawSunseed(ctx, px, py, t) {
  glowDot(ctx, px, py, 58, 'rgba(255,205,84,.62)');
  ctx.save();
  ctx.strokeStyle = 'rgba(255,223,142,.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(px, py, 27 + Math.sin(t * 3) * 2.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.sin(t * 1.8) * 0.16);
  ctx.fillStyle = PALETTE.gold;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(4.5, -10);
    ctx.lineTo(-4.5, -10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffdf8e';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#c98f1f';
  ctx.fill();
  ctx.restore();
  label(ctx, 'SUNSEED', px, py + 34, 11, PALETTE.goldSoft, true);
}

function drawOilFlask(ctx, px, py) {
  glowDot(ctx, px, py, 32, 'rgba(127,212,193,.4)');
  ctx.fillStyle = '#2c7a6b';
  roundRect(ctx, px - 9, py - 6, 18, 24, 6); ctx.fill();
  ctx.fillStyle = '#7fd4c1';
  roundRect(ctx, px - 5, py - 15, 10, 10, 3); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,207,.9)';
  ctx.beginPath();
  ctx.moveTo(px, py + 2);
  ctx.quadraticCurveTo(px + 6, py + 10, px, py + 14);
  ctx.quadraticCurveTo(px - 6, py + 10, px, py + 2);
  ctx.fill();
  label(ctx, 'OIL', px, py + 32, 11, '#a9e8da', true);
}

function drawShears(ctx, px, py) {
  glowDot(ctx, px, py, 34, 'rgba(220,230,255,.35)');
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.5);
  ctx.strokeStyle = '#dfe7ef';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-13, -14); ctx.lineTo(12, 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(13, -14); ctx.lineTo(-12, 12); ctx.stroke();
  ctx.strokeStyle = '#c2543f';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(-14, 15, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(14, 15, 6, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
  label(ctx, 'SHEARS', px, py + 36, 11, '#e8eef5', true);
}

function drawFirefly(ctx, px, py, t) {
  const flicker = 0.65 + Math.sin(t * 4.2) * 0.35;
  ctx.save();
  ctx.globalAlpha = flicker;
  glowDot(ctx, px, py, 20, 'rgba(255,236,160,.65)');
  ctx.fillStyle = '#fff7cf';
  ctx.beginPath();
  ctx.arc(px, py, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawThorns(ctx, state, toX, toY) {
  const { maze } = state;
  for (const key of maze.thorns) {
    const tx = key % maze.cols;
    const ty = Math.floor(key / maze.cols);
    const px = toX(tx + 0.5);
    const py = toY(ty + 0.5);
    if (px < -50 || py < -50 || px > ctx.canvas.width + 50 || py > ctx.canvas.height + 50) continue;
    ctx.strokeStyle = '#4a2c20';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const a = tileNoise(tx, ty, 90 + i) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * 15, py + Math.sin(a) * 10);
      ctx.quadraticCurveTo(px, py - 8, px - Math.cos(a) * 15, py - Math.sin(a) * 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#b3543f';
    for (let i = 0; i < 6; i++) {
      const a = tileNoise(tx, ty, 110 + i) * Math.PI * 2;
      const r = 7 + tileNoise(tx, ty, 130 + i) * 12;
      ctx.beginPath();
      ctx.moveTo(px + Math.cos(a) * r, py + Math.sin(a) * r * 0.7 - 7);
      ctx.lineTo(px + Math.cos(a) * r + 3.4, py + Math.sin(a) * r * 0.7 + 2);
      ctx.lineTo(px + Math.cos(a) * r - 3.4, py + Math.sin(a) * r * 0.7 + 2);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawRoute(ctx, state, toX, toY) {
  if (!state.route || state.route.length < 2) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,227,161,.95)';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.setLineDash([1, 12]);
  ctx.beginPath();
  ctx.moveTo(toX(state.player.x), toY(state.player.y));
  for (const point of state.route) ctx.lineTo(toX(point.x), toY(point.y));
  ctx.stroke();
  ctx.setLineDash([]);
  const end = state.route[state.route.length - 1];
  ctx.strokeStyle = PALETTE.goldSoft;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(toX(end.x), toY(end.y), 12 + Math.sin(state.animT * 5) * 2.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawKeeper(ctx, state, toX, toY) {
  const p = state.player;
  const px = toX(p.x);
  const py = toY(p.y);
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.4 : Math.sin(state.animT * 2) * 1.1;
  const lean = p.dirX * 0.1;
  // A breathing gold ring at the keeper's feet: "you" at a glance.
  const ringPulse = 1 + Math.sin(state.animT * 3.2) * 0.07;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,211,106,.28)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(px, py + 19, 30 * ringPulse, 12.5 * ringPulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,227,161,.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(px, py + 19, 30 * ringPulse, 12.5 * ringPulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  glowDot(ctx, px, py - 4, 52, 'rgba(255,214,110,.34)');
  ctx.save();
  ctx.translate(px, py - bob);
  ctx.rotate(lean);
  ctx.scale(1.14, 1.14);
  // Soft shadow stays on the stones.
  ctx.fillStyle = 'rgba(0,0,0,.34)';
  ctx.beginPath();
  ctx.ellipse(0, 22 + bob, 17, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -22, 0, 24);
  cloak.addColorStop(0, '#7a4a8c');
  cloak.addColorStop(1, '#4b2a5e');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(17, -16, 15, 8);
  ctx.quadraticCurveTo(14, 22, 7, 23);
  ctx.lineTo(-8, 23);
  ctx.quadraticCurveTo(-16, 20, -15, 6);
  ctx.quadraticCurveTo(-16, -16, 0, -24);
  ctx.fill();
  // Scarf tails.
  ctx.strokeStyle = '#e0a458';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const sway = Math.sin(p.walkPhase * 0.9 + 1) * 4 - p.dirX * 7;
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.quadraticCurveTo(-15 + sway, 2, -12 + sway, 15);
  ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#5d3872';
  ctx.beginPath();
  ctx.arc(0, -17, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath();
  ctx.arc(p.dirX * 2.4, -15.5 + p.dirY * 1.6, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33231d';
  ctx.beginPath();
  ctx.arc(p.dirX * 2.4 - 3.1, -16 + p.dirY * 1.6, 1.5, 0, Math.PI * 2);
  ctx.arc(p.dirX * 2.4 + 3.1, -16 + p.dirY * 1.6, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a96a4a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(p.dirX * 2.4, -12.4 + p.dirY * 1.6, 3.2, 0.25, Math.PI - 0.25);
  ctx.stroke();
  // Satchel with the sunseeds gathered so far.
  ctx.fillStyle = '#8a5a33';
  roundRect(ctx, -17, 4, 13, 12, 4); ctx.fill();
  for (let i = 0; i < state.seeds; i++) {
    ctx.fillStyle = PALETTE.goldSoft;
    ctx.beginPath();
    ctx.arc(-13.5 + i * 4.6, 7.5, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // The lantern, held out toward the facing direction.
  const lx = 17 + p.dirX * 6;
  const ly = 2 + p.dirY * 5 + Math.sin(p.walkPhase + 0.6) * (p.moving ? 2.4 : 0.8);
  ctx.strokeStyle = '#3d2c17';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(9, -4);
  ctx.quadraticCurveTo(15, -6, lx, ly - 12);
  ctx.stroke();
  glowDot(ctx, lx, ly, 40 + state.oil * 26, 'rgba(255,205,92,.5)');
  ctx.fillStyle = '#3d2c17';
  roundRect(ctx, lx - 7, ly - 12, 14, 5, 2); ctx.fill();
  roundRect(ctx, lx - 7, ly + 8, 14, 4, 2); ctx.fill();
  const flame = ctx.createRadialGradient(lx, ly, 0, lx, ly, 9);
  flame.addColorStop(0, '#fffbe8');
  flame.addColorStop(0.55, '#ffd968');
  flame.addColorStop(1, 'rgba(242,150,40,.15)');
  ctx.fillStyle = flame;
  roundRect(ctx, lx - 5.5, ly - 7, 11, 15, 4); ctx.fill();
  ctx.restore();
}

function drawLanternLight(ctx, state, toX, toY) {
  const { width, height } = ctx.canvas;
  const px = toX(state.player.x);
  const py = toY(state.player.y);
  const radius = 235 + state.oil * 215;
  const shade = ctx.createRadialGradient(px, py, radius * 0.34, px, py, radius * 1.55);
  shade.addColorStop(0, 'rgba(5,10,16,0)');
  shade.addColorStop(0.62, 'rgba(5,10,16,.13)');
  shade.addColorStop(1, 'rgba(4,8,14,.5)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(px, py, 0, px, py, radius);
  warm.addColorStop(0, 'rgba(255,196,86,.20)');
  warm.addColorStop(1, 'rgba(255,196,86,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawAmbientFireflies(ctx, state, toX, toY) {
  for (let i = 0; i < 26; i++) {
    const seedX = tileNoise(i, state.levelIndex, 201) * state.maze.cols;
    const seedY = tileNoise(i, state.levelIndex, 202) * state.maze.rows;
    const wx = seedX + Math.sin(state.animT * 0.5 + i * 2.1) * 0.7;
    const wy = seedY + Math.cos(state.animT * 0.42 + i * 1.6) * 0.55;
    const px = toX(wx);
    const py = toY(wy);
    if (px < 0 || py < 0 || px > ctx.canvas.width || py > ctx.canvas.height) continue;
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(state.animT * 1.7 + i));
    glowDot(ctx, px, py, 13, 'rgba(255,238,170,.55)');
    ctx.fillStyle = '#fff8d2';
    ctx.beginPath();
    ctx.arc(px, py, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, state, toX, toY) {
  for (const particle of state.particles) {
    const px = toX(particle.x);
    const py = toY(particle.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.colour;
    ctx.beginPath();
    ctx.arc(px, py, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawFloaters(ctx, state, toX, toY) {
  for (const floater of state.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, floater.life);
    label(ctx, floater.text, toX(floater.x), toY(floater.y), 16, floater.colour, true);
    ctx.restore();
  }
}

// When the gate is off-screen, a golden chevron on the frame edge keeps the
// way out marked without giving away the route.
function drawGateCompass(ctx, state, toX, toY) {
  const gate = cellCentre(state.maze.gate.cx, state.maze.gate.cy);
  const gx = toX(gate.x);
  const gy = toY(gate.y);
  const { width, height } = ctx.canvas;
  if (gx > 40 && gx < width - 40 && gy > 40 && gy < height - 40) return;
  const cx = Math.min(Math.max(gx, 64), width - 64);
  const cy = Math.min(Math.max(gy, 56), height - 64);
  const angle = Math.atan2(gy - cy, gx - cx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.gold;
  ctx.shadowColor = 'rgba(242,193,78,.8)';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(-9, -11);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-9, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const cellsAway = Math.round(Math.abs(state.maze.gate.cx - state.playerCell.cx) + Math.abs(state.maze.gate.cy - state.playerCell.cy));
  label(ctx, `✦ GATE · ${cellsAway}`, cx, cy + 32, 13, PALETTE.goldSoft, true);
}

export function label(ctx, text, x, y, size, colour, bold = false) {
  ctx.save();
  ctx.font = `${bold ? 'bold ' : ''}${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (bold) { // a dark plate keeps gold lettering readable over stone
    const w = ctx.measureText(text).width + 20;
    ctx.fillStyle = 'rgba(10,18,12,.86)';
    roundRect(ctx, x - w / 2, y - size * 0.78, w, size * 1.56, size * 0.7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,193,78,.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.shadowColor = 'rgba(0,0,0,.75)';
  ctx.shadowBlur = 5;
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
