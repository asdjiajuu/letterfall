// LETTERFALL — the rules, pure logic with no DOM: a seeded game that the
// browser drives and Node tests import. One target word at a time; its
// letters rain down and must be caught IN ORDER before the 90-second clock
// runs out. 3 lives: a wrong catch, a bomb, or letting the needed letter
// fall off the bottom each costs one life.
//
// Scoring: +10 per letter caught x a combo multiplier (x1, then +1 every
// 5 combo, capped x3), plus a 25-per-letter bonus for finishing a word.
// A wrong catch or a miss resets the combo to zero.
import { CONFIG as C } from './config.js';
import { makeRng } from './rng.js';
import { WORDS_BY_LENGTH, wordLengthForLevel } from './words.js';

export const TILE_COLORS = ['#22d3ee', '#e879f9', '#facc15']; // cyan, magenta, yellow

/** Combo multiplier: x1, then +1 every COMBO_STEP combo, capped at MULT_MAX. */
export function multiplierFor(combo) {
  return Math.min(1 + Math.floor(combo / C.COMBO_STEP), C.MULT_MAX);
}

/** Fall speed (px/s) for a level. */
export function speedForLevel(level) {
  return Math.min(C.BASE_SPEED + (level - 1) * C.SPEED_PER_LEVEL, C.SPEED_MAX);
}

/** Decoy spawn interval (ms) for a level: faster as levels rise. */
export function decoyIntervalFor(level) {
  return Math.max(C.DECOY_INTERVAL_MS - (level - 1) * 70, C.DECOY_MIN_INTERVAL_MS);
}

/** The letter the player must catch next, or null when between words. */
export function nextLetter(state) {
  return state.word ? state.word[state.wordIndex] : null;
}

export function isGameOver(state) {
  return state.status === 'over';
}

function freshDecks(rng) {
  const decks = {};
  for (const len of Object.keys(WORDS_BY_LENGTH)) {
    decks[len] = { cards: rng.shuffle(WORDS_BY_LENGTH[len]), at: 0 };
  }
  return decks;
}

function dealWord(state) {
  const len = wordLengthForLevel(state.level);
  const deck = state.decks[len];
  if (deck.at >= deck.cards.length) {
    deck.cards = state.rng.shuffle(WORDS_BY_LENGTH[len]);
    deck.at = 0;
  }
  state.word = deck.cards[deck.at++];
  state.wordIndex = 0;
}

function spawnTile(state, kind, letter) {
  const size = C.TILE_SIZE;
  const tile = {
    id: state.nextTileId++,
    kind,
    letter,
    x: state.rng.float(size / 2 + 8, C.WIDTH - size / 2 - 8),
    y: C.HUD_HEIGHT - size / 2,
    vy: speedForLevel(state.level) * state.rng.float(0.85, 1.2),
    size,
    colorIdx: state.rng.int(0, TILE_COLORS.length),
    wobble: state.rng.float(0, Math.PI * 2),
  };
  state.tiles.push(tile);
  return tile;
}

function spawnTarget(state) {
  const letter = nextLetter(state);
  if (!letter) return null;
  return spawnTile(state, 'target', letter);
}

function spawnDecoy(state) {
  if (state.tiles.length >= C.MAX_TILES) return null;
  const avoid = nextLetter(state);
  let letter;
  do {
    letter = String.fromCharCode(65 + state.rng.int(0, 26));
  } while (letter === avoid);
  return spawnTile(state, 'decoy', letter);
}

function spawnBomb(state) {
  if (state.tiles.length >= C.MAX_TILES) return null;
  return spawnTile(state, 'bomb', '💣');
}

function endGame(state, reason) {
  state.status = 'over';
  state.endReason = reason;
  state.tiles = [];
}

function loseLife(state, events) {
  state.lives -= 1;
  state.combo = 0;
  if (state.lives <= 0) {
    endGame(state, 'lives');
    events.push({ type: 'gameover', reason: 'lives' });
  }
}

/** A fresh game in the title state. opts: { durationMs, lives }. */
export function createGame(seed, opts = {}) {
  const state = {
    seed,
    rng: makeRng(seed),
    status: 'title',
    durationMs: opts.durationMs ?? C.DURATION_MS,
    timeLeftMs: opts.durationMs ?? C.DURATION_MS,
    lives: opts.lives ?? C.LIVES,
    score: 0,
    combo: 0,
    bestCombo: 0,
    wordsCompleted: 0,
    correct: 0,
    wrong: 0,
    misses: 0,
    level: 1,
    word: null,
    wordIndex: 0,
    tiles: [],
    nextTileId: 1,
    targetTimerMs: 0,
    decoyTimerMs: 0,
    bombTimerMs: 0,
    elapsedMs: 0,
    endReason: null,
    decks: null,
  };
  state.decks = freshDecks(state.rng);
  return state;
}

