// Rendering: the hedge board, the explored minimap, HUD and overlays.
// Everything is drawn with canvas shapes — no images, no network.
import { BOARD, PALETTE, SIDEBAR, VIEW } from './config.js';
import { cellIndex } from './maze.js';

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

function speckle(ctx, cx, cy, seed) {
  // Deterministic leaf speckles so hedges look planted, not flat.
  let s = seed * 2654435761 >>> 0;
  for (let i = 0; i < 3; i++) {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    const dx = (s % 23) - 11, dy = ((s >> 8) % 23) - 11;
    ctx.fillStyle = i % 2 ? PALETTE.leaf : PALETTE.leafLight;
    ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 2.0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBoard(ctx, state) {
  const { maze } = state;
  const cell = BOARD.cell;
  // Glasshouse floor behind the maze.
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, BOARD.x - 10, BOARD.y - 10, maze.cols * cell + 20, maze.rows * cell + 20, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 3; ctx.stroke();

  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const px = BOARD.x + x * cell, py = BOARD.y + y * cell;
    const explored = state.explored.has(cellIndex(maze, x, y));
    ctx.fillStyle = (x + y) % 2 ? PALETTE.pathA : PALETTE.pathB;
    ctx.fillRect(px, py, cell, cell);
    if (!explored) { ctx.fillStyle = 'rgba(18,36,26,0.38)'; ctx.fillRect(px, py, cell, cell); }
    if (maze.thorns.has(cellIndex(maze, x, y))) drawThorns(ctx, px, py, cell);
  }
  drawSeedsAndExit(ctx, state);
  drawHedges(ctx, state);
  drawGates(ctx, state);
  drawPlayer(ctx, state);
  if (state.message) {
    ctx.fillStyle = 'rgba(18,36,26,0.88)';
    const w = ctx.measureText(state.message).width + 90;
    roundRect(ctx, BOARD.x + (maze.cols * cell - w) / 2, BOARD.y + maze.rows * cell - 46, w, 36, 18);
    ctx.fill(); ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, state.message, BOARD.x + maze.cols * cell / 2, BOARD.y + maze.rows * cell - 27, 19, PALETTE.paper, 'center');
  }
}

