// LETTERFALL's rules and state, with no drawing and no browser in it: the falling tiles,
// the catcher's tray, the hidden target word, the banned letter, scoring, lives and levels.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react without the world knowing about screens or sound. Nothing here allocates after
// createWorld returns, except the small feedback strings.
//
// The heart of the wordplay: the tray holds letters in the order they were caught, and
// banking spends the best word those letters can spell — any arrangement counts, so the
// skill is in which letters you catch and when you bank, not in catching them in order.
// A bank consumes only the letters its word uses; the rest stay in the tray.
import {
  CATCHER, COLUMNS, COLUMN_FIRST_X, COLUMN_WIDTH, EVERYDAY, FALL, FIELD, LIVES,
  RAIN, SCORE_PER_LETTER_SQUARED, TARGET_BONUS, TILE, TRAY_MAX, WORDS_PER_LEVEL,
} from './config.js';
import { TARGETS, WORDS, WORD_SET } from './words.js';

/** The dictionary indexed by sorted letters, so any tray can be checked for the words it
 *  can spell without trying every arrangement. */
const ANAGRAMS = new Map();
for (const word of WORDS) {
  const key = word.split('').sort().join('');
  if (!ANAGRAMS.has(key)) ANAGRAMS.set(key, []);
  ANAGRAMS.get(key).push(word);
}

export const KIND_LETTER = 0;
export const KIND_WILD = 1;

export const EVENT_CAUGHT = 1;
export const EVENT_MISSED = 2;
export const EVENT_BANKED = 4;
export const EVENT_INVALID = 8;
export const EVENT_BANNED = 16;
export const EVENT_TARGET = 32;
export const EVENT_LEVEL = 64;
export const EVENT_OVER = 128;
export const EVENT_SHORT = 256;

function columnCentre(column) {
  return COLUMN_FIRST_X + column * COLUMN_WIDTH;
}

/** A tile's letter, or '★' for a wild tile. */
function tileLetter(tile) {
  return tile.kind === KIND_WILD ? '★' : tile.letter;
}

/**
 * Is `word` (letters, with '?' for wild tiles) a dictionary word? A wild tile stands for
 * any one letter, so every substitution is tried.
 */
export function isWord(word) {
  const letters = word.split('');
  const wild = letters.indexOf('?');
  if (wild === -1) return WORD_SET.has(word);
  for (let code = 65; code <= 90; code += 1) {
    letters[wild] = String.fromCharCode(code);
    if (isWord(letters.join(''))) return true;
  }
  return false;
}

/** The one word a tray spells when every wild tile is resolved, or null when no word fits. */
export function resolveWord(word) {
  const letters = word.split('');
  const wild = letters.indexOf('?');
  if (wild === -1) return WORD_SET.has(word) ? word : null;
  for (let code = 65; code <= 90; code += 1) {
    letters[wild] = String.fromCharCode(code);
    const resolved = resolveWord(letters.join(''));
    if (resolved !== null) return resolved;
  }
  return null;
}

/** Can these letters (with '?' for wild tiles) spell `word`, in any order? */
export function canForm(letters, word) {
  return missingCount(letters, word) === 0;
}

/** How many of `word`'s letters these letters (with '?' wilds) still lack. */
export function missingCount(letters, word) {
  const pool = [...letters];
  let missing = 0;
  for (const letter of word) {
    const at = pool.indexOf(letter);
    if (at !== -1) {
      pool.splice(at, 1);
      continue;
    }
    const wild = pool.indexOf('?');
    if (wild !== -1) pool.splice(wild, 1);
    else missing += 1;
  }
  return missing;
}

/** The word a tray's letters can spell, or null: the level's target word first (the
 *  jackpot), then the longest word the letters can make. A wild tile stands for any
 *  letter; a word never needs more than two of them. */
export function bestWordFromTray(letters, target) {
  if (target && canForm(letters, target)) return target;
  const n = letters.length;
  for (let size = Math.min(n, 8); size >= 3; size -= 1) {
    const found = findWordOfSize(letters, size);
    if (found !== null) return found;
  }
  return null;
}

function findWordOfSize(letters, size) {
  const n = letters.length;
  const total = 1 << n;
  for (let mask = 0; mask < total; mask += 1) {
    let count = 0;
    for (let bit = 0; bit < n; bit += 1) if (mask & (1 << bit)) count += 1;
    if (count !== size) continue;
    const subset = [];
    for (let bit = 0; bit < n; bit += 1) if (mask & (1 << bit)) subset.push(letters[bit]);
    const wilds = subset.filter((letter) => letter === '?').length;
    if (wilds > 2) continue;
    const found = expandWilds(subset, 0);
    if (found !== null) return found;
  }
  return null;
}

