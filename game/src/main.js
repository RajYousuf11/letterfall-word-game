// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and game over. The
// mouse steers the tray; clicks on the BANK WORD and DROP buttons act on the tray.
//
// ?seed=N fixes the falling pattern. ?shot=start|play|combo|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot.
import { BEST_KEY, BEST_WORD_KEY, CLEAR_BUTTON, STEP, SUBMIT_BUTTON, TRAY_RECT } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BANNED, EVENT_OVER } from './world.js';
import {
  ACTION_DROP, ACTION_PAUSE, ACTION_SUBMIT, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function readBestWord() {
  try {
    return window.localStorage.getItem(BEST_WORD_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBestWord(word) {
  try {
    window.localStorage.setItem(BEST_WORD_KEY, word);
  } catch {
    // As above.
  }
}

function inRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.width
    && point.y >= rect.y && point.y <= rect.y + rect.height;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.view);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each bank.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. Catch letters, bank words. Banned letter is ${world.state.bannedLetter}.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    if (world.state.bestWord && world.state.bestWordScore > 0) saveBestWord(world.state.bestWord);
    announce(`Game over. Score ${world.state.score}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const clicks = input.takeClicks();
    if (screen === SCREEN_PLAY) {
      for (const click of clicks) {
        if (inRect(click, SUBMIT_BUTTON)) world.submitTray();
        else if (inRect(click, CLEAR_BUTTON)) world.dropLast();
        else {
          // Clicking a filled tray slot drops just that letter.
          const slot = Math.floor((click.x - TRAY_RECT.x) / (TRAY_RECT.slot + TRAY_RECT.gap));
          const slotX = TRAY_RECT.x + slot * (TRAY_RECT.slot + TRAY_RECT.gap);
          if (
            slot >= 0 && slot < world.state.tray.length
            && click.x >= slotX && click.x <= slotX + TRAY_RECT.slot
            && click.y >= TRAY_RECT.y && click.y <= TRAY_RECT.y + TRAY_RECT.slot
          ) world.dropAt(slot);
        }
      }
      if (actions & ACTION_SUBMIT) {
        const before = world.state.score;
        world.submitTray();
        if (world.state.score > before) announce(`Banked ${world.state.lastBanked} for ${world.state.lastBankedScore}.`);
      }
      if (actions & ACTION_DROP) world.dropLast();
    }
    if (actions & ACTION_SUBMIT && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_SUBMIT) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (clicks.length > 0 && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, true);
      return;
    }
    const catcherCentre = world.state.catcher.x + world.state.catcher.width / 2;
    const events = world.step(STEP, input.direction(catcherCentre), false);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_BANNED) announce(world.state.feedback);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting letters fall unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Letterfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
