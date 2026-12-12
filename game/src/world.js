// The run itself: continuous movement with wall sliding, lantern light
// that fills the map corridor by corridor, keys and gates, thorn snares,
// checkpoint braziers, and the wardens who send you back when they catch
// you. Pure logic — no DOM, no canvas — so screenshot scenes can play it.

import {
  FLARE_RADIUS, FLARE_SECONDS, LEVELS, PLAYER_RADIUS, PLAYER_SPEED, SIGHT_RADIUS,
  SNARE_PENALTY_SECONDS, SNARE_SLOW_SECONDS, START_CHALK, CHALK_PICKUP, WARDEN_PENALTY_SECONDS,
} from './config.js';
import { bfsPath, cellKey, generateMaze, openNeighbours } from './maze.js';
import { createRandom } from './random.js';

export const EVENT_KEY = 1;
export const EVENT_GATE = 2;
export const EVENT_STAR = 4;
export const EVENT_SNARE = 8;
export const EVENT_WARDEN = 16;
export const EVENT_BRAZIER = 32;
export const EVENT_DEADEND = 64;
export const EVENT_WIN = 128;
export const EVENT_CHALK = 256;
export const EVENT_FLARE = 512;
export const EVENT_BUMP = 1024;

const WARDEN_SPEED = 1.35; // cells per second, slower than you — barely
const WARDEN_PAUSE_SECONDS = 0.8; // a shade lingers at each patrol end: your window to slip past
const WALL_HALF = 0.09; // half thickness of a wall segment, in cells

function cellCenter(c) {
  return { x: c.x + 0.5, y: c.y + 0.5 };
}

function makeWarden(maze, spawn) {
  const path = bfsPath(maze, spawn.a, spawn.b, true) || [spawn.a, spawn.b];
  return { path, index: 0, forward: true, pos: cellCenter(path[0]), pauseLeft: 0, repelCooldown: 0 };
}

function stepWarden(state, warden, dt) {
  if (warden.path.length < 2) return;
  warden.repelCooldown = Math.max(0, warden.repelCooldown - dt);
  // Wardens hate bright light: a burning flare turns a shade around.
  if (state.flareLeft > 0 && warden.repelCooldown <= 0) {
    const dist = Math.hypot(warden.pos.x - state.player.x, warden.pos.y - state.player.y);
    if (dist < 2.6) {
      warden.forward = !warden.forward;
      warden.pauseLeft = Math.max(warden.pauseLeft, 0.3);
      warden.repelCooldown = 0.6;
    }
  }
  if (warden.pauseLeft > 0) {
    warden.pauseLeft -= dt;
    return;
  }
  if (warden.index <= 0) warden.forward = true;
  if (warden.index >= warden.path.length - 1) warden.forward = false;
  const targetIndex = warden.forward ? warden.index + 1 : warden.index - 1;
  const target = cellCenter(warden.path[targetIndex]);
  const dx = target.x - warden.pos.x;
  const dy = target.y - warden.pos.y;
  const dist = Math.hypot(dx, dy);
  const stepLen = WARDEN_SPEED * dt;
  if (dist <= stepLen) {
    warden.pos = target;
    warden.index = targetIndex;
    if (warden.index >= warden.path.length - 1) {
      warden.forward = false;
      warden.pauseLeft = WARDEN_PAUSE_SECONDS;
    }
    if (warden.index <= 0) {
      warden.forward = true;
      warden.pauseLeft = WARDEN_PAUSE_SECONDS;
    }
  } else {
    warden.pos.x += (dx / dist) * stepLen;
    warden.pos.y += (dy / dist) * stepLen;
  }
}

