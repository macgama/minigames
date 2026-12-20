import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop, clamp, roundRect } from '../core/canvas.js';
import { makeRng } from '../core/rng.js';
import { fitField, daySeed } from './kit.js';
import { keyHint, GAME_KEYS } from '../core/keys.js';

const LW = 400, LH = 640, RIM = 34, FLY = 0.85;

export default {
  start(ctx) {
    const mode = ctx.mode || 'solo', duo = mode === 'duo';
    const R = mode === 'jour' ? makeRng(daySeed('basket')) : ctx.rng;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, LW, LH);
    const hint = keyHint(h('span', '← → viser · Espace maintenu : force · relâcher : tirer')); hint.classList.add('floating'); ctx.stage.append(hint);
    const turnLen = duo ? 30 : 60;
    const pl = (duo ? ['🔵 J1', '🔴 J2'] : ['Toi']).map((name) => ({ name, pts: 0, baskets: 0, swish: 0, fireRun: 0, bestFire: 0 }));
    let who = 0, time = turnLen, ball = null, hoop = { x: 0, dist: 1, ph: 0 }, streak = 0, fire = false, start = null, aimX = 0, charge = 0, charging = false, phase = 'ready', t = 0, msg = '', msgT = 0, net = 0;
    const P = () => pl[who];
    const paint = () => ctx.hud({ who: duo ? P().name : null, pts: `${P().pts} pts`, t: `⏱️ ${Math.ceil(time)} s` });
    // projection : z de 0 (joueur) à 1 (panier)
    const S = (z) => 1 - z * 0.55, SX = (x, z) => LW / 2 + x * S(z), SY = (y, z) => 560 - z * 300 - y * S(z);
    const hoopY = 190, ideal = () => hoop.dist;
    const shoot = (dx, p) => {
      if (phase !== 'ready' || ball) return;
      const lat = clamp(dx, -1.4, 1.4) * 160;
      ball = { z: 0, x: 0, x1: lat, p, tt: 0, res: null }; phase = 'fly'; sfx.whoosh(); vibrate(8);
    };
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); if (phase !== 'ready') return; const p = F.local(e); start = { ...p, time: performance.now() }; });
    ctx.on(window, 'pointerup', (e) => {
      if (!start) return; const p = F.local(e), dy = start.y - p.y, dx = p.x - start.x, dt = performance.now() - start.time; start = null;
      if (dy < 40) return;
      shoot(dx / Math.max(80, dy), clamp(dy / 260, 0.3, 1.8) * (dt > 700 ? 0.9 : 1));
    });
    ctx.on(window, 'keydown', (e) => { if (GAME_KEYS.includes(e.code)) e.preventDefault(); if (e.code === 'Space' && !e.repeat && phase === 'ready') { charging = true; charge = 0; } });
    ctx.on(window, 'keyup', (e) => { if (e.code === 'Space' && charging) { charging = false; shoot(aimX, 0.3 + charge * 1.4); } });
    const keys = new Set(); ctx.on(window, 'keydown', (e) => keys.add(e.code)); ctx.on(window, 'keyup', (e) => keys.delete(e.code));
    const resolve = () => {
      const b = ball, ex = b.x1 - hoop.x, dh = (b.p - ideal()) * 260; // dh > 0 : trop fort
      let pts = 0, kind = 'miss';
      if (Math.abs(ex) < RIM * 0.55 && Math.abs(dh) < 22) { pts = 3; kind = 'swish'; }
      else if (Math.abs(ex) < RIM * 0.95 && dh > -38 && dh < 70) { pts = 2; kind = dh > 22 ? 'board' : 'rim'; }
      b.res = kind;
      const p = P();
      if (pts) {
        streak++; if (streak >= 3 && !fire) { fire = true; sfx.combo(5); msg = '🔥 En feu !'; msgT = 1.2; }
        if (fire) { pts *= 2; p.fireRun++; p.bestFire = Math.max(p.bestFire, p.fireRun); }
        p.pts += pts; p.baskets++; if (kind === 'swish') p.swish++; net = 1;
        tone(kind === 'swish' ? 1046 : 784, 0.12, { type: 'triangle', vol: 0.16 }); vibrate(kind === 'swish' ? [10, 20, 10] : 12);
        ctx.pop(`+${pts}${kind === 'swish' ? ' · que du filet !' : ''}`, F.ox + SX(hoop.x, 1) * F.s, F.oy + (hoopY - 40) * F.s, '#ffd23f', 24);
      } else { streak = 0; if (fire) { fire = false; p.fireRun = 0; } tone(160, 0.12, { type: 'square', vol: 0.08 }); }
      paint();
    };
    const step = (dt) => {
      t += dt; msgT -= dt; net = Math.max(0, net - dt * 2);
      if (phase === 'ready' || phase === 'fly') { time -= dt; if (time <= 0) { time = 0; return endTurn(); } }
      if (keys.has('ArrowLeft') || keys.has('KeyA')) aimX = clamp(aimX - dt * 1.5, -1.3, 1.3);
      if (keys.has('ArrowRight') || keys.has('KeyD')) aimX = clamp(aimX + dt * 1.5, -1.3, 1.3);
      if (charging) charge = Math.min(1, charge + dt / 1.1);
      const lvl = P().baskets;
      if (lvl >= 5) { hoop.ph += dt * (0.8 + Math.min(1.2, (lvl - 5) * 0.08)); hoop.x = Math.sin(hoop.ph) * Math.min(120, 40 + (lvl - 5) * 8); }
      if (ball) {
        ball.tt += dt / FLY; const k = Math.min(1, ball.tt);
        ball.z = k; ball.x = ball.x1 * k;
        const peak = 260 + (ball.p - 1) * 160;
        ball.y = 4 * peak * k * (1 - k) + k * ((SY(0, 1) - hoopY) / S(1)) + k * k * (ball.p - ideal()) * 140;
        if (k >= 1 && !ball.res) resolve();
        if (ball.tt > 1.5) { ball = null; phase = 'ready'; }
      }
    };
    const endTurn = () => {
      if (phase === 'over') return; ball = null;
      if (duo && who === 0) { phase = 'switch'; msg = 'À J2 !'; msgT = 1.5; ctx.timeout(() => { who = 1; time = turnLen; streak = 0; fire = false; hoop = { x: 0, dist: 1, ph: 0 }; phase = 'ready'; paint(); }, 1600); return; }
      phase = 'over';
      if (duo) { const [a, b] = pl; return ctx.end({ multi: true, win: true, emoji: '🏀', display: `${a.pts} – ${b.pts}`, title: a.pts === b.pts ? 'Égalité !' : `${a.pts > b.pts ? a.name : b.name} gagne !`, label: `${a.baskets} contre ${b.baskets} paniers` }); }
      const p = pl[0];
      ctx.end({ score: p.pts, display: `${p.pts} pts`, emoji: '🏀', board: mode === 'jour' ? 'jour' : null, title: p.pts >= 60 ? 'Main chaude !' : p.pts >= 30 ? 'Beau tir' : 'Échauffement terminé', label: `${p.baskets} paniers dont ${p.swish} sans toucher l’arceau`,
        feats: [p.swish >= 5 && 'ficelle', p.bestFire >= 5 && 'feu', p.baskets >= 20 && 'vingt'].filter(Boolean) });
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#1a0f3a'; g.fillRect(0, 0, view.w, view.h);
      F.begin(g);
      const bg = g.createLinearGradient(0, 0, 0, LH); bg.addColorStop(0, '#2a1a5a'); bg.addColorStop(1, '#0f0a25'); g.fillStyle = bg; g.fillRect(0, 0, LW, LH);
      g.fillStyle = '#c8762c'; g.beginPath(); g.moveTo(-40, LH); g.lineTo(LW + 40, LH); g.lineTo(LW * 0.78, 250); g.lineTo(LW * 0.22, 250); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.ellipse(LW / 2, 330, 90, 26, 0, 0, Math.PI); g.stroke();
      // panneau + arceau
      const hx = SX(hoop.x, 1);
      g.fillStyle = '#ddd'; g.fillRect(hx - 3, hoopY - 10, 6, 250 - hoopY + 10);
      g.fillStyle = 'rgba(255,255,255,.9)'; roundRect(g, hx - 70, hoopY - 92, 140, 84, 6); g.fill(); g.strokeStyle = '#ff3d5a'; g.lineWidth = 3; g.strokeRect(hx - 24, hoopY - 46, 48, 34);
      const drawRim = (front) => { g.strokeStyle = '#ff5c1a'; g.lineWidth = 4; g.beginPath(); g.ellipse(hx, hoopY, RIM * S(1) * 1.35, 7, 0, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI); g.stroke(); };
      drawRim(false);
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(hx + i * 5, hoopY + 2); g.lineTo(hx + i * 3.4 + Math.sin(t * 30) * net * 3, hoopY + 34 + net * 6); g.stroke(); }
      // ballon
      const drawBall = () => {
        if (!ball && phase !== 'ready') return;
        const z = ball ? ball.z : 0, x = ball ? ball.x : aimX * 60, y = ball ? ball.y : 0;
        let sy = SY(y, z), sx = SX(x, z);
        if (ball && ball.tt > 1) { const k = ball.tt - 1; if (ball.res === 'miss') { sy = hoopY + k * 500; sx = SX(ball.x1 + (ball.x1 - hoop.x > 0 ? 1 : -1) * k * 200, 1); } else { sy = hoopY + k * 600; sx = SX(hoop.x, 1); } }
        const r = 22 * S(Math.min(1, z));
        g.fillStyle = fire ? '#ff3d00' : '#ff8a2f'; if (fire) { g.shadowColor = '#ffd23f'; g.shadowBlur = 20; }
        g.beginPath(); g.arc(sx, sy - r, r, 0, 7); g.fill(); g.shadowBlur = 0;
        g.strokeStyle = '#3a1a05'; g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy - r, r, 0, 7); g.moveTo(sx - r, sy - r); g.lineTo(sx + r, sy - r); g.moveTo(sx, sy - 2 * r); g.lineTo(sx, sy); g.stroke();
      };
      const front = ball && ball.tt > 0.95;
      if (front) { drawBall(); drawRim(true); } else { drawRim(true); drawBall(); }
      if (phase === 'ready' && !ball && !charging) { g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '800 16px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText('Glisse vers le haut pour lancer', LW / 2, LH - 20); }
      if (charging) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(LW / 2 - 80, LH - 30, 160, 10); g.fillStyle = '#ffd23f'; g.fillRect(LW / 2 - 80, LH - 30, 160 * charge, 10); g.fillStyle = '#3ddc97'; const ix = LW / 2 - 80 + 160 * ((ideal() - 0.3) / 1.4); g.fillRect(ix - 2, LH - 34, 4, 18); }
      if (fire) { g.fillStyle = '#ffd23f'; g.font = '800 15px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText('🔥 ×2', LW / 2, 30); }
      if (msgT > 0) { g.fillStyle = '#fff'; g.font = '900 34px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText(msg, LW / 2, LH / 2); }
      F.end(g);
    };
    paint();
    const stop = loop((dt) => { if (phase !== 'over') step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
