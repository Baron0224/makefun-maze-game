// Emberway tuning: the five descents, the palette, and every number the
// other files share. One place to change how the game feels.

export const CELL = 44; // pixels per maze cell in the main view
export const VIEW_COLS = 15; // cells visible across the main view
export const VIEW_ROWS = 11; // cells visible down the main view
export const PLAYER_RADIUS = 0.32; // in cells
export const PLAYER_SPEED = 3.4; // cells per second
export const SIGHT_RADIUS = 2.7; // cells the lantern reveals
export const FLARE_RADIUS = 4.6; // cells while a flare burns
export const FLARE_SECONDS = 12;
export const SNARE_SLOW_SECONDS = 2;
export const SNARE_PENALTY_SECONDS = 2;
export const WARDEN_PENALTY_SECONDS = 5;
export const START_CHALK = 5;
export const CHALK_PICKUP = 3;

// Each descent: grid size, how many loop shortcuts become key gates, how
// many wardens patrol, how many thorn snares wait in dead ends, and the
// par time a clean run should beat.
export const LEVELS = [
  { name: 'The Threshold', cols: 15, rows: 11, gates: 1, wardens: 0, snares: 2, stars: 3, par: 60 },
  { name: 'Brass Hollow', cols: 19, rows: 13, gates: 2, wardens: 1, snares: 3, stars: 3, par: 95 },
  { name: 'The Long Dark', cols: 23, rows: 15, gates: 2, wardens: 2, snares: 4, stars: 3, par: 130 },
  { name: 'Warden\'s Weave', cols: 27, rows: 17, gates: 3, wardens: 3, snares: 5, stars: 3, par: 155 },
  { name: 'The Dawn Gate', cols: 31, rows: 19, gates: 3, wardens: 4, snares: 6, stars: 3, par: 195 },
];

export const PALETTE = {
  page: '#141a26',
  panel: '#1c2436',
  panelEdge: '#33415e',
  ink: '#e8e3d3',
  muted: '#9aa5bd',
  wallTop: '#4a5a7d',
  wallFace: '#2c3752',
  wallEdge: '#5f74a3',
  floor: '#d9c9a3',
  floorDark: '#c9b78d',
  floorLine: '#b3a078',
  fog: '#0b0f18',
  exploredFloor: '#8f8262',
  exploredWall: '#39466a',
  player: '#ffd98a',
  playerCloak: '#2e8f86',
  exit: '#ffcf4d',
  exitGlow: '#ffe9a8',
  gate: '#b08a4a',
  key: '#f2c14e',
  chalk: '#f4f1e6',
  star: '#ffe066',
  snare: '#7a4a3a',
  warden: '#7d5ba6',
  wardenEye: '#e6dcff',
  brazier: '#ff9a3d',
  danger: '#ff7a6b',
  good: '#7be0a3',
};

export const BEST_KEY = 'emberway-best-v1';
