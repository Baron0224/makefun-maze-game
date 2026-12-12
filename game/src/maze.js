// Maze building: a perfect maze carved by recursive backtracking, then
// braided with loop shortcuts. The loops become brass gates — never the
// only way through, always a shorter way once you hold a key — so every
// descent is solvable bare-handed and faster with the right detour.

export function cellKey(x, y) {
  return `${x},${y}`;
}

function gateKey(kind, x, y) {
  return `${kind}:${x},${y}`;
}

const DIRS = [
  { dx: 1, dy: 0, kind: 'v', ex: 1, ey: 0 },
  { dx: -1, dy: 0, kind: 'v', ex: 0, ey: 0 },
  { dx: 0, dy: 1, kind: 'h', ex: 0, ey: 1 },
  { dx: 0, dy: -1, kind: 'h', ex: 0, ey: 0 },
];

/** Is there a wall (or a closed gate) between cell (x,y) and its neighbour in direction d? */
export function blockedBetween(maze, x, y, d, gatesPassable) {
  const ex = x + d.ex;
  const ey = y + d.ey;
  const wall = d.kind === 'v' ? maze.vWall[ey][ex] : maze.hWall[ey][ex];
  if (!wall) return false;
  const gate = maze.gates.get(gateKey(d.kind, ex, ey));
  if (gate) return !(gatesPassable || gate.open);
  return true;
}

/** Open neighbours of a cell, honouring walls and (unless told) closed gates. */
export function openNeighbours(maze, x, y, gatesPassable) {
  const out = [];
  for (const d of DIRS) {
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    if (!blockedBetween(maze, x, y, d, gatesPassable)) out.push({ x: nx, y: ny });
  }
  return out;
}

/** Breadth-first distances from a cell. Returns a rows x cols grid. */
export function bfsDistances(maze, from, gatesPassable) {
  const dist = Array.from({ length: maze.rows }, () => new Array(maze.cols).fill(-1));
  const queue = [from];
  dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y, gatesPassable)) {
      if (dist[n.y][n.x] === -1) {
        dist[n.y][n.x] = dist[cur.y][cur.x] + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

/** Shortest cell path from `from` to `to` (inclusive), or null. */
export function bfsPath(maze, from, to, gatesPassable) {
  const prev = new Map();
  const seen = new Set([cellKey(from.x, from.y)]);
  const queue = [from];
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    if (cur.x === to.x && cur.y === to.y) {
      const path = [cur];
      let key = cellKey(cur.x, cur.y);
      while (prev.has(key)) {
        const p = prev.get(key);
        path.push(p);
        key = cellKey(p.x, p.y);
      }
      return path.reverse();
    }
    for (const n of openNeighbours(maze, cur.x, cur.y, gatesPassable)) {
      const key = cellKey(n.x, n.y);
      if (!seen.has(key)) {
        seen.add(key);
        prev.set(key, cur);
        queue.push(n);
      }
    }
  }
  return null;
}

function carvePerfectMaze(rng, cols, rows) {
  const vWall = Array.from({ length: rows }, () => new Array(cols + 1).fill(true));
  const hWall = Array.from({ length: rows + 1 }, () => new Array(cols).fill(true));
  const visited = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const stack = [{ x: 0, y: 0 }];
  visited[0][0] = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows && !visited[ny][nx]) options.push(d);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = rng.pick(options);
    if (d.kind === 'v') vWall[cur.y + d.ey][cur.x + d.ex] = false;
    else hWall[cur.y + d.ey][cur.x + d.ex] = false;
    visited[cur.y + d.dy][cur.x + d.dx] = true;
    stack.push({ x: cur.x + d.dx, y: cur.y + d.dy });
  }
  return { vWall, hWall };
}

function findDeadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (openNeighbours(maze, x, y, true).length === 1) ends.push({ x, y });
    }
  }
  return ends;
}

/**
 * Build one descent: maze, gates on loop shortcuts, keys and stars in
 * dead ends, thorn snares, checkpoint braziers on the solution path,
 * and warden patrol endpoints.
 */
