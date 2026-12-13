// Brasswind Conservatory — game state and rules.
// Gather 3 sun-seeds to unlock the EXIT while the wind keeps turning the
// brass gates: routes open and close on a visible countdown, thorns tax
// shortcuts, shears cut one hedge, and a gust turns every gate at a price.
import {
  DIRS, GUST_COOLDOWN_SECONDS, GUST_COST_SECONDS, LEVELS,
  SEEDS_TO_OPEN, SIDEBAR, THORN_PENALTY_SECONDS,
} from './config.js';
import { canMove, cellIndex, findPath, generateMaze, solutionLength } from './maze.js';
import { BUTTONS, drawGame, screenToCell } from './render.js';
import { bindInput } from './input.js';
import { isMuted, setMuted, sounds } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed') || 20261212) >>> 0;

const state = {
  phase: 'title', clock: 0, levelIndex: 0, levelName: '', par: 0,
  maze: null, player: { x: 0, y: 0 }, renderX: 0, renderY: 0,
  facing: DIRS[1], moving: false, moveQueue: [], walkPath: [],
  explored: new Set(), cutWalls: new Set(), trail: [],
  seedsHeld: 0, totalSeeds: 0, shears: 0, thornHits: 0,
  time: 0, steps: 0, score: 0, rank: '',
  gateTimer: 0, gatePeriod: 16, gustCooldown: 0,
  message: '', messageUntil: 0,
};

function say(message, seconds = 2.6) {
  state.message = message;
  state.messageUntil = state.clock + seconds;
}

function revealAround(x, y) {
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
    const cx = x + dx, cy = y + dy;
    if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) continue;
    if (Math.abs(dx) + Math.abs(dy) <= 4) state.explored.add(cellIndex(state.maze, cx, cy));
  }
}

function startLevel(index) {
  const level = LEVELS[index];
  state.levelIndex = index;
  state.levelName = level.name;
  state.par = level.par;
  state.maze = generateMaze(level, baseSeed + index * 7919);
  state.player = { ...state.maze.start };
  state.renderX = state.player.x; state.renderY = state.player.y;
  state.facing = DIRS[1];
  state.moveQueue = []; state.walkPath = [];
  state.explored = new Set(); state.cutWalls = new Set(); state.trail = [{ ...state.player }];
  state.seedsHeld = 0; state.shears = level.shears;
  state.gatePeriod = level.gatePeriod;
  state.gateTimer = level.gatePeriod;
  state.gustCooldown = 0;
  revealAround(state.player.x, state.player.y);
  state.phase = 'playing';
  say(`${level.name} — find 3 sun-seeds ☀`, 3.2);
}

function startRun() {
  state.time = 0; state.steps = 0; state.score = 0;
  state.totalSeeds = 0; state.thornHits = 0;
  startLevel(0);
}

function turnGates(reason) {
  for (const gate of state.maze.gates) gate.open = !gate.open;
  state.gateTimer = state.gatePeriod;
  sounds.gate();
  say(reason === 'gust' ? '💨 Gust! Every gate turns!' : '🌬 The wind turns the gates…', 2.2);
}

function tryStep(dir) {
  state.facing = dir;
  const { x, y } = state.player;
  if (!canMove(state.maze, x, y, dir, state.cutWalls)) {
    sounds.bump();
    say('🌿 A hedge blocks the way', 1.4);
    return false;
  }
  state.player = { x: x + dir.dx, y: y + dir.dy };
  state.trail.push({ ...state.player });
  if (state.trail.length > 90) state.trail.shift();
  state.steps++;
  state.moving = true;
  sounds.step();
  revealAround(state.player.x, state.player.y);
  onEnterCell();
  return true;
}

function onEnterCell() {
  const { x, y } = state.player;
  const seed = state.maze.seeds.find((s) => !s.taken && s.x === x && s.y === y);
  if (seed) {
    seed.taken = true;
    state.seedsHeld++; state.totalSeeds++;
    state.score += 150;
    if (state.seedsHeld >= SEEDS_TO_OPEN) {
      sounds.unlock();
      say('☀☀☀ The EXIT arch unlocks — run for the gold gate!', 3.4);
    } else {
      sounds.seed();
      say(`☀ Sun-seed ${state.seedsHeld} of 3 gathered!`, 2.4);
    }
  }
  if (state.maze.thorns.has(cellIndex(state.maze, x, y))) {
    state.time += THORN_PENALTY_SECONDS;
    state.thornHits++;
    state.score = Math.max(0, state.score - 25);
    sounds.thorn();
    say(`♣ Thorns! +${THORN_PENALTY_SECONDS}s and −25 score`, 2.2);
  }
  if (x === state.maze.exit.x && y === state.maze.exit.y) {
    if (state.seedsHeld >= SEEDS_TO_OPEN) finishLevel();
    else say(`🔒 Locked — ${SEEDS_TO_OPEN - state.seedsHeld} more sun-seed(s) needed`, 2.6);
  }
}

