// Screenshot scenes (?shot=start|cover|tools|finish): each one really
// plays the game forward with a pathfinding autopilot — fetching keys,
// opening gates, lighting braziers — so the timer, step count, and the
// filled map in every frame are earned by the run, never painted on.

import { bfsPath, cellKey, openNeighbours } from './maze.js';

const DT = 1 / 60;
const MAX_STEPS = 60 * 240;

function playerCell(state) {
  return { x: Math.floor(state.player.x), y: Math.floor(state.player.y) };
}

/** Nearest cell no warden patrols, a safe place to let a shade pass. */
function safeCell(state) {
  const patrolled = new Set();
  for (const warden of state.wardens) {
    for (const c of warden.path) patrolled.add(cellKey(c.x, c.y));
  }
  const start = playerCell(state);
  const seen = new Set([cellKey(start.x, start.y)]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    const farFromWardens = state.wardens.every(
      (w) => Math.hypot(w.pos.x - (cur.x + 0.5), w.pos.y - (cur.y + 0.5)) > 1.7,
    );
    if (farFromWardens && !patrolled.has(cellKey(cur.x, cur.y))) return cur;
    for (const n of openNeighbours(state.maze, cur.x, cur.y, state.keys > 0)) {
      const key = cellKey(n.x, n.y);
      if (!seen.has(key)) {
        seen.add(key);
        queue.push(n);
      }
    }
  }
  return start;
}

/**
 * Walk to a cell through the real rules; returns steps spent. Like a
 * careful player, the pilot slips into a side corridor and lets a
 * warden pass instead of charging head-on forever.
 */
function walkToCell(world, target, chalkAt) {
  let steps = 0;
  const chalked = new Set();
  while (steps < MAX_STEPS) {
    const state = world.state;
    const cell = playerCell(state);
    if (cell.x === target.x && cell.y === target.y) break;
    if (state.finished) break;
    if (chalkAt && chalkAt(cell) && !chalked.has(`${cell.x},${cell.y}`)) {
      chalked.add(`${cell.x},${cell.y}`);
      world.dropChalk();
    }
    let threat = null;
    let threatDist = Infinity;
    for (const warden of state.wardens) {
      const dist = Math.hypot(warden.pos.x - state.player.x, warden.pos.y - state.player.y);
      if (dist < threatDist) {
        threatDist = dist;
        threat = warden;
      }
    }
    if (threat && threatDist < 1.35 && state.flareLeft <= 0 && state.invulnerableLeft <= 0) {
      const safe = safeCell(state);
      if (safe.x === cell.x && safe.y === cell.y) {
        world.cancelWalk();
        world.step(DT, { x: 0, y: 0 }); // hold still, let the shade pass
      } else if (!state.movePath || steps % 20 === 0) {
        world.walkTo(safe);
        world.step(DT, null);
      } else {
        world.step(DT, null);
      }
    } else {
      if (!state.movePath || steps % 45 === 0) {
        if (!world.walkTo(target)) break;
      }
      world.step(DT, null);
    }
    steps += 1;
  }
  return steps;
}

/** The far side of the first closed gate, so walking there spends a key. */
function beyondFirstGate(state) {
  for (const key of state.maze.gates.keys()) {
    const gate = state.maze.gates.get(key);
    if (gate.open) continue;
    const [kind, rest] = key.split(':');
    const [ex, ey] = rest.split(',').map(Number);
    const sides = kind === 'v'
      ? [{ x: ex - 1, y: ey }, { x: ex, y: ey }]
      : [{ x: ex, y: ey - 1 }, { x: ex, y: ey }];
    const cell = playerCell(state);
    const far = sides.find((s) => !(s.x === cell.x && s.y === cell.y)) || sides[0];
    const near = sides.find((s) => s !== far);
    return { near, far };
  }
  return null;
}

function completeLevel(world) {
  walkToCell(world, world.state.maze.exit);
}

/** The cell `back` steps before the exit along the shortest route. */
function cellBeforeExit(state, back) {
  const path = bfsPath(state.maze, playerCell(state), state.maze.exit, state.keys > 0);
  if (!path || path.length <= back) return state.maze.exit;
  return path[path.length - 1 - back];
}

/**
 * Stage a named scene on a fresh world and return which overlay to show:
 * 'title', 'play', or 'finish'.
 */
export function stageShot(name, world) {
  if (name === 'start') {
    const path = world.state.maze.solution;
    walkToCell(world, path[Math.min(7, path.length - 1)]);
    return 'title';
  }
  if (name === 'cover') {
    completeLevel(world);
    world.nextLevel();
    const state = world.state;
    const key = state.maze.keys.find((k) => !k.taken);
    if (key) walkToCell(world, { x: key.x, y: key.y });
    // Cross a brass gate with the key, so the shortcut is visibly open.
    const gateSides = beyondFirstGate(world.state);
    if (gateSides) {
      walkToCell(world, gateSides.near);
      walkToCell(world, gateSides.far);
    }
    // Head for the Dawn Gate, chalking two turns on the way.
    let chalkCount = 0;
    walkToCell(world, cellBeforeExit(world.state, 3), () => {
      chalkCount += 1;
      return chalkCount === 12 || chalkCount === 30;
    });
    // Let the warden drift into frame near the player.
    for (let i = 0; i < 60 * 6; i += 1) world.step(DT, null);
    world.state.message = 'Gate open, map half-drawn — the Dawn Gate is three turns away.';
    return 'play';
  }
  if (name === 'tools') {
    completeLevel(world);
    world.nextLevel();
    completeLevel(world);
    world.nextLevel();
    const brazier = world.state.maze.braziers[0];
    if (brazier) walkToCell(world, { x: brazier.x, y: brazier.y });
    let chalkCount = 0;
    walkToCell(world, cellBeforeExit(world.state, 6), () => {
      chalkCount += 1;
      return chalkCount === 8 || chalkCount === 20 || chalkCount === 36;
    });
    // Fetch the flare last, so its light is still burning in the frame.
    const flare = world.state.maze.flares.find((f) => !f.taken);
    if (flare) walkToCell(world, { x: flare.x, y: flare.y });
    for (let i = 0; i < 60 * 2; i += 1) world.step(DT, null);
    world.state.message = 'Flare lit, brazier burning, chalk down — every tool earns its keep.';
    return 'play';
  }
  if (name === 'finish') {
    completeLevel(world);
    world.nextLevel();
    const key = world.state.maze.keys.find((k) => !k.taken);
    if (key) walkToCell(world, { x: key.x, y: key.y });
    const star = world.state.maze.stars.find((s) => !s.taken);
    if (star) walkToCell(world, { x: star.x, y: star.y });
    completeLevel(world);
    return 'finish';
  }
  return 'title';
}
