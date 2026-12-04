// LETTERFALL — staged screenshot scenes (?shot=title|action|complete|over).
// Each scene builds one fixed, deterministic frame so the four dossier
// screenshots are reproducible from their seed alone. The world is frozen
// (main.js never ticks a staged scene), so what you see is what ships.
import { CONFIG as C } from './config.js';
import { startGame } from './world.js';

function tile(id, kind, letter, x, y, colorIdx = 0, vy = 170) {
  return { id, kind, letter, x, y, vy, size: C.TILE_SIZE, colorIdx, wobble: 0.6 };
}

function base(state, seed) {
  startGame(state, seed);
  state.status = 'playing';
}

export function applyShot(state, shot, seed, renderer) {
  if (shot === 'title') {
    // Title screen over an empty sky: nothing falling yet.
    state.status = 'title';
    state.tiles = [];
    return;
  }

  if (shot === 'action') {
    base(state, seed);
    // Mid-game, level 3: ROCKET half-caught, 62s left, combo x2, a full sky.
    state.level = 3;
    state.word = 'ROCKET';
    state.wordIndex = 2; // R O caught, C next
    state.score = 140;
    state.combo = 4;
    state.bestCombo = 4;
    state.correct = 8;
    state.wrong = 1;
    state.timeLeftMs = 62000;
    state.lives = 3;
    state.tiles = [
      tile(1, 'target', 'C', 360, 470, 0, 205),
      tile(2, 'decoy', 'X', 185, 350, 1, 190),
      tile(3, 'decoy', 'Q', 545, 300, 2, 215),
      tile(4, 'decoy', 'M', 140, 690, 2, 180),
      tile(5, 'decoy', 'Z', 590, 760, 1, 200),
      tile(6, 'bomb', '💣', 470, 900, 0, 175),
      tile(7, 'decoy', 'B', 270, 1020, 0, 195),
    ];
    return;
  }

  if (shot === 'complete') {
    base(state, seed);
    // The moment a word lands: TIGER finished (+125), banner up, combo x2 (8),
    // next word ROCKET already on the board, 41s left.
    state.level = 4;
    state.wordsCompleted = 3;
    state.word = 'ROCKET';
    state.wordIndex = 0;
    state.score = 480;
    state.combo = 8;
    state.bestCombo = 8;
    state.correct = 21;
    state.wrong = 2;
    state.timeLeftMs = 41000;
    state.lives = 2;
    state.tiles = [
      tile(1, 'target', 'R', 360, 430, 1, 225),
      tile(2, 'decoy', 'W', 170, 330, 0, 210),
      tile(3, 'decoy', 'P', 560, 380, 2, 230),
      tile(4, 'bomb', '💣', 480, 820, 0, 195),
      tile(5, 'decoy', 'L', 220, 980, 2, 205),
    ];
    renderer.burst(360, 560, '#facc15', 0.15);
    renderer.banner('WORD COMPLETE!', 'TIGER  +125', 0.6);
    return;
  }

  if (shot === 'over') {
    base(state, seed);
    // Final results: a strong run that set a new best.
    state.status = 'over';
    state.endReason = 'time';
    state.score = 1230;
    state.wordsCompleted = 7;
    state.bestCombo = 12;
    state.correct = 34;
    state.wrong = 3;
    state.misses = 2;
    state.timeLeftMs = 0;
    state.lives = 2;
    state.level = 6;
    state.word = 'ELEPHANT';
    state.wordIndex = 5;
    state.tiles = [];
    return;
  }

  // Unknown shot name: plain title.
  state.status = 'title';
  state.tiles = [];
}
