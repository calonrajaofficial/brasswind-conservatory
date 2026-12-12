// Maze generation: a perfect maze, extra loops, sun-seeds in dead ends,
// thorn patches on tempting shortcuts, and brass wind-gates set into walls
// that are never required for the solution — they only change the route.
import { DIRS } from './config.js';
import { makeRandom, shuffleWith } from './random.js';

export function cellIndex(maze, x, y) { return y * maze.cols + x; }
export function insideMaze(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }

function carvePassage(maze, x, y, dir) {
  maze.walls[cellIndex(maze, x, y)] &= ~dir.bit;
  maze.walls[cellIndex(maze, x + dir.dx, y + dir.dy)] &= ~dir.opposite;
}

export function generateMaze(level, seed) {
  const random = makeRandom(seed);
  const maze = {
    cols: level.cols, rows: level.rows,
    walls: new Uint8Array(level.cols * level.rows).fill(15),
    gates: [], thorns: new Set(), seeds: [],
    start: { x: 0, y: level.rows - 1 },
    exit: { x: level.cols - 1, y: 0 },
  };
  // Recursive-backtracker perfect maze.
  const visited = new Uint8Array(maze.cols * maze.rows);
  const stack = [maze.start];
  visited[cellIndex(maze, maze.start.x, maze.start.y)] = 1;
  while (stack.length) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cell.x + d.dx, ny = cell.y + d.dy;
      return insideMaze(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = options[Math.floor(random() * options.length)];
    carvePassage(maze, cell.x, cell.y, dir);
    const next = { x: cell.x + dir.dx, y: cell.y + dir.dy };
    visited[cellIndex(maze, next.x, next.y)] = 1;
    stack.push(next);
  }
  // Knock out a few walls so the maze has loops and real route choices.
  let loopsLeft = level.loops;
  let guard = 0;
  while (loopsLeft > 0 && guard++ < 4000) {
    const x = Math.floor(random() * maze.cols), y = Math.floor(random() * maze.rows);
    const dir = DIRS[Math.floor(random() * 4)];
    const nx = x + dir.dx, ny = y + dir.dy;
    if (!insideMaze(maze, nx, ny)) continue;
    if (maze.walls[cellIndex(maze, x, y)] & dir.bit) { carvePassage(maze, x, y, dir); loopsLeft--; }
  }
  placeSeedsThornsGates(maze, level, random);
  return maze;
}

function wallCount(maze, x, y) {
  let bits = maze.walls[cellIndex(maze, x, y)], count = 0;
  while (bits) { count += bits & 1; bits >>= 1; }
  return count;
}

function placeSeedsThornsGates(maze, level, random) {
  const far = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const deadEnds = [];
  const openCells = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const cell = { x, y };
    if (far(cell, maze.start) < 6 || far(cell, maze.exit) < 3) continue;
    openCells.push(cell);
    if (wallCount(maze, x, y) === 3) deadEnds.push(cell);
  }
  // Three sun-seeds, spread into distant dead ends: detours worth taking.
  const seedPool = shuffleWith(random, deadEnds.length >= 3 ? deadEnds : openCells)
    .sort((a, b) => far(b, maze.start) - far(a, maze.start));
  for (const cell of seedPool) {
    if (maze.seeds.length >= 3) break;
    if (maze.seeds.every((s) => far(s, cell) >= 8)) maze.seeds.push({ ...cell, taken: false });
  }
  while (maze.seeds.length < 3) {
    const cell = openCells[Math.floor(random() * openCells.length)];
    if (!maze.seeds.some((s) => s.x === cell.x && s.y === cell.y)) maze.seeds.push({ ...cell, taken: false });
  }
  // Thorn patches: stepping in costs time, so shortcuts have a price.
  const thornPool = shuffleWith(random, openCells);
  for (const cell of thornPool) {
    if (maze.thorns.size >= level.thorns) break;
    if (maze.seeds.some((s) => s.x === cell.x && s.y === cell.y)) continue;
    maze.thorns.add(cellIndex(maze, cell.x, cell.y));
  }
  // Wind-gates sit in standing internal walls; open, they are shortcuts.
  let guard = 0;
  while (maze.gates.length < level.gates && guard++ < 4000) {
    const x = 1 + Math.floor(random() * (maze.cols - 2));
    const y = 1 + Math.floor(random() * (maze.rows - 2));
    const dir = DIRS[Math.floor(random() * 4)];
    if (!(maze.walls[cellIndex(maze, x, y)] & dir.bit)) continue;
    const key = `${Math.min(x, x + dir.dx)},${Math.min(y, y + dir.dy)},${dir.dx !== 0 ? 'v' : 'h'}`;
    if (maze.gates.some((g) => g.key === key)) continue;
    maze.gates.push({ key, x, y, dir, open: random() < 0.5 });
  }
}

export function gateBetween(maze, x, y, dir) {
  return maze.gates.find((g) =>
    (g.x === x && g.y === y && g.dir === dir) ||
    (g.x === x + dir.dx && g.y === y + dir.dy && g.dir.bit === dir.opposite));
}

export function canMove(maze, x, y, dir, cutWalls) {
  const nx = x + dir.dx, ny = y + dir.dy;
  if (!insideMaze(maze, nx, ny)) return false;
  if (!(maze.walls[cellIndex(maze, x, y)] & dir.bit)) return true;
  if (cutWalls && cutWalls.has(`${Math.min(x, nx)},${Math.min(y, ny)},${dir.dx !== 0 ? 'v' : 'h'}`)) return true;
  const gate = gateBetween(maze, x, y, dir);
  return Boolean(gate && gate.open);
}

export function findPath(maze, from, to, cutWalls) {
  const prev = new Map();
  const queue = [from];
  const seen = new Set([cellIndex(maze, from.x, from.y)]);
  while (queue.length) {
    const cell = queue.shift();
    if (cell.x === to.x && cell.y === to.y) {
      const path = [];
      let cur = cell;
      while (cur) { path.unshift(cur); cur = prev.get(cellIndex(maze, cur.x, cur.y)); }
      return path;
    }
    for (const dir of DIRS) {
      if (!canMove(maze, cell.x, cell.y, dir, cutWalls)) continue;
      const next = { x: cell.x + dir.dx, y: cell.y + dir.dy };
      const id = cellIndex(maze, next.x, next.y);
      if (seen.has(id)) continue;
      seen.add(id); prev.set(id, cell); queue.push(next);
    }
  }
  return null;
}

export function solutionLength(maze) {
  const path = findPath(maze, maze.start, maze.exit, new Set());
  return path ? path.length - 1 : 0;
}
