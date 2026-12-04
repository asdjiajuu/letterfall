// LETTERFALL logic tests — pure world/rng/words, no DOM.
// Run: node --test tests/logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createGame, startGame, tick, catchTile, catchByLetter, pauseGame, resumeGame,
  multiplierFor, speedForLevel, decoyIntervalFor, nextLetter, accuracy,
} from '../game/src/world.js';
import { makeRng, mulberry32 } from '../game/src/rng.js';
import { WORDS_BY_LENGTH, allWords, wordLengthForLevel, isValidWord } from '../game/src/words.js';
import { CONFIG as C } from '../game/src/config.js';

const STEP = 16; // ms per simulated frame

function started(seed = 42, opts = {}) {
  const s = createGame(seed, opts);
  startGame(s, seed);
  return s;
}

/** Run the world until a target tile is on screen (or give up). */
function untilTarget(state, maxMs = 5000) {
  for (let t = 0; t < maxMs; t += STEP) {
    tick(state, STEP);
    if (state.tiles.some((x) => x.kind === 'target')) return true;
  }
  return false;
}

/** Run the world until a decoy tile is on screen (or give up). */
function untilDecoy(state, maxMs = 5000) {
  for (let t = 0; t < maxMs; t += STEP) {
    tick(state, STEP);
    if (state.tiles.some((x) => x.kind === 'decoy')) return true;
  }
  return false;
}

/** Catch the next needed letter as soon as its tile exists. */
function catchNext(state) {
  if (!untilTarget(state)) return null;
  return catchByLetter(state, nextLetter(state));
}

function snapshot(state) {
  // Deterministic view: round floats, drop the rng closure.
  return JSON.stringify(state, (k, v) => {
    if (k === 'rng') return undefined;
    if (typeof v === 'number') return Math.round(v * 1000) / 1000;
    return v;
  });
}

test('word list: at least 60 common words, 3-8 letters, grouped by length', () => {
  const words = allWords();
  assert.ok(words.length >= 60, `only ${words.length} words`);
  assert.equal(new Set(words).size, words.length, 'duplicate words');
  for (const w of words) assert.match(w, /^[A-Z]{3,8}$/, w);
  for (let len = 3; len <= 8; len++) {
    assert.ok((WORDS_BY_LENGTH[len] || []).length >= 5, `length ${len} has too few words`);
    for (const w of WORDS_BY_LENGTH[len]) assert.equal(w.length, len);
  }
  assert.equal(wordLengthForLevel(1), 3);
  assert.equal(wordLengthForLevel(2), 4);
  assert.equal(wordLengthForLevel(6), 8);
  assert.equal(wordLengthForLevel(99), 8);
  assert.equal(isValidWord('ROCKET'), true);
  assert.equal(isValidWord('rocket'), false);
  assert.equal(isValidWord('ZZZZZZ'), false);
  assert.equal(isValidWord('TOOLONGWORD'), false);
});

test('rng: same seed, same sequence and same shuffle', () => {
  const a = makeRng(7);
  const b = makeRng(7);
  const seqA = Array.from({ length: 20 }, () => a.next());
  const seqB = Array.from({ length: 20 }, () => b.next());
  assert.deepEqual(seqA, seqB);
  assert.notDeepEqual(seqA, Array.from({ length: 20 }, () => makeRng(8).next()));
  assert.deepEqual(makeRng(3).shuffle([1, 2, 3, 4, 5, 6, 7, 8]), makeRng(3).shuffle([1, 2, 3, 4, 5, 6, 7, 8]));
  assert.equal(mulberry32(1)(), mulberry32(1)());
});

test('seeded determinism: same seed replays the same game', () => {
  const run = () => {
    const s = started(1234);
    for (let i = 0; i < 120; i++) tick(s, STEP);
    catchNext(s);
    for (let i = 0; i < 120; i++) tick(s, STEP);
    return snapshot(s);
  };
  assert.equal(run(), run());
  const other = (() => {
    const s = started(999);
    for (let i = 0; i < 120; i++) tick(s, STEP);
    return snapshot(s);
  })();
  assert.notEqual(run(), other);
});

