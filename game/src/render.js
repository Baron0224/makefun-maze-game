// Painting: the lantern-lit main view and the filling map. Walls read as
// slate blocks, floors as parchment, the Dawn Gate as gold light — the
// exit stays findable in every frame.

import { CELL, PALETTE, VIEW_COLS, VIEW_ROWS } from './config.js';
import { cellKey } from './maze.js';

export function cameraFor(state) {
  const maxX = Math.max(0, state.maze.cols - VIEW_COLS);
  const maxY = Math.max(0, state.maze.rows - VIEW_ROWS);
  return {
    x: Math.max(0, Math.min(maxX, state.player.x - VIEW_COLS / 2)),
    y: Math.max(0, Math.min(maxY, state.player.y - VIEW_ROWS / 2)),
  };
}

function drawFloorCell(ctx, sx, sy, x, y, dim) {
  ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floor : PALETTE.floorDark;
  ctx.fillRect(sx, sy, CELL, CELL);
  ctx.strokeStyle = PALETTE.floorLine;
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, CELL - 1, CELL - 1);
  if (dim > 0) {
    ctx.fillStyle = `rgba(11,15,24,${dim})`;
    ctx.fillRect(sx, sy, CELL, CELL);
  }
}

function drawWallSegment(ctx, sx, sy, vertical) {
  const t = 11;
  ctx.fillStyle = PALETTE.wallFace;
  if (vertical) ctx.fillRect(sx - t / 2, sy, t, CELL);
  else ctx.fillRect(sx, sy - t / 2, CELL, t);
  ctx.fillStyle = PALETTE.wallTop;
  if (vertical) ctx.fillRect(sx - t / 2, sy, t, 5);
  else ctx.fillRect(sx, sy - t / 2, CELL, 5);
  ctx.fillStyle = PALETTE.wallEdge;
  if (vertical) ctx.fillRect(sx - t / 2, sy, 2, CELL);
  else ctx.fillRect(sx, sy - t / 2, CELL, 2);
}

