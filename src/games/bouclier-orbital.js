import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop } from '../core/canvas.js';
import { makeRng } from '../core/rng.js';
import { fitField, daySeed } from './kit.js';
import { heldKeys, keyHint, keysName, GAME_KEYS } from '../core/keys.js';

const L = 520, C = L / 2, PR = 52, SR = 92, MAXHP = 5;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

export default {
  start(ctx) {
    const mode = ctx.mode || 'solo', duo = mode === 'duo';
    const R = mode === 'jour' ? makeRng(daySeed('bouclier')) : ctx.rng;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, L, L);
    const keys = heldKeys(ctx, { prevent: [...GAME_KEYS, 'KeyA', 'KeyD'] });
    const hint = duo ? keyHint(h('span', `🔵 J1 : ${keysName(['KeyA', 'KeyD'])}`), h('span', '🔴 J2 : ← →')) : keyHint(h('span', '← → pour tourner le bouclier'));
    hint.classList.add('floating'); ctx.stage.append(hint);
    const shields = duo ? [{ a: Math.PI, w: 0.95, col: '#4cc9f0', keys: ['KeyA', 'KeyD'] }, { a: 0, w: 0.95, col: '#ff5c7a', keys: ['ArrowLeft', 'ArrowRight'] }] : [{ a: -Math.PI / 2, w: 1.15, col: '#4cc9f0', keys: ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'] }];
    let mets = [], parts = [], stars = Array.from({ length: 90 }, () => ({ x: R.float(0, L), y: R.float(0, L), s: R.float(0.5, 2) }));
    let hp = MAXHP, score = 0, streak = 0, bestStreak = 0, golds = 0, wave = 1, t = 0, spawnT = 1.2, over = false, hitAny = false, intact = false;
    const drag = new Map(); // pointeur → bouclier
    const angAt = (e) => { const p = F.local(e); return Math.atan2(p.y - C, p.x - C); };
    ctx.on(view.canvas, 'pointerdown', (e) => {
      e.preventDefault(); const a = angAt(e);
      let best = 0; shields.forEach((s, i) => { if (Math.abs(angDiff(a, s.a)) < Math.abs(angDiff(a, shields[best].a))) best = i; });
      drag.set(e.pointerId, best); shields[best].target = a;
    });
    ctx.on(view.canvas, 'pointermove', (e) => { if (drag.has(e.pointerId)) shields[drag.get(e.pointerId)].target = angAt(e); else if (!duo && e.pointerType === 'mouse') shields[0].target = angAt(e); });
    const up = (e) => drag.delete(e.pointerId); ctx.on(window, 'pointerup', up); ctx.on(window, 'pointercancel', up);
    const paint = () => ctx.hud({ score: `${score} pts`, vies: `🌍 ${Math.max(0, hp)}` });
    const spawn = () => {
      const a = R.float(-Math.PI, Math.PI), gold = R.chance(0.08 + wave * 0.01), sp = 70 + wave * 14 + R.float(0, 25);
      const curve = wave >= 3 && R.chance(0.3) ? R.pick([-1, 1]) * R.float(0.2, 0.5) : 0;
      mets.push({ a, r: L * 0.72, sp, gold, curve, rot: R.float(0, 6), big: wave >= 4 && R.chance(0.15) });
    };
    const burst = (x, y, col, n = 12) => { for (let i = 0; i < n; i++) { const a = R.float(0, 7), s = R.float(40, 200); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: R.float(0.3, 0.8), col }); } };
    const step = (dt) => {
      t += dt;
      if (t > wave * 15) { wave++; sfx.combo(wave); ctx.pop(`Vague ${wave}`, view.w / 2, view.h * 0.2, '#ffd23f', 30); if (wave >= 5 && !hitAny) intact = true; }
      spawnT -= dt; if (spawnT <= 0) { spawn(); if (wave >= 3 && R.chance(0.25)) spawn(); spawnT = Math.max(0.45, 1.6 - wave * 0.15) * R.float(0.7, 1.3); }
      for (const s of shields) {
        const d = (keys.has(s.keys[1]) || keys.has(s.keys[3]) ? 1 : 0) - (keys.has(s.keys[0]) || keys.has(s.keys[2]) ? 1 : 0);
        if (d) { s.a += d * 4.2 * dt; s.target = null; }
        else if (s.target != null) s.a += angDiff(s.target, s.a) * Math.min(1, dt * 16);
      }
      for (const m of mets) {
        if (m.out) { m.r += m.sp * 2.2 * dt; continue; }
        m.r -= m.sp * dt; m.a += m.curve * dt; m.rot += dt * 3;
        const rad = m.big ? 15 : 10;
        if (m.r - rad <= SR + 4 && m.r > SR - 6) {
          const s = shields.find((q) => Math.abs(angDiff(m.a, q.a)) < q.w / 2 + 0.06);
          if (s) {
            m.out = true; streak++; bestStreak = Math.max(bestStreak, streak);
            const gain = 10 * (1 + Math.floor(streak / 5)) * (m.gold ? 3 : 1) * (m.big ? 2 : 1); score += gain; if (m.gold) golds++;
            tone(500 + Math.min(streak, 20) * 30, 0.06, { type: 'triangle', vol: 0.12 }); vibrate(6);
            const x = C + Math.cos(m.a) * SR, y = C + Math.sin(m.a) * SR; burst(x, y, m.gold ? '#ffd23f' : s.col, 8);
            if (streak % 5 === 0) ctx.pop(`×${1 + Math.floor(streak / 5)}`, F.ox + x * F.s, F.oy + y * F.s, '#ffd23f', 24);
            paint();
          }
        }
        if (!m.out && m.r <= PR + 4) {
          m.dead = true; hp -= m.big ? 2 : 1; streak = 0; hitAny = true; sfx.boom(); vibrate([40, 30, 60]); ctx.shake(8);
          burst(C + Math.cos(m.a) * PR, C + Math.sin(m.a) * PR, '#ff7a2f', 20); paint();
          if (hp <= 0) return finish();
        }
      }
      mets = mets.filter((m) => !m.dead && m.r < L);
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } parts = parts.filter((p) => p.life > 0);
    };
    const finish = () => {
      over = true;
      ctx.timeout(() => ctx.end({
        score, display: `${score} pts`, emoji: '🪐', board: mode === 'solo' ? null : mode, multi: duo,
        title: wave >= 6 ? 'Gardien de la galaxie' : wave >= 4 ? 'Belle défense' : 'La planète est tombée',
        label: `Vague ${wave} · meilleure série : ${bestStreak}`,
        feats: [bestStreak >= 15 && 'chaine', golds >= 5 && 'dore', intact && 'intact'].filter(Boolean),
      }), 900);
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#050814'; g.fillRect(0, 0, view.w, view.h);
      F.begin(g);
      g.fillStyle = '#fff'; for (const s of stars) { g.globalAlpha = 0.3 + 0.3 * Math.sin(t * 2 + s.x); g.fillRect(s.x, s.y, s.s, s.s); } g.globalAlpha = 1;
      g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2; g.beginPath(); g.arc(C, C, SR, 0, 7); g.stroke();
      const pg = g.createRadialGradient(C - 15, C - 15, 5, C, C, PR); pg.addColorStop(0, '#7fd3ff'); pg.addColorStop(0.6, hp > 2 ? '#2d8f5a' : '#a0662a'); pg.addColorStop(1, '#0b3a6b');
      g.fillStyle = pg; g.beginPath(); g.arc(C, C, PR, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.15)'; g.beginPath(); g.ellipse(C + 10, C - 8, 18, 9, 0.4, 0, 7); g.fill();
      for (const s of shields) { g.shadowColor = s.col; g.shadowBlur = 18; g.strokeStyle = s.col; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.arc(C, C, SR, s.a - s.w / 2, s.a + s.w / 2); g.stroke(); } g.shadowBlur = 0;
      g.font = '22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const m of mets) {
        const x = C + Math.cos(m.a) * m.r, y = C + Math.sin(m.a) * m.r, rad = m.big ? 15 : 10;
        if (!m.out) { g.strokeStyle = m.gold ? 'rgba(255,210,63,.35)' : 'rgba(255,122,47,.3)'; g.lineWidth = rad; g.beginPath(); g.moveTo(x, y); g.lineTo(C + Math.cos(m.a) * (m.r + 30), C + Math.sin(m.a) * (m.r + 30)); g.stroke(); }
        g.save(); g.translate(x, y); g.rotate(m.rot); g.fillStyle = m.gold ? '#ffd23f' : '#8a6a55'; g.beginPath();
        for (let k = 0; k < 7; k++) { const aa = (k / 7) * 6.283, rr = rad * (0.8 + ((k * 37) % 5) / 12); g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } g.fill(); g.restore();
      }
      for (const p of parts) { g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.col; g.fillRect(p.x - 2, p.y - 2, 4, 4); } g.globalAlpha = 1;
      g.fillStyle = 'rgba(255,255,255,.75)'; g.font = '800 16px Outfit, sans-serif'; g.fillText(`Vague ${wave}${streak >= 5 ? `  ·  série ${streak}` : ''}`, C, 22);
      if (t < 3) { g.fillStyle = '#fff'; g.font = '700 15px Outfit, sans-serif'; g.fillText(duo ? 'Chacun son bouclier : glisse autour de la planète' : 'Glisse autour de la planète pour tourner le bouclier', C, L - 22); }
      F.end(g);
    };
    paint();
    const stop = loop((dt) => { if (!over) step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
