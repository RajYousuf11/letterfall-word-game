// Headless logic test for LETTERFALL's world: plays full games with a simple autopilot
// and checks scoring, word validation, the banned letter, target bonuses and game over.
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BANNED, EVENT_CAUGHT, EVENT_INVALID, EVENT_LEVEL,
  EVENT_OVER, EVENT_TARGET, bestWordFromTray, canForm, isWord, resolveWord,
} from './world.js';
import { STEP } from './config.js';

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

// Word validation, including wild tiles.
check('isWord CAT', isWord('CAT'));
check('isWord GARDEN', isWord('GARDEN'));
check('isWord ZZZQ rejects', !isWord('ZZZQ'));
check('isWord C?T resolves CAT', isWord('C?T'));
check('resolveWord C?T is CAT', resolveWord('C?T') === 'CAT');
check('resolveWord ZZZQ is null', resolveWord('ZZZQ') === null);
check('resolveWord G?RDEN is GARDEN', resolveWord('G?RDEN') === 'GARDEN');

// Anagram banking: any arrangement of the tray's letters counts.
check('bestWordFromTray finds a word in TCA', (() => {
  const word = bestWordFromTray(['T', 'C', 'A'], '');
  return word !== null && [...word].sort().join('') === 'ACT';
})());
check('bestWordFromTray prefers longest (6 letters from GARDEN)', (() => {
  const word = bestWordFromTray(['G', 'A', 'R', 'D', 'E', 'N'], '');
  return word !== null && word.length === 6;
})());
check('bestWordFromTray with wild C?T finds a word', (() => {
  const word = bestWordFromTray(['C', '?', 'T'], '');
  return word !== null && word.length === 3 && isWord(word);
})());
check('bestWordFromTray returns null for ZZZQ', bestWordFromTray(['Z', 'Z', 'Z', 'Q'], '') === null);
check('bestWordFromTray prefers the target', bestWordFromTray(['G', 'A', 'R', 'D', 'E', 'N'], 'GARDEN') === 'GARDEN');
check('canForm GARDEN from its letters', canForm(['G', 'A', 'R', 'D', 'E', 'N'], 'GARDEN'));
check('canForm GARDEN with a wild', canForm(['G', 'A', 'R', 'D', 'E', '?'], 'GARDEN'));
check('canForm rejects missing letter', !canForm(['G', 'A', 'R', 'D'], 'GARDEN'));

// One full game, autopilot: chase the lowest safe tile, bank real words of 4+ letters.
function playGame(seed, maxSeconds) {
  const world = createWorld(createRandom(seed));
  let banks = 0;
  let invalids = 0;
  let bannedHits = 0;
  let targets = 0;
  let levels = 0;
  let over = false;
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const state = world.state;
    // Steer toward the lowest safe tile; run from a banned one.
    let lowest = null;
    for (const tile of state.tiles) {
      if (tile.active && (lowest === null || tile.y > lowest.y)) lowest = tile;
    }
    let dir = 0;
    if (lowest) {
      const centre = state.catcher.x + state.catcher.width / 2;
      if (lowest.banned) dir = lowest.x + 36 >= centre ? -1 : 1;
      else if (lowest.x + 36 > centre + 10) dir = 1;
      else if (lowest.x + 36 < centre - 10) dir = -1;
    }
    const events = world.step(STEP, dir, false);
    if (events & EVENT_INVALID) invalids += 1;
    if (events & EVENT_BANNED) bannedHits += 1;
    if (events & EVENT_TARGET) targets += 1;
    if (events & EVENT_LEVEL) levels += 1;
    if (events & EVENT_OVER) { over = true; break; }
    if (events & EVENT_CAUGHT) {
      const bankedBefore = world.state.wordsBanked;
      const letters = world.state.tray.map((t) => (t.kind === 1 ? '?' : t.letter));
      const word = bestWordFromTray(letters, world.state.target);
      if (word !== null && word.length >= 4) world.submitTray();
      else if (world.state.tray.length >= 10) world.dropLast();
      if (world.state.wordsBanked > bankedBefore) banks += 1;
    }
  }
  return { world, banks, invalids, bannedHits, targets, levels, over };
}

for (const seed of [1, 7, 42, 1234]) {
  const result = playGame(seed, 240);
  const s = result.world.state;
  check(`seed ${seed}: banks words`, result.banks >= 3, `${result.banks} banks, score ${s.score}, level ${s.level}`);
  check(`seed ${seed}: score positive`, s.score > 0, `score ${s.score}`);
  check(`seed ${seed}: streak tracked`, s.streak >= 0, `streak ${s.streak}`);
  console.log(`  seed ${seed}: banks=${result.banks} invalids=${result.invalids} bannedHits=${result.bannedHits} targets=${result.targets} levels=${result.levels} over=${result.over} score=${s.score} bestWord=${s.bestWord || '-'}`);
}

// A game that never moves and never banks must end by banned letters.
{
  const world = createWorld(createRandom(99));
  let over = false;
  for (let i = 0; i < Math.floor(600 / STEP); i += 1) {
    if (world.step(STEP, 0, false) & EVENT_OVER) { over = true; break; }
  }
  check('idle game ends (banned letters find it)', over, `lives ${world.state.lives}`);
}

