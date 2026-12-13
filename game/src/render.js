// Rendering: the raised isometric hedge garden, the explored minimap, HUD and overlays.
// Everything is drawn with canvas shapes — no images, no network. The garden is
// drawn back-to-front (painter's order) so hedge walls stand up with shadowed
// sides, the gardener is a full figure, and the golden EXIT arch towers over
// the far corner: the whole game reads in one still frame.
import { ISO, PALETTE, SIDEBAR, VIEW } from './config.js';
import { cellIndex, findPath } from './maze.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

// Isometric projection: cell centre -> screen point, and back for mouse clicks.
export function cellToScreen(x, y) {
  return {
    sx: ISO.originX + (x - y) * ISO.tileW / 2,
    sy: ISO.originY + (x + y) * ISO.tileH / 2,
  };
}
export function screenToCell(sx, sy) {
  const a = (sx - ISO.originX) / (ISO.tileW / 2);
  const b = (sy - ISO.originY) / (ISO.tileH / 2);
  return { x: Math.round((a + b) / 2), y: Math.round((b - a) / 2) };
}

function diamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2);
  ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2);
  ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function leafCluster(ctx, cx, cy, seed, scale = 1) {
  let s = (seed * 2654435761) >>> 0;
  for (let i = 0; i < 3; i++) {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    const dx = ((s % 19) - 9) * scale, dy = (((s >> 8) % 9) - 4) * scale;
    ctx.fillStyle = i % 2 ? PALETTE.leaf : PALETTE.leafLight;
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, (2 + (s % 2)) * scale, 0, Math.PI * 2); ctx.fill();
  }
}

// One standing hedge wall along an isometric edge: shadowed side face, lit top.
function hedgeWall(ctx, x1, y1, x2, y2, seed, explored) {
  const h = ISO.wallH;
  ctx.fillStyle = explored ? PALETTE.hedgeSide : '#0c3520';
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
  ctx.lineTo(x2, y2 - h); ctx.lineTo(x1, y1 - h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = explored ? PALETTE.hedge : '#175c31';
  ctx.lineWidth = 8.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1 - h); ctx.lineTo(x2, y2 - h); ctx.stroke();
  ctx.strokeStyle = explored ? PALETTE.leaf : '#2c7a45';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(x1, y1 - h - 2.4); ctx.lineTo(x2, y2 - h - 3); ctx.stroke();
  leafCluster(ctx, (x1 + x2) / 2, (y1 + y2) / 2 - h - 2, seed);
}

function drawFloor(ctx, state) {
  const { maze } = state;
  // Garden plinth: a big diamond slab under the whole maze.
  const corners = [cellToScreen(-1, -1), cellToScreen(maze.cols, -1),
    cellToScreen(maze.cols, maze.rows), cellToScreen(-1, maze.rows)];
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  corners.forEach((c, i) => i ? ctx.lineTo(c.sx, c.sy + 26) : ctx.moveTo(c.sx, c.sy + 26));
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1d4630';
  ctx.beginPath();
  corners.forEach((c, i) => i ? ctx.lineTo(c.sx, c.sy + 14) : ctx.moveTo(c.sx, c.sy + 14));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3; ctx.stroke();

  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const { sx, sy } = cellToScreen(x, y);
    const explored = state.explored.has(cellIndex(maze, x, y));
    diamond(ctx, sx, sy, ISO.tileW, ISO.tileH);
    ctx.fillStyle = explored
      ? ((x + y) % 2 ? PALETTE.pathA : PALETTE.pathB)
      : ((x + y) % 2 ? '#9d8f68' : '#8f8160');
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,95,50,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    if (maze.thorns.has(cellIndex(maze, x, y))) drawThorns(ctx, sx, sy);
    if (x === maze.start.x && y === maze.start.y) {
      ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 3;
      diamond(ctx, sx, sy, ISO.tileW - 14, ISO.tileH - 7); ctx.stroke();
    }
  }
}