function drawThorns(ctx, px, py, cell) {
  ctx.strokeStyle = PALETTE.thorn; ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    const bx = px + 7 + i * 7;
    ctx.beginPath(); ctx.moveTo(bx, py + cell - 6);
    ctx.quadraticCurveTo(bx + 4, py + cell / 2, bx - 2, py + 7); ctx.stroke();
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath(); ctx.arc(bx - 2, py + 8, 2.6, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSeedsAndExit(ctx, state) {
  const { maze } = state, cell = BOARD.cell;
  for (const seed of maze.seeds) {
    if (seed.taken) continue;
    const cx = BOARD.x + seed.x * cell + cell / 2, cy = BOARD.y + seed.y * cell + cell / 2;
    const pulse = 1 + Math.sin(state.clock * 4 + seed.x) * 0.12;
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 2.4;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + state.clock * 0.7;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 8 * pulse, cy + Math.sin(a) * 8 * pulse);
      ctx.lineTo(cx + Math.cos(a) * 13 * pulse, cy + Math.sin(a) * 13 * pulse);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(cx, cy, 7.5 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(cx - 2, cy - 2, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  // The exit arch: grey and chained until three seeds, then gold and open.
  const ex = BOARD.x + maze.exit.x * cell, ey = BOARD.y + maze.exit.y * cell;
  const open = state.seedsHeld >= 3;
  ctx.fillStyle = open ? PALETTE.gold : '#8b8f84';
  roundRect(ctx, ex + 2, ey + 2, cell - 4, cell - 4, 8); ctx.fill();
  ctx.fillStyle = open ? '#7a4d00' : '#3c4038';
  roundRect(ctx, ex + 8, ey + 9, cell - 16, cell - 11, 7); ctx.fill();
  if (open) {
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.moveTo(ex + cell / 2, ey + 6); ctx.lineTo(ex + cell - 7, ey + cell / 2); ctx.lineTo(ex + cell / 2, ey + cell - 6);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = open ? PALETTE.gold : '#3c4038';
  roundRect(ctx, ex - 52, ey + 6, 46, 22, 8); ctx.fill();
  text(ctx, 'EXIT →', ex - 29, ey + 17, 13, open ? '#5a3a00' : '#e8e8da', 'center');
  // Start marker.
  const sx = BOARD.x + maze.start.x * cell + cell / 2, sy = BOARD.y + maze.start.y * cell + cell / 2;
  ctx.strokeStyle = PALETTE.teal; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(sx, sy, 11, 0, Math.PI * 2); ctx.stroke();
}

function hedgeSegment(ctx, x1, y1, x2, y2, seed) {
  ctx.strokeStyle = PALETTE.hedgeDark; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = PALETTE.hedge; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  speckle(ctx, (x1 + x2) / 2, (y1 + y2) / 2, seed + 7);
}

function drawHedges(ctx, state) {
  const { maze } = state, cell = BOARD.cell;
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    const walls = maze.walls[cellIndex(maze, x, y)];
    const px = BOARD.x + x * cell, py = BOARD.y + y * cell;
    const cut = (nx, ny, kind) => state.cutWalls.has(`${Math.min(x, nx)},${Math.min(y, ny)},${kind}`);
    if ((walls & 1) && !cut(x, y - 1, 'h')) hedgeSegment(ctx, px, py, px + cell, py, x * 31 + y);
    if ((walls & 8) && !cut(x - 1, y, 'v')) hedgeSegment(ctx, px, py, px, py + cell, x * 17 + y * 41);
    if (y === maze.rows - 1 && (walls & 4)) hedgeSegment(ctx, px, py + cell, px + cell, py + cell, x * 13 + y);
    if (x === maze.cols - 1 && (walls & 2)) hedgeSegment(ctx, px + cell, py, px + cell, py + cell, x + y * 29);
  }
}

function drawGates(ctx, state) {
  const cell = BOARD.cell;
  for (const gate of state.maze.gates) {
    const vertical = gate.dir.dx !== 0;
    const gx = BOARD.x + (gate.x + (vertical ? (gate.dir.dx > 0 ? 1 : 0) : 0.5)) * cell;
    const gy = BOARD.y + (gate.y + (vertical ? 0.5 : (gate.dir.dy > 0 ? 1 : 0))) * cell;
    ctx.save(); ctx.translate(gx, gy);
    if (!vertical) ctx.rotate(Math.PI / 2);
    // Brass frame in the hedge.
    ctx.fillStyle = PALETTE.brass;
    roundRect(ctx, -5, -cell / 2 + 2, 10, cell - 4, 4); ctx.fill();
    if (gate.open) {
      ctx.fillStyle = PALETTE.sky;
      roundRect(ctx, -2.5, -cell / 2 + 6, 5, cell - 12, 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#6e4a12'; ctx.lineWidth = 2.6;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(-4, i * 9); ctx.lineTo(4, i * 9); ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawPlayer(ctx, state) {
  const cell = BOARD.cell;
  const cx = BOARD.x + state.renderX * cell + cell / 2;
  const cy = BOARD.y + state.renderY * cell + cell / 2;
  const bob = state.moving ? Math.sin(state.clock * 16) * 1.6 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 12, 11, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Gardener: teal coat, cream face, wide brass-rimmed hat, facing wedge.
  ctx.fillStyle = PALETTE.teal;
  ctx.beginPath(); ctx.arc(cx, cy + 3 + bob, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c99a';
  ctx.beginPath(); ctx.arc(cx, cy - 3 + bob, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath(); ctx.ellipse(cx, cy - 7 + bob, 12, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b97f22';
  ctx.beginPath(); ctx.arc(cx, cy - 8 + bob, 6, Math.PI, 0); ctx.fill();
  const f = state.facing;
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(cx + f.dx * 17, cy + f.dy * 17 + bob);
  ctx.lineTo(cx + f.dy * 6 - f.dx * 4, cy - f.dx * 6 - f.dy * 4 + bob);
  ctx.lineTo(cx - f.dy * 6 - f.dx * 4, cy + f.dx * 6 - f.dy * 4 + bob);
  ctx.closePath(); ctx.fill();
}

function drawHud(ctx, state) {
  ctx.fillStyle = PALETTE.deep; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Glasshouse roof arcs behind everything.
  ctx.strokeStyle = 'rgba(121,201,138,0.16)'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.arc(VIEW.width / 2, 760, 420 + i * 150, Math.PI, 2 * Math.PI); ctx.stroke();
  }
  text(ctx, 'BRASSWIND CONSERVATORY', 24, 34, 34, PALETTE.cream);
  text(ctx, 'The wind turns the gates · gather 3 sun-seeds · reach the EXIT', 26, 68, 17, PALETTE.sky, 'left', 'normal');
  const stats = [
    ['TIME', formatTime(state.time)],
    ['STEPS', String(state.steps)],
    ['SEEDS', `${state.seedsHeld} / 3`],
    ['SCORE', String(state.score)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 700 + i * 138;
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, x, 14, 126, 58, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, x + 63, 30, 13, PALETTE.sky, 'center');
    text(ctx, value, x + 63, 54, 25, label === 'SEEDS' && state.seedsHeld >= 3 ? PALETTE.gold : PALETTE.paper, 'center');
  });
  text(ctx, state.levelName, 26, 94, 16, PALETTE.gold);
}

export const BUTTONS = [
  { id: 'gust', label: '💨 Gust (G)', y: 512 },
  { id: 'shears', label: '✂ Shears (X)', y: 556 },
  { id: 'pause', label: '⏸ Pause (P)', y: 600 },
  { id: 'restart', label: '↺ Restart (R)', y: 644 },
];

function drawSidebar(ctx, state) {
  const x = SIDEBAR.x, w = SIDEBAR.width;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, 112, w, 586, 14); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'MAP — fills as you walk', x + w / 2, 136, 16, PALETTE.cream, 'center');
  drawMinimap(ctx, state, x + 10, 152);
  const exploredPct = Math.round(100 * state.explored.size / (state.maze.cols * state.maze.rows));
  text(ctx, `Explored ${exploredPct}%   ·   Par ${state.par} steps`, x + w / 2, 344, 15, PALETTE.sky, 'center', 'normal');
  // Wind-gate countdown: the next turn is always announced, never a surprise.
  const frac = 1 - state.gateTimer / state.gatePeriod;
  text(ctx, `Wind turns gates in ${Math.ceil(state.gateTimer)}s`, x + w / 2, 372, 16, PALETTE.gold, 'center');
  ctx.fillStyle = '#0e2016'; roundRect(ctx, x + 18, 388, w - 36, 12, 6); ctx.fill();
  ctx.fillStyle = PALETTE.brass; roundRect(ctx, x + 18, 388, (w - 36) * frac, 12, 6); ctx.fill();
  const lines = [
    '☀ sun-seed — collect 3 to open EXIT',
    '▦ brass gate — wind opens / closes it',
    '♣ thorns — stepping in costs +3s',
    `✂ shears left: ${state.shears} — cut the hedge ahead`,
    'Move: WASD / arrows, or click a path',
  ];
  lines.forEach((line, i) => text(ctx, line, x + 18, 420 + i * 19, 14.5, PALETTE.cream, 'left', 'normal'));
  for (const button of BUTTONS) {
    const disabled = (button.id === 'gust' && state.gustCooldown > 0) ||
      (button.id === 'shears' && state.shears <= 0);
    ctx.fillStyle = disabled ? '#24382a' : '#2e5a3c';
    roundRect(ctx, x + 18, button.y, w - 36, 38, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 1.6; ctx.stroke();
    const label = button.id === 'gust' && state.gustCooldown > 0
      ? `💨 Gust ready in ${Math.ceil(state.gustCooldown)}s` : button.label;
    text(ctx, label, x + w / 2, button.y + 19, 16, disabled ? '#8aa58f' : PALETTE.paper, 'center');
  }
}

function drawMinimap(ctx, state, ox, oy) {
  const { maze } = state;
  const scale = 10;
  ctx.fillStyle = '#0e2016';
  roundRect(ctx, ox - 4, oy - 4, maze.cols * scale + 8, maze.rows * scale + 8, 8); ctx.fill();
  for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
    if (!state.explored.has(cellIndex(maze, x, y))) continue;
    ctx.fillStyle = (x + y) % 2 ? '#cdbb8d' : '#bfae7f';
    ctx.fillRect(ox + x * scale, oy + y * scale, scale, scale);
    ctx.strokeStyle = PALETTE.hedgeDark; ctx.lineWidth = 1.6;
    const walls = maze.walls[cellIndex(maze, x, y)];
    ctx.beginPath();
    if (walls & 1) { ctx.moveTo(ox + x * scale, oy + y * scale); ctx.lineTo(ox + (x + 1) * scale, oy + y * scale); }
    if (walls & 8) { ctx.moveTo(ox + x * scale, oy + y * scale); ctx.lineTo(ox + x * scale, oy + (y + 1) * scale); }
    ctx.stroke();
  }
  for (const seed of maze.seeds) {
    if (seed.taken || !state.explored.has(cellIndex(maze, seed.x, seed.y))) continue;
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath(); ctx.arc(ox + seed.x * scale + 5, oy + seed.y * scale + 5, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = state.seedsHeld >= 3 ? PALETTE.gold : '#9a9a8c';
  ctx.fillRect(ox + maze.exit.x * scale + 1, oy + maze.exit.y * scale + 1, 8, 8);
  ctx.fillStyle = PALETTE.gold; roundRect(ctx, ox + maze.exit.x * scale - 40, oy - 2, 36, 15, 5); ctx.fill();
  text(ctx, 'EXIT', ox + maze.exit.x * scale - 22, oy + 5.5, 10, '#5a3a00', 'center');
  ctx.fillStyle = PALETTE.red;
  ctx.beginPath();
  ctx.arc(ox + state.player.x * scale + 5, oy + state.player.y * scale + 5, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawOverlay(ctx, state) {
  if (state.phase === 'playing') return;
  ctx.fillStyle = 'rgba(10,24,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 620, h = state.phase === 'won' ? 430 : 360;
  const x = (VIEW.width - w) / 2, y = (VIEW.height - h) / 2;
  ctx.fillStyle = PALETTE.paper; roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = PALETTE.brass; ctx.lineWidth = 4; ctx.stroke();
  if (state.phase === 'title') {
    text(ctx, '🌿 BRASSWIND CONSERVATORY 🌿', VIEW.width / 2, y + 62, 32, PALETTE.ink, 'center');
    const lines = [
      'A hedge maze under glass, where the wind',
      'turns brass gates and changes your route.',
      '',
      'Gather 3 sun-seeds ☀ to unlock the EXIT.',
      'Thorns cost time. Shears cut one hedge.',
      'A gust turns every gate at once — for a price.',
      '',
      'WASD / arrows or click · G gust · X shears',
    ];
    lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, y + 118 + i * 27, 19, PALETTE.ink, 'center', 'normal'));
    ctx.fillStyle = PALETTE.hedge; roundRect(ctx, VIEW.width / 2 - 150, y + h - 74, 300, 52, 14); ctx.fill();
    text(ctx, '▶  START  (Enter)', VIEW.width / 2, y + h - 47, 22, PALETTE.paper, 'center');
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
    text(ctx, '🏆 THE CONSERVATORY IS YOURS 🏆', VIEW.width / 2, y + 66, 31, PALETTE.ink, 'center');
    const rows = [
      ['Total time', formatTime(state.time)],
      ['Total steps', String(state.steps)],
      ['Sun-seeds gathered', String(state.totalSeeds)],
      ['Thorn stings', String(state.thornHits)],
      ['Final score', String(state.score)],
      ['Rank', state.rank],
    ];
    rows.forEach(([label, value], i) => {
      text(ctx, label, x + 120, y + 132 + i * 38, 20, PALETTE.ink, 'left', 'normal');
      text(ctx, value, x + w - 120, y + 132 + i * 38, 21, PALETTE.ink, 'right');
    });
    ctx.fillStyle = PALETTE.hedge; roundRect(ctx, VIEW.width / 2 - 160, y + h - 74, 320, 52, 14); ctx.fill();
    text(ctx, '↺  PLAY AGAIN  (Enter)', VIEW.width / 2, y + h - 47, 21, PALETTE.paper, 'center');
  }
}

export function drawGame(ctx, state) {
  drawHud(ctx, state);
  drawBoard(ctx, state);
  drawSidebar(ctx, state);
  drawOverlay(ctx, state);
}
