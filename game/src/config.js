// Brasswind Conservatory — shared constants: board geometry, palette, levels.
export const VIEW = { width: 1280, height: 720 };
export const BOARD = { x: 24, y: 112, cell: 34 };
export const SIDEBAR = { x: 966, width: 290 };
export const DIRS = [
  { name: 'north', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, bit: 8, opposite: 2 },
];
export const PALETTE = {
  deep: '#12241a', panel: '#1b3524', panelEdge: '#2e5a3c', cream: '#f3e9cf',
  pathA: '#e9dcba', pathB: '#dfcfa6', hedge: '#1e5c33', hedgeDark: '#14401f',
  leaf: '#3f9e57', leafLight: '#79c98a', brass: '#d9a441', gold: '#ffd75e',
  ink: '#20301f', paper: '#fff8e6', thorn: '#7b2d5b', sky: '#bfe3d0',
  red: '#c94f3d', teal: '#2a9d8f',
};
export const LEVELS = [
  { name: 'Level 1 · Seedling Rows', cols: 27, rows: 17, loops: 14, thorns: 5, gates: 5, gatePeriod: 16, shears: 2, par: 95 },
  { name: 'Level 2 · The Brasswind Wing', cols: 27, rows: 17, loops: 9, thorns: 9, gates: 7, gatePeriod: 13, shears: 2, par: 120 },
  { name: 'Level 3 · Thornheart Dome', cols: 27, rows: 17, loops: 6, thorns: 13, gates: 8, gatePeriod: 11, shears: 1, par: 145 },
];
export const SEEDS_TO_OPEN = 3;
export const THORN_PENALTY_SECONDS = 3;
export const GUST_COST_SECONDS = 2;
export const GUST_COOLDOWN_SECONDS = 18;
