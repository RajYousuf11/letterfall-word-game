// The screenshot scenes behind ?shot=start|play|combo|end. Each one plays the real rules
// forward from a fresh world, steered by a simple autopilot (slide under the lowest safe
// tile, dodge the banned letter, bank the tray whenever it spells a real word), so the
// frame is what a short game really looks like and the same seed always gives the same
// frame. The combo scene stops the moment a word is banked on a streak, so its feedback
// banner is still on screen; the end scene's pilot never dodges, so it is caught out by
// the banned letter, as a hurried player is.
import { STEP, TRAY_MAX } from './config.js';
import {
  EVENT_BANKED, EVENT_CAUGHT, EVENT_OVER, KIND_WILD, bestWordFromTray, missingCount,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 30;
const COMBO_LIMIT_SECONDS = 150;
const END_LIMIT_SECONDS = 600;

/** Slide toward the lowest falling tile that is safe to catch; run from a banned one.
 *  With `dodge` off the pilot chases every tile, banned ones included, like a hurried
 *  player — that is how the end scene loses its lives. */
function autopilot(state, dodge = true) {
  const catcher = state.catcher;
  const centre = catcher.x + catcher.width / 2;
  let lowest = null;
  for (const tile of state.tiles) {
    if (!tile.active) continue;
    if (lowest === null || tile.y > lowest.y) lowest = tile;
  }
  if (lowest === null) return 0;
  if (lowest.banned && dodge) {
    // A banned tile overhead: get out from under it.
    const tileCentre = lowest.x + 36;
    return tileCentre >= centre ? -1 : 1;
  }
  const target = lowest.x + 36;
  if (target > centre + 10) return 1;
  if (target < centre - 10) return -1;
  return 0;
}

/** Bank the tray whenever it can spell a word of four letters or more; drop a letter when
 *  the tray is full of nonsense, so the pilot keeps playing instead of stalling. Called
 *  only when a letter was just caught, since the tray changes nowhere else. When the tray
 *  is one letter short of the target word it holds off banking, to hunt the triple bonus.
 *  Returns the events banking produced, so the caller can stop on a good bank. */
function autopilotSubmit(world) {
  const state = world.state;
  if (state.tray.length === 0) return 0;
  const letters = state.tray.map((t) => (t.kind === KIND_WILD ? '?' : t.letter));
  const word = bestWordFromTray(letters, state.target);
  if (word !== null && word === state.target) {
    return world.submitTray();
  }
  if (state.tray.length < TRAY_MAX && missingCount(letters, state.target) <= 1) return 0;
  if (word !== null && word.length >= 4) {
    return world.submitTray();
  }
  if (state.tray.length >= TRAY_MAX) {
    world.dropLast();
  }
  return 0;
}

function runFor(world, seconds, pilot, harmless) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, pilot ? autopilot(world.state) : 0, harmless);
    if (pilot && (events & EVENT_CAUGHT)) autopilotSubmit(world);
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, combo or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'combo' && name !== 'end') {
    runFor(world, START_SECONDS, false, true);
    // Harmless backdrop: tiles fall behind the title panel without being caught.
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'end') {
    // The pilot banks words like a real player but never dodges the banned letter, so it
    // scores first and then loses its lives — a game over with a story, not a blank one.
    const steps = Math.floor(END_LIMIT_SECONDS / STEP);
    for (let index = 0; index < steps; index += 1) {
      const events = world.step(STEP, autopilot(world.state, false), false);
      if (events & EVENT_CAUGHT) autopilotSubmit(world);
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score };
  }
  if (name === 'combo') {
    // Play until a word banks on a streak of two or more, or a five-letter word banks,
    // then stop at once: the feedback banner is still showing.
    const steps = Math.floor(COMBO_LIMIT_SECONDS / STEP);
    for (let index = 0; index < steps; index += 1) {
      const events = world.step(STEP, autopilot(world.state), false);
      let banked = 0;
      if (events & EVENT_CAUGHT) banked = autopilotSubmit(world);
      if (events & EVENT_OVER) break;
      if (banked & EVENT_BANKED
        && (world.state.streak >= 2 || world.state.lastBanked.length >= 5)) break;
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  runFor(world, PLAY_SECONDS, true, false);
  return { screen: SCREEN_PLAY, best: world.state.score };
}
