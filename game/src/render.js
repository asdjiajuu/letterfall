// LETTERFALL — canvas renderer: a dark neon arcade sky. The DOM owns the
// HUD and the overlays; the canvas draws the starfield, the falling tiles,
// catch bursts and the word-complete flash.
import { CONFIG as C } from './config.js';
import { TILE_COLORS } from './world.js';

const NEON = {
  bg0: '#050514',
  bg1: '#0b1030',
  grid: 'rgba(56, 189, 248, 0.10)',
  floor: '#22d3ee',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = C.WIDTH * dpr;
  canvas.height = C.HEIGHT * dpr;
  ctx.scale(dpr, dpr);

  // Deterministic starfield: fixed positions, twinkle by time.
  const stars = [];
  let s = 1234567;
  const rnd = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 90; i++) {
    stars.push({ x: rnd() * C.WIDTH, y: C.HUD_HEIGHT + rnd() * (C.HEIGHT - C.HUD_HEIGHT), r: 0.6 + rnd() * 1.8, p: rnd() * Math.PI * 2 });
  }

  const bursts = []; // {x, y, color, t, max}
  let flash = null; // {text, sub, t} word-complete banner
  let shake = 0;

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTile(tile, now) {
    const half = tile.size / 2;
    const x = tile.x + Math.sin(tile.wobble) * 6;
    const y = tile.y;
    const color = tile.kind === 'bomb' ? '#ef4444' : TILE_COLORS[tile.colorIdx];
    const pulse = tile.kind === 'target' ? 0.75 + 0.25 * Math.sin(now / 130) : 1;

    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 22 * pulse;
    ctx.fillStyle = tile.kind === 'bomb' ? '#2a0a12' : '#0d1230';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    roundRect(x - half, y - half, tile.size, tile.size, 14);
    ctx.fill();
    ctx.stroke();
    // Inner glow line.
    ctx.shadowBlur = 0;
    ctx.strokeStyle = color + '55';
    ctx.lineWidth = 1.5;
    roundRect(x - half + 6, y - half + 6, tile.size - 12, tile.size - 12, 9);
    ctx.stroke();
    // The letter itself, chunky and bright.
    ctx.fillStyle = tile.kind === 'bomb' ? '#fca5a5' : '#ffffff';
    ctx.font = `900 ${tile.kind === 'bomb' ? 40 : 46}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.letter, x, y + 2);
    ctx.restore();
  }

  return {
    burst(x, y, color, startT = 0) {
      bursts.push({ x, y, color, t: startT, max: 0.45 });
    },
    banner(text, sub, startT = 0) {
      flash = { text, sub, t: startT };
    },
    jolt() {
      shake = 10;
    },
    draw(state, now, dtMs) {
      ctx.save();
      if (shake > 0.5) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        shake *= 0.88;
      }
      // Background: deep navy gradient + faint grid + stars.
      const g = ctx.createLinearGradient(0, 0, 0, C.HEIGHT);
      g.addColorStop(0, NEON.bg1);
      g.addColorStop(1, NEON.bg0);
      ctx.fillStyle = g;
      ctx.fillRect(-20, -20, C.WIDTH + 40, C.HEIGHT + 40);
      ctx.strokeStyle = NEON.grid;
      ctx.lineWidth = 1;
      for (let x = 0; x <= C.WIDTH; x += 72) {
        ctx.beginPath();
        ctx.moveTo(x, C.HUD_HEIGHT);
        ctx.lineTo(x, C.HEIGHT);
        ctx.stroke();
      }
      for (let y = C.HUD_HEIGHT; y <= C.HEIGHT; y += 72) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(C.WIDTH, y);
        ctx.stroke();
      }
      for (const st of stars) {
        const a = 0.25 + 0.55 * Math.abs(Math.sin(now / 900 + st.p));
        ctx.fillStyle = `rgba(165, 243, 252, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Danger line at the bottom.
      const danger = state.status === 'playing' && state.timeLeftMs < 10000;
      ctx.save();
      ctx.strokeStyle = danger ? '#f43f5e' : NEON.floor;
      ctx.globalAlpha = danger ? 0.55 + 0.45 * Math.sin(now / 160) : 0.5;
      ctx.lineWidth = 3;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(0, C.HEIGHT - 4);
      ctx.lineTo(C.WIDTH, C.HEIGHT - 4);
      ctx.stroke();
      ctx.restore();

      for (const tile of state.tiles) drawTile(tile, now);

      // Catch bursts: expanding neon rings + sparks.
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i];
        b.t += dtMs / 1000;
        const k = b.t / b.max;
        if (k >= 1) {
          bursts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = 1 - k;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 4 * (1 - k) + 1;
        ctx.shadowColor = b.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 12 + k * 64, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = b.color;
        for (let s2 = 0; s2 < 8; s2++) {
          const a = (s2 / 8) * Math.PI * 2 + b.t * 3;
          ctx.beginPath();
          ctx.arc(b.x + Math.cos(a) * (20 + k * 55), b.y + Math.sin(a) * (20 + k * 55), 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Word-complete banner, centre screen.
      if (flash) {
        flash.t += dtMs / 1000;
        const k = flash.t;
        const alpha = k < 0.25 ? k / 0.25 : k > 1.4 ? Math.max(0, 1 - (k - 1.4) / 0.4) : 1;
        if (alpha <= 0) {
          flash = null;
        } else {
          ctx.save();
          ctx.globalAlpha = alpha;
          const scale = 1 + 0.25 * Math.max(0, 1 - k / 0.25);
          ctx.translate(C.WIDTH / 2, 560);
          ctx.scale(scale, scale);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = '#facc15';
          ctx.shadowBlur = 30;
          ctx.fillStyle = '#fef08a';
          ctx.font = '900 54px "Arial Black", Arial, sans-serif';
          ctx.fillText(flash.text, 0, 0);
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#ffffff';
          ctx.font = '700 26px Arial, sans-serif';
          ctx.fillText(flash.sub, 0, 52);
          ctx.restore();
        }
      }
      ctx.restore();
    },
  };
}