function drawThorns(ctx, sx, sy) {
  ctx.strokeStyle = PALETTE.thorn; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(sx + i * 11 - 5, sy + 5);
    ctx.quadraticCurveTo(sx + i * 11, sy - 12, sx + i * 11 + 6, sy - 15);
    ctx.stroke();
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath(); ctx.arc(sx + i * 11 + 6, sy - 16, 3.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSeed(ctx, state, seed) {
  const { sx, sy } = cellToScreen(seed.x, seed.y);
  const bob = Math.sin(state.clock * 3 + seed.x * 1.7) * 3;
  const glow = ctx.createRadialGradient(sx, sy - 22 + bob, 2, sx, sy - 22 + bob, 34);
  glow.addColorStop(0, 'rgba(255,215,94,0.75)');
  glow.addColorStop(1, 'rgba(255,215,94,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy - 22 + bob, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + state.clock * 0.8;
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 13, sy - 22 + bob + Math.sin(a) * 13);
    ctx.lineTo(sx + Math.cos(a) * 20, sy - 22 + bob + Math.sin(a) * 20);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(sx, sy - 22 + bob, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sx - 3.5, sy - 26 + bob, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(sx, sy + 4, 13, 5, 0, 0, Math.PI * 2); ctx.stroke();
}

// The EXIT: a tall golden arch. Three seed-slots above it fill as seeds are
// gathered; with all three it blazes open, before that it is chained shut.
function drawExit(ctx, state) {
  const { maze } = state;
  const { sx, sy } = cellToScreen(maze.exit.x, maze.exit.y);
  const open = state.seedsHeld >= 3;
  if (open) {
    const beam = ctx.createLinearGradient(sx, sy - 150, sx, sy);
    beam.addColorStop(0, 'rgba(255,215,94,0)');
    beam.addColorStop(1, 'rgba(255,215,94,0.5)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(sx - 16, sy); ctx.lineTo(sx + 16, sy);
    ctx.lineTo(sx + 42, sy - 150); ctx.lineTo(sx - 42, sy - 150);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 6, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
  // Posts and arch.
  ctx.fillStyle = open ? PALETTE.gold : '#a8894a';
  roundRect(ctx, sx - 24, sy - 74, 11, 78, 5); ctx.fill();
  roundRect(ctx, sx + 13, sy - 74, 11, 78, 5); ctx.fill();
  ctx.beginPath(); ctx.arc(sx, sy - 74, 24, Math.PI, 0); ctx.lineTo(sx + 24, sy - 62);
  ctx.lineTo(sx - 24, sy - 62); ctx.closePath(); ctx.fill();
  ctx.fillStyle = open ? '#fff6cf' : '#33413a';
  ctx.beginPath(); ctx.arc(sx, sy - 62, 15, Math.PI, 0); ctx.lineTo(sx + 15, sy + 2);
  ctx.lineTo(sx - 15, sy + 2); ctx.closePath(); ctx.fill();
  if (!open) {
    ctx.strokeStyle = '#5d4a1e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx - 18, sy - 44); ctx.lineTo(sx + 18, sy - 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx + 18, sy - 44); ctx.lineTo(sx - 18, sy - 26); ctx.stroke();
    ctx.fillStyle = PALETTE.brass;
    roundRect(ctx, sx - 8, sy - 42, 16, 18, 4); ctx.fill();
    ctx.fillStyle = '#5a3a00';
    ctx.beginPath(); ctx.arc(sx, sy - 34, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  // Seed slots + EXIT banner.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < state.seedsHeld ? PALETTE.gold : 'rgba(20,40,28,0.85)';
    ctx.beginPath(); ctx.arc(sx - 20 + i * 20, sy - 103, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2.4; ctx.stroke();
  }
  ctx.fillStyle = open ? PALETTE.gold : '#24382a';
  roundRect(ctx, sx - 36, sy - 140, 72, 24, 8); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, open ? 'EXIT OPEN' : 'EXIT', sx, sy - 127, 15, open ? '#5a3a00' : PALETTE.gold, 'center');
}

// A brass wind-gate standing in a hedge wall: open shows daylight through the
// bars, closed shows the barred panel. The wind turns every gate at once.
function drawGate(ctx, state, gate) {
  const a = cellToScreen(gate.x, gate.y);
  const b = cellToScreen(gate.x + gate.dir.dx, gate.y + gate.dir.dy);
  const mx = (a.sx + b.sx) / 2, my = (a.sy + b.sy) / 2;
  const sway = Math.sin(state.clock * 2.2 + gate.x) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(mx, my + 5, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  roundRect(ctx, mx - 15, my - 46 + sway * 0.3, 6, 50, 3); ctx.fill();
  roundRect(ctx, mx + 9, my - 46 + sway * 0.3, 6, 50, 3); ctx.fill();
  roundRect(ctx, mx - 16, my - 52 + sway * 0.3, 32, 9, 4); ctx.fill();
  if (gate.open) {
    ctx.fillStyle = 'rgba(191,232,207,0.9)';
    roundRect(ctx, mx - 8, my - 42, 16, 42, 3); ctx.fill();
    ctx.strokeStyle = '#8a6414'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mx - 8, my - 42); ctx.lineTo(mx + 6, my - 8); ctx.stroke();
  } else {
    ctx.fillStyle = '#7a5510';
    roundRect(ctx, mx - 9, my - 43, 18, 45, 3); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(mx + i * 6, my - 41); ctx.lineTo(mx + i * 6, my - 1); ctx.stroke();
    }
  }
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath(); ctx.arc(mx, my - 58 + sway * 0.3, 5, 0, Math.PI * 2); ctx.fill();
}

// The gardener: a full figure with hat, coat, scarf and shears, mid-stride.
function drawPlayer(ctx, state) {
  const { sx, sy } = cellToScreen(state.renderX, state.renderY);
  const stride = state.moving ? Math.sin(state.clock * 14) : 0;
  const bob = Math.abs(stride) * -3;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 7, 17, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  // Legs in stride.
  ctx.strokeStyle = '#374151'; ctx.lineWidth = 6.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 3, sy - 16 + bob); ctx.lineTo(sx - 3 + stride * 9, sy + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 4, sy - 16 + bob); ctx.lineTo(sx + 4 - stride * 9, sy + 4); ctx.stroke();
  // Coat.
  ctx.fillStyle = PALETTE.coat;
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy - 14 + bob); ctx.lineTo(sx - 10, sy - 40 + bob);
  ctx.lineTo(sx + 10, sy - 40 + bob); ctx.lineTo(sx + 13, sy - 14 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = PALETTE.teal;
  ctx.fillRect(sx - 2, sy - 40 + bob, 4, 26);
  // Arms, one swinging, one holding shears up.
  ctx.strokeStyle = PALETTE.coat; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(sx - 10, sy - 36 + bob); ctx.lineTo(sx - 17, sy - 20 + bob - stride * 5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 10, sy - 36 + bob); ctx.lineTo(sx + 19, sy - 30 + bob); ctx.stroke();
  ctx.strokeStyle = '#d7dde3'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(sx + 19, sy - 30 + bob); ctx.lineTo(sx + 27, sy - 40 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 19, sy - 30 + bob); ctx.lineTo(sx + 28, sy - 27 + bob); ctx.stroke();
  // Scarf, head, wide hat.
  ctx.fillStyle = PALETTE.red;
  roundRect(ctx, sx - 9, sy - 47 + bob, 18, 8, 4); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(sx, sy - 52 + bob, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.ellipse(sx, sy - 59 + bob, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b97f22';
  ctx.beginPath(); ctx.arc(sx, sy - 60 + bob, 9, Math.PI, 0); ctx.fill();
  // Facing arrow at the feet.
  const f = state.facing;
  const fx = (f.dx - f.dy) * 20, fy = (f.dx + f.dy) * 10;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(sx + fx, sy + 8 + fy);
  ctx.lineTo(sx + fx * 0.45 - fy * 0.5, sy + 8 + fy * 0.45 + fx * 0.25);
  ctx.lineTo(sx + fx * 0.45 + fy * 0.5, sy + 8 + fy * 0.45 - fx * 0.25);
  ctx.closePath(); ctx.fill();
}

function drawGarden(ctx, state) {
  const { maze } = state;
  drawFloor(ctx, state);
  // Painter's order: far corner first, near corner last.
  const cells = [];
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) cells.push({ x, y });
  cells.sort((a, b) => (a.x + a.y) - (b.x + b.y));
  const cut = (x, y, nx, ny, kind) =>
    state.cutWalls.has(`${Math.min(x, nx)},${Math.min(y, ny)},${kind}`);
  for (const { x, y } of cells) {
    const { sx, sy } = cellToScreen(x, y);
    const walls = maze.walls[cellIndex(maze, x, y)];
    const explored = state.explored.has(cellIndex(maze, x, y));
    const N = { x: sx, y: sy - ISO.tileH / 2 }, E = { x: sx + ISO.tileW / 2, y: sy };
    const S = { x: sx, y: sy + ISO.tileH / 2 }, W = { x: sx - ISO.tileW / 2, y: sy };
    if ((walls & 1) && !cut(x, y, x, y - 1, 'h')) hedgeWall(ctx, N.x, N.y, E.x, E.y, x * 31 + y, explored);
    if ((walls & 8) && !cut(x, y, x - 1, y, 'v')) hedgeWall(ctx, N.x, N.y, W.x, W.y, x * 17 + y * 41, explored);
    // South/east walls only on the outer rim, so corridors stay open to view.
    if (y === maze.rows - 1 && (walls & 4)) hedgeWall(ctx, S.x, S.y, W.x, W.y, x * 13 + y, explored);
    if (x === maze.cols - 1 && (walls & 2)) hedgeWall(ctx, E.x, E.y, S.x, S.y, x + y * 29, explored);
  }
  // Golden trail (above the hedges) of where the gardener has walked.
  if (state.trail && state.trail.length > 1) {
    ctx.strokeStyle = 'rgba(255,190,60,0.95)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.setLineDash([0.1, 11]);
    ctx.beginPath();
    state.trail.forEach((c, i) => {
      const { sx, sy } = cellToScreen(c.x, c.y);
      i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const gate of maze.gates) drawGate(ctx, state, gate);
  for (const seed of maze.seeds) if (!seed.taken) drawSeed(ctx, state, seed);
  drawExit(ctx, state);
  drawPlayer(ctx, state);
  // Wind leaves drifting across the garden — the gust made visible.
  for (let i = 0; i < 16; i++) {
    const t = (state.clock * 0.045 + i * 0.173) % 1;
    const lx = 40 + t * 880, ly = 150 + ((i * 67) % 380) + Math.sin(state.clock * 2 + i) * 14;
    ctx.fillStyle = i % 3 ? 'rgba(143,216,155,0.8)' : 'rgba(255,215,94,0.85)';
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(state.clock * 3 + i);
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (state.message) {
    ctx.font = 'bold 21px Georgia, serif';
    const w = ctx.measureText(state.message).width + 56;
    ctx.fillStyle = 'rgba(13,32,22,0.92)';
    roundRect(ctx, 472 - w / 2, 528, w, 42, 21); ctx.fill();
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.4; ctx.stroke();
    text(ctx, state.message, 472, 550, 21, PALETTE.paper, 'center');
  }
}

// The decision, in numbers, always on screen: how far the next goal is, and
// what turning every gate now would cost versus waiting for the wind.
function drawDecision(ctx, state) {
  const { maze } = state;
  const target = state.seedsHeld >= 3 ? maze.exit
    : maze.seeds.filter((s) => !s.taken)
        .sort((a, b) => (Math.abs(a.x - state.player.x) + Math.abs(a.y - state.player.y)) -
                        (Math.abs(b.x - state.player.x) + Math.abs(b.y - state.player.y)))[0];
  const path = target ? findPath(maze, state.player, target, state.cutWalls) : null;
  const goal = state.seedsHeld >= 3 ? 'EXIT' : `seed ${state.seedsHeld + 1} of 3`;
  const route = path ? `${goal} is ${path.length - 1} steps away` : `${goal}: route blocked by gates`;
  ctx.fillStyle = 'rgba(23,48,31,0.95)';
  roundRect(ctx, 24, 584, 900, 62, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, `➤ ${route}`, 48, 606, 23, PALETTE.gold);
  const wait = Math.ceil(state.gateTimer);
  text(ctx, `Wind turns ${maze.gates.length} gates in ${wait}s — or Gust now (+2s) · thorns +3s · shears ${state.shears} left`,
    48, 634, 18, PALETTE.cream, 'left', 'normal');
  text(ctx, `3 levels · ${maze.gates.length} turning gates · ${maze.thorns.size} thorn beds · par ${state.par} steps`,
    900, 606, 17, PALETTE.sky, 'right', 'normal');
}

function drawHud(ctx, state) {
  ctx.fillStyle = PALETTE.deep; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const sky = ctx.createLinearGradient(0, 0, 0, 720);
  sky.addColorStop(0, 'rgba(70,140,95,0.35)');
  sky.addColorStop(0.45, 'rgba(20,50,32,0.05)');
  sky.addColorStop(1, 'rgba(0,0,0,0.25)');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Glasshouse roof arcs.
  ctx.strokeStyle = 'rgba(143,216,155,0.22)'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(482, 780, 430 + i * 150, Math.PI, 2 * Math.PI); ctx.stroke();
  }
  text(ctx, 'BRASSWIND CONSERVATORY', 24, 32, 33, PALETTE.cream);
  text(ctx, 'The wind turns the gates · gather 3 sun-seeds · run for the golden EXIT',
    26, 64, 18, PALETTE.sky, 'left', 'normal');
  text(ctx, state.levelName, 26, 90, 17, PALETTE.gold);
  const stats = [
    ['TIME', formatTime(state.time)],
    ['STEPS', String(state.steps)],
    ['SEEDS', `${state.seedsHeld} / 3`],
    ['SCORE', String(state.score)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 712 + i * 138;
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, x, 12, 126, 60, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, x + 63, 29, 13, PALETTE.sky, 'center');
    text(ctx, value, x + 63, 54, 26, label === 'SEEDS' && state.seedsHeld >= 3 ? PALETTE.gold : PALETTE.paper, 'center');
  });
}

export const BUTTONS = [
  { id: 'gust', label: '💨 Gust — turn gates (G)', y: 512 },
  { id: 'shears', label: '✂ Shears — cut hedge (X)', y: 558 },
  { id: 'pause', label: '⏸ Pause (P)', y: 604 },
  { id: 'restart', label: '↺ Restart (R)', y: 650 },
];

function drawSidebar(ctx, state) {
  const x = SIDEBAR.x, w = SIDEBAR.width;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, 104, w, 596, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'MAP — fills as you walk', x + w / 2, 128, 17, PALETTE.cream, 'center');
  drawMinimap(ctx, state, x + 16, 146);
  const exploredPct = Math.round(100 * state.explored.size / (state.maze.cols * state.maze.rows));
  text(ctx, `Explored ${exploredPct}%   ·   Par ${state.par} steps`, x + w / 2, 356, 16, PALETTE.sky, 'center', 'normal');
  const frac = 1 - state.gateTimer / state.gatePeriod;
  text(ctx, `🌬 Wind turns gates in ${Math.ceil(state.gateTimer)}s`, x + w / 2, 388, 19, PALETTE.gold, 'center');
  ctx.fillStyle = '#0e2016'; roundRect(ctx, x + 18, 404, w - 36, 14, 7); ctx.fill();
  ctx.fillStyle = PALETTE.brass; roundRect(ctx, x + 18, 404, (w - 36) * frac, 14, 7); ctx.fill();
  const lines = [
    '☀ sun-seed — 3 unlock the EXIT arch',
    '▦ brass gate — wind opens / closes it',
    '♣ thorn bed — stepping in costs +3s',
  ];
  lines.forEach((line, i) => text(ctx, line, x + 20, 444 + i * 24, 16.5, PALETTE.cream, 'left', 'normal'));
  for (const button of BUTTONS) {
    const disabled = (button.id === 'gust' && state.gustCooldown > 0) ||
      (button.id === 'shears' && state.shears <= 0);
    ctx.fillStyle = disabled ? '#24382a' : '#2e6b45';
    roundRect(ctx, x + 18, button.y, w - 36, 40, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 1.8; ctx.stroke();
    const label = button.id === 'gust' && state.gustCooldown > 0
      ? `💨 Gust ready in ${Math.ceil(state.gustCooldown)}s` : button.label;
    text(ctx, label, x + w / 2, button.y + 21, 16.5, disabled ? '#8aa58f' : PALETTE.paper, 'center');
  }
}

function drawMinimap(ctx, state, ox, oy) {
  const { maze } = state;
  const scale = Math.min(13, Math.floor(284 / maze.cols));
  const mw = maze.cols * scale, mh = maze.rows * scale;
  ctx.fillStyle = '#0e2016';
  roundRect(ctx, ox - 6, oy - 6, mw + 12, mh + 12, 8); ctx.fill();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!state.explored.has(cellIndex(maze, x, y))) continue;
    ctx.fillStyle = (x + y) % 2 ? '#e6d5a8' : '#d3bf8c';
    ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    ctx.strokeStyle = PALETTE.hedgeDark; ctx.lineWidth = 2;
    const walls = maze.walls[cellIndex(maze, x, y)];
    ctx.beginPath();
    if (walls & 1) { ctx.moveTo(ox + x * scale, oy + y * scale); ctx.lineTo(ox + (x + 1) * scale, oy + y * scale); }
    if (walls & 8) { ctx.moveTo(ox + x * scale, oy + y * scale); ctx.lineTo(ox + x * scale, oy + (y + 1) * scale); }
    ctx.stroke();
  }
  for (const seed of maze.seeds) {
    if (seed.taken || !state.explored.has(cellIndex(maze, seed.x, seed.y))) continue;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(ox + seed.x * scale + scale / 2, oy + seed.y * scale + scale / 2, 4.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = state.seedsHeld >= 3 ? PALETTE.gold : '#9a9a8c';
  ctx.fillRect(ox + maze.exit.x * scale, oy + maze.exit.y * scale, scale, scale);
  ctx.fillStyle = PALETTE.gold; roundRect(ctx, ox + mw - 52, oy - 4, 48, 19, 6); ctx.fill();
  text(ctx, 'EXIT', ox + mw - 28, oy + 6, 12, '#5a3a00', 'center');
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath();
  ctx.arc(ox + state.player.x * scale + scale / 2, oy + state.player.y * scale + scale / 2, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
}

function drawOverlay(ctx, state) {
  if (state.phase === 'playing') return;
  ctx.fillStyle = 'rgba(10,24,16,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 640, h = state.phase === 'won' ? 440 : 370;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  ctx.fillStyle = PALETTE.paper; roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 4; ctx.stroke();
  if (state.phase === 'title') {
    text(ctx, '🌿 BRASSWIND CONSERVATORY 🌿', VIEW.width / 2, y + 60, 31, PALETTE.ink, 'center');
    const lines = [
      'A raised hedge maze under glass, where the',
      'wind turns brass gates and changes your route.',
      '',
      'Gather 3 sun-seeds ☀ to unlock the EXIT arch.',
      'Thorns cost time. Shears cut one hedge.',
      'A gust turns every gate at once — for a price.',
      '',
      'WASD / arrows or click · G gust · X shears',
    ];
    lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, y + 114 + i * 27, 19, PALETTE.ink, 'center', 'normal'));
    ctx.fillStyle = PALETTE.hedge; roundRect(ctx, VIEW.width / 2 - 150, y + h - 72, 300, 52, 14); ctx.fill();
    text(ctx, '▶  START  (Enter)', VIEW.width / 2, y + h - 45, 22, PALETTE.paper, 'center');
  } else if (state.phase === 'paused') {
    text(ctx, '⏸ PAUSED', VIEW.width / 2, y + 90, 40, PALETTE.ink, 'center');
    text(ctx, 'The wind holds its breath…', VIEW.width / 2, y + 150, 20, PALETTE.ink, 'center', 'normal');
    text(ctx, 'Press P or click Pause to continue', VIEW.width / 2, y + 210, 19, PALETTE.ink, 'center', 'normal');
  } else if (state.phase === 'leveldone') {
    text(ctx, '☀ LEVEL COMPLETE ☀', VIEW.width / 2, y + 80, 36, PALETTE.ink, 'center');
    text(ctx, `${state.levelName} cleared`, VIEW.width / 2, y + 140, 21, PALETTE.ink, 'center', 'normal');
    text(ctx, `Time ${formatTime(state.time)} · Steps ${state.steps} · Score ${state.score}`, VIEW.width / 2, y + 190, 21, PALETTE.ink, 'center');
    ctx.fillStyle = PALETTE.hedge; roundRect(ctx, VIEW.width / 2 - 170, y + h - 84, 340, 52, 14); ctx.fill();
    text(ctx, '▶  NEXT LEVEL  (Enter)', VIEW.width / 2, y + h - 57, 21, PALETTE.paper, 'center');
  } else if (state.phase === 'won') {
    text(ctx, '🏆 THE CONSERVATORY IS YOURS 🏆', VIEW.width / 2, y + 64, 30, PALETTE.ink, 'center');
    const rows = [
      ['Total time', formatTime(state.time)],
      ['Total steps', String(state.steps)],
      ['Sun-seeds gathered', String(state.totalSeeds)],
      ['Thorn stings', String(state.thornHits)],
      ['Final score', String(state.score)],
      ['Rank', state.rank],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, x + 120, y + 130 + i * 38, 20, PALETTE.ink, 'left', 'normal');
      text(ctx, value, x + w - 120, y + 130 + i * 38, 21, PALETTE.ink, 'right');
    });
    ctx.fillStyle = PALETTE.hedge; roundRect(ctx, VIEW.width / 2 - 160, y + h - 72, 320, 52, 14); ctx.fill();
    text(ctx, '↺  PLAY AGAIN  (Enter)', VIEW.width / 2, y + h - 45, 21, PALETTE.paper, 'center');
  }
}

export function drawGame(ctx, state) {
  drawHud(ctx, state);
  drawGarden(ctx, state);
  drawDecision(ctx, state);
  drawSidebar(ctx, state);
  drawOverlay(ctx, state);
}