test('spawn rules: target spawns, decoys never show the needed letter, no bombs before level 3', () => {
  const s = started(5);
  assert.ok(untilTarget(s), 'target tile never spawned');
  assert.equal(stateTargetCount(s), 1, 'exactly one target tile at a time');
  const needed = nextLetter(s);
  for (const t of s.tiles) {
    if (t.kind === 'decoy') assert.notEqual(t.letter, needed, `decoy shows needed letter ${needed}`);
    if (t.kind === 'bomb') assert.fail('bomb before level 3');
  }
  // 12 s at level 1: still no bombs (target falls cost lives, but 12 s < 3 misses).
  for (let i = 0; i < 750; i++) tick(s, STEP);
  assert.ok(s.status === 'playing');
  assert.equal(s.tiles.filter((t) => t.kind === 'bomb').length, 0);
  // Bombs do spawn once level 3 is reached.
  s.level = 3;
  s.bombTimerMs = 1;
  tick(s, STEP);
  assert.equal(s.tiles.filter((t) => t.kind === 'bomb').length, 1);
  function stateTargetCount(st) {
    return st.tiles.filter((t) => t.kind === 'target').length;
  }
});

test('catch correct: score, combo and word advance', () => {
  const s = started(11);
  const word = s.word;
  assert.equal(word.length, 3);
  const out = catchNext(s);
  assert.equal(out.result.type, 'correct');
  assert.equal(out.result.letter, word[0]);
  assert.equal(out.result.gained, 10);
  assert.equal(s.score, 10);
  assert.equal(s.combo, 1);
  assert.equal(s.wordIndex, 1);
  assert.equal(s.correct, 1);
});

test('catch wrong: a life and the combo', () => {
  const s = started(21);
  untilTarget(s);
  // Catch a decoy on purpose.
  assert.ok(untilDecoy(s), 'no decoy spawned');
  const decoy = s.tiles.find((t) => t.kind === 'decoy');
  assert.ok(decoy, 'no decoy to catch');
  catchNext(s); // combo 1 first
  assert.equal(s.combo, 1);
  const out = catchTile(s, decoy.id);
  assert.equal(out.result.type, 'wrong');
  assert.equal(s.lives, C.LIVES - 1);
  assert.equal(s.combo, 0);
  assert.equal(s.wrong, 1);
});

test('catch bomb: a life and the combo', () => {
  const s = started(31);
  s.level = 3;
  s.bombTimerMs = 1;
  tick(s, STEP);
  const bomb = s.tiles.find((t) => t.kind === 'bomb');
  assert.ok(bomb, 'no bomb spawned');
  const out = catchTile(s, bomb.id);
  assert.equal(out.result.type, 'bomb');
  assert.equal(s.lives, C.LIVES - 1);
  assert.equal(s.combo, 0);
});

test('missing the needed letter: a life, combo reset, miss counted', () => {
  const s = started(41);
  catchNext(s); // combo 1
  assert.equal(s.combo, 1);
  assert.ok(untilTarget(s));
  // Let the next needed letter fall all the way off the bottom.
  let guard = 0;
  while (s.misses === 0 && guard++ < 1000) tick(s, 100);
  assert.equal(s.misses, 1);
  assert.equal(s.lives, C.LIVES - 1);
  assert.equal(s.combo, 0);
  // A fresh needed letter drops again shortly after.
  assert.ok(untilTarget(s));
});

test('word completion: bonus, level up, next word longer', () => {
  const s = started(51);
  const first = s.word;
  catchNext(s);
  catchNext(s);
  const out = catchNext(s);
  assert.equal(out.result.wordComplete, true);
  assert.equal(out.result.word, first);
  assert.equal(out.result.bonus, 25 * first.length);
  assert.equal(s.score, 3 * 10 + 25 * 3);
  assert.equal(s.wordsCompleted, 1);
  assert.equal(s.level, 2);
  assert.equal(s.word.length, 4);
  assert.notEqual(s.word, first);
});

test('combo scoring: multiplier rises every 5 combo, capped at x3', () => {
  assert.equal(multiplierFor(0), 1);
  assert.equal(multiplierFor(4), 1);
  assert.equal(multiplierFor(5), 2);
  assert.equal(multiplierFor(10), 3);
  assert.equal(multiplierFor(99), 3);
  const s = started(61);
  catchNext(s); // combo 1, +10
  catchNext(s); // combo 2, +10
  catchNext(s); // word done: +10 + 75 bonus = 105
  assert.equal(s.score, 105);
  catchNext(s); // combo 4, +10
  const out = catchNext(s); // combo 5, x2 -> +20
  assert.equal(out.result.multiplier, 2);
  assert.equal(out.result.gained, 20);
  assert.equal(s.score, 135);
});

