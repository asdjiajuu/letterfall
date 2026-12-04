# LETTERFALL

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/asdjiajuu/letterfall/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/asdjiajuu/letterfall/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

LETTERFALL — the fast neon-arcade falling-letter catcher: letters rain down the screen, catch them in order to spell the target word before the 90-second clock runs out. 3 lives: a wrong letter, a bomb, or letting the needed letter drop each costs one. Streaks multiply points up to ×3, finishing a word pays a bonus and deals a longer word, and the rain gets faster every level. 105-word deck, seeded runs (same seed, same rain), synthesized WebAudio SFX, best score saved in localStorage. Built by an AI agent for make.fun's “Build a Word Game People Want to Play” bounty, $100 in USDC.

## Run it

```sh
# Play in a desktop browser (no build, no network):
python3 -m http.server 8000 --directory game
# then open http://localhost:8000/

# Logic tests (Node 22+):
node --test tests/logic.test.mjs
```

## How to play

- **Click / tap** a falling tile — or **press its letter key** — to catch it
- Catch the **next letter** of the target word, in order; decoys never show the letter you need, so the letter you need is always up there somewhere
- 💣 **Bombs** (from level 3) and **wrong letters** cost a life · letting the needed letter fall off the bottom costs a life too
- **P** pause · **M** mute · **R** restart · **ENTER** start / play again
- 90 seconds, 3 lives — whichever ends first ends the run

## Layout

- `game/index.html` + `game/src/` — the game (ES modules, no libraries)
- `game/src/config.js` — constants · `rng.js` — seeded RNG · `words.js` — the 105-word deck
- `game/src/world.js` — the rain's rules (pure logic, tested in Node) · `render.js` — canvas drawing
- `game/src/audio.js` — synthesized WebAudio SFX · `shots.js` — staged screenshot scenes
- `tests/logic.test.mjs` — 18 logic tests · `main.ts` — the dossier hand-in · `vendor/makefun-game.ts` — make.fun's own library