function finishLevel() {
  const level = LEVELS[state.levelIndex];
  const stepBonus = Math.max(0, (level.par - state.steps) * 2);
  state.score += 300 + stepBonus;
  if (state.levelIndex >= LEVELS.length - 1) {
    state.phase = 'won';
    state.rank = state.score >= 1500 ? '🌟 Head Gardener'
      : state.score >= 1100 ? '🌿 Conservatory Keeper'
      : state.score >= 700 ? '🌱 Hedge Walker' : '🍃 Seedling';
    sounds.win();
  } else {
    state.phase = 'leveldone';
    sounds.unlock();
  }
}

function useGust() {
  if (state.phase !== 'playing' || state.gustCooldown > 0) return;
  state.time += GUST_COST_SECONDS;
  state.gustCooldown = GUST_COOLDOWN_SECONDS;
  sounds.gust();
  turnGates('gust');
}

function useShears() {
  if (state.phase !== 'playing') return;
  if (state.shears <= 0) { say('✂ No shears left this level', 1.8); return; }
  const dir = state.facing;
  const { x, y } = state.player;
  const nx = x + dir.dx, ny = y + dir.dy;
  if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) return;
  if (canMove(state.maze, x, y, dir, state.cutWalls)) { say('✂ That way is already open', 1.6); return; }
  state.cutWalls.add(`${Math.min(x, nx)},${Math.min(y, ny)},${dir.dx !== 0 ? 'v' : 'h'}`);
  state.shears--;
  state.score = Math.max(0, state.score - 40);
  sounds.cut();
  say('✂ Snip! A new path through the hedge (−40)', 2.4);
}

function clickAt(x, y) {
  if (state.phase !== 'playing') { confirm(); return; }
  for (const button of BUTTONS) {
    if (x >= SIDEBAR.x + 18 && x <= SIDEBAR.x + SIDEBAR.width - 18 &&
        y >= button.y && y <= button.y + 40) {
      if (button.id === 'gust') useGust();
      else if (button.id === 'shears') useShears();
      else if (button.id === 'pause') togglePause();
      else if (button.id === 'restart') startRun();
      return;
    }
  }
  const cell = screenToCell(x, y);
  const cx = cell.x, cy = cell.y;
  if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) return;
  const path = findPath(state.maze, state.player, { x: cx, y: cy }, state.cutWalls);
  if (path && path.length > 1) state.walkPath = path.slice(1);
  else say('🌿 No open route there — gates or shears may help', 2.2);
}

function togglePause() {
  if (state.phase === 'playing') state.phase = 'paused';
  else if (state.phase === 'paused') state.phase = 'playing';
}

function confirm() {
  if (state.phase === 'title' || state.phase === 'won') startRun();
  else if (state.phase === 'leveldone') startLevel(state.levelIndex + 1);
  else if (state.phase === 'paused') state.phase = 'playing';
}

const input = bindInput(canvas, {
  onDirection(dir) { if (state.phase === 'playing') { state.walkPath = []; tryStep(dir); } },
  onGust: useGust,
  onShears: useShears,
  onPause: togglePause,
  onRestart() { if (state.phase !== 'title') startRun(); },
  onMute() { setMuted(!isMuted()); say(isMuted() ? '🔇 Sound off' : '🔊 Sound on', 1.4); },
  onConfirm: confirm,
  onClick: clickAt,
});