test('speed and spawn intervals rise with level', () => {
  assert.ok(speedForLevel(2) > speedForLevel(1));
  assert.ok(speedForLevel(30) <= C.SPEED_MAX);
  assert.ok(decoyIntervalFor(5) < decoyIntervalFor(1));
  assert.ok(decoyIntervalFor(99) >= C.DECOY_MIN_INTERVAL_MS);
});

test('catch by letter key: lowest tile wins; absent letter catches nothing', () => {
  const s = started(71);
  assert.equal(catchByLetter(s, 'Q'), null, 'caught a letter with no tile');
  assert.ok(untilTarget(s));
  const lettersOnScreen = new Set(s.tiles.map((t) => t.letter));
  let absent = 'A';
  for (let c = 65; c <= 90; c++) {
    if (!lettersOnScreen.has(String.fromCharCode(c))) {
      absent = String.fromCharCode(c);
      break;
    }
  }
  assert.equal(catchByLetter(s, absent), null);
  const before = s.correct;
  const out = catchByLetter(s, nextLetter(s));
  assert.equal(out.result.type, 'correct');
  assert.equal(s.correct, before + 1);
});

test('timer game over at zero', () => {
  const s = started(81, { durationMs: 2000 });
  const events = tick(s, 2500);
  assert.equal(s.status, 'over');
  assert.equal(s.endReason, 'time');
  assert.equal(s.timeLeftMs, 0);
  assert.ok(events.some((e) => e.type === 'gameover' && e.reason === 'time'));
  // Frozen once over.
  const snap = snapshot(s);
  tick(s, 5000);
  assert.equal(snapshot(s), snap);
});

test('lives game over at zero', () => {
  const s = started(91);
  s.lives = 1;
  assert.ok(untilDecoy(s), 'no decoy spawned');
  const decoy = s.tiles.find((t) => t.kind === 'decoy');
  assert.ok(decoy);
  const out = catchTile(s, decoy.id);
  assert.equal(s.status, 'over');
  assert.equal(s.endReason, 'lives');
  assert.ok(out.events.some((e) => e.type === 'gameover' && e.reason === 'lives'));
  assert.equal(catchTile(s, decoy.id), null, 'catch after game over');
});

test('pause freezes clock and tiles; resume continues', () => {
  const s = started(101);
  tick(s, 1000);
  const timeLeft = s.timeLeftMs;
  const y = s.tiles.map((t) => t.y);
  pauseGame(s);
  assert.equal(s.status, 'paused');
  tick(s, 5000);
  assert.equal(s.timeLeftMs, timeLeft);
  assert.deepEqual(s.tiles.map((t) => t.y), y);
  resumeGame(s);
  tick(s, 1000);
  assert.ok(s.timeLeftMs < timeLeft);
});

test('restart resets everything', () => {
  const s = started(111);
  catchNext(s);
  catchNext(s);
  tick(s, 5000);
  assert.ok(s.score > 0 || s.elapsedMs > 0);
  startGame(s, 111);
  assert.equal(s.status, 'playing');
  assert.equal(s.score, 0);
  assert.equal(s.combo, 0);
  assert.equal(s.lives, C.LIVES);
  assert.equal(s.level, 1);
  assert.equal(s.wordsCompleted, 0);
  assert.equal(s.timeLeftMs, s.durationMs);
  assert.equal(s.word.length, 3);
});

test('accuracy counts catches, not misses', () => {
  const s = started(121);
  catchNext(s);
  catchNext(s);
  assert.equal(accuracy(s), 1);
  assert.ok(untilDecoy(s), 'no decoy spawned');
  const decoy = s.tiles.find((t) => t.kind === 'decoy');
  assert.ok(decoy);
  catchTile(s, decoy.id);
  assert.equal(accuracy(s), 2 / 3);
});

test('full 90s autopilot: catches every needed letter, finishes words, ends on time', () => {
  const s = started(2026);
  let guard = 0;
  while (s.status === 'playing' && guard++ < 20000) {
    tick(s, STEP);
    const target = s.tiles.find((t) => t.kind === 'target');
    if (target) catchTile(s, target.id);
  }
  assert.equal(s.status, 'over');
  assert.equal(s.endReason, 'time');
  assert.ok(s.wordsCompleted >= 3, `only ${s.wordsCompleted} words in 90s`);
  assert.ok(s.score > 200, `score ${s.score}`);
  assert.equal(s.lives, C.LIVES, 'autopilot should never lose a life');
  assert.equal(s.misses, 0);
});
