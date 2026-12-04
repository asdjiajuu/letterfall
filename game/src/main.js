// LETTERFALL — wiring: game loop, input (pointer + keyboard), HUD sync,
// overlays, best score, and the ?shot= staged scenes used for screenshots.
import { CONFIG as C } from './config.js';
import {
  createGame, startGame, tick, catchTile, catchByLetter, togglePause,
  pauseGame, resumeGame, nextLetter, accuracy, multiplierFor,
} from './world.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { applyShot } from './shots.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game');
const renderer = createRenderer(canvas);
const audio = createAudio();

const params = new URLSearchParams(location.search);
const urlSeed = params.has('seed') ? Number(params.get('seed')) >>> 0 : null;
const shotName = params.get('shot');
let seed = urlSeed ?? ((Math.random() * 0x7fffffff) | 0);
let state = createGame(seed);
let frozen = false; // staged screenshots: render but never advance the world

const best = {
  get() {
    try {
      return Number(localStorage.getItem(C.BEST_KEY) || 0) || 0;
    } catch {
      return 0;
    }
  },
  set(v) {
    try {
      localStorage.setItem(C.BEST_KEY, String(v));
    } catch {
      // Private mode etc.: best score just doesn't persist.
    }
  },
};

// ---------- HUD ----------
const hudCache = {};
function setText(id, value) {
  if (hudCache[id] !== value) {
    hudCache[id] = value;
    $(id).textContent = value;
  }
}

function syncHud() {
  // Target word slots: done / next / upcoming.
  const word = state.word || '';
  const slots = $('targetWord');
  if (slots.childElementCount !== word.length) {
    slots.innerHTML = '';
    for (let i = 0; i < word.length; i++) {
      const s = document.createElement('div');
      s.className = 'slot';
      s.textContent = word[i];
      slots.appendChild(s);
    }
  }
  [...slots.children].forEach((el, i) => {
    const cls = i < state.wordIndex ? 'slot done' : i === state.wordIndex ? 'slot next' : 'slot';
    if (el.className !== cls) el.className = cls;
  });
  setText('levelBadge', `LV ${state.level}`);
  setText('score', String(state.score));
  const secs = Math.ceil(state.timeLeftMs / 1000);
  setText('timeLeft', String(secs));
  $('timer').classList.toggle('low', state.status === 'playing' && secs <= 10);
  const hearts = '♥'.repeat(state.lives) + '<span class="lost">' + '♥'.repeat(Math.max(0, C.LIVES - state.lives)) + '</span>';
  if (hudCache.lives !== hearts) {
    hudCache.lives = hearts;
    $('lives').innerHTML = hearts;
  }
  const comboEl = $('combo');
  const comboText = `COMBO ×${multiplierFor(state.combo)}${state.combo >= 2 ? ` (${state.combo})` : ''}`;
  setText('combo', comboText);
  comboEl.classList.toggle('hot', state.combo >= 5);
  setText('bestLine', best.get() > 0 ? `★ BEST ${best.get()}` : '');
}

// ---------- Overlays ----------
function show(id) {
  for (const el of ['titleScreen', 'pauseScreen', 'overScreen']) $(el).classList.toggle('hidden', el !== id);
  // No ghost HUD behind a full-screen overlay.
  const covered = id !== null;
  $('hud').style.visibility = covered ? 'hidden' : 'visible';
  $('buttons').style.visibility = covered ? 'hidden' : 'visible';
}
function showOver() {
  const reason = state.endReason;
  $('overTitle').textContent = reason === 'lives' ? 'OUT OF LIVES!' : "TIME'S UP!";
  $('overSub').textContent =
    reason === 'lives' ? 'Three strikes — the rain wins this round.' : 'The rain stops here.';
  $('finalScoreNum').textContent = String(state.score);
  $('statWords').textContent = String(state.wordsCompleted);
  $('statCombo').textContent = String(state.bestCombo);
  $('statAcc').textContent = `${Math.round(accuracy(state) * 100)}%`;
  $('statMiss').textContent = String(state.misses);
  const prevBest = best.get();
  const isBest = state.score > prevBest && state.score > 0;
  if (isBest) best.set(state.score);
  $('newBest').classList.toggle('hidden', !isBest);
  $('overBest').innerHTML = `BEST ${best.get()} · press <b>R</b> or PLAY AGAIN for another run`;
  show('overScreen');
}

function beginRun(freshSeed = false) {
  if (freshSeed && !urlSeed) seed = (Math.random() * 0x7fffffff) | 0;
  startGame(state, seed);
  audio.unlock();
  audio.start();
  show(null);
}

