// LETTERFALL: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. Letters fall in seven columns; the player slides a tray along the
// bottom to catch them and banks the tray as a word.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seven columns; each tile is 72 wide and falls down its column's centre. */
export const COLUMNS = 7;
export const COLUMN_WIDTH = 150;
export const COLUMN_FIRST_X = 190;
export const TILE = { size: 72, radius: 12 };

/** The tray the player slides: wide enough to catch comfortably, never the whole field. */
export const CATCHER = { width: 240, height: 34, y: 648, speed: 760 };

/** Falling speed and spawn pace; both grow with the level. */
export const FALL = { baseSpeed: 225, speedPerLevel: 26, baseInterval: 1.15, intervalScale: 0.93, minInterval: 0.5 };

export const LIVES = 3;
export const TRAY_MAX = 10;
/** Words banked before a level ends on its own (banking the target word ends it sooner). */
export const WORDS_PER_LEVEL = 6;
/** A banked word scores length squared times ten, times the streak of consecutive banks. */
export const SCORE_PER_LETTER_SQUARED = 10;
/** Banking the level's hidden target word multiplies its score by this. */
export const TARGET_BONUS = 3;

/** How the next falling tile is chosen, as cumulative cutoffs on one roll: a rare golden
 *  wild tile that counts as any letter; the banned letter itself, so it stays a threat;
 *  a few everyday letters; and mostly the target word's letters, so the target stays
 *  catchable and words are formable. */
export const RAIN = { wild: 0.06, banned: 0.12, everyday: 0.2 };

/** Everyday letters, weighted by how often they turn up in ordinary words. */
export const EVERYDAY = 'EEEEEEAAAAOOOIIINNNSSSHHRRDDLLUUTTMMCCPPFFGGYYWWBBVVKKJXQZ';

export const PALETTE = {
  backdrop: '#17152b',
  field: '#1f1d38',
  column: '#262347',
  panel: '#2a2748',
  panelEdge: '#3d3870',
  tile: '#f5efe0',
  tileInk: '#241f3d',
  wild: '#f2c94c',
  wildInk: '#4a3400',
  banned: '#e5534b',
  bannedInk: '#ffffff',
  tray: '#f2c94c',
  trayEdge: '#c79a1e',
  text: '#f2eefc',
  muted: '#a49ec7',
  good: '#7ee787',
  bad: '#ff7b72',
  gold: '#f2c94c',
  button: '#3fb950',
  buttonInk: '#06270f',
  buttonGhost: '#3d3870',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'letterfall.best';
export const BEST_WORD_KEY = 'letterfall.best-word';

/** The SUBMIT and CLEAR buttons, drawn at the bottom of the playfield; input.js reports
 *  clicks with their playfield coordinates, and main.js tests them against these. */
export const SUBMIT_BUTTON = { x: 1050, y: 596, width: 170, height: 52 };
export const CLEAR_BUTTON = { x: 860, y: 596, width: 170, height: 52 };

/** The tray's ten slots, drawn above the catcher; clicking a filled slot drops just
 *  that letter, so the player can shape the tray toward the word they want. */
export const TRAY_RECT = { x: 194, y: 588, slot: 56, gap: 8, count: 10 };