/** (Re)start a game: fresh score, clock, lives and first word. Same seed replays identically. */
export function startGame(state, seed = state.seed) {
  state.seed = seed;
  state.rng = makeRng(seed);
  state.decks = freshDecks(state.rng);
  state.status = 'playing';
  state.timeLeftMs = state.durationMs;
  state.lives = C.LIVES;
  state.score = 0;
  state.combo = 0;
  state.bestCombo = 0;
  state.wordsCompleted = 0;
  state.correct = 0;
  state.wrong = 0;
  state.misses = 0;
  state.level = 1;
  state.tiles = [];
  state.nextTileId = 1;
  state.targetTimerMs = 350;
  state.decoyTimerMs = 700;
  state.bombTimerMs = C.BOMB_INTERVAL_MS;
  state.elapsedMs = 0;
  state.endReason = null;
  dealWord(state);
  return state;
}

export function pauseGame(state) {
  if (state.status === 'playing') state.status = 'paused';
}

export function resumeGame(state) {
  if (state.status === 'paused') state.status = 'playing';
}

export function togglePause(state) {
  if (state.status === 'playing') pauseGame(state);
  else if (state.status === 'paused') resumeGame(state);
}

/** Advance the world by dtMs. Returns events for the renderer. Frozen when not playing. */
export function tick(state, dtMs) {
  const events = [];
  if (state.status !== 'playing') return events;
  state.elapsedMs += dtMs;
  state.timeLeftMs -= dtMs;
  if (state.timeLeftMs <= 0) {
    state.timeLeftMs = 0;
    endGame(state, 'time');
    events.push({ type: 'gameover', reason: 'time' });
    return events;
  }

  // Move tiles; a needed letter falling off the bottom costs a life.
  const dt = dtMs / 1000;
  const kept = [];
  for (const tile of state.tiles) {
    tile.y += tile.vy * dt;
    tile.wobble += dt * 2.2;
    if (tile.y - tile.size / 2 > C.HEIGHT) {
      if (tile.kind === 'target') {
        state.misses += 1;
        state.targetTimerMs = C.TARGET_RESPAWN_MS;
        events.push({ type: 'miss', letter: tile.letter });
        loseLife(state, events);
        if (state.status !== 'playing') return events;
      }
      // Decoys and bombs falling off cost nothing.
    } else {
      kept.push(tile);
    }
  }
  state.tiles = kept;

  // Keep exactly one needed letter in play: respawn it after a short delay.
  const hasTarget = state.tiles.some((t) => t.kind === 'target');
  if (!hasTarget && state.word) {
    state.targetTimerMs -= dtMs;
    if (state.targetTimerMs <= 0) {
      spawnTarget(state);
      state.targetTimerMs = C.TARGET_RESPAWN_MS;
    }
  }

  // Decoys rain steadily; bombs join in from level 3.
  state.decoyTimerMs -= dtMs;
  if (state.decoyTimerMs <= 0) {
    spawnDecoy(state);
    state.decoyTimerMs = decoyIntervalFor(state.level);
  }
  if (state.level >= C.BOMB_MIN_LEVEL) {
    state.bombTimerMs -= dtMs;
    if (state.bombTimerMs <= 0) {
      spawnBomb(state);
      state.bombTimerMs = C.BOMB_INTERVAL_MS;
    }
  }
  return events;
}

function resolveCatch(state, tile) {
  const events = [];
  state.tiles = state.tiles.filter((t) => t.id !== tile.id);
  if (tile.kind === 'target') {
    state.combo += 1;
    state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.correct += 1;
    const gained = C.POINTS_PER_LETTER * multiplierFor(state.combo);
    state.score += gained;
    state.wordIndex += 1;
    const result = {
      type: 'correct',
      letter: tile.letter,
      x: tile.x,
      y: tile.y,
      gained,
      combo: state.combo,
      multiplier: multiplierFor(state.combo),
    };
    if (state.wordIndex >= state.word.length) {
      const bonus = C.WORD_BONUS_PER_LETTER * state.word.length;
      state.score += bonus;
      state.wordsCompleted += 1;
      state.level += 1;
      result.wordComplete = true;
      result.word = state.word;
      result.bonus = bonus;
      dealWord(state);
      state.targetTimerMs = C.TARGET_RESPAWN_MS;
    } else {
      state.targetTimerMs = 250; // next letter drops almost at once
    }
    events.push(result);
    return { result, events };
  }
  // Decoy letter or bomb: a life and the combo.
  state.wrong += 1;
  const result = { type: tile.kind === 'bomb' ? 'bomb' : 'wrong', letter: tile.letter, x: tile.x, y: tile.y };
  loseLife(state, events);
  events.push(result);
  return { result, events };
}

/** Catch a tile by id (click / tap). Returns null when nothing can be caught. */
export function catchTile(state, tileId) {
  if (state.status !== 'playing') return null;
  const tile = state.tiles.find((t) => t.id === tileId);
  if (!tile) return null;
  return resolveCatch(state, tile);
}

/** Catch by letter key: the lowest falling tile showing that letter. Null when none. */
export function catchByLetter(state, letter) {
  if (state.status !== 'playing') return null;
  const up = String(letter).toUpperCase();
  let best = null;
  for (const tile of state.tiles) {
    if (tile.letter === up && (!best || tile.y > best.y)) best = tile;
  }
  if (!best) return null;
  return resolveCatch(state, best);
}

/** Accuracy over catches: correct / (correct + wrong). Misses are tracked separately. */
export function accuracy(state) {
  const total = state.correct + state.wrong;
  return total === 0 ? 1 : state.correct / total;
}
