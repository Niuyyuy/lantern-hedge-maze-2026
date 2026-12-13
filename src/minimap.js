// The parchment map. Ink only spreads where the lantern has been, so the
// sheet visibly fills as a run goes on. The gate's glow is marked from the
// start; everything else must be discovered.

import { TILE_HEDGE, tileAt } from './maze.js';
import { tileNoise } from './random.js';

// Geometry shared with the game so a click on the parchment can be turned
// back into a garden cell.
export function minimapGeometry(maze, width, height) {
  const pad = 14;
  const scale = Math.min((width - pad * 2) / maze.cols, (height - pad * 2) / maze.rows);
  return {
    scale,
    originX: (width - maze.cols * scale) / 2,
    originY: (height - maze.rows * scale) / 2,
  };
}

export function drawMinimap(ctx, state) {
  const { width, height } = ctx.canvas;
  const { maze, explored } = state;
  drawParchment(ctx, width, height);

  const { scale, originX, originY } = minimapGeometry(maze, width, height);
  const px = (tx) => originX + tx * scale;
  const py = (ty) => originY + ty * scale;

  // Unexplored garden: a faint ruled grid under the parchment wash.
  ctx.strokeStyle = 'rgba(122,96,52,.20)';
  ctx.lineWidth = 1;
  for (let cx = 0; cx <= maze.wide; cx++) {
    ctx.beginPath();
    ctx.moveTo(px(cx * 2), py(0));
    ctx.lineTo(px(cx * 2), py(maze.rows));
    ctx.stroke();
  }
  for (let cy = 0; cy <= maze.tall; cy++) {
    ctx.beginPath();
    ctx.moveTo(px(0), py(cy * 2));
    ctx.lineTo(px(maze.cols), py(cy * 2));
    ctx.stroke();
  }

  // Explored tiles in ink: hedges dark green, paths pale.
  for (let ty = 0; ty < maze.rows; ty++) {
    for (let tx = 0; tx < maze.cols; tx++) {
      if (!tileExplored(state, tx, ty)) continue;
      const hedge = tileAt(maze, tx, ty) === TILE_HEDGE;
      ctx.fillStyle = hedge ? '#1d4228' : '#f4e7c2';
      ctx.fillRect(px(tx), py(ty), scale + 0.6, scale + 0.6);
      if (hedge && scale > 7) {
        ctx.fillStyle = 'rgba(121,189,125,.55)';
        ctx.fillRect(px(tx) + scale * 0.22, py(ty) + scale * 0.2, scale * 0.24, scale * 0.18);
      }
    }
  }

  // Chalk route, when the keeper is strolling to a clicked path.
  if (state.route && state.route.length) {
    ctx.strokeStyle = 'rgba(150,92,8,.98)';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([1, 6]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px(state.player.x), py(state.player.y));
    for (const point of state.route) ctx.lineTo(px(point.x), py(point.y));
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Discovered things only — the map never spoils a dead end.
  for (const item of maze.items) {
    if (item.taken || !explored[item.cy * maze.wide + item.cx]) continue;
    const ix = px(item.cx * 2 + 1.5);
    const iy = py(item.cy * 2 + 1.5);
    if (item.kind === 'seed') mapDot(ctx, ix, iy, 7.4, '#f0b41e', '#7a5205');
    else if (item.kind === 'oil') mapDot(ctx, ix, iy, 4.6, '#2c7a6b', '#17473e');
    else if (item.kind === 'shears') mapDot(ctx, ix, iy, 4.6, '#7c8a99', '#44505c');
  }
  for (const key of maze.thorns) {
    const tx = key % maze.cols;
    const ty = Math.floor(key / maze.cols);
    if (!tileExplored(state, tx, ty)) continue;
    ctx.fillStyle = '#b3543f';
    ctx.save();
    ctx.translate(px(tx + 0.5), py(ty + 0.5));
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
    ctx.restore();
  }

  // Start ring and the ever-marked gate.
  ring(ctx, px(maze.start.cx * 2 + 1.5), py(maze.start.cy * 2 + 1.5), 7, '#7a6034');
  drawMapGate(ctx, state, px(maze.gate.cx * 2 + 1.5), py(maze.gate.cy * 2 + 1.5));

  // The keeper, with a facing tick.
  const youX = px(state.player.x);
  const youY = py(state.player.y);
  const halo = ctx.createRadialGradient(youX, youY, 0, youX, youY, 21);
  halo.addColorStop(0, 'rgba(242,193,78,.85)');
  halo.addColorStop(1, 'rgba(242,193,78,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(youX, youY, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,82,5,.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(youX, youY, 10.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff7dd';
  ctx.strokeStyle = '#8a5f05';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(youX, youY, 6.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#8a5f05';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(youX, youY);
  ctx.lineTo(youX + state.player.dirX * 11, youY + state.player.dirY * 11);
  ctx.stroke();

  // Compass rose in the corner.
  drawCompass(ctx, width - 30, 30);
}

function tileExplored(state, tx, ty) {
  const { maze, explored } = state;
  // A tile is inked when any cell it touches has been explored.
  const cells = [
    [Math.floor((tx - 1) / 2), Math.floor((ty - 1) / 2)],
    [Math.floor(tx / 2), Math.floor((ty - 1) / 2)],
    [Math.floor((tx - 1) / 2), Math.floor(ty / 2)],
    [Math.floor(tx / 2), Math.floor(ty / 2)],
  ];
  return cells.some(([cx, cy]) => cx >= 0 && cy >= 0 && cx < maze.wide && cy < maze.tall && explored[cy * maze.wide + cx]);
}

function drawParchment(ctx, width, height) {
  const grad = ctx.createRadialGradient(width / 2, height / 2, 40, width / 2, height / 2, width * 0.72);
  grad.addColorStop(0, '#f0e2bd');
  grad.addColorStop(0.75, '#e3d0a2');
  grad.addColorStop(1, '#cbb27c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 260; i++) {
    const x = tileNoise(i, 5, 301) * width;
    const y = tileNoise(i, 6, 302) * height;
    ctx.fillStyle = `rgba(122,96,52,${0.04 + tileNoise(i, 7, 303) * 0.08})`;
    ctx.fillRect(x, y, 2.2, 1.4);
  }
  ctx.strokeStyle = 'rgba(122,96,52,.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(5, 5, width - 10, height - 10);
  ctx.strokeStyle = 'rgba(122,96,52,.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(10, 10, width - 20, height - 20);
}

function mapDot(ctx, x, y, radius, fill, stroke) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function ring(ctx, x, y, radius, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawMapGate(ctx, state, x, y) {
  const pulse = 1 + Math.sin(state.animT * 3) * 0.12;
  const halo = ctx.createRadialGradient(x, y, 0, x, y, 27 * pulse);
  halo.addColorStop(0, state.gateOpen ? 'rgba(255,205,84,.98)' : 'rgba(233,169,22,.72)');
  halo.addColorStop(1, 'rgba(233,169,22,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, 27 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = state.gateOpen ? '#ffd968' : '#c98f1f';
  ctx.strokeStyle = '#7a5205';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 11);
  ctx.lineTo(x - 10, y - 4);
  ctx.quadraticCurveTo(x, y - 16, x + 10, y - 4);
  ctx.lineTo(x + 10, y + 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#4a3608';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('GATE', x, y + 25);
}

function drawCompass(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(122,96,52,.8)';
  ctx.fillStyle = 'rgba(122,96,52,.9)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(3.4, 0);
  ctx.lineTo(0, 12);
  ctx.lineTo(-3.4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 0, -17);
  ctx.restore();
}