// Submit rules, driven directly.
{
  const world = createWorld(createRandom(5));
  world.state.tray = [
    { kind: 0, letter: 'C' }, { kind: 0, letter: 'A' }, { kind: 0, letter: 'T' },
  ];
  const before = world.state.score;
  world.submitTray();
  check('CAT banks for 90 (3^2 x 10 x streak 1)', world.state.score - before === 90, `+${world.state.score - before}`);
  check('streak is 1 after first bank', world.state.streak === 1);
  // Banking spends only the word's letters: the rest stay in the tray.
  world.state.tray = [
    { kind: 0, letter: 'C' }, { kind: 0, letter: 'A' }, { kind: 0, letter: 'T' }, { kind: 0, letter: 'X' },
  ];
  const scoreBeforeLeftover = world.state.score;
  world.submitTray();
  check('banking CAT from CATX leaves X in the tray',
    world.state.tray.length === 1 && world.state.tray[0].letter === 'X',
    `tray ${world.trayWord()}`);
  check('second bank scores with streak 2 (90 x 2)', world.state.score - scoreBeforeLeftover === 180, `+${world.state.score - scoreBeforeLeftover}`);
  world.state.tray = [
    { kind: 0, letter: 'Z' }, { kind: 0, letter: 'Z' }, { kind: 0, letter: 'Q' },
  ];
  world.submitTray();
  check('ZZQ is invalid, tray cleared, streak reset', world.state.tray.length === 0 && world.state.streak === 0);
  world.state.tray = [{ kind: 0, letter: 'C' }, { kind: 0, letter: 'A' }];
  const events = world.submitTray();
  check('2-letter tray is too short, kept', world.state.tray.length === 2 && events !== 0);
  // Banned letter catch shatters the tray and costs a life.
  world.state.tray = [{ kind: 0, letter: 'C' }, { kind: 0, letter: 'A' }, { kind: 0, letter: 'T' }];
  const livesBefore = world.state.lives;
  const tile = world.state.tiles.find((t) => !t.active);
  tile.active = true;
  tile.banned = true;
  tile.letter = world.state.bannedLetter;
  tile.x = world.state.catcher.x + 10;
  tile.y = world.state.catcher.y - 5;
  tile.speed = 100;
  world.step(STEP, 0, false);
  check('banned catch costs a life and clears tray',
    world.state.lives === livesBefore - 1 && world.state.tray.length === 0,
    `lives ${world.state.lives}`);
  // Banking the target word triples and levels up.
  const target = world.state.target;
  world.state.tray = target.split('').map((letter) => ({ kind: 0, letter }));
  const scoreBefore = world.state.score;
  const levelBefore = world.state.level;
  const targetEvents = world.submitTray();
  const expected = target.length * target.length * 10 * 1 * 3;
  check('target word triples and levels up',
    (targetEvents & EVENT_TARGET) !== 0 && world.state.level === levelBefore + 1
    && world.state.score - scoreBefore === expected,
    `target ${target}, +${world.state.score - scoreBefore} expected ${expected}`);
}

// A patient pilot that holds its letters for the target word can bank it.
{
  let targetBanks = 0;
  for (const seed of [3, 11, 77]) {
    const world = createWorld(createRandom(seed));
    for (let i = 0; i < Math.floor(300 / STEP); i += 1) {
      const state = world.state;
      let lowest = null;
      for (const tile of state.tiles) {
        if (tile.active && (lowest === null || tile.y > lowest.y)) lowest = tile;
      }
      let dir = 0;
      if (lowest) {
        const centre = state.catcher.x + state.catcher.width / 2;
        if (lowest.banned) dir = lowest.x + 36 >= centre ? -1 : 1;
        else if (lowest.x + 36 > centre + 10) dir = 1;
        else if (lowest.x + 36 < centre - 10) dir = -1;
      }
      const events = world.step(STEP, dir, false);
      if (events & EVENT_OVER) break;
      if (events & EVENT_CAUGHT) {
        const letters = world.state.tray.map((t) => (t.kind === 1 ? '?' : t.letter));
        const word = bestWordFromTray(letters, world.state.target);
        // Bank only the target, or a long word when the tray is full.
        if (word !== null && word === world.state.target) {
          if (world.submitTray() & EVENT_TARGET) targetBanks += 1;
        } else if (world.state.tray.length >= 10 && word !== null && word.length >= 6) world.submitTray();
        else if (world.state.tray.length >= 10) {
          // Drop a letter the target does not need, so the tray keeps turning over.
          const target = world.state.target;
          let drop = world.state.tray.length - 1;
          for (let i = world.state.tray.length - 1; i >= 0; i -= 1) {
            const letter = world.state.tray[i];
            if (letter.kind === 1) continue;
            const remaining = world.state.tray.filter((_, j) => j !== i)
              .map((t) => (t.kind === 1 ? '?' : t.letter));
            if (canForm(remaining, target) || !target.includes(letter.letter)) { drop = i; break; }
          }
          world.dropAt(drop);
        }
      }
    }
  }
  check('patient pilot banks a target word', targetBanks >= 1, `${targetBanks} target banks in 3 games`);
}

console.log(failures === 0 ? 'ALL LOGIC TESTS PASSED' : `${failures} FAILURES`);
process.exit(failures === 0 ? 0 : 1);