// ---------- Catch results -> sound + effects ----------
function handleCatch(outcome) {
  if (!outcome) return;
  const { result, events } = outcome;
  for (const ev of events) {
    if (ev.type === 'gameover') {
      audio.over();
      showOver();
    } else if (ev.type === 'correct') {
      renderer.burst(ev.x, ev.y, ev.wordComplete ? '#facc15' : '#22d3ee');
      if (ev.wordComplete) {
        audio.complete();
        renderer.banner('WORD COMPLETE!', `${ev.word}  +${ev.bonus}`);
      } else {
        audio.catch(ev.combo);
      }
    } else if (ev.type === 'wrong') {
      audio.wrong();
      renderer.jolt();
      renderer.burst(ev.x, ev.y, '#fb7185');
    } else if (ev.type === 'bomb') {
      audio.bomb();
      renderer.jolt();
      renderer.burst(ev.x, ev.y, '#ef4444');
    }
  }
}

function handleTickEvents(events) {
  for (const ev of events) {
    if (ev.type === 'miss') {
      audio.miss();
      renderer.jolt();
    } else if (ev.type === 'gameover') {
      audio.over();
      showOver();
    }
  }
}

// ---------- Input ----------
function tileAt(x, y) {
  const rect = canvas.getBoundingClientRect();
  const px = ((x - rect.left) / rect.width) * C.WIDTH;
  const py = ((y - rect.top) / rect.height) * C.HEIGHT;
  let hit = null;
  for (const tile of state.tiles) {
    const half = tile.size / 2;
    if (Math.abs(px - tile.x) <= half && Math.abs(py - tile.y) <= half) hit = tile; // later = visually on top
  }
  return hit;
}

canvas.addEventListener('pointerdown', (e) => {
  if (state.status !== 'playing') return;
  const tile = tileAt(e.clientX, e.clientY);
  if (tile) handleCatch(catchTile(state, tile.id));
  audio.unlock();
});

document.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toUpperCase();
  if (state.status === 'title' && (key === 'ENTER' || key === ' ')) {
    e.preventDefault();
    beginRun();
    return;
  }
  if (state.status === 'over' && (key === 'ENTER' || key === 'R')) {
    beginRun(true);
    return;
  }
  if (key === 'P') {
    togglePause(state);
    if (state.status === 'paused') show('pauseScreen');
    else if (state.status === 'playing') show(null);
    return;
  }
  if (key === 'M') {
    const muted = audio.toggleMute();
    $('muteBtn').textContent = muted ? '✕' : '♪';
    return;
  }
  if (key === 'R' && state.status !== 'title') {
    beginRun(true);
    return;
  }
  if (state.status !== 'playing') return;
  if (/^[A-Z]$/.test(key)) {
    handleCatch(catchByLetter(state, key));
  }
});

$('startBtn').addEventListener('click', () => beginRun());
$('againBtn').addEventListener('click', () => beginRun(true));
$('resumeBtn').addEventListener('click', () => {
  resumeGame(state);
  show(null);
});
$('pauseRestartBtn').addEventListener('click', () => beginRun(true));
$('pauseBtn').addEventListener('click', () => {
  if (state.status === 'playing') {
    pauseGame(state);
    show('pauseScreen');
  } else if (state.status === 'paused') {
    resumeGame(state);
    show(null);
  }
});
$('muteBtn').addEventListener('click', () => {
  const muted = audio.toggleMute();
  $('muteBtn').textContent = muted ? '✕' : '♪';
});
$('restartBtn').addEventListener('click', () => {
  if (state.status !== 'title') beginRun(true);
});

// ---------- Loop ----------
let last = performance.now();
let lastTickSecond = -1;
function frame(now) {
  const dtMs = Math.min(now - last, 50);
  last = now;
  if (!frozen && state.status === 'playing') {
    const events = tick(state, dtMs);
    handleTickEvents(events);
    const secs = Math.ceil(state.timeLeftMs / 1000);
    if (secs <= 10 && secs !== lastTickSecond && state.status === 'playing') {
      lastTickSecond = secs;
      audio.tick();
    }
  }
  renderer.draw(state, now, dtMs);
  syncHud();
  requestAnimationFrame(frame);
}

// ---------- Staged screenshot scenes ----------
if (shotName) {
  frozen = true;
  applyShot(state, shotName, urlSeed ?? 11, renderer);
  if (shotName === 'over') showOver();
  else if (shotName === 'title') show('titleScreen');
  else show(null);
}

syncHud();
show(shotName === 'over' ? 'overScreen' : shotName && shotName !== 'title' ? null : 'titleScreen');
requestAnimationFrame(frame);

// Debug / play-test hook (also used by the capture script).
window.__letterfall = {
  state,
  start: () => beginRun(),
  catchByLetter: (letter) => handleCatch(catchByLetter(state, letter)),
  catchTileAt: (x, y) => {
    const tile = tileAt(x, y);
    return tile ? handleCatch(catchTile(state, tile.id)) : null;
  },
  nextLetter: () => nextLetter(state),
  shot: shotName,
};