function expandWilds(subset, at) {
  if (at >= subset.length) {
    const key = [...subset].sort().join('');
    const list = ANAGRAMS.get(key);
    return list ? list[0] : null;
  }
  if (subset[at] !== '?') return expandWilds(subset, at + 1);
  for (let code = 65; code <= 90; code += 1) {
    subset[at] = String.fromCharCode(code);
    const found = expandWilds(subset, at + 1);
    if (found !== null) {
      subset[at] = '?';
      return found;
    }
  }
  subset[at] = '?';
  return null;
}

/** The tray with the letters of `word` taken out (wild tiles standing in where needed). */
function spendWord(tray, word) {
  const kept = [...tray];
  for (const letter of word) {
    let at = kept.findIndex((t) => t.kind !== KIND_WILD && t.letter === letter);
    if (at === -1) at = kept.findIndex((t) => t.kind === KIND_WILD);
    if (at !== -1) kept.splice(at, 1);
  }
  return kept;
}

export function createWorld(random) {
  const catcher = { x: (FIELD.width - CATCHER.width) / 2, width: CATCHER.width, height: CATCHER.height, y: CATCHER.y };
  const tiles = [];
  for (let index = 0; index < 24; index += 1) {
    tiles.push({ active: false, kind: KIND_LETTER, letter: 'A', column: 0, x: 0, y: 0, speed: 0, banned: false });
  }
  const state = {
    catcher, tiles, tray: [], score: 0, lives: LIVES, level: 1, streak: 0,
    wordsBanked: 0, bankedThisLevel: 0, target: '', revealed: [], bannedLetter: 'Q',
    feedback: '', feedbackKind: '', feedbackTimer: 0, missed: 0, spawnTimer: FALL.baseInterval,
    bestWord: '', bestWordScore: 0, lastBanked: '', lastBankedScore: 0,
  };

  function pickTarget(previous) {
    let target = TARGETS[Math.floor(random() * TARGETS.length)];
    while (target === previous) target = TARGETS[Math.floor(random() * TARGETS.length)];
    return target;
  }

  function pickBannedLetter(target) {
    let letter = String.fromCharCode(65 + Math.floor(random() * 26));
    while (target.includes(letter)) letter = String.fromCharCode(65 + Math.floor(random() * 26));
    return letter;
  }

  function startLevel(target) {
    state.target = target;
    state.revealed = target.split('').map(() => false);
    state.bannedLetter = pickBannedLetter(target);
    state.bankedThisLevel = 0;
  }

  function reset() {
    catcher.x = (FIELD.width - catcher.width) / 2;
    for (const tile of tiles) tile.active = false;
    state.tray = [];
    state.score = 0;
    state.lives = LIVES;
    state.level = 1;
    state.streak = 0;
    state.wordsBanked = 0;
    state.bankedThisLevel = 0;
    state.feedback = '';
    state.feedbackKind = '';
    state.feedbackTimer = 0;
    state.missed = 0;
    state.bestWord = '';
    state.bestWordScore = 0;
    state.lastBanked = '';
    state.lastBankedScore = 0;
    state.spawnTimer = FALL.baseInterval;
    startLevel(pickTarget(''));
  }

  function fallSpeed() {
    return FALL.baseSpeed + FALL.speedPerLevel * (state.level - 1);
  }

  function spawnInterval() {
    return Math.max(FALL.minInterval, FALL.baseInterval * FALL.intervalScale ** (state.level - 1));
  }

  function freeTile() {
    for (let index = 0; index < tiles.length; index += 1) {
      if (!tiles[index].active) return tiles[index];
    }
    return null;
  }

  function pickLetter() {
    const roll = random();
    if (roll < RAIN.wild) return { kind: KIND_WILD, letter: '★', banned: false };
    if (roll < RAIN.banned) return { kind: KIND_LETTER, letter: state.bannedLetter, banned: true };
    if (roll < RAIN.everyday) {
      const letter = EVERYDAY[Math.floor(random() * EVERYDAY.length)];
      return { kind: KIND_LETTER, letter, banned: letter === state.bannedLetter };
    }
    const pool = state.target;
    return { kind: KIND_LETTER, letter: pool[Math.floor(random() * pool.length)], banned: false };
  }

  function spawnTile() {
    const tile = freeTile();
    if (tile === null) return;
    const picked = pickLetter();
    tile.active = true;
    tile.kind = picked.kind;
    tile.letter = picked.letter;
    tile.banned = picked.banned;
    tile.column = Math.floor(random() * COLUMNS);
    tile.x = columnCentre(tile.column) - TILE.size / 2;
    tile.y = -TILE.size;
    tile.speed = fallSpeed() * (0.9 + random() * 0.2);
  }

  function overlaps(tile) {
    return tile.x < catcher.x + catcher.width && tile.x + TILE.size > catcher.x
      && tile.y + TILE.size > catcher.y && tile.y < catcher.y + catcher.height;
  }

  function revealTarget(letter) {
    let revealedAny = false;
    for (let index = 0; index < state.target.length; index += 1) {
      if (state.target[index] === letter && !state.revealed[index]) {
        state.revealed[index] = true;
        revealedAny = true;
      }
    }
    return revealedAny;
  }

  function levelUp() {
    state.level += 1;
    startLevel(pickTarget(state.target));
    return EVENT_LEVEL;
  }

  function setFeedback(text, kind, seconds) {
    state.feedback = text;
    state.feedbackKind = kind;
    state.feedbackTimer = seconds;
  }

  /**
   * Bank the tray: spend the best word its letters can spell. A real word scores length
   * squared times ten, times the streak of consecutive banks; the level's target word
   * triples. Only the word's letters leave the tray; the rest stay for the next word. A
   * tray that spells nothing clears entirely and breaks the streak. A tray shorter than
   * three letters stays put.
   */
  function submitTray() {
    if (state.tray.length === 0) return 0;
    if (state.tray.length < 3) {
      setFeedback('Too short — catch at least 3 letters', 'bad', 1.2);
      return EVENT_SHORT;
    }
    const letters = state.tray.map((t) => (t.kind === KIND_WILD ? '?' : t.letter));
    const word = bestWordFromTray(letters, state.target);
    if (word === null) {
      const shown = state.tray.map((t) => (t.kind === KIND_WILD ? '★' : t.letter)).join('');
      state.tray = [];
      state.streak = 0;
      setFeedback(`No word in "${shown}" — tray cleared`, 'bad', 1.6);
      return EVENT_INVALID;
    }
    let points = word.length * word.length * SCORE_PER_LETTER_SQUARED;
    state.streak += 1;
    // The streak multiplies the score, capped at five: long streaks stay exciting without
    // letting one perfect run dwarf every other game.
    points *= Math.min(state.streak, 5);
    let events = EVENT_BANKED;
    const isTarget = word === state.target;
    if (isTarget) {
      points *= TARGET_BONUS;
      events |= EVENT_TARGET;
    }
    state.score += points;
    state.wordsBanked += 1;
    state.bankedThisLevel += 1;
    state.lastBanked = word;
    state.lastBankedScore = points;
    if (word.length > state.bestWord.length
      || (word.length === state.bestWord.length && points > state.bestWordScore)) {
      state.bestWord = word;
      state.bestWordScore = points;
    }
    state.tray = spendWord(state.tray, word);
    setFeedback(
      isTarget
        ? `TARGET WORD! ${word}  +${points}`
        : `${word}  +${points}${state.streak > 1 ? `   streak ×${state.streak}` : ''}`,
      'good',
      1.6,
    );
    if (isTarget || state.bankedThisLevel >= WORDS_PER_LEVEL) events |= levelUp();
    return events;
  }

  /** Drop the last caught letter back out of the tray. */
  function dropLast() {
    state.tray.pop();
  }

  /** Drop one letter out of the tray, by its slot. */
  function dropAt(index) {
    if (index >= 0 && index < state.tray.length) state.tray.splice(index, 1);
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right). With `harmless` set (the
   * title screen's backdrop) tiles fall but nothing is caught and nothing scores.
   */
  function step(dt, direction, harmless) {
    let events = 0;
    catcher.x = Math.min(
      FIELD.width - catcher.width,
      Math.max(0, catcher.x + direction * CATCHER.speed * dt),
    );
    if (state.feedbackTimer > 0) state.feedbackTimer = Math.max(0, state.feedbackTimer - dt);

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnTile();
      state.spawnTimer += spawnInterval();
    }

    for (let index = 0; index < tiles.length; index += 1) {
      const tile = tiles[index];
      if (!tile.active) continue;
      tile.y += tile.speed * dt;
      if (tile.y > FIELD.height) {
        tile.active = false;
        if (!harmless) {
          state.missed += 1;
          events |= EVENT_MISSED;
        }
        continue;
      }
      if (harmless || !overlaps(tile)) continue;
      if (tile.banned) {
        tile.active = false;
        state.tray = [];
        state.streak = 0;
        state.lives -= 1;
        setFeedback(`BANNED LETTER ${tile.letter}! Tray shattered — 1 life lost`, 'bad', 1.8);
        events |= EVENT_BANNED;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
        continue;
      }
      if (state.tray.length >= TRAY_MAX) {
        // A full tray lets the tile fall through: the player must bank or drop letters first.
        continue;
      }
      tile.active = false;
      state.tray.push({ kind: tile.kind, letter: tile.letter });
      if (tile.kind === KIND_LETTER) revealTarget(tile.letter);
      events |= EVENT_CAUGHT;
    }
    return events;
  }

  /** The tray as a display string, wild tiles as ★. */
  function trayWord() {
    return state.tray.map((t) => (t.kind === KIND_WILD ? '★' : t.letter)).join('');
  }

  reset();
  return { state, reset, step, submitTray, dropLast, dropAt, trayWord, tileLetter };
}