let lastAt = performance.now();
let stepCooldown = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastAt) / 1000);
  lastAt = now;
  state.clock += dt;
  if (state.message && state.clock > state.messageUntil) state.message = '';
  if (state.phase === 'playing') {
    state.time += dt;
    state.gateTimer -= dt;
    if (state.gateTimer <= 0) turnGates('wind');
    if (state.gustCooldown > 0) state.gustCooldown -= dt;
    stepCooldown -= dt;
    if (stepCooldown <= 0) {
      const held = input.heldDirection();
      if (held) { state.walkPath = []; tryStep(held); stepCooldown = 0.16; }
      else if (state.walkPath.length) {
        const next = state.walkPath[0];
        const dir = DIRS.find((d) => state.player.x + d.dx === next.x && state.player.y + d.dy === next.y);
        if (dir && tryStep(dir)) state.walkPath.shift();
        else state.walkPath = [];
        stepCooldown = 0.16;
      }
    }
  }
  // Smooth glide toward the logical cell.
  const ease = 1 - Math.pow(0.0001, dt);
  state.renderX += (state.player.x - state.renderX) * ease;
  state.renderY += (state.player.y - state.renderY) * ease;
  state.moving = Math.abs(state.player.x - state.renderX) + Math.abs(state.player.y - state.renderY) > 0.03;
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

// Screenshot states (?shot=start|play|deep|end): real renders of this code,
// posed mid-run so the cover shows a complete, readable maze game.
function poseForShot(kind) {
  startRun();
  if (kind === 'start') {
    // A few steps in, first seed in sight of the map.
    const seed = state.maze.seeds[0];
    const path = findPath(state.maze, state.player, seed, state.cutWalls) || [];
    for (const cell of path.slice(1, 9)) {
      const dir = DIRS.find((d) => state.player.x + d.dx === cell.x && state.player.y + d.dy === cell.y);
      if (dir) tryStep(dir);
    }
    state.time = 24; state.message = '';
  } else if (kind === 'play' || kind === 'deep') {
    startLevel(kind === 'play' ? 1 : 2);
    state.time = kind === 'play' ? 138 : 264;
    state.steps = kind === 'play' ? 58 : 96;
    state.score = kind === 'play' ? 620 : 980;
    state.totalSeeds = kind === 'play' ? 5 : 8;
    // Walk the true solution partway, collecting seeds on the way.
    const targets = [...state.maze.seeds.slice(0, 2), state.maze.exit];
    for (const target of targets) {
      const path = findPath(state.maze, state.player, target, state.cutWalls) || [];
      const take = target === state.maze.exit ? Math.floor(path.length * 0.45) : path.length;
      for (const cell of path.slice(1, take + 1)) {
        const dir = DIRS.find((d) => state.player.x + d.dx === cell.x && state.player.y + d.dy === cell.y);
        if (dir) tryStep(dir);
        if (state.phase !== 'playing') break;
      }
    }
    state.time = kind === 'play' ? 138 : 264;
    state.steps = kind === 'play' ? 58 : 96;
    state.score = kind === 'play' ? 620 : 980;
    state.message = kind === 'play'
      ? '☀ Sun-seed 2 of 3 gathered!'
      : '🌬 The wind turns the gates…';
    state.messageUntil = state.clock + 999;
    state.gateTimer = kind === 'play' ? 5 : 3;
  } else if (kind === 'end') {
    // Final run at the blazing EXIT arch: all 3 seeds held, map filled,
    // the gardener a few steps from the gold gate — gameplay, not a panel.
    startLevel(2);
    state.totalSeeds = 9; state.thornHits = 2;
    for (let y = 0; y < state.maze.rows; y++) for (let x = 0; x < state.maze.cols; x++) {
      state.explored.add(cellIndex(state.maze, x, y));
    }
    state.maze.seeds.forEach((s) => { s.taken = true; });
    state.seedsHeld = 3;
    const path = findPath(state.maze, state.player, state.maze.exit, state.cutWalls) || [];
    for (const cell of path.slice(1, Math.max(2, path.length - 4))) {
      const dir = DIRS.find((d) => state.player.x + d.dx === cell.x && state.player.y + d.dy === cell.y);
      if (dir) tryStep(dir);
      if (state.phase !== 'playing') break;
    }
    state.phase = 'playing';
    state.time = 318; state.steps = 264; state.score = 1540;
    state.gateTimer = 4;
    state.message = '☀☀☀ EXIT OPEN — run for the gold arch!';
    state.messageUntil = state.clock + 999;
  }
  state.renderX = state.player.x; state.renderY = state.player.y;
  state.moving = false;
}

const shot = params.get('shot');
if (shot) poseForShot(shot);
else {
  // Title screen over a live level-1 board.
  startRun();
  state.phase = 'title';
  state.message = '';
}
window.__brasswind = { state, solutionLength, startRun };
requestAnimationFrame(frame);
