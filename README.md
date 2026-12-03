[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/c/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/RajYousuf11/letterfall-word-game/rank.svg)](https://make.fun/c/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/RajYousuf11/letterfall-word-game/reward.svg)](https://make.fun/c/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# LETTERFALL — Catch Letters, Build Words

A small, complete word game for the [make.fun "Build a Word Game People Want to Play" bounty](https://make.fun/c/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01). It runs in a desktop browser from static files, with no install and no network.

## The game

Letters rain down in seven columns. Slide your tray along the bottom to catch them, then bank the best word your tray can spell — any arrangement counts, so the skill is in which letters you catch and when you bank, not in catching them in order.

- **Banking:** SPACE (or the BANK WORD button) banks the best word your tray can spell. A word scores its length squared × 10, times your streak of words in a row (capped at ×5). Only the word's letters leave the tray; the rest stay for the next word. A tray that spells nothing clears entirely and breaks your streak.
- **The target word:** each level hides one target word, shown as blanks at the top. Its letters rain down far more often than any others, and catching them reveals the blanks. Bank the target word itself for triple points — and the level ends.
- **The banned letter:** each level bans one letter, shown in red. Catch it and your tray shatters: you lose a life.
- **Wild tiles:** golden ★ tiles count as any letter.
- **Levels:** a level ends when you bank its target word, or after six banked words. Each level the rain falls faster. Three lives.

## Controls

- **← → or A D** — slide the tray (or slide the mouse)
- **SPACE / ENTER** — bank the tray as a word
- **BACKSPACE** — drop the last caught letter
- **Click a tray letter** — drop just that letter
- **P / ESC** — pause

## Play it

Serve `game/` with any static server and open `index.html`, or run `node serve.ts` and open http://localhost:8080. `?seed=N` fixes the falling pattern; `?shot=start|play|combo|end&seed=N` stages a screenshot scene.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning numbers, palette, button and tray geometry
- `game/src/words.js` — the dictionary: 3,112 common English words, 3–8 letters, plus the target words
- `game/src/world.js` — the rules: falling tiles, the tray, banking, the target word, the banned letter, scoring
- `game/src/render.js` — canvas drawing: field, HUD, panels
- `game/src/input.js` — keyboard and pointer input
- `game/src/shots.js` — the staged screenshot scenes, played by an autopilot through the real rules
- `game/src/random.js` — seeded random numbers
- `game/src/test-world.mjs` — headless logic tests (run with `node test-world.mjs`)
- `main.ts` — hands the game and its screenshots in as a make.fun entry
- `screenshots/` — four renders of the game: the how-to-play screen, a round in progress, a target word banked, and game over

## License

MIT — see `LICENSE`.
