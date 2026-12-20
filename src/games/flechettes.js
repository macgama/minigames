import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop, clamp } from '../core/canvas.js';
import { playerSetup } from '../core/players.js';
import { fitField } from './kit.js';
import { keyHint, GAME_KEYS } from '../core/keys.js';

const L = 520, C = L / 2, BR = 200;
const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const RAD = { bull: 6.35 / 170, outer: 15.9 / 170, tIn: 99 / 170, tOut: 107 / 170, dIn: 162 / 170, dOut: 1 };

/** Zone touchée en (x, y) relatifs au centre (en px du plateau). */
function hit(x, y) {
  const r = Math.hypot(x, y) / BR;
  if (r > RAD.dOut) return { v: 0, mult: 0, label: 'Hors cible' };
  if (r <= RAD.bull) return { v: 50, mult: 2, label: 'Plein centre 50', bull: true };
  if (r <= RAD.outer) return { v: 25, mult: 1, label: '25' };
  let a = Math.atan2(x, -y) * (180 / Math.PI); if (a < 0) a += 360;
  const n = ORDER[Math.floor(((a + 9) % 360) / 18)];
  if (r >= RAD.tIn && r <= RAD.tOut) return { v: n * 3, mult: 3, n, label: `Triple ${n}` };
  if (r >= RAD.dIn) return { v: n * 2, mult: 2, n, label: `Double ${n}` };
  return { v: n, mult: 1, n, label: String(n) };
}