/** Wall segments near a point, as boxes a circle can collide with. */
function nearbyWalls(maze, px, py) {
  const boxes = [];
  const cx = Math.floor(px);
  const cy = Math.floor(py);
  for (let y = cy - 1; y <= cy + 1; y += 1) {
    for (let x = cx - 1; x <= cx + 1; x += 1) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      // vertical edges of this cell: left (x) and right (x+1)
      for (const ex of [x, x + 1]) {
        if (maze.vWall[y][ex]) {
          const gate = maze.gates.get(`v:${ex},${y}`);
          if (gate && gate.open) continue; // an opened gate is a doorway, not a wall
          boxes.push({ minX: ex - WALL_HALF, maxX: ex + WALL_HALF, minY: y, maxY: y + 1, gate: gate || null, kind: 'v', ex, ey: y });
        }
      }
      for (const ey of [y, y + 1]) {
        if (maze.hWall[ey][x]) {
          const gate = maze.gates.get(`h:${x},${ey}`);
          if (gate && gate.open) continue;
          boxes.push({ minX: x, maxX: x + 1, minY: ey - WALL_HALF, maxY: ey + WALL_HALF, gate: gate || null, kind: 'h', ex: x, ey });
        }
      }
    }
  }
  return boxes;
}

/**
 * Move the player circle by (mx, my), pushing out of wall boxes.
 * Returns the events raised (bump, gate opened).
 */
function movePlayer(state, mx, my) {
  let events = 0;
  const p = state.player;
  p.x += mx;
  p.y += my;
  for (let pass = 0; pass < 3; pass += 1) {
    let pushed = false;
    for (const box of nearbyWalls(state.maze, p.x, p.y)) {
      const nearestX = Math.max(box.minX, Math.min(p.x, box.maxX));
      const nearestY = Math.max(box.minY, Math.min(p.y, box.maxY));
      const dx = p.x - nearestX;
      const dy = p.y - nearestY;
      const distSq = dx * dx + dy * dy;
      if (distSq >= PLAYER_RADIUS * PLAYER_RADIUS) continue;
      if (box.gate && state.keys > 0) {
        box.gate.open = true;
        state.keys -= 1;
        state.gatesOpened += 1;
        events |= EVENT_GATE;
        state.message = 'The brass gate swings open. A shortcut is yours.';
        continue;
      }
      if (distSq === 0) {
        p.x = box.minX - PLAYER_RADIUS;
        pushed = true;
        continue;
      }
      const dist = Math.sqrt(distSq);
      const push = PLAYER_RADIUS - dist;
      p.x += (dx / dist) * push;
      p.y += (dy / dist) * push;
      pushed = true;
      if (box.gate) state.message = 'Locked. A brass key would open this gate.';
      else if (state.bumpCooldown <= 0) {
        events |= EVENT_BUMP;
        state.bumpCooldown = 0.25;
      }
    }
    if (!pushed) break;
  }
  p.x = Math.max(PLAYER_RADIUS, Math.min(state.maze.cols - PLAYER_RADIUS, p.x));
  p.y = Math.max(PLAYER_RADIUS, Math.min(state.maze.rows - PLAYER_RADIUS, p.y));
  return events;
}

/** Reveal every cell the lantern light reaches along open corridors. */
function revealAround(state) {
  const depth = Math.ceil(state.flareLeft > 0 ? FLARE_RADIUS : SIGHT_RADIUS);
  const start = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
  const seen = new Set([cellKey(start.x, start.y)]);
  let frontier = [start];
  state.explored.add(cellKey(start.x, start.y));
  for (let d = 0; d < depth; d += 1) {
    const next = [];
    for (const cell of frontier) {
      for (const n of openNeighbours(state.maze, cell.x, cell.y, false)) {
        const key = cellKey(n.x, n.y);
        if (!seen.has(key)) {
          seen.add(key);
          state.explored.add(key);
          next.push(n);
        }
      }
    }
    frontier = next;
  }
}

function freshLevelState(runSeed, levelIndex, carry) {
  const def = LEVELS[levelIndex];
  const rng = createRandom(`${runSeed}-level-${levelIndex}`);
  const maze = generateMaze(rng, def);
  const state = {
    levelIndex,
    def,
    maze,
    player: cellCenter(maze.start),
    facing: { x: 1, y: 0 },
    checkpoint: { ...maze.start },
    explored: new Set(),
    visitedDeadEnds: new Set(),
    chalkMarks: new Set(),
    chalk: carry.chalk,
    keys: 0,
    gatesOpened: 0,
    stars: 0,
    steps: 0,
    lastCell: cellKey(maze.start.x, maze.start.y),
    elapsed: 0,
    penalty: 0,
    slowLeft: 0,
    flareLeft: 0,
    invulnerableLeft: 0,
    bumpCooldown: 0,
    movePath: null,
    moveIndex: 0,
    wardens: maze.wardenSpawns.map((s) => makeWarden(maze, s)),
    message: 'Find the Dawn Gate. Your lantern fills the map as you go.',
    finished: false,
    totalTime: carry.totalTime,
    totalSteps: carry.totalSteps,
    totalStars: carry.totalStars,
  };
  revealAround(state);
  return state;
}

