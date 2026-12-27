import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop } from '../core/canvas.js';
import { makeRng } from '../core/rng.js';
import { fitField, daySeed } from './kit.js';
import { keyHint } from '../core/keys.js';

const LW = 400, LH = 640, WATER = LH - 60;

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', vent = mode === 'vent';
    const R = mode === 'jour' ? makeRng(daySeed('libellule')) : ctx.rng;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, LW, LH);
    const hint = keyHint(h('span', 'Espace pour battre des ailes')); hint.classList.add('floating'); ctx.stage.append(hint);
    const me = { x: 110, y: LH / 2, vy: 0 };
    let reeds = [], bugs = [], parts = [], started = false, over = false, passed = 0, lights = 0, t = 0, speed = 150, nextX = LW + 60, wind = 0, windT = 0, wing = 0;
    const flap = () => { if (over) return; started = true; me.vy = -290; wing = 1; tone(880, 0.04, { type: 'sine', vol: 0.06, slide: 200 }); };
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); flap(); });
    ctx.on(window, 'keydown', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (!e.repeat) flap(); } });
    const paint = () => ctx.hud({ score: `🌾 ${passed}`, lu: `✨ ${lights}` });
    const addReed = () => {
      const gap = Math.max(125, 185 - passed * 1.6), cy = R.float(120 + gap / 2, WATER - 40 - gap / 2);
      reeds.push({ x: nextX, top: cy - gap / 2, bot: cy + gap / 2, w: 46, sway: R.float(0, 6), moving: passed > 15 && R.chance(0.3) ? R.float(25, 50) : 0, cy });
      if (R.chance(0.45)) bugs.push({ x: nextX + R.float(-10, 30), y: cy + R.float(-gap / 4, gap / 4), ph: R.float(0, 6) });
      nextX += Math.max(190, 235 - passed);
    };
    for (let i = 0; i < 3; i++) addReed();
    const step = (dt) => {
      t += dt; wing = Math.max(0, wing - dt * 5);
      if (!started) { me.y = LH / 2 + Math.sin(t * 3) * 10; return; }
      speed = Math.min(230, 150 + passed * 2);
      if (vent) { windT -= dt; if (windT <= 0) { wind = R.float(-260, 260); windT = R.float(1.5, 3); } }
      me.vy += (900 + (vent ? wind : 0)) * dt; me.vy = Math.min(me.vy, 520); me.y += me.vy * dt;
      const dx = speed * dt; nextX -= dx;
      for (const r of reeds) {
        r.x -= dx;
        if (r.moving) { const off = Math.sin(t * 1.6 + r.sway) * r.moving * dt; r.top += off; r.bot += off; }
        if (!r.done && r.x + r.w / 2 < me.x) { r.done = true; passed++; tone(660, 0.05, { type: 'triangle', vol: 0.1 }); paint(); }
        if (Math.abs(r.x - me.x) < r.w / 2 + 12 && (me.y - 10 < r.top || me.y + 10 > r.bot)) return crash();
      }
      for (const b of bugs) { b.x -= dx; if (!b.got && Math.hypot(b.x - me.x, b.y + Math.sin(t * 4 + b.ph) * 8 - me.y) < 22) { b.got = true; lights++; sfx.combo(lights % 6); ctx.pop('✨ +1', F.ox + b.x * F.s, F.oy + b.y * F.s, '#ffd23f', 20); paint(); } }
      reeds = reeds.filter((r) => r.x > -60); bugs = bugs.filter((b) => b.x > -30 && !b.got);
      while (nextX < LW + 300) addReed();
      if (me.y > WATER - 6 || me.y < 8) return crash();
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } parts = parts.filter((p) => p.life > 0);
    };
    const crash = () => {
      over = true; sfx.bad(); vibrate([50, 30, 50]); ctx.shake(6);
      const score = passed;
      ctx.timeout(() => ctx.end({
        score, display: `${score} roseau${score > 1 ? 'x' : ''}`, emoji: '🪰', board: mode === 'classic' ? null : mode,
        title: score >= 45 ? 'Reine du marais' : score >= 20 ? 'Joli vol' : 'Plouf !', label: `${lights} luciole${lights > 1 ? 's' : ''} gobée${lights > 1 ? 's' : ''}`,
        feats: [lights >= 10 && 'lucioles', score >= 50 && 'cinquante', vent && score >= 30 && 'vent'].filter(Boolean),
      }), 800);
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#0b2a3a'; g.fillRect(0, 0, view.w, view.h);
      g.save(); F.begin(g); g.beginPath(); g.rect(0, 0, LW, LH); g.clip(); // rien ne dépasse de la colonne de jeu sur grand écran
      const sky = g.createLinearGradient(0, 0, 0, LH); sky.addColorStop(0, '#16324f'); sky.addColorStop(0.7, '#2f7f6f'); sky.addColorStop(1, '#a6e3a1'); g.fillStyle = sky; g.fillRect(0, 0, LW, LH);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(320, 90, 30, 0, 7); g.fill();
      g.fillStyle = 'rgba(20,70,60,.6)'; for (let i = 0; i < 8; i++) { const x = ((i * 70 - t * 20) % 560 + 560) % 560 - 80; g.beginPath(); g.ellipse(x, WATER, 70, 40, 0, Math.PI, 0); g.fill(); }
      for (const r of reeds) {
        g.fillStyle = '#3f7a2a'; g.strokeStyle = '#2a5a1a'; g.lineWidth = 3;
        g.fillRect(r.x - r.w / 2, -10, r.w, r.top + 10); g.fillRect(r.x - r.w / 2, r.bot, r.w, LH - r.bot);
        g.fillStyle = '#8a5a2b'; g.fillRect(r.x - r.w / 2 - 4, r.top - 34, r.w + 8, 34); g.fillRect(r.x - r.w / 2 - 4, r.bot, r.w + 8, 34);
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(r.x - r.w / 2 + 6, -10, 6, r.top - 24); g.fillRect(r.x - r.w / 2 + 6, r.bot + 34, 6, LH);
      }
      for (const b of bugs) { const y = b.y + Math.sin(t * 4 + b.ph) * 8; const gl = g.createRadialGradient(b.x, y, 1, b.x, y, 16); gl.addColorStop(0, 'rgba(255,240,120,1)'); gl.addColorStop(1, 'rgba(255,240,120,0)'); g.fillStyle = gl; g.beginPath(); g.arc(b.x, y, 16, 0, 7); g.fill(); }
      g.fillStyle = '#1f6f8b'; g.fillRect(0, WATER, LW, LH - WATER); g.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 10; i++) g.fillRect(((i * 50 - t * speed * 0.6) % 500 + 500) % 500 - 50, WATER + 12 + (i % 3) * 14, 22, 2);
      if (vent && started) { g.fillStyle = 'rgba(255,255,255,.6)'; g.font = '800 15px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText(wind < -60 ? '🌬️ ↑ rafale' : wind > 60 ? '🌬️ ↓ rafale' : '', LW / 2, 26); }
      // libellule
      g.save(); g.translate(me.x, me.y); g.rotate(Math.max(-0.5, Math.min(0.8, me.vy / 600)));
      const flapA = Math.sin(t * 40) * (0.3 + wing * 0.5);
      g.fillStyle = 'rgba(200,240,255,.55)';
      for (const s of [-1, 1]) { g.save(); g.rotate(s * flapA); g.beginPath(); g.ellipse(-2, -10 * s, 16, 6, s * 0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(6, -9 * s, 13, 5, -s * 0.3, 0, 7); g.fill(); g.restore(); }
      g.fillStyle = '#00c2ff'; g.fillRect(-24, -3, 26, 6); g.fillStyle = '#3ddc97'; g.beginPath(); g.ellipse(6, 0, 9, 6, 0, 0, 7); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(12, -2, 2.5, 0, 7); g.fill();
      g.restore();
      if (!started) { g.fillStyle = '#fff'; g.font = '800 20px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText('Tape pour battre des ailes', LW / 2, LH * 0.3); }
      F.end(g); g.restore();
    };
    paint();
    const stop = loop((dt) => { if (!over) step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
