import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop, clamp } from '../core/canvas.js';
import { makeRng } from '../core/rng.js';
import { fitField, daySeed } from './kit.js';
import { keyHint, GAME_KEYS } from '../core/keys.js';
import { tiltButton } from '../core/tilt.js';

const LW = 400, LH = 700, SKY = 180; // le skieur est à SKY px du haut

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', special = mode === 'special';
    const R = mode === 'jour' ? makeRng(daySeed('slalom')) : ctx.rng;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, LW, LH);
    const hint = keyHint(h('span', '← → pour tourner')); hint.classList.add('floating'); ctx.stage.append(hint);
    const N = special ? 35 : 25, GAP = special ? 185 : 220, AMP = special ? 85 : 120;
    const gates = [], trees = [];
    let gx = LW / 2;
    for (let i = 0; i < N; i++) { const side = i % 2 === 0 ? 'red' : 'blue'; gx = clamp(LW / 2 + (side === 'red' ? -1 : 1) * R.float(AMP * 0.4, AMP), 110, LW - 110); gates.push({ y: 400 + i * GAP, x: gx, side, done: null }); }
    const FIN = 400 + N * GAP + 120;
    for (let y = 200; y < FIN + 400; y += 60) { trees.push({ x: R.float(8, 40), y: y + R.float(-20, 20) }); trees.push({ x: LW - R.float(8, 40), y: y + R.float(-20, 20) }); }
    for (let i = 0; i < N; i++) if (R.chance(special ? 0.45 : 0.3)) { const gt = gates[i]; const tx = gt.side === 'red' ? gt.x + R.float(50, 90) : gt.x - R.float(50, 90); if (tx > 50 && tx < LW - 50) trees.push({ x: tx, y: gt.y + GAP * R.float(0.35, 0.6), mid: true }); }
    const me = { x: LW / 2, y: 0, head: 0, speed: 60 };
    let t = 0, pen = 0, missed = 0, treeHits = 0, started = false, over = false, target = null, stunT = 0, tilt = 0, trail = [], parts = [];
    const steer = (e) => { target = F.local(e).x; started = true; };
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); steer(e); });
    ctx.on(view.canvas, 'pointermove', (e) => { if (e.buttons || e.pointerType !== 'mouse') steer(e); });
    ctx.on(window, 'pointerup', () => { target = null; }); ctx.on(window, 'pointercancel', () => { target = null; });
    const keys = new Set();
    ctx.on(window, 'keydown', (e) => { if (GAME_KEYS.includes(e.code)) e.preventDefault(); keys.add(e.code); started = true; });
    ctx.on(window, 'keyup', (e) => keys.delete(e.code));
    ctx.stage.append(h('div', { style: { position: 'absolute', left: 0, right: 0, bottom: '14px', display: 'flex', justifyContent: 'center', zIndex: 3, pointerEvents: 'none' } }, tiltButton(ctx, (v) => { tilt = v; started = true; }, { range: 28 })));
    const paint = () => { const ok = gates.filter((q) => q.done).length; ctx.live(ok, `🚩 ${ok}/${N}`); ctx.hud({ t: `⏱️ ${((t + pen) ).toFixed(1).replace('.', ',')} s`, p: `🚩 ${gates.filter((q) => q.done).length}/${N}` }); };
    const step = (dt) => {
      if (!started) return;
      t += dt; stunT -= dt;
      let want = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) want = -1; else if (keys.has('ArrowRight') || keys.has('KeyD')) want = 1;
      else if (target != null) want = clamp((target - me.x) / 60, -1, 1);
      else want = tilt; // sans doigt, touche ni inclinaison choisie, le skieur file tout droit
      me.head += (want * 1.15 - me.head) * Math.min(1, dt * 7);
      const turnLoss = Math.abs(me.head) * 120;
      me.speed = stunT > 0 ? 40 : clamp(me.speed + (170 - turnLoss) * dt, 80, 330);
      me.x += Math.sin(me.head) * me.speed * dt; me.y += Math.cos(me.head) * me.speed * dt;
      if (me.x < 14 || me.x > LW - 14) { me.x = clamp(me.x, 14, LW - 14); me.speed *= 0.95; }
      for (const gt of gates) if (gt.done == null && me.y >= gt.y) {
        const ok = gt.side === 'red' ? me.x < gt.x : me.x > gt.x; gt.done = ok;
        if (ok) { tone(880, 0.05, { type: 'triangle', vol: 0.1 }); } else { missed++; pen += 3; sfx.bad(); vibrate(30); ctx.pop('Porte ratée +3 s', view.w / 2, view.h * 0.35, '#ff3d5a', 22); }
      }
      for (const tr of trees) if (!tr.hit && Math.abs(tr.y - me.y) < 12 && Math.abs(tr.x - me.x) < 14) { tr.hit = true; treeHits++; stunT = 0.6; me.speed = 40; pen += 1; sfx.boom(); vibrate([40, 30]); ctx.shake(6); for (let k = 0; k < 14; k++) parts.push({ x: tr.x, y: tr.y, vx: R.float(-80, 80), vy: R.float(-80, 40), life: 0.7 }); }
      trail.push([me.x, me.y]); if (trail.length > 80) trail.shift();
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } parts = parts.filter((p) => p.life > 0);
      paint();
      if (me.y >= FIN) finish();
    };
    const finish = () => {
      over = true; const total = Math.round((t + pen) * 10); sfx.win();
      ctx.timeout(() => ctx.end({
        score: total, display: `${(total / 10).toFixed(1).replace('.', ',')} s`, lowerIsBetter: true, emoji: '⛷️', board: mode === 'classic' ? null : mode,
        title: missed === 0 ? 'Descente parfaite !' : missed <= 2 ? 'Belle descente' : 'Il manque des portes…',
        label: `Temps ${t.toFixed(1).replace('.', ',')} s + ${pen} s de pénalité · ${missed} porte${missed > 1 ? 's' : ''} ratée${missed > 1 ? 's' : ''}`,
        feats: [missed === 0 && 'parfait', treeHits >= 5 && 'sapins', special && missed === 0 && 'special'].filter(Boolean),
      }), 700);
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#f4f8ff'; g.fillRect(0, 0, view.w, view.h);
      F.begin(g);
      const cam = me.y - SKY, Y = (y) => y - cam;
      g.fillStyle = '#f7fbff'; g.fillRect(0, 0, LW, LH);
      g.strokeStyle = 'rgba(120,160,210,.25)'; g.lineWidth = 2; for (let k = 0; k < 14; k++) { const y = ((k * 70 - cam) % 980 + 980) % 980 - 140; g.beginPath(); g.moveTo(40 + (k * 53) % 300, y); g.lineTo(80 + (k * 53) % 300, y + 30); g.stroke(); }
      g.strokeStyle = 'rgba(80,120,200,.35)'; g.lineWidth = 3; g.beginPath(); trail.forEach(([x, y], i) => (i ? g.lineTo(x, Y(y)) : g.moveTo(x, Y(y)))); g.stroke();
      // départ et arrivée
      const fy = Y(FIN); if (fy > -20 && fy < LH + 20) { g.fillStyle = '#ff3d5a'; g.fillRect(0, fy - 4, LW, 8); g.fillStyle = '#1b1450'; g.font = '900 20px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText('🏁 ARRIVÉE', LW / 2, fy - 14); }
      g.font = '26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const gt of gates) {
        const y = Y(gt.y); if (y < -40 || y > LH + 40) continue;
        const col = gt.side === 'red' ? '#ff3d5a' : '#3a8bff', dir = gt.side === 'red' ? -1 : 1; // dir : côté où passer
        if (gt.done == null) { g.fillStyle = gt.side === 'red' ? 'rgba(255,61,90,.13)' : 'rgba(58,139,255,.13)'; g.fillRect(dir < 0 ? gt.x - 75 : gt.x, y - 30, 75, 36); g.fillStyle = col; g.font = '800 15px Outfit, sans-serif'; g.fillText('▼', gt.x + dir * 38, y - 12); g.font = '26px sans-serif'; }
        g.fillStyle = gt.done === false ? 'rgba(0,0,0,.25)' : col; g.fillRect(gt.x - 2, y - 30, 4, 36);
        g.beginPath(); g.moveTo(gt.x, y - 30); g.lineTo(gt.x - dir * 24, y - 22); g.lineTo(gt.x, y - 14); g.fill();
        if (gt.done === true) { g.fillStyle = '#3ddc97'; g.font = '800 14px Outfit, sans-serif'; g.fillText('✓', gt.x, y + 14); g.font = '26px sans-serif'; }
      }
      for (const tr of trees) { const y = Y(tr.y); if (y < -30 || y > LH + 30) continue; g.fillText('🌲', tr.x, y - 8); }
      for (const p of parts) { g.globalAlpha = p.life; g.fillStyle = '#2d6a4f'; g.fillRect(p.x - 2, Y(p.y) - 2, 4, 4); } g.globalAlpha = 1;
      // skieur
      g.save(); g.translate(me.x, SKY); g.rotate(-me.head);
      g.strokeStyle = '#1b1450'; g.lineWidth = 3; g.beginPath(); g.moveTo(-7, -12); g.lineTo(-7, 14); g.moveTo(7, -12); g.lineTo(7, 14); g.stroke();
      g.fillStyle = stunT > 0 ? '#999' : '#ff3d5a'; g.beginPath(); g.ellipse(0, 0, 9, 7, 0, 0, 7); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -4, 5, 0, 7); g.fill();
      g.restore();
      if (!started) { g.fillStyle = '#1b1450'; g.font = '800 17px Outfit, sans-serif'; g.fillText('Pose le doigt : le skieur va vers lui', LW / 2, SKY + 90); g.font = '700 14px Outfit, sans-serif'; g.fillText('Passe du côté coloré : à gauche des rouges, à droite des bleues', LW / 2, SKY + 118); }
      F.end(g);
    };
    paint();
    const stop = loop((dt) => { if (!over) step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