/** Create a whole run: five descents from one seed. */
export function createWorld(runSeed) {
  let state = freshLevelState(runSeed, 0, { chalk: START_CHALK, totalTime: 0, totalSteps: 0, totalStars: 0 });
  return {
    get state() {
      return state;
    },
    reset() {
      state = freshLevelState(runSeed, 0, { chalk: START_CHALK, totalTime: 0, totalSteps: 0, totalStars: 0 });
    },
    /** Advance to the next descent, carrying chalk and totals. */
    nextLevel() {
      const carry = {
        chalk: state.chalk,
        totalTime: state.totalTime + state.elapsed + state.penalty,
        totalSteps: state.totalSteps + state.steps,
        totalStars: state.totalStars + state.stars,
      };
      state = freshLevelState(runSeed, state.levelIndex + 1, carry);
    },
    /** Drop a chalk mark on the current cell. Returns true if one was laid. */
    dropChalk() {
      const key = cellKey(Math.floor(state.player.x), Math.floor(state.player.y));
      if (state.chalk <= 0 || state.chalkMarks.has(key)) return false;
      state.chalk -= 1;
      state.chalkMarks.add(key);
      state.message = 'Chalk mark laid. Future you says thanks.';
      return true;
    },
    /** Click-to-walk: pathfind to a cell and follow it until told otherwise. */
    walkTo(cell) {
      const from = { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
      const path = bfsPath(state.maze, from, cell, state.keys > 0);
      if (path && path.length > 1) {
        state.movePath = path;
        state.moveIndex = 1;
        return true;
      }
      return false;
    },
    cancelWalk() {
      state.movePath = null;
    },
    /**
     * Advance one fixed step. `input` is {x, y} in [-1, 1] from keys, or
     * null to follow a click-to-walk path. Returns the event bitmask.
     */
    step(dt, input) {
      if (state.finished) return 0;
      let events = 0;
      state.elapsed += dt;
      state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);
      state.slowLeft = Math.max(0, state.slowLeft - dt);
      state.flareLeft = Math.max(0, state.flareLeft - dt);
      state.invulnerableLeft = Math.max(0, state.invulnerableLeft - dt);

      let mx = 0;
      let my = 0;
      if (input && (input.x !== 0 || input.y !== 0)) {
        state.movePath = null;
        const len = Math.hypot(input.x, input.y) || 1;
        mx = input.x / len;
        my = input.y / len;
      } else if (state.movePath) {
        const target = cellCenter(state.movePath[state.moveIndex]);
        const dx = target.x - state.player.x;
        const dy = target.y - state.player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.06) {
          state.moveIndex += 1;
          if (state.moveIndex >= state.movePath.length) state.movePath = null;
        } else {
          mx = dx / dist;
          my = dy / dist;
        }
      }
      if (mx !== 0 || my !== 0) {
        state.facing = { x: mx, y: my };
        const speed = PLAYER_SPEED * (state.slowLeft > 0 ? 0.5 : 1);
        events |= movePlayer(state, mx * speed * dt, my * speed * dt);
      }

      for (const warden of state.wardens) stepWarden(state, warden, dt);

      const cellX = Math.floor(state.player.x);
      const cellY = Math.floor(state.player.y);
      const key = cellKey(cellX, cellY);
      if (key !== state.lastCell) {
        state.lastCell = key;
        state.steps += 1;
        revealAround(state);
        if (state.maze.deadEnds.has(key) && !state.visitedDeadEnds.has(key)) {
          state.visitedDeadEnds.add(key);
          events |= EVENT_DEADEND;
          state.message = 'Dead end — the walls sound hollow here. Chalk it and turn back.';
        }
        if (state.maze.snares.has(key) && state.slowLeft <= 0) {
          state.slowLeft = SNARE_SLOW_SECONDS;
          state.penalty += SNARE_PENALTY_SECONDS;
          events |= EVENT_SNARE;
          state.message = `Thorn snare! Slowed, and +${SNARE_PENALTY_SECONDS}s on the clock.`;
        }
      }

      for (const item of state.maze.keys) {
        if (!item.taken && item.x === cellX && item.y === cellY) {
          item.taken = true;
          state.keys += 1;
          events |= EVENT_KEY;
          state.message = 'Brass key taken. It will open one gate.';
        }
      }
      for (const item of state.maze.stars) {
        if (!item.taken && item.x === cellX && item.y === cellY) {
          item.taken = true;
          state.stars += 1;
          events |= EVENT_STAR;
          state.message = 'A waystar. The map feels lighter already.';
        }
      }
      for (const item of state.maze.chalkPiles) {
        if (!item.taken && item.x === cellX && item.y === cellY) {
          item.taken = true;
          state.chalk += CHALK_PICKUP;
          events |= EVENT_CHALK;
          state.message = `Chalk found (+${CHALK_PICKUP}). Mark your turns.`;
        }
      }
      for (const item of state.maze.flares) {
        if (!item.taken && item.x === cellX && item.y === cellY) {
          item.taken = true;
          state.flareLeft = FLARE_SECONDS;
          events |= EVENT_FLARE;
          state.message = 'Lantern flare! More light — and wardens shy from it.';
          revealAround(state);
        }
      }
      for (const brazier of state.maze.braziers) {
        if (!brazier.lit && brazier.x === cellX && brazier.y === cellY) {
          brazier.lit = true;
          state.checkpoint = { x: cellX, y: cellY };
          state.penalty = Math.max(0, state.penalty - 5);
          state.flareLeft = Math.max(state.flareLeft, 6);
          events |= EVENT_BRAZIER;
          state.message = 'Brazier lit: 5s burned off the clock, and a short flare.';
          revealAround(state);
        }
      }

      if (state.invulnerableLeft <= 0) {
        for (const warden of state.wardens) {
          const dist = Math.hypot(warden.pos.x - state.player.x, warden.pos.y - state.player.y);
          if (dist < 0.45) {
            // A warden's touch costs time and ground, never the whole
            // run: you are knocked back, it recoils, and the brief
            // invulnerability is your window to slip past.
            const awayX = dist > 0.01 ? (state.player.x - warden.pos.x) / dist : -state.facing.x;
            const awayY = dist > 0.01 ? (state.player.y - warden.pos.y) / dist : -state.facing.y;
            movePlayer(state, awayX * 1.1, awayY * 1.1);
            state.movePath = null;
            state.penalty += WARDEN_PENALTY_SECONDS;
            state.invulnerableLeft = 2.5;
            warden.forward = !warden.forward;
            warden.pauseLeft = Math.max(warden.pauseLeft, 1.2);
            events |= EVENT_WARDEN;
            state.message = `A warden's touch! Knocked back, +${WARDEN_PENALTY_SECONDS}s — slip past while it recoils.`;
            revealAround(state);
            break;
          }
        }
      }

      if (cellX === state.maze.exit.x && cellY === state.maze.exit.y) {
        state.finished = true;
        events |= EVENT_WIN;
        state.message = 'The Dawn Gate. You made it out.';
      }
      return events;
    },
  };
}

/** Seconds on the clock for this descent, penalties included. */
export function levelTime(state) {
  return state.elapsed + state.penalty;
}

/** How much of the maze the map has filled, 0..1. */
export function mapFraction(state) {
  return state.explored.size / (state.maze.cols * state.maze.rows);
}

/** Letter grade for a finished descent. */
export function levelGrade(state) {
  const ratio = levelTime(state) / state.def.par;
  const starBonus = state.stars * 0.04;
  const score = ratio - starBonus;
  if (score <= 0.85) return 'S';
  if (score <= 1.05) return 'A';
  if (score <= 1.35) return 'B';
  return 'C';
}
