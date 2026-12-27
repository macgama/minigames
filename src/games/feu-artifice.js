import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { createCanvas, loop } from '../core/canvas.js';
import { daySeed } from './kit.js';
import { keyHint, keysName } from '../core/keys.js';

const DUR = 60, LANES = 6, G = 1;
const KEYS = ['KeyS', 'KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'];
const HUES = [0, 35, 55, 130, 200, 290];

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', final = mode === 'final';
    const R = mode === 'jour' ? makeRng(daySeed('feu')) : ctx.rng;
    const view = createCanvas(ctx.stage); ctx.onCleanup(view.destroy);
    const { g, canvas } = view; canvas.style.touchAction = 'none';
    ctx.stage.append(h('div', { style: { position: 'absolute', bottom: '4px', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none' } }, keyHint(h('span', `Touches ${keysName(KEYS, ' ')} (une par couloir)`))));
    let t = -1.5, score = 0, combo = 0, bestCombo = 0, perfects = 0, lost = 0, nextSpawn = 0.3, over = false;
    const rockets = [], parts = [], texts = [];
    const laneX = (l) => view.w * (l + 0.5) / LANES;
    const paint = () => ctx.hud({ s: `${score} pts`, c: combo > 1 ? `🔥 x${combo}` : null, t: `⏱️ ${Math.max(0, Math.ceil(DUR - t))} s` });
    // Une fusée : monte (vitesse v0), ralentit, atteint son sommet à tA, puis retombe.
    const spawn = () => {
      const lane = R.int(0, LANES - 1), top = view.h * (0.16 + R.float() * 0.3), base = view.h - 10;
      const tA = (final ? 0.95 : 1.15) + R.float() * 0.6, height = base - top;
      rockets.push({ lane, x: laneX(lane), base, height, tA, born: t, hue: HUES[lane] + R.int(-10, 10), done: false });
    };
    const yOf = (r) => { const s = (t - r.born) / r.tA; return r.base - r.height * (1 - (1 - s) * (1 - s)); }; // parabole : sommet à s = 1
    const burst = (r, q) => {
      const n = q === 2 ? 70 : q === 1 ? 36 : 12, sp = q === 2 ? 260 : q === 1 ? 170 : 90, y = yOf(r);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R.float() * 0.2, v = sp * (0.6 + R.float() * 0.5); parts.push({ x: r.x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.1 + R.float() * 0.6, hue: q === 0 ? 30 : r.hue + R.int(-15, 15), size: q === 2 ? 3 : 2.2 }); }
      if (q === 2) for (let i = 0; i < 26; i++) { const a = R.float() * Math.PI * 2, v = R.float() * 90; parts.push({ x: r.x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.6, hue: 50, size: 1.6, sparkle: true }); }
    };
    const fire = (r) => {
      if (r.done || over) return; r.done = true;
      const dt = Math.abs(t - r.born - r.tA), q = dt <= 0.12 ? 2 : dt <= 0.3 ? 1 : 0;
      if (q === 2) { combo++; perfects++; } else if (q === 1) combo++; else combo = 0;
      bestCombo = Math.max(bestCombo, combo);
      const pts = q === 2 ? Math.round(100 * Math.min(3, 1 + combo * 0.1)) : q === 1 ? Math.round(50 * Math.min(2, 1 + combo * 0.05)) : 10;
      score += pts; burst(r, q);
      texts.push({ x: r.x, y: yOf(r) - 20, txt: q === 2 ? `Parfait ! +${pts}` : q === 1 ? `Joli +${pts}` : `Pétard +${pts}`, life: 0.9, col: q === 2 ? '#ffd23f' : q === 1 ? '#fff' : '#9aa4c6' });
      q === 2 ? (sfx.boom(), vibrate(25)) : q === 1 ? tone(220, 0.25, { type: 'sawtooth', vol: 0.1, slide: -120 }) : tone(500, 0.05, { type: 'square', vol: 0.06 });
      if (q === 2 && combo >= 5 && combo % 5 === 0) sfx.combo(Math.min(8, combo / 5 + 2));
      paint();
    };
    // Toucher : la fusée la plus proche du doigt
    ctx.on(canvas, 'pointerdown', (e) => {
      e.preventDefault(); const p = view.pos(e); let best = null, bd = 1e9;
      for (const r of rockets) { if (r.done) continue; const d = Math.hypot(p.x - r.x, (p.y - yOf(r)) * 0.6); if (d < bd) { bd = d; best = r; } }
      if (best && bd < Math.max(70, view.w / LANES * 0.7)) fire(best);
    });
    ctx.on(window, 'keydown', (e) => {
      if (e.repeat) return; const lane = KEYS.indexOf(e.code); if (lane < 0) return; e.preventDefault();
      // la fusée de ce couloir la plus proche de son sommet
      let best = null, bd = 1e9; for (const r of rockets) if (!r.done && r.lane === lane) { const d = Math.abs(t - r.born - r.tA); if (d < bd) { bd = d; best = r; } }
      if (best) fire(best);
    });
    const step = (dt) => {
      if (over) return; t += dt; if (t < 0) return;
      if (t >= DUR) { if (!rockets.some((r) => !r.done)) return finish(); }
      else if ((nextSpawn -= dt) <= 0) { spawn(); if (final && R.chance(0.35)) spawn(); nextSpawn = Math.max(final ? 0.38 : 0.5, (final ? 0.85 : 1.15) - t * 0.008) * (0.7 + R.float() * 0.6); }
      for (const r of rockets) if (!r.done && t - r.born > r.tA * 2) { r.done = true; r.lost = true; lost++; combo = 0; tone(160, 0.2, { type: 'sine', vol: 0.06, slide: -60 }); paint(); }
      for (let i = rockets.length - 1; i >= 0; i--) if (rockets[i].done) rockets.splice(i, 1);
      for (const p of parts) { p.vx *= Math.exp(-1.6 * dt); p.vy = p.vy * Math.exp(-1.6 * dt) + 60 * G * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life <= 0) parts.splice(i, 1);
      for (const x of texts) { x.life -= dt; x.y -= 30 * dt; } for (let i = texts.length - 1; i >= 0; i--) if (texts[i].life <= 0) texts.splice(i, 1);
      if (Math.floor(t * 4) !== Math.floor((t - dt) * 4)) paint();
    };
    const finish = () => {
      if (over) return; over = true; sfx.win();
      ctx.timeout(() => ctx.end({ score, display: `${score} pts`, emoji: '🎆', board: mode === 'classic' ? null : mode,
        title: perfects >= 30 ? 'Artificier de génie !' : score >= 3000 ? 'Quel spectacle !' : 'Joli feu d’artifice', label: `${perfects} parfaites · combo max ${bestCombo} · ${lost} perdue${lost > 1 ? 's' : ''}`,
        feats: [bestCombo >= 20 && 'combo', perfects >= 30 && 'parfait', lost === 0 && 'zero'].filter(Boolean) }), 1200);
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      g.fillStyle = 'rgba(8,10,30,.35)'; g.fillRect(0, 0, view.w, view.h); // traînées
      g.fillStyle = '#0d1030'; g.fillRect(0, view.h - 10, view.w, 10);
      for (let l = 0; l < LANES; l++) { g.fillStyle = `hsla(${HUES[l]},90%,60%,.25)`; g.fillRect(laneX(l) - 10, view.h - 8, 20, 8); }
      for (const r of rockets) {
        const y = yOf(r), s = (t - r.born) / r.tA, near = Math.abs(s - 1) * r.tA <= 0.12;
        g.strokeStyle = `hsla(${r.hue},90%,70%,.5)`; g.lineWidth = 2; g.beginPath(); g.moveTo(r.x, y); g.lineTo(r.x + (Math.random() - 0.5) * 3, y + (s < 1 ? 26 : -10)); g.stroke();
        g.fillStyle = `hsl(${r.hue},95%,${near ? 85 : 62}%)`; g.beginPath(); g.arc(r.x, y, near ? 9 : 6, 0, 7); g.fill();
        if (near) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(r.x, y, 16, 0, 7); g.stroke(); }
        if (s > 1) { g.fillStyle = 'rgba(255,61,90,.8)'; g.font = '800 12px system-ui'; g.textAlign = 'center'; g.fillText('!', r.x, y - 16); }
      }
      g.globalCompositeOperation = 'lighter';
      for (const p of parts) { const a = Math.min(1, p.life); g.fillStyle = `hsla(${p.hue},100%,${p.sparkle ? 90 : 65}%,${a})`; g.beginPath(); g.arc(p.x, p.y, p.sparkle && Math.random() < 0.5 ? 0.5 : p.size, 0, 7); g.fill(); }
      g.globalCompositeOperation = 'source-over';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const x of texts) { g.globalAlpha = Math.min(1, x.life * 2); g.fillStyle = x.col; g.font = '900 18px system-ui'; g.fillText(x.txt, x.x, x.y); } g.globalAlpha = 1;
      if (t < 0) { g.fillStyle = '#fff'; g.font = '800 20px system-ui'; g.fillText('Fais éclater les fusées à leur sommet !', view.w / 2, view.h / 2, view.w - 20); }
    };
    paint(); const stop = loop((dt) => { step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