function drawGate(ctx, sx, sy, vertical, open) {
  if (open) return;
  ctx.strokeStyle = PALETTE.gate;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i < 4; i += 1) {
    const off = 6 + i * 11;
    if (vertical) {
      ctx.moveTo(sx, sy + off);
      ctx.lineTo(sx, sy + off + 7);
    } else {
      ctx.moveTo(sx + off, sy);
      ctx.lineTo(sx + off + 7, sy);
    }
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.gate;
  ctx.beginPath();
  ctx.arc(vertical ? sx : sx + CELL / 2, vertical ? sy + CELL / 2 : sy, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawKey(ctx, cx, cy) {
  ctx.strokeStyle = PALETTE.key;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 4, 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 2, cy);
  ctx.lineTo(cx + 9, cy + 8);
  ctx.moveTo(cx + 5, cy + 5);
  ctx.lineTo(cx + 9, cy + 3);
  ctx.moveTo(cx + 8, cy + 7);
  ctx.lineTo(cx + 12, cy + 5);
  ctx.stroke();
}

function drawStar(ctx, cx, cy, timeMs) {
  const r = 8 + Math.sin(timeMs / 300) * 1.5;
  ctx.fillStyle = PALETTE.star;
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.4;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSnare(ctx, sx, sy) {
  ctx.fillStyle = PALETTE.snare;
  for (let i = 0; i < 3; i += 1) {
    const bx = sx + 10 + i * 12;
    ctx.beginPath();
    ctx.moveTo(bx, sy + CELL - 8);
    ctx.lineTo(bx + 5, sy + 16);
    ctx.lineTo(bx + 10, sy + CELL - 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBrazier(ctx, cx, cy, lit, timeMs) {
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(cx - 8, cy + 4, 16, 5);
  ctx.fillRect(cx - 2, cy + 9, 4, 7);
  if (lit) {
    const flicker = Math.sin(timeMs / 90) * 2;
    ctx.fillStyle = PALETTE.brazier;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy + 4);
    ctx.quadraticCurveTo(cx, cy - 12 - flicker, cx + 6, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.exitGlow;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawExit(ctx, sx, sy, timeMs) {
  const cx = sx + CELL / 2;
  const pulse = 0.5 + Math.sin(timeMs / 400) * 0.18;
  const grad = ctx.createRadialGradient(cx, sy + CELL / 2, 4, cx, sy + CELL / 2, CELL * 1.5);
  grad.addColorStop(0, `rgba(255,233,168,${pulse})`);
  grad.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(sx - CELL, sy - CELL, CELL * 3, CELL * 3);
  ctx.fillStyle = PALETTE.exit;
  ctx.fillRect(sx + 6, sy + 10, 6, CELL - 10);
  ctx.fillRect(sx + CELL - 12, sy + 10, 6, CELL - 10);
  ctx.fillRect(sx + 6, sy + 6, CELL - 12, 7);
  ctx.fillStyle = '#fff6d8';
  ctx.fillRect(sx + 14, sy + 14, CELL - 28, CELL - 14);
  ctx.fillStyle = '#7a5a12';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', cx, sy + CELL - 4);
}

function drawWarden(ctx, cx, cy, timeMs) {
  const bob = Math.sin(timeMs / 260) * 2;
  ctx.fillStyle = PALETTE.warden;
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy + 12 + bob);
  ctx.quadraticCurveTo(cx - 12, cy - 10 + bob, cx, cy - 13 + bob);
  ctx.quadraticCurveTo(cx + 12, cy - 10 + bob, cx + 11, cy + 12 + bob);
  ctx.quadraticCurveTo(cx + 5, cy + 8 + bob, cx, cy + 12 + bob);
  ctx.quadraticCurveTo(cx - 5, cy + 8 + bob, cx - 11, cy + 12 + bob);
  ctx.fill();
  ctx.fillStyle = PALETTE.wardenEye;
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 4 + bob, 2.2, 0, Math.PI * 2);
  ctx.arc(cx + 4, cy - 4 + bob, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, cx, cy, facing, invulnerable, timeMs) {
  if (invulnerable && Math.floor(timeMs / 120) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx + 10, cy + 11);
  ctx.lineTo(cx - 10, cy + 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2d5b0';
  ctx.beginPath();
  ctx.arc(cx, cy - 6, 5, 0, Math.PI * 2);
  ctx.fill();
  const lx = cx + facing.x * 12;
  const ly = cy + facing.y * 12 + 2;
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(lx, ly, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6a2a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(lx - 4, ly - 5, 8, 10);
  ctx.globalAlpha = 1;
}

function drawChalkMark(ctx, cx, cy) {
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 7);
  ctx.lineTo(cx + 7, cy + 7);
  ctx.moveTo(cx + 7, cy - 7);
  ctx.lineTo(cx - 7, cy + 7);
  ctx.stroke();
}

/** Paint the main lantern view. */
export function drawMain(ctx, state, timeMs) {
  const cam = cameraFor(state);
  const { maze } = state;
  ctx.fillStyle = PALETTE.fog;
  ctx.fillRect(0, 0, VIEW_COLS * CELL, VIEW_ROWS * CELL);
  const x0 = Math.max(0, Math.floor(cam.x));
  const y0 = Math.max(0, Math.floor(cam.y));
  const x1 = Math.min(maze.cols - 1, x0 + VIEW_COLS);
  const y1 = Math.min(maze.rows - 1, y0 + VIEW_ROWS);
  const sight = state.flareLeft > 0 ? 4.6 : 2.7;

  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const sx = (x - cam.x) * CELL;
      const sy = (y - cam.y) * CELL;
      if (!state.explored.has(cellKey(x, y))) continue;
      const dist = Math.hypot(x + 0.5 - state.player.x, y + 0.5 - state.player.y);
      const dim = Math.max(0, Math.min(0.55, (dist - sight * 0.55) / (sight * 1.6)));
      drawFloorCell(ctx, sx, sy, x, y, dim);
      if (maze.snares.has(cellKey(x, y))) drawSnare(ctx, sx, sy);
      if (state.chalkMarks.has(cellKey(x, y))) drawChalkMark(ctx, sx + CELL / 2, sy + CELL / 2);
    }
  }

  for (const item of maze.keys) {
    if (!item.taken && state.explored.has(cellKey(item.x, item.y))) {
      drawKey(ctx, (item.x - cam.x + 0.5) * CELL, (item.y - cam.y + 0.5) * CELL);
    }
  }
  for (const item of maze.stars) {
    if (!item.taken && state.explored.has(cellKey(item.x, item.y))) {
      drawStar(ctx, (item.x - cam.x + 0.5) * CELL, (item.y - cam.y + 0.5) * CELL, timeMs);
    }
  }
  for (const item of maze.chalkPiles) {
    if (!item.taken && state.explored.has(cellKey(item.x, item.y))) {
      ctx.fillStyle = PALETTE.chalk;
      ctx.fillRect((item.x - cam.x + 0.5) * CELL - 7, (item.y - cam.y + 0.5) * CELL - 2, 14, 4);
    }
  }
  for (const item of maze.flares) {
    if (!item.taken && state.explored.has(cellKey(item.x, item.y))) {
      ctx.fillStyle = PALETTE.brazier;
      ctx.beginPath();
      ctx.arc((item.x - cam.x + 0.5) * CELL, (item.y - cam.y + 0.5) * CELL, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const brazier of maze.braziers) {
    if (state.explored.has(cellKey(brazier.x, brazier.y))) {
      drawBrazier(ctx, (brazier.x - cam.x + 0.5) * CELL, (brazier.y - cam.y + 0.5) * CELL, brazier.lit, timeMs);
    }
  }
  if (state.explored.has(cellKey(maze.exit.x, maze.exit.y))) {
    drawExit(ctx, (maze.exit.x - cam.x) * CELL, (maze.exit.y - cam.y) * CELL, timeMs);
  }

  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const sx = (x - cam.x) * CELL;
      const sy = (y - cam.y) * CELL;
      const here = state.explored.has(cellKey(x, y));
      for (const ex of [x, x + 1]) {
        if (!maze.vWall[y][ex]) continue;
        const other = ex === x ? x - 1 : x + 1;
        if (!here && !state.explored.has(cellKey(other, y))) continue;
        drawWallSegment(ctx, (ex - cam.x) * CELL, sy, true);
        const gate = maze.gates.get(`v:${ex},${y}`);
        if (gate) drawGate(ctx, (ex - cam.x) * CELL, sy, true, gate.open);
      }
      for (const ey of [y, y + 1]) {
        if (!maze.hWall[ey][x]) continue;
        const other = ey === y ? y - 1 : y + 1;
        if (!here && !state.explored.has(cellKey(x, other))) continue;
        drawWallSegment(ctx, sx, (ey - cam.y) * CELL, false);
        const gate = maze.gates.get(`h:${x},${ey}`);
        if (gate) drawGate(ctx, sx, (ey - cam.y) * CELL, false, gate.open);
      }
    }
  }

  for (const warden of state.wardens) {
    const wx = Math.floor(warden.pos.x);
    const wy = Math.floor(warden.pos.y);
    if (state.explored.has(cellKey(wx, wy))) {
      drawWarden(ctx, (warden.pos.x - cam.x) * CELL, (warden.pos.y - cam.y) * CELL, timeMs);
    }
  }

  const px = (state.player.x - cam.x) * CELL;
  const py = (state.player.y - cam.y) * CELL;
  const glow = ctx.createRadialGradient(px, py, 8, px, py, CELL * sight * 0.9);
  glow.addColorStop(0, 'rgba(255,217,138,0.28)');
  glow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, VIEW_COLS * CELL, VIEW_ROWS * CELL);
  drawPlayer(ctx, px, py, state.facing, state.invulnerableLeft > 0, timeMs);

  drawCompass(ctx, state, cam);
}

function drawCompass(ctx, state, cam) {
  const exitSeen = state.explored.has(cellKey(state.maze.exit.x, state.maze.exit.y));
  const ex = (state.maze.exit.x + 0.5 - cam.x) * CELL;
  const ey = (state.maze.exit.y + 0.5 - cam.y) * CELL;
  const w = VIEW_COLS * CELL;
  const h = VIEW_ROWS * CELL;
  if (exitSeen && ex >= 0 && ex <= w && ey >= 0 && ey <= h) return;
  const px = (state.player.x - cam.x) * CELL;
  const py = (state.player.y - cam.y) * CELL;
  const angle = Math.atan2(ey - py, ex - px);
  const cx = Math.max(26, Math.min(w - 26, px + Math.cos(angle) * 120));
  const cy = Math.max(26, Math.min(h - 26, py + Math.sin(angle) * 120));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-7, -7);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-7, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = PALETTE.exitGlow;
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(exitSeen ? 'EXIT' : 'DAWN GATE →', cx, cy - 14);
}

/** Paint the filling map: only what the lantern has reached so far.
 * Finishing a descent reveals the whole map — the cartographer's reward. */
export function drawMinimap(ctx, state, timeMs, width, height) {
  const { maze } = state;
  const seen = (x, y) => state.finished || state.explored.has(cellKey(x, y));
  ctx.fillStyle = PALETTE.fog;
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width / maze.cols, height / maze.rows);
  const ox = (width - maze.cols * scale) / 2;
  const oy = (height - maze.rows * scale) / 2;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (!seen(x, y)) continue;
      ctx.fillStyle = PALETTE.exploredFloor;
      ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    }
  }
  ctx.fillStyle = PALETTE.exploredWall;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const here = seen(x, y);
      for (const ex of [x, x + 1]) {
        if (!maze.vWall[y][ex]) continue;
        const other = ex === x ? x - 1 : x + 1;
        if (!here && !seen(other, y)) continue;
        ctx.fillRect(ox + ex * scale - 1, oy + y * scale, 2, scale);
      }
      for (const ey of [y, y + 1]) {
        if (!maze.hWall[ey][x]) continue;
        const other = ey === y ? y - 1 : y + 1;
        if (!here && !seen(x, other)) continue;
        ctx.fillRect(ox + x * scale, oy + ey * scale - 1, scale, 2);
      }
    }
  }
  ctx.fillStyle = PALETTE.chalk;
  for (const key of state.chalkMarks) {
    const [x, y] = key.split(',').map(Number);
    ctx.fillRect(ox + (x + 0.35) * scale, oy + (y + 0.35) * scale, scale * 0.3, scale * 0.3);
  }
  for (const item of maze.keys) {
    if (!item.taken && seen(item.x, item.y)) {
      ctx.fillStyle = PALETTE.key;
      ctx.beginPath();
      ctx.arc(ox + (item.x + 0.5) * scale, oy + (item.y + 0.5) * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (seen(maze.exit.x, maze.exit.y)) {
    const pulse = 3 + Math.sin(timeMs / 300) * 1.2;
    ctx.fillStyle = PALETTE.exit;
    ctx.beginPath();
    ctx.arc(ox + (maze.exit.x + 0.5) * scale, oy + (maze.exit.y + 0.5) * scale, pulse + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5a12';
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', ox + (maze.exit.x + 0.5) * scale, oy + (maze.exit.y + 0.5) * scale - 7);
  }
  ctx.fillStyle = PALETTE.playerCloak;
  ctx.beginPath();
  ctx.arc(ox + state.player.x * scale, oy + state.player.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.player;
  ctx.lineWidth = 2;
  ctx.stroke();
}