export function generateMaze(rng, levelDef) {
  const { cols, rows } = levelDef;
  const { vWall, hWall } = carvePerfectMaze(rng, cols, rows);
  const maze = { cols, rows, vWall, hWall, gates: new Map() };

  const start = { x: 0, y: 0 };
  const distFromStart = bfsDistances(maze, start, true);

  // Braid: open extra walls between far-apart cells to make loops. Each
  // loop opening is a gate candidate — a shortcut worth a key.
  const loopOpenings = [];
  const braidTries = cols * rows;
  for (let i = 0; i < braidTries && loopOpenings.length < levelDef.gates + 2; i += 1) {
    const x = rng.int(cols);
    const y = rng.int(rows);
    const d = rng.pick(DIRS);
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
    const ex = x + d.ex;
    const ey = y + d.ey;
    const isWall = d.kind === 'v' ? vWall[ey][ex] : hWall[ey][ex];
    if (!isWall) continue;
    const gap = Math.abs(distFromStart[y][x] - distFromStart[ny][nx]);
    if (gap < 6) continue; // only shortcuts that truly change the route
    if (d.kind === 'v') vWall[ey][ex] = false;
    else hWall[ey][ex] = false;
    loopOpenings.push({ kind: d.kind, ex, ey, gap });
  }
  loopOpenings.sort((a, b) => b.gap - a.gap);
  for (const opening of loopOpenings.slice(0, levelDef.gates)) {
    // A gate stands in a wall: restore the wall the braid opened, then
    // hang the gate on it so it blocks until a key turns.
    if (opening.kind === 'v') vWall[opening.ey][opening.ex] = true;
    else hWall[opening.ey][opening.ex] = true;
    maze.gates.set(gateKey(opening.kind, opening.ex, opening.ey), { open: false });
  }

  // The Dawn Gate stands at the far end of the longest walk that needs
  // no key: distances with gates shut, so a loop shortcut can never
  // make the exit trivially close.
  const distNoKeys = bfsDistances(maze, start, false);
  let exit = start;
  let best = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (distNoKeys[y][x] > best) {
        best = distNoKeys[y][x];
        exit = { x, y };
      }
    }
  }
  const solution = bfsPath(maze, start, exit, false);
  const onSolution = new Set(solution.map((c) => cellKey(c.x, c.y)));

  const deadEnds = findDeadEnds(maze).filter(
    (c) => !(c.x === start.x && c.y === start.y) && !(c.x === exit.x && c.y === exit.y),
  );
  rng.shuffle(deadEnds);
  const used = new Set();
  const takeDeadEnd = () => {
    while (deadEnds.length > 0) {
      const c = deadEnds.pop();
      const key = cellKey(c.x, c.y);
      if (!used.has(key)) {
        used.add(key);
        return c;
      }
    }
    return null;
  };

  const keys = [];
  for (let i = 0; i < levelDef.gates; i += 1) {
    const c = takeDeadEnd();
    if (c) keys.push({ x: c.x, y: c.y, taken: false });
  }
  const stars = [];
  for (let i = 0; i < levelDef.stars; i += 1) {
    const c = takeDeadEnd();
    if (c) stars.push({ x: c.x, y: c.y, taken: false });
  }
  const snares = new Set();
  for (let i = 0; i < levelDef.snares; i += 1) {
    const c = takeDeadEnd();
    if (c) snares.add(cellKey(c.x, c.y));
  }
  const chalkPiles = [];
  for (let i = 0; i < 2; i += 1) {
    const c = takeDeadEnd();
    if (c) chalkPiles.push({ x: c.x, y: c.y, taken: false });
  }
  const flares = [];
  for (let i = 0; i < 2; i += 1) {
    const c = takeDeadEnd();
    if (c) flares.push({ x: c.x, y: c.y, taken: false });
  }

  const braziers = [];
  for (const frac of [0.4, 0.75]) {
    const idx = Math.min(solution.length - 1, Math.floor(solution.length * frac));
    const c = solution[idx];
    if (!braziers.some((b) => b.x === c.x && b.y === c.y)) braziers.push({ x: c.x, y: c.y, lit: false });
  }

  // Warden patrols: a shade walks between a side branch near the route
  // and a route cell a few steps on, crossing your path at junctions
  // instead of guarding one long corridor head-on. Timing your crossing
  // — or burning a flare — is the way past.
  const wardenSpawns = [];
  for (let i = 0; i < levelDef.wardens; i += 1) {
    const aIdx = Math.floor(solution.length * (0.22 + 0.19 * i));
    const anchor = solution[Math.min(solution.length - 1, aIdx)];
    const nearDist = bfsDistances(maze, anchor, true);
    let branch = null;
    for (let y = 0; y < rows && !branch; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const d = nearDist[y][x];
        if (d >= 2 && d <= 4 && !onSolution.has(cellKey(x, y)) && openNeighbours(maze, x, y, true).length >= 2) {
          branch = { x, y };
          break;
        }
      }
    }
    const bIdx = Math.min(solution.length - 1, aIdx + 5 + rng.int(3));
    wardenSpawns.push({ a: branch || anchor, b: solution[bIdx] });
  }

  return {
    ...maze,
    start,
    exit,
    solution,
    onSolution,
    keys,
    stars,
    snares,
    chalkPiles,
    flares,
    braziers,
    wardenSpawns,
    deadEnds: new Set(findDeadEnds(maze).map((c) => cellKey(c.x, c.y))),
  };
}
