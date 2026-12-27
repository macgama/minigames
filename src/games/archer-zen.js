import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop, clamp } from '../core/canvas.js';
import { makeRng } from '../core/rng.js';
import { playerSetup } from '../core/players.js';
import { fitField, daySeed } from './kit.js';
import { keyHint, GAME_KEYS } from '../core/keys.js';

const LW = 800, LH = 460, G = 9.8, V = 55, TR = 1, H0 = 1.5, TY = 1.3;
const RING_COL = ['#f5f5f5', '#f5f5f5', '#222', '#222', '#3a8bff', '#3a8bff', '#ff3d5a', '#ff3d5a', '#ffd23f', '#ffd23f'];

export default {
  async start(ctx) {
    const mode = ctx.mode || 'solo', multi = mode === 'tour';
    const R = mode === 'jour' ? makeRng(daySeed('archer')) : ctx.rng;
    const players = multi ? await playerSetup(ctx.stage, { min: 2, max: 4, title: 'Qui tire ?' }) : [{ name: 'Toi', emoji: '🏹', color: '#ffb547' }];
    if (!ctx.alive) return;
    players.forEach((p) => { p.pts = 0; p.hits = []; });
    const per = multi ? 5 : 10, total = per * players.length;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, LW, LH);
    const hint = keyHint(h('span', 'Espace maintenu : tendre · ↑ ↓ : viser · relâcher : tirer')); hint.classList.add('floating'); ctx.stage.append(hint);
    let shot = 0, ang = 0.06, draw = 0, drawing = false, holdT = 0, arrow = null, wind = 0, dist = 30, t = 0, phase = 'aim', lastY = null, msg = '', tens = 0, low = false;
    const cur = () => players[shot % players.length];
    const setup = () => {
      const k = Math.floor(shot / players.length) / (per - 1);
      dist = Math.round(30 + k * 40); wind = Math.round(R.float(-1, 1) * (2 + k * 4) * 10) / 10; draw = 0; holdT = 0; phase = 'aim'; arrow = null;
      ctx.hud({ who: multi ? `${cur().emoji} ${cur().name}` : `Flèche ${shot + 1}/${per}`, pts: `${cur().pts} pts` });
    };
    const sc = () => (LW - 120) / (dist + 6), WX = (x) => 60 + x * sc(), WY = (y) => LH - 70 - y * sc() * 2.2;
    const begin = (y) => { if (phase !== 'aim') return; drawing = true; lastY = y; tone(220, 0.3, { type: 'sine', vol: 0.05, slide: 80 }); };
    const release = () => {
      if (!drawing || phase !== 'aim') return; drawing = false;
      if (draw < 0.15) { draw = 0; return; }
      const wob = holdT > 2.2 ? Math.sin(t * 13) * Math.min(0.02, (holdT - 2.2) * 0.008) : 0, a = ang + wob, v = V * draw;
      arrow = { x: 1.2, y: H0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, trail: [] }; phase = 'fly'; sfx.whoosh(); vibrate(10); draw = 0; holdT = 0;
    };
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); view.canvas.setPointerCapture?.(e.pointerId); begin(F.local(e).y); });
    ctx.on(view.canvas, 'pointermove', (e) => { if (!drawing || lastY == null) return; const y = F.local(e).y; ang = clamp(ang + (lastY - y) * 0.0006, -0.1, 0.5); lastY = y; });
    ctx.on(window, 'pointerup', release); ctx.on(window, 'pointercancel', release);
    const keys = new Set();
    ctx.on(window, 'keydown', (e) => { if (GAME_KEYS.includes(e.code)) e.preventDefault(); keys.add(e.code); if (e.code === 'Space' && !e.repeat) begin(null); });
    ctx.on(window, 'keyup', (e) => { keys.delete(e.code); if (e.code === 'Space') release(); });
    const land = (y) => {
      phase = 'hit';
      const r = Math.abs(y - TY), pts = r > TR ? 0 : Math.min(10, 10 - Math.floor(r / (TR / 10)));
      const p = cur(); p.pts += pts; p.hits.push({ y, pts, shot }); if (pts === 10) tens++; if (pts < 7) low = true;
      msg = pts === 10 ? '🎯 10 !' : pts ? `${pts}` : 'Raté'; ctx.pop(msg, view.w / 2, view.h * 0.3, pts >= 9 ? '#ffd23f' : '#fff', 40);
      if (pts) { tone(300 + pts * 60, 0.1, { type: 'triangle', vol: 0.18 }); vibrate(pts === 10 ? [20, 30, 20] : 15); } else sfx.bad();
      ctx.hud({ pts: `${p.pts} pts` });
      ctx.timeout(() => { shot++; if (shot >= total) finish(); else setup(); }, 1300);
    };
    const step = (dt) => {
      t += dt;
      if (phase === 'aim') {
        if (keys.has('ArrowUp') || keys.has('KeyW')) ang = clamp(ang + 0.035 * dt, -0.1, 0.5);
        if (keys.has('ArrowDown') || keys.has('KeyS')) ang = clamp(ang - 0.035 * dt, -0.1, 0.5);
        if (drawing) { draw = Math.min(1, draw + dt / 0.7); if (draw >= 1) holdT += dt; }
      }
      if (phase === 'fly' && arrow) {
        for (let k = 0; k < 4; k++) {
          const d = dt / 4, px = arrow.x, py = arrow.y;
          arrow.vx += wind * 0.35 * d; arrow.vy -= G * d; arrow.x += arrow.vx * d; arrow.y += arrow.vy * d;
          if (px < dist && arrow.x >= dist) { const y = py + ((dist - px) / (arrow.x - px)) * (arrow.y - py); arrow.x = dist; arrow.y = y; arrow.stuck = true; return land(y); }
          if (arrow.y <= 0) { arrow.y = 0; arrow.stuck = true; return land(-99); }
        }
        arrow.trail.push([arrow.x, arrow.y]); if (arrow.trail.length > 30) arrow.trail.shift();
      }
    };
    const finish = () => {
      phase = 'over';
      if (multi) { const w = [...players].sort((a, b) => b.pts - a.pts)[0]; return ctx.end({ multi: true, win: true, emoji: '🏹', display: `${w.pts} pts`, title: `${w.emoji} ${w.name} gagne !`, label: players.map((p) => `${p.name} ${p.pts}`).join(' · ') }); }
      const s = players[0].pts;
      ctx.end({ score: s, display: `${s} pts`, emoji: '🏹', board: mode === 'jour' ? 'jour' : null, title: s >= 90 ? 'Maître archer' : s >= 70 ? 'Belle série' : 'La cible est encore jeune',
        label: `${tens} flèche${tens > 1 ? 's' : ''} dans le 10`, feats: [tens >= 1 && 'mouche', tens >= 3 && 'robin', !low && 'regulier'].filter(Boolean) });
    };
    const drawTarget = (cx, cy, rad, hits) => {
      for (let i = 0; i < 10; i++) { g.fillStyle = RING_COL[i]; g.beginPath(); g.arc(cx, cy, rad * (1 - i / 10), 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; g.stroke(); }
      for (const hh of hits) { const y = cy + ((TY - hh.y) / TR) * rad; if (Math.abs(y - cy) > rad * 1.2) continue; g.fillStyle = hh.shot === shot && phase === 'hit' ? '#00e5ff' : '#5a3a1a'; g.beginPath(); g.arc(cx + ((hh.shot * 37) % 11 - 5) * rad * 0.03, y, Math.max(2, rad * 0.04), 0, 7); g.fill(); }
    };
    const drawAll = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#9fd3ff'; g.fillRect(0, 0, view.w, view.h / 2); g.fillStyle = '#7fb069'; g.fillRect(0, view.h / 2, view.w, view.h / 2);
      // téléphone debout : le ciel et l'herbe remplissent l'écran, textes agrandis, cible de près dans le ciel
      const tall = view.h / view.w > 1.2, big = tall ? 1.9 : 1;
      F.begin(g);
      const sky = g.createLinearGradient(0, 0, 0, LH); sky.addColorStop(0, '#9fd3ff'); sky.addColorStop(1, '#e8f6ff'); g.fillStyle = sky; g.fillRect(0, 0, LW, LH);
      g.fillStyle = '#7fb069'; g.fillRect(0, LH - 70, LW, 70); g.fillStyle = '#5c8f4a'; for (let x = 0; x < LW; x += 30) g.fillRect(x, LH - 70, 14, 4);
      // vent : drapeau
      g.fillStyle = '#555'; g.fillRect(LW / 2, LH - 160, 3, 90);
      g.fillStyle = wind >= 0 ? '#ff5c3a' : '#3a8bff'; const fl = clamp(Math.abs(wind) * 8, 6, 60) * Math.sign(wind || 1); g.beginPath(); g.moveTo(LW / 2 + 3, LH - 160); g.lineTo(LW / 2 + 3 + fl, LH - 152 + Math.sin(t * 8) * 3); g.lineTo(LW / 2 + 3, LH - 144); g.fill();
      g.fillStyle = '#1b1450'; g.font = `800 ${16 * big}px Outfit, sans-serif`; g.textAlign = 'center'; g.fillText(`Vent ${wind > 0 ? '→' : wind < 0 ? '←' : ''} ${Math.abs(wind).toFixed(1).replace('.', ',')} m/s · cible à ${dist} m`, LW / 2, tall ? 48 : 26);
      // cible (vue de côté)
      const tx = WX(dist); g.fillStyle = '#8a5a2b'; g.fillRect(tx - 3, WY(TY), 6, WY(0) - WY(TY)); g.fillStyle = '#ff3d5a'; g.fillRect(tx - 4, WY(TY + TR), 8, WY(TY - TR) - WY(TY + TR)); g.fillStyle = '#ffd23f'; g.fillRect(tx - 4, WY(TY + 0.1), 8, WY(TY - 0.1) - WY(TY + 0.1));
      // archer
      const ax = WX(1), ay = WY(0);
      g.strokeStyle = '#1b1450'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + 6, ay - 26); g.moveTo(ax + 12, ay); g.lineTo(ax + 6, ay - 26); g.lineTo(ax + 6, ay - 52); g.stroke(); g.fillStyle = '#1b1450'; g.beginPath(); g.arc(ax + 6, ay - 60, 8, 0, 7); g.fill();
      const bx = ax + 18, by = ay - 46, a = ang + (holdT > 2.2 ? Math.sin(t * 13) * Math.min(0.02, (holdT - 2.2) * 0.008) : 0);
      g.save(); g.translate(bx, by); g.rotate(-a * 2.2);
      g.strokeStyle = '#8a5a2b'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 26, -1.2, 1.2); g.stroke();
      g.strokeStyle = '#eee'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(Math.cos(-1.2) * 26, Math.sin(-1.2) * 26); g.lineTo(-draw * 22, 0); g.lineTo(Math.cos(1.2) * 26, Math.sin(1.2) * 26); g.stroke();
      if (phase === 'aim') { g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.moveTo(-draw * 22, 0); g.lineTo(34, 0); g.stroke(); }
      g.restore();
      if (phase === 'aim') { g.setLineDash([4, 8]); g.strokeStyle = `rgba(27,20,80,${0.25 + draw * 0.4})`; g.lineWidth = 2; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(a * 2.2) * 160, by - Math.sin(a * 2.2) * 160); g.stroke(); g.setLineDash([]); }
      if (arrow) {
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); arrow.trail.forEach(([x, y], i) => (i ? g.lineTo(WX(x), WY(y)) : g.moveTo(WX(x), WY(y)))); g.stroke();
        const an = arrow.stuck ? 0 : Math.atan2(arrow.vy * 2.2, arrow.vx); g.save(); g.translate(WX(arrow.x), WY(arrow.y)); g.rotate(-an); g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.moveTo(-22, 0); g.lineTo(0, 0); g.stroke(); g.fillStyle = '#ff3d5a'; g.fillRect(-24, -3, 6, 6); g.restore();
      }
      // vue rapprochée de la cible
      g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); const [cx, cy, cr] = tall ? [LW / 2, -170, 160] : [LW - 95, 120, 74]; g.arc(cx, cy, cr * 1.1, 0, 7); g.fill();
      drawTarget(cx, cy, cr, cur().hits);
      // jauge
      const gy = tall ? LH + 40 : LH - 40;
      if (phase === 'aim') { g.fillStyle = 'rgba(27,20,80,.2)'; g.fillRect(40, gy, 200 * big, 12 * big); g.fillStyle = holdT > 2.2 ? '#ff3d5a' : draw >= 1 ? '#3ddc97' : '#ffb547'; g.fillRect(40, gy, 200 * big * draw, 12 * big); g.fillStyle = '#1b1450'; g.font = `700 ${13 * big}px Outfit, sans-serif`; g.textAlign = 'left'; g.fillText(holdT > 2.2 ? 'Le bras tremble ! Tire !' : draw >= 1 ? 'Arc tendu : relâche pour tirer' : 'Maintiens pour tendre, glisse ↑↓ pour viser', 40, gy - 8 * big); }
      F.end(g);
    };
    setup();
    const stop = loop((dt) => { if (phase !== 'over') step(dt); drawAll(); }); ctx.onCleanup(stop);
  },
};
