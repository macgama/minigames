import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop, clamp } from '../core/canvas.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint, GAME_KEYS } from '../core/keys.js';

const D = 700; // profondeur visible

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', N = mode === 'cinq' ? 5 : 3;
    const R = mode === 'jour' ? makeRng(daySeed('tunnel')) : ctx.rng;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view;
    const hint = keyHint(h('span', '← → pour changer de voie')); hint.classList.add('floating'); ctx.stage.append(hint);
    let lastFree = (N - 1) / 2, lane = (N - 1) / 2, vis = lane, objs = [], speed = 170, dist = 0, coins = 0, score = 0, t = 0, over = false, nextRow = 200, turbo = 0, turbos = 0, turboChain = 0, bestChain = 0, near = 0, sx0 = null;
    const move = (d) => {
      if (over) return; const nl = clamp(lane + d, 0, N - 1); if (nl === lane) return;
      if (objs.some((o) => o.kind === 'wall' && o.lane === lane && o.d > 0 && o.d < 70)) { near++; ctx.pop('Ouf !', view.w / 2, view.h * 0.7, '#ffd23f', 20); }
      lane = nl; tone(700, 0.04, { type: 'triangle', vol: 0.08 }); vibrate(5);
    };
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); sx0 = view.pos(e).x; });
    ctx.on(view.canvas, 'pointerup', (e) => { if (sx0 == null) return; const x = view.pos(e).x, dx = x - sx0; sx0 = null; if (Math.abs(dx) > 25) move(Math.sign(dx)); else move(x < view.w / 2 ? -1 : 1); });
    ctx.on(window, 'keydown', (e) => { if (GAME_KEYS.includes(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1); if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1); });
    const spawnRow = () => {
      const free = lastFree = clamp(lastFree + R.int(-1, 1), 0, N - 1), walls = [];
      for (let l = 0; l < N; l++) if (l !== free && R.chance(0.35 + Math.min(0.4, dist / 40000))) walls.push(l);
      if (walls.length === N - 1 && R.chance(0.3)) walls.pop();
      for (const l of walls) objs.push({ kind: 'wall', lane: l, d: D });
      if (R.chance(0.06) && turbo <= 0) objs.push({ kind: 'bolt', lane: free, d: D });
      else if (R.chance(0.7)) for (let k = 0; k < 4; k++) objs.push({ kind: 'coin', lane: free, d: D + k * 35 });
    };
    const paint = () => ctx.hud({ score: `${score} pts`, coins: `🪙 ${coins}` });
    const step = (dt) => {
      t += dt; speed = Math.min(520, speed + dt * 5.5);
      const v = speed * (turbo > 0 ? 1.6 : 1);
      if (turbo > 0) { turbo -= dt; if (turbo <= 0) { turboChain = 0; } }
      dist += v * dt; score = Math.floor(dist / 20) + coins * 10;
      vis += (lane - vis) * Math.min(1, dt * 16);
      nextRow -= v * dt; if (nextRow <= 0) { spawnRow(); nextRow = Math.max(150, 330 - dist / 120) * R.float(0.85, 1.25); }
      for (const o of objs) {
        o.d -= v * dt;
        if (o.hit || o.d > 14 || o.d < -20 || Math.abs(o.lane - vis) > 0.45) continue;
        if (o.kind === 'coin') { o.hit = true; coins++; tone(1200 + (coins % 5) * 80, 0.05, { type: 'triangle', vol: 0.08 }); }
        else if (o.kind === 'bolt') { o.hit = true; turbo = 4; turbos++; turboChain++; bestChain = Math.max(bestChain, turboChain); sfx.combo(4); vibrate(20); ctx.flash('rgba(255,210,63,.3)'); }
        else if (turbo > 0) { o.hit = true; o.smash = 1; dist += 300; sfx.pop(); ctx.shake(4); }
        else return crash();
      }
      objs = objs.filter((o) => o.d > -40 && !(o.hit && o.kind !== 'wall'));
      paint();
    };
    const crash = () => {
      over = true; sfx.boom(); vibrate([60, 40, 80]); ctx.shake(12); ctx.flash('rgba(255,61,90,.4)');
      ctx.timeout(() => ctx.end({
        score, display: `${score} pts`, emoji: '🏎️', board: mode === 'classic' ? null : mode,
        title: score >= 1200 ? 'Pilote de légende' : score >= 500 ? 'Belle course' : 'Sortie de route',
        label: `${Math.round(dist / 10)} m · ${coins} pièces`,
        feats: [near >= 10 && 'frole', coins >= 50 && 'pieces', bestChain >= 3 && 'turbo'].filter(Boolean),
      }), 900);
    };
    const draw = () => {
      const W = view.w, H = view.h, hz = H * 0.3, cx = W / 2, roadW = Math.min(W * 0.95, H * 0.75);
      const proj = (d) => 1 / (1 + Math.max(-30, d) / 90);
      const X = (l, d) => cx + ((l - (N - 1) / 2) / N) * roadW * proj(d), Y = (d) => hz + (H * 0.92 - hz) * proj(d);
      const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, turbo > 0 ? '#3a1060' : '#12082e'); sky.addColorStop(1, '#ff3d77'); g.fillStyle = sky; g.fillRect(0, 0, W, hz);
      g.fillStyle = '#ffb547'; g.beginPath(); g.arc(cx, hz, H * 0.12, Math.PI, 0); g.fill();
      g.fillStyle = '#0a0618'; g.fillRect(0, hz, W, H - hz);
      // route
      g.fillStyle = '#1a1036'; g.beginPath(); g.moveTo(cx - roadW * 0.5 * proj(D), Y(D)); g.lineTo(cx + roadW * 0.5 * proj(D), Y(D)); g.lineTo(cx + roadW * 0.5 * proj(-30), Y(-30)); g.lineTo(cx - roadW * 0.5 * proj(-30), Y(-30)); g.fill();
      const off = (dist % 80);
      g.strokeStyle = turbo > 0 ? '#ffd23f' : '#ff3df0'; g.lineWidth = 2;
      for (let k = 0; k <= N; k++) { const l = k - 0.5; g.beginPath(); g.moveTo(X(l, D), Y(D)); g.lineTo(X(l, -30), Y(-30)); g.stroke(); }
      g.strokeStyle = 'rgba(0,229,255,.35)'; for (let d = -off; d < D; d += 80) { g.lineWidth = 2 * proj(d); g.beginPath(); g.moveTo(X(-0.5, d), Y(d)); g.lineTo(X(N - 0.5, d), Y(d)); g.stroke(); }
      const sorted = [...objs].sort((a, b) => b.d - a.d);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const o of sorted) {
        if (o.d > D || o.d < -30) continue; const s = proj(o.d), x = X(o.lane, o.d), y = Y(o.d), w = (roadW / N) * s * 0.85;
        if (o.kind === 'wall') { if (o.smash) continue; g.fillStyle = '#ff3d5a'; g.fillRect(x - w / 2, y - w * 0.45, w, w * 0.45); g.fillStyle = '#ffd23f'; for (let k = 0; k < 4; k++) g.fillRect(x - w / 2 + (k * w) / 4, y - w * 0.3, w / 8, w * 0.12); }
        else { g.font = `${Math.max(8, w * 0.45)}px sans-serif`; g.fillText(o.kind === 'coin' ? '🪙' : '⚡', x, y - w * 0.2); }
      }
      // voiture
      const carX = X(vis, 0), carY = Y(0) - 6, cw = (roadW / N) * 0.6;
      g.save(); g.translate(carX, carY); g.rotate((lane - vis) * 0.3);
      if (turbo > 0) { g.fillStyle = 'rgba(255,210,63,.5)'; g.beginPath(); g.moveTo(-cw * 0.3, 0); g.lineTo(0, cw * (0.5 + Math.random() * 0.4)); g.lineTo(cw * 0.3, 0); g.fill(); }
      g.fillStyle = '#00e5ff'; g.shadowColor = '#00e5ff'; g.shadowBlur = 14; g.beginPath(); g.moveTo(-cw / 2, 0); g.lineTo(-cw * 0.35, -cw * 0.45); g.lineTo(cw * 0.35, -cw * 0.45); g.lineTo(cw / 2, 0); g.fill(); g.shadowBlur = 0;
      g.fillStyle = '#12082e'; g.fillRect(-cw * 0.25, -cw * 0.4, cw * 0.5, cw * 0.15); g.fillStyle = '#ff3d5a'; g.fillRect(-cw / 2, -cw * 0.1, cw * 0.15, cw * 0.08); g.fillRect(cw * 0.35, -cw * 0.1, cw * 0.15, cw * 0.08);
      g.restore();
      g.fillStyle = '#fff'; g.font = '800 15px Outfit, sans-serif';
      g.fillText(`${Math.round(speed * (turbo > 0 ? 1.6 : 1) / 2)} km/h${turbo > 0 ? '  ⚡ TURBO' : ''}`, cx, 20);
      if (t < 2.5) g.fillText('Touche à gauche ou à droite (ou glisse) pour changer de voie', cx, H * 0.2, W - 20);
    };
    paint();
    const stop = loop((dt) => { if (!over) step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
