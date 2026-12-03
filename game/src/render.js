// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat rounded tiles and panels, canvas text for the HUD and the panels. The title
// screen carries the whole how-to-play, so a screenshot of it teaches the game.
import {
  CATCHER, CLEAR_BUTTON, COLUMN_FIRST_X, COLUMN_WIDTH, COLUMNS, FIELD, FONT, LIVES,
  PALETTE, SUBMIT_BUTTON, TILE, TRAY_MAX, TRAY_RECT,
} from './config.js';
import { KIND_WILD } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 1020, top: 112, line: 30, bottom: 64 };

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawColumns() {
    context.fillStyle = PALETTE.field;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (let column = 0; column < COLUMNS; column += 1) {
      const x = COLUMN_FIRST_X + column * COLUMN_WIDTH;
      context.fillStyle = PALETTE.column;
      context.fillRect(x - COLUMN_WIDTH / 2 + 4, 96, COLUMN_WIDTH - 8, FIELD.height - 96);
    }
  }

  function drawTile(tile) {
    const x = tile.x;
    const y = tile.y;
    if (tile.kind === KIND_WILD) {
      context.fillStyle = PALETTE.wild;
      roundRect(context, x, y, TILE.size, TILE.size, TILE.radius);
      context.fill();
      text('★', x + TILE.size / 2, y + 50, 40, PALETTE.wildInk, 'center', true);
      return;
    }
    if (tile.banned) {
      context.fillStyle = PALETTE.banned;
      roundRect(context, x, y, TILE.size, TILE.size, TILE.radius);
      context.fill();
      text(tile.letter, x + TILE.size / 2, y + 50, 40, PALETTE.bannedInk, 'center', true);
      text('✕', x + TILE.size / 2, y + 66, 14, PALETTE.bannedInk, 'center');
      return;
    }
    context.fillStyle = PALETTE.tile;
    roundRect(context, x, y, TILE.size, TILE.size, TILE.radius);
    context.fill();
    text(tile.letter, x + TILE.size / 2, y + 50, 40, PALETTE.tileInk, 'center', true);
  }

  function drawCatcher(state) {
    const catcher = state.catcher;
    context.fillStyle = PALETTE.trayEdge;
    roundRect(context, catcher.x - 4, catcher.y - 4, catcher.width + 8, catcher.height + 8, 12);
    context.fill();
    context.fillStyle = PALETTE.tray;
    roundRect(context, catcher.x, catcher.y, catcher.width, catcher.height, 8);
    context.fill();
    text('CATCH', catcher.x + catcher.width / 2, catcher.y + 24, 16, PALETTE.tileInk, 'center', true);
  }

  function drawTray(state) {
    const { x: startX, y: trayY, slot: slotSize, gap } = TRAY_RECT;
    for (let slot = 0; slot < TRAY_MAX; slot += 1) {
      const x = startX + slot * (slotSize + gap);
      const letter = state.tray[slot];
      if (letter) {
        const isWild = letter.kind === KIND_WILD;
        context.fillStyle = isWild ? PALETTE.wild : PALETTE.tile;
        roundRect(context, x, trayY, slotSize, slotSize, 10);
        context.fill();
        text(
          isWild ? '★' : letter.letter,
          x + slotSize / 2, trayY + 40, 34,
          isWild ? PALETTE.wildInk : PALETTE.tileInk, 'center', true,
        );
      } else {
        context.strokeStyle = PALETTE.panelEdge;
        context.lineWidth = 2;
        context.setLineDash([6, 5]);
        roundRect(context, x, trayY, slotSize, slotSize, 10);
        context.stroke();
        context.setLineDash([]);
      }
    }
    text('YOUR WORD — click a letter to drop it', startX, trayY - 12, 15, PALETTE.muted, 'left');
  }

  function drawButtons() {
    context.fillStyle = PALETTE.buttonGhost;
    roundRect(context, CLEAR_BUTTON.x, CLEAR_BUTTON.y, CLEAR_BUTTON.width, CLEAR_BUTTON.height, 10);
    context.fill();
    text('DROP  ⌫', CLEAR_BUTTON.x + CLEAR_BUTTON.width / 2, CLEAR_BUTTON.y + 34, 20, PALETTE.text, 'center', true);
    context.fillStyle = PALETTE.button;
    roundRect(context, SUBMIT_BUTTON.x, SUBMIT_BUTTON.y, SUBMIT_BUTTON.width, SUBMIT_BUTTON.height, 10);
    context.fill();
    text('BANK WORD ⏎', SUBMIT_BUTTON.x + SUBMIT_BUTTON.width / 2, SUBMIT_BUTTON.y + 34, 20, PALETTE.buttonInk, 'center', true);
  }

  function drawTarget(state) {
    const box = 44;
    const gap = 6;
    const total = state.target.length * box + (state.target.length - 1) * gap;
    const startX = (FIELD.width - total) / 2;
    const y = 20;
    for (let index = 0; index < state.target.length; index += 1) {
      const x = startX + index * (box + gap);
      context.fillStyle = state.revealed[index] ? PALETTE.gold : PALETTE.panel;
      roundRect(context, x, y, box, 52, 8);
      context.fill();
      if (state.revealed[index]) {
        text(state.target[index], x + box / 2, y + 38, 30, PALETTE.tileInk, 'center', true);
      } else {
        text('_', x + box / 2, y + 38, 30, PALETTE.muted, 'center', true);
      }
    }
    text('TARGET WORD — bank it for ×3', FIELD.width / 2, y + 74, 15, PALETTE.muted, 'center');
  }

  function drawHud(state, best) {
    text(`SCORE ${state.score}`, 24, 52, 30, PALETTE.text, 'left', true);
    text(`BEST ${best}`, 24, 82, 18, PALETTE.muted, 'left');
    text(`LEVEL ${state.level}`, FIELD.width - 24, 52, 30, PALETTE.text, 'right', true);
    const streak = state.streak > 1 ? `STREAK ×${state.streak}` : 'STREAK —';
    text(streak, FIELD.width - 24, 82, 18, state.streak > 1 ? PALETTE.gold : PALETTE.muted, 'right');
    let hearts = '';
    for (let life = 0; life < LIVES; life += 1) hearts += life < state.lives ? '♥' : '♡';
    text(hearts, FIELD.width - 24, 112, 22, PALETTE.banned, 'right');
    // The banned letter, big and red, so nobody catches it by accident.
    context.fillStyle = PALETTE.banned;
    roundRect(context, 24, 100, 250, 40, 8);
    context.fill();
    text(`BANNED LETTER: ${state.bannedLetter}`, 149, 128, 20, PALETTE.bannedInk, 'center', true);
    text(`WORDS ${state.wordsBanked}`, 24, 620, 18, PALETTE.muted, 'left');
    if (state.bestWord) {
      text(`BEST WORD ${state.bestWord}  +${state.bestWordScore}`, 24, 644, 18, PALETTE.gold, 'left');
    }
  }

  function drawFeedback(state) {
    if (state.feedbackTimer <= 0 || !state.feedback) return;
    const alpha = Math.min(1, state.feedbackTimer / 0.4);
    context.save();
    context.globalAlpha = alpha;
    context.font = `700 34px ${FONT}`;
    const width = context.measureText(state.feedback).width + 48;
    context.fillStyle = state.feedbackKind === 'good' ? '#1d3a24' : '#3a1d1d';
    roundRect(context, (FIELD.width - width) / 2, 236, width, 58, 12);
    context.fill();
    text(
      state.feedback, FIELD.width / 2, 274, 34,
      state.feedbackKind === 'good' ? PALETTE.good : PALETTE.bad, 'center', true,
    );
    context.restore();
  }

  function drawField(state) {
    drawColumns();
    for (const tile of state.tiles) {
      if (tile.active) drawTile(tile);
    }
    drawCatcher(state);
    drawTray(state);
    drawButtons();
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, PANEL.width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 23, PALETTE.gold, 'center', true);
  }

  const TITLE_LINES = [
    'Catch falling letters in your tray — then bank the best word they spell.',
    'SPACE (or BANK WORD) banks the best word your tray can make: its length² × 10,',
    'times your streak of words in a row. Only the word\u2019s letters leave the tray.',
    'No word in the tray? Banking clears it and breaks your streak.',
    '',
    'Each level hides a TARGET word — its letters rain down more often.',
    'Bank the target word itself for triple points.',
    'Never catch the red BANNED letter: it shatters your tray and costs a life.',
    'Golden ★ tiles are wild — they count as any letter.',
    '',
    'Move with ← → or A D, or slide the mouse. SPACE bank, BACKSPACE drop, P pause.',
    'Click a letter in your tray to drop just that one.',
    'Three lives. The rain falls faster every level.',
  ];
  const PAUSED_LINES = ['The letters will wait for you.'];
  const OVER_LINES = ['', '', '', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('LETTERFALL', TITLE_LINES, 'Press SPACE or click to play');
      return;
    }
    drawTarget(state);
    drawHud(state, best);
    drawFeedback(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = `Final score ${state.score}`;
      OVER_LINES[1] = `Best ${best}   •   Words banked ${state.wordsBanked}`;
      OVER_LINES[2] = state.bestWord ? `Best word ${state.bestWord}  +${state.bestWordScore}` : 'No word banked this game';
      OVER_LINES[3] = `Target was ${state.target} — level ${state.level}`;
      drawPanel('Game over', OVER_LINES, 'Press SPACE or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