export default {
  async start(ctx) {
    const mode = ctx.mode || 'record', x301 = mode === 'x301' || mode === 'tour', multi = mode === 'tour';
    const R = ctx.rng;
    const players = multi ? await playerSetup(ctx.stage, { min: 2, max: 4, title: 'Qui lance ?' }) : [{ name: 'Toi', emoji: '🎯' }];
    if (!ctx.alive) return;
    players.forEach((p) => { p.left = 301; p.total = 0; p.darts = 0; p.volleyStart = 301; });
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, L, L + 60);
    const hint = keyHint(h('span', 'Flèches pour viser · Espace pour lancer')); hint.classList.add('floating'); ctx.stage.append(hint);
    let pi = 0, inVolley = 0, volleyPts = 0, volleyMarks = [], aim = { x: 0, y: -BR * 0.63 }, t = 0, phase = 'aim', darts = [], msg = '', msgT = 0, holding = false, tonne = false, max180 = false, centre = false, volleys = 0, triple20 = 0;
    const P = () => players[pi];
    const hud = () => ctx.hud({ who: multi ? `${P().emoji} ${P().name}` : null, s: x301 ? `Reste ${P().left}` : `${P().total} pts`, v: x301 ? `🎯 ${P().darts}` : `Volée ${Math.min(8, volleys + 1)}/8` });
    const wob = () => ({ x: Math.sin(t * 2.3) * 16 + Math.sin(t * 5.1) * 7, y: Math.cos(t * 1.9) * 14 + Math.sin(t * 4.3) * 7 });
    const throwDart = () => {
      if (phase !== 'aim') return; const w = wob();
      const x = aim.x + w.x + R.float(-3, 3), y = aim.y + w.y + R.float(-3, 3), res = hit(x, y), p = P();
      darts.push({ x, y, k: 0 }); sfx.whoosh(); vibrate(8); ctx.timeout(() => { tone(res.v ? 900 : 200, 0.05, { type: 'square', vol: 0.1 }); }, 120);
      p.darts++; inVolley++; volleyMarks.push(res);
      if (res.bull) centre = true;
      if (res.n === 20 && res.mult === 3) triple20++;
      msg = res.label; msgT = 1;
      if (x301) {
        const nl = p.left - res.v;
        if (nl < 0 || nl === 1 || (nl === 0 && res.mult !== 2)) { msg = 'Trop ! Volée annulée'; msgT = 1.4; p.left = p.volleyStart; sfx.bad(); return nextVolley(); }
        p.left = nl; volleyPts += res.v;
        if (nl === 0) { sfx.win(); msg = 'Terminé sur un double !'; msgT = 2; hud(); phase = 'done'; return ctx.timeout(() => finish(p), 1500); }
      } else { p.total += res.v; volleyPts += res.v; }
      hud();
      if (inVolley >= 3) nextVolley();
    };
    const nextVolley = () => {
      phase = 'next';
      if (volleyPts >= 100) { tonne = true; ctx.pop(volleyPts === 180 ? '180 !!!' : `${volleyPts} !`, view.w / 2, view.h * 0.3, '#ffd23f', 40); sfx.combo(6); }
      if (triple20 >= 3) max180 = true;
      ctx.timeout(() => {
        darts = []; inVolley = 0; volleyPts = 0; volleyMarks = []; triple20 = 0; volleys++;
        if (!x301 && volleys >= 8) return finish(P());
        if (multi) pi = (pi + 1) % players.length;
        if (x301 && (multi ? volleys >= 15 * players.length : P().darts >= 30)) return finish(null);
        P().volleyStart = P().left; phase = 'aim'; hud();
      }, 1300);
    };
    const finish = (winner) => {
      phase = 'over';
      if (multi) return ctx.end({ multi: true, win: true, emoji: '🎯', display: winner ? `${winner.darts} fléchettes` : 'Temps écoulé', title: winner ? `${winner.emoji} ${winner.name} gagne !` : 'Personne n’a fini', label: players.map((p) => `${p.name} : reste ${p.left}`).join(' · ') });
      const feats = [tonne && 'tonne', max180 && 'max', centre && 'centre'].filter(Boolean);
      if (x301) {
        if (!winner) return ctx.end({ score: null, display: 'Pas fini', emoji: '🎯', title: '301 pas terminé', label: `Il restait ${players[0].left} points`, feats });
        return ctx.end({ score: winner.darts, display: `${winner.darts} fléchettes`, board: 'x301', lowerIsBetter: true, emoji: '🎯', title: winner.darts <= 12 ? 'Finisseur de légende' : 'Partie terminée !', label: '301 terminé sur un double', feats });
      }
      const s = players[0].total;
      ctx.end({ score: s, display: `${s} pts`, emoji: '🎯', title: s >= 800 ? 'Bras de fer' : s >= 500 ? 'Belle précision' : 'Ça tremble encore', label: '24 fléchettes', feats });
    };
    // Visée : le doigt place le viseur, relâcher lance
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); if (phase !== 'aim') return; holding = true; const p = F.local(e); aim = { x: p.x - C, y: p.y - C - 30 }; });
    ctx.on(view.canvas, 'pointermove', (e) => { if (!holding) return; const p = F.local(e); aim = { x: p.x - C, y: p.y - C - 30 }; });
    ctx.on(window, 'pointerup', () => { if (holding) { holding = false; throwDart(); } });
    const keys = new Set();
    ctx.on(window, 'keydown', (e) => { if (GAME_KEYS.includes(e.code)) e.preventDefault(); keys.add(e.code); if (e.code === 'Space' && !e.repeat) throwDart(); });
    ctx.on(window, 'keyup', (e) => keys.delete(e.code));
    const draw = (dt) => {
      t += dt; msgT -= dt;
      const sp = 160 * dt; if (keys.has('ArrowLeft') || keys.has('KeyA')) aim.x -= sp; if (keys.has('ArrowRight') || keys.has('KeyD')) aim.x += sp; if (keys.has('ArrowUp') || keys.has('KeyW')) aim.y -= sp; if (keys.has('ArrowDown') || keys.has('KeyS')) aim.y += sp;
      aim.x = clamp(aim.x, -BR * 1.1, BR * 1.1); aim.y = clamp(aim.y, -BR * 1.1, BR * 1.1);
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#1b1450'; g.fillRect(0, 0, view.w, view.h);
      F.begin(g); g.translate(0, 30);
      g.fillStyle = '#111'; g.beginPath(); g.arc(C, C, BR * 1.18, 0, 7); g.fill();
      for (let i = 0; i < 20; i++) {
        const a0 = ((i * 18 - 9 - 90) * Math.PI) / 180, a1 = a0 + Math.PI / 10, dark = i % 2 === 0;
        const ring = (r0, r1, col) => { g.fillStyle = col; g.beginPath(); g.arc(C, C, r1 * BR, a0, a1); g.arc(C, C, r0 * BR, a1, a0, true); g.fill(); };
        ring(RAD.outer, RAD.tIn, dark ? '#1a1a1a' : '#f2e6c9'); ring(RAD.tIn, RAD.tOut, dark ? '#e0302e' : '#1f8a4c'); ring(RAD.tOut, RAD.dIn, dark ? '#1a1a1a' : '#f2e6c9'); ring(RAD.dIn, RAD.dOut, dark ? '#e0302e' : '#1f8a4c');
        const am = a0 + Math.PI / 20; g.fillStyle = '#fff'; g.font = '800 17px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(ORDER[i]), C + Math.cos(am) * BR * 1.09, C + Math.sin(am) * BR * 1.09);
      }
      g.fillStyle = '#1f8a4c'; g.beginPath(); g.arc(C, C, RAD.outer * BR, 0, 7); g.fill(); g.fillStyle = '#e0302e'; g.beginPath(); g.arc(C, C, RAD.bull * BR, 0, 7); g.fill();
      for (const d of darts) { d.k = Math.min(1, d.k + dt * 8); g.strokeStyle = '#ffd23f'; g.lineWidth = 3; g.beginPath(); g.moveTo(C + d.x, C + d.y); g.lineTo(C + d.x + 14, C + d.y + 14 + (1 - d.k) * 40); g.stroke(); g.fillStyle = '#00e5ff'; g.beginPath(); g.arc(C + d.x, C + d.y, 3, 0, 7); g.fill(); }
      if (phase === 'aim') { const w = wob(), x = C + aim.x + w.x, y = C + aim.y + w.y; g.strokeStyle = '#00e5ff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 10, 0, 7); g.moveTo(x - 16, y); g.lineTo(x + 16, y); g.moveTo(x, y - 16); g.lineTo(x, y + 16); g.stroke(); }
      g.translate(0, -30);
      g.fillStyle = '#fff'; g.font = '800 16px Outfit, sans-serif'; g.textAlign = 'center';
      g.fillText(volleyMarks.map((m) => m.label).join('  ·  ') || (phase === 'aim' ? 'Pose le doigt pour viser, relâche pour lancer' : ''), C, 16, L - 10);
      if (x301 && phase === 'aim') { const l = P().left; g.fillStyle = '#ffd23f'; g.fillText(l <= 40 && l % 2 === 0 ? `Finis avec le double ${l / 2}` : l === 50 ? 'Finis avec le plein centre' : '', C, L + 58); }
      if (msgT > 0) { g.fillStyle = '#fff'; g.font = '900 26px Outfit, sans-serif'; g.fillText(msg, C, L + 34); }
      F.end(g);
    };
    hud();
    const stop = loop((dt) => draw(dt)); ctx.onCleanup(stop);
  },
};
