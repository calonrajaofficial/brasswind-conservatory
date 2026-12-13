// Brasswind Conservatory — shared constants: isometric board geometry, palette, levels.
// v2: the same turning hedge maze, drawn as a raised isometric garden so the
// gardener, the brass gates and the golden EXIT arch read at a glance.
export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 16, y: 104, cell: 34 };
export const SIDEBAR = { x: 948, width: 316 };
export const ISO = { tileW: 46, tileH: 23, wallH: 19, originX: 372, originY: 134 };
export const DIRS = [
  { name: 'north', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, bit: 8, opposite: 2 },
];
export const PALETTE = {
  deep: '#0d2016', panel: '#17301f', panelEdge: '#356b45', cream: '#f7ecd2',
  pathA: '#efe0b8', pathB: '#e2cd97', pathEdge: '#c9ae72',
  hedge: '#1e6b38', hedgeDark: '#0f4423', hedgeSide: '#14532b',
  leaf: '#46b364', leafLight: '#8fd89b', brass: '#e0a83c', gold: '#ffd75e',
  ink: '#20301f', paper: '#fff8e6', thorn: '#8a2d63', sky: '#bfe8cf',
  red: '#d94f3d', teal: '#1f9d8f', coat: '#0f766e',
};
export const LEVELS = [
  { name: 'Level 1 · Seedling Rows', cols: 19, rows: 12, loops: 12, thorns: 5, gates: 5, gatePeriod: 16, shears: 2, par: 70 },
  { name: 'Level 2 · The Brasswind Wing', cols: 21, rows: 13, loops: 9, thorns: 9, gates: 7, gatePeriod: 13, shears: 2, par: 90 },
  { name: 'Level 3 · Thornheart Dome', cols: 23, rows: 14, loops: 6, thorns: 13, gates: 8, gatePeriod: 11, shears: 1, par: 110 },
];
export const SEEDS_TO_OPEN = 3;
export const THORN_PENALTY_SECONDS = 3;
export const GUST_COST_SECONDS = 2;
export const GUST_COOLDOWN_SECONDS = 18;
