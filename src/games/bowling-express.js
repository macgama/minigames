import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop, clamp } from '../core/canvas.js';
import { makeRng } from '../core/rng.js';
import { playerSetup } from '../core/players.js';
import { fitField, daySeed } from './kit.js';
import { keyHint, GAME_KEYS } from '../core/keys.js';

// Unités : centimètres. Piste de 105 cm de large, quilles à 1800 cm de la ligne de faute.
const LANE = 105, HALF = LANE / 2, HEAD = 1800, BR = 11, PR = 6, FRAMES = 5, LW = 400, LH = 640, PX = 2.4;
const SPOTS = [[0, 0], [-1, 1], [1, 1], [-2, 2], [0, 2], [2, 2], [-3, 3], [-1, 3], [1, 3], [3, 3]].map(([c, r]) => ({ x: c * 15.25, y: HEAD + r * 26.4 }));

/** Score d'une partie de 5 frames (la dernière peut avoir 3 boules). */
export function bowlScore(rolls) {
  let s = 0, i = 0; const frames = [];
  for (let f = 0; f < FRAMES; f++) {
    if (i >= rolls.length) break;
    if (rolls[i] === 10) { if (rolls[i + 2] == null) { frames.push(null); break; } s += 10 + rolls[i + 1] + rolls[i + 2]; i++; }
    else if (rolls[i + 1] == null) { frames.push(null); break; }
    else if (rolls[i] + rolls[i + 1] === 10) { if (rolls[i + 2] == null) { frames.push(null); break; } s += 10 + rolls[i + 2]; i += 2; }
    else { s += rolls[i] + rolls[i + 1]; i += 2; }
    frames.push(s);
  }
  return { total: s, frames };
}

export default {
  async start(ctx) {
    const mode = ctx.mode || 'solo', multi = mode === 'tour';
    const R = mode === 'jour' ? makeRng(daySeed('bowling')) : ctx.rng;
    const players = multi ? await playerSetup(ctx.stage, { min: 2, max: 4, title: 'Qui joue ?' }) : [{ name: 'Toi', emoji: '🎳' }];
    if (!ctx.alive) return;
    players.forEach((p) => { p.rolls = []; p.frame = 0; p.ball = 0; p.strikes = 0; p.run = 0; p.bestRun = 0; p.spares = 0; });
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, LW, LH);
    const hint = keyHint(h('span', '← → placer · A D effet · Espace maintenu : lancer')); hint.classList.add('floating'); ctx.stage.append(hint);
    const oil = mode === 'jour' ? R.float(0.6, 1.5) : 1;
    let gutterBall = false, pi = 0, pins = [], ball = null, phase = 'aim', camY = 0, aimX = 0, spinK = 0, charge = 0, charging = false, path = [], settleT = 0, msg = '', msgT = 0, t = 0;
    const P = () => players[pi];
    const rack = () => { pins = SPOTS.map((s) => ({ x: s.x, y: s.y, sx: s.x, sy: s.y, vx: 0, vy: 0, down: false, gone: false })); };
    const resetStanding = () => { for (const p of pins) if (!p.down) { p.x = p.sx; p.y = p.sy; p.vx = p.vy = 0; } };
    const hud = () => { const p = P(); ctx.hud({ who: multi ? `${p.emoji} ${p.name}` : null, pts: `${bowlScore(p.rolls).total} pts` }); };
    const throwBall = (x, speed, ang, spin) => {
      if (phase !== 'aim') return;
      gutterBall = false; ball = { x: clamp(x, -HALF + BR, HALF - BR), y: 0, vx: speed * ang, vy: speed, spin: clamp(spin, -1, 1), gutter: false };
      phase = 'roll'; sfx.whoosh(); vibrate(10); tone(90, 1.2, { type: 'sine', vol: 0.12 });
    };
    // Geste : départ = position, direction = angle, courbure = effet
    const toLaneX = (p) => clamp((p.x - LW / 2) / PX, -HALF + BR, HALF - BR);
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); if (phase !== 'aim') return; const p = F.local(e); path = [{ ...p, t: performance.now() }]; aimX = toLaneX(p); });
    ctx.on(view.canvas, 'pointermove', (e) => { if (!path.length) return; const p = F.local(e); path.push({ ...p, t: performance.now() }); });
    ctx.on(window, 'pointerup', () => {
      if (path.length < 2) { path = []; return; }
      const a = path[0], b = path[path.length - 1], dy = a.y - b.y, dx = b.x - a.x; const pts = path; path = [];
      if (dy < 50) return;
      const dur = Math.max(80, b.t - a.t) / 1000, sp = clamp((dy / dur) * 2.2, 500, 1150);
      const m = pts[Math.floor(pts.length / 2)], lineX = a.x + dx * ((a.y - m.y) / dy), dev = (m.x - lineX) / 40;
      throwBall(toLaneX(a), sp, clamp(dx / dy, -1, 1) * 0.05, -dev);
    });
    const keys = new Set();
    ctx.on(window, 'keydown', (e) => { if (GAME_KEYS.includes(e.code)) e.preventDefault(); keys.add(e.code); if (e.code === 'Space' && !e.repeat && phase === 'aim') { charging = true; charge = 0; } });
    ctx.on(window, 'keyup', (e) => { keys.delete(e.code); if (e.code === 'Space' && charging) { charging = false; throwBall(aimX, 500 + charge * 650, 0, spinK); } });
    const collide = (a, ra, ma, b, rb, mb) => {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = ra + rb;
      if (d >= min || d === 0) return false;
      const nx = dx / d, ny = dy / d, ov = min - d, tm = ma + mb;
      a.x -= nx * ov * (mb / tm); a.y -= ny * ov * (mb / tm); b.x += nx * ov * (ma / tm); b.y += ny * ov * (ma / tm);
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv > 0) return true;
      const j = (-(1 + 0.75) * rv) / (1 / ma + 1 / mb);
      a.vx -= (j / ma) * nx; a.vy -= (j / ma) * ny; b.vx += (j / mb) * nx; b.vy += (j / mb) * ny; return true;
    };
    const step = (dt) => {
      t += dt; msgT -= dt;
      if (phase === 'aim') {
        if (keys.has('ArrowLeft')) aimX = clamp(aimX - 60 * dt, -HALF + BR, HALF - BR);
        if (keys.has('ArrowRight')) aimX = clamp(aimX + 60 * dt, -HALF + BR, HALF - BR);
        if (keys.has('KeyA')) spinK = clamp(spinK - dt * 1.5, -1, 1);
        if (keys.has('KeyD')) spinK = clamp(spinK + dt * 1.5, -1, 1);
        if (charging) charge = Math.min(1, charge + dt / 1.2);
        camY += (0 - camY) * Math.min(1, dt * 4);
        return;
      }
      const n = 8, d = dt / n;
      for (let k = 0; k < n; k++) {
        if (ball) {
          if (!ball.gutter && ball.y > 900) ball.vx += ball.spin * 140 * oil * d;
          ball.x += ball.vx * d; ball.y += ball.vy * d;
          if (!ball.gutter && Math.abs(ball.x) > HALF - 2 && ball.y < HEAD - 20) { ball.gutter = true; gutterBall = true; ball.vx = 0; ball.x = Math.sign(ball.x) * (HALF + 8); sfx.bad(); }
          if (!ball.gutter) for (const p of pins) if (!p.gone) { if (collide(ball, BR, 7, p, PR, 1.6)) { p.down = true; tone(300 + R.int(0, 300), 0.05, { type: 'square', vol: 0.08 }); } }
          if (ball.y > HEAD + 140) ball = null;
        }
        for (let i = 0; i < pins.length; i++) for (let j = i + 1; j < pins.length; j++) { const a = pins[i], b = pins[j]; if (a.gone || b.gone) continue; if (collide(a, PR, 1.6, b, PR, 1.6)) { if (Math.hypot(a.vx, a.vy) > 40) b.down = true; if (Math.hypot(b.vx, b.vy) > 40) a.down = true; } }
        for (const p of pins) { if (p.gone) continue; p.x += p.vx * d; p.y += p.vy * d; p.vx *= 1 - 2.5 * d; p.vy *= 1 - 2.5 * d; if (Math.hypot(p.x - p.sx, p.y - p.sy) > 4) p.down = true; if (Math.abs(p.x) > HALF + 10 || p.y > HEAD + 160) p.gone = true; }
      }
      const target = ball ? Math.min(ball.y - 120, HEAD - 85) : HEAD - 85; camY += (target - camY) * Math.min(1, dt * 5);
      const moving = pins.some((p) => !p.gone && Math.hypot(p.vx, p.vy) > 6);
      if (!ball && !moving) { settleT += dt; if (settleT > 0.6) scoreBall(); } else settleT = 0;
    };
    const scoreBall = () => {
      phase = 'count'; settleT = 0;
      const p = P(), before = p.ball === 0 || (p.frame === FRAMES - 1 && p.reset) ? 10 : 10 - p.rolls[p.rolls.length - 1];
      const standing = pins.filter((q) => !q.down && !q.gone).length, knocked = before - standing;
      p.rolls.push(knocked);
      const last = p.frame === FRAMES - 1;
      let msgTxt = `${knocked}`, endFrame = false;
      if (p.ball === 0 || (last && p.reset)) {
        if (standing === 0) { msgTxt = 'STRIKE !'; p.strikes++; p.run++; p.bestRun = Math.max(p.bestRun, p.run); sfx.win(); ctx.shake(6); vibrate([30, 30, 60]); }
        else p.run = 0;
      } else if (standing === 0) { msgTxt = 'SPARE !'; p.spares++; p.run = 0; sfx.ok(); }
      else if (knocked === 0) msgTxt = gutterBall ? 'Rigole…' : 'Raté';
      msg = msgTxt; msgT = 1.3;
      // Logique de frame
      if (!last) {
        if (p.ball === 0 && standing === 0) endFrame = true; else if (p.ball === 1) endFrame = true;
        if (!endFrame) { p.ball = 1; p.reset = false; }
      } else {
        const fr = p.rolls.slice(-(p.ball + 1)); p.ball++;
        if (standing === 0) p.reset = true; else p.reset = false;
        if (p.ball === 2 && fr[0] + (fr[1] ?? 0) < 10 && fr[0] !== 10) endFrame = true;
        if (p.ball === 3) endFrame = true;
      }
      hud();
      ctx.timeout(() => {
        if (endFrame) {
          p.frame++; p.ball = 0; p.reset = false;
          pi = (pi + 1) % players.length;
          if (players.every((q) => q.frame >= FRAMES)) return finish();
          rack();
        } else if (p.reset) rack(); else { pins = pins.filter((q) => !q.down && !q.gone); resetStanding(); }
        ball = null; phase = 'aim'; hud();
      }, 1400);
    };
    const finish = () => {
      phase = 'over';
      if (multi) { const sc = players.map((p) => ({ ...p, pts: bowlScore(p.rolls).total })); const w = [...sc].sort((a, b) => b.pts - a.pts)[0]; return ctx.end({ multi: true, win: true, emoji: '🎳', display: `${w.pts} pts`, title: `${w.emoji} ${w.name} gagne !`, label: sc.map((p) => `${p.name} ${p.pts}`).join(' · ') }); }
      const p = players[0], s = bowlScore(p.rolls).total;
      ctx.end({ score: s, display: `${s} pts`, emoji: '🎳', board: mode === 'jour' ? 'jour' : null, title: s >= 120 ? 'Roi de la piste' : s >= 70 ? 'Belle partie' : 'Partie de rodage', label: `${p.strikes} strike${p.strikes > 1 ? 's' : ''}, ${p.spares} spare${p.spares > 1 ? 's' : ''}`,
        feats: [p.strikes >= 1 && 'strike', p.bestRun >= 3 && 'dinde', p.spares >= 3 && 'spare'].filter(Boolean) });
    };
    const SXc = (x) => LW / 2 + x * PX, SYc = (y) => LH - 90 - (y - camY) * PX;
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#1b1430'; g.fillRect(0, 0, view.w, view.h);
      F.begin(g);
      g.fillStyle = '#241a45'; g.fillRect(0, 0, LW, LH);
      g.fillStyle = '#2a2a3a'; g.fillRect(SXc(-HALF - 16), 0, 16 * PX, LH); g.fillRect(SXc(HALF), 0, 16 * PX, LH);
      const lg = g.createLinearGradient(SXc(-HALF), 0, SXc(HALF), 0); lg.addColorStop(0, '#d9a066'); lg.addColorStop(0.5, '#f0c890'); lg.addColorStop(1, '#d9a066'); g.fillStyle = lg; g.fillRect(SXc(-HALF), 0, LANE * PX, LH);
      g.strokeStyle = 'rgba(120,70,20,.25)'; g.lineWidth = 1; for (let k = -HALF; k <= HALF; k += 2.6 * 4) { g.beginPath(); g.moveTo(SXc(k), 0); g.lineTo(SXc(k), LH); g.stroke(); }
      // flèches de visée et ligne de faute
      g.fillStyle = '#7a3a1a'; for (let k = -3; k <= 3; k++) { const y = SYc(460 + Math.abs(k) * 30); if (y < -20 || y > LH + 20) continue; g.beginPath(); g.moveTo(SXc(k * 13), y - 10); g.lineTo(SXc(k * 13) - 5, y + 6); g.lineTo(SXc(k * 13) + 5, y + 6); g.fill(); }
      const fy = SYc(0); if (fy < LH + 10) { g.fillStyle = '#ff3d5a'; g.fillRect(SXc(-HALF), fy, LANE * PX, 3); }
      // quilles
      for (const p of pins) {
        if (p.gone) continue; const x = SXc(p.x), y = SYc(p.y); if (y < -30 || y > LH + 30) continue;
        if (p.down) { g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(x, y, PR * PX * 1.4, PR * PX * 0.6, Math.atan2(p.vy, p.vx || 0.01), 0, 7); g.fill(); }
        else { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, PR * PX, 0, 7); g.fill(); g.fillStyle = '#ff3d5a'; g.beginPath(); g.arc(x, y, PR * PX * 0.45, 0, 7); g.fill(); }
      }
      // boule
      const b = ball || (phase === 'aim' ? { x: aimX, y: 0 } : null);
      if (b) { const x = SXc(b.x), y = SYc(b.y); g.fillStyle = '#3a1cff'; g.beginPath(); g.arc(x, y, BR * PX, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - 8, y - 8, 7, 0, 7); g.fill(); g.fillStyle = '#111'; for (const [ox, oy] of [[4, -6], [9, -2], [6, 4]]) { g.beginPath(); g.arc(x + ox, y + oy, 2.6, 0, 7); g.fill(); } }
      if (phase === 'aim') {
        if (path.length > 1) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 4; g.beginPath(); path.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke(); }
        g.fillStyle = '#fff'; g.font = '800 15px Outfit, sans-serif'; g.textAlign = 'center';
        g.strokeStyle = 'rgba(16,10,32,.75)'; g.lineWidth = 4; g.lineJoin = 'round';
        const tip = P().ball ? 'Deuxième boule : vise les quilles restantes' : 'Glisse vers le haut sur la piste (courbe = effet)'; g.strokeText(tip, LW / 2, LH - 42, LW - 20); g.fillText(tip, LW / 2, LH - 42, LW - 20);
        if (spinK) g.fillText(`Effet ${spinK > 0 ? '↪' : '↩'} ${Math.round(Math.abs(spinK) * 100)} %`, LW / 2, LH - 78);
        if (charging) { g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(LW / 2 - 80, LH - 66, 160, 8); g.fillStyle = '#ffd23f'; g.fillRect(LW / 2 - 80, LH - 66, 160 * charge, 8); }
      }
      // tableau des scores
      const p = P(), sc = bowlScore(p.rolls);
      g.fillStyle = 'rgba(10,8,30,.82)'; g.fillRect(0, 0, LW, 44);
      for (let f = 0; f < FRAMES; f++) { const x = 8 + f * 77; g.strokeStyle = f === p.frame ? '#ffd23f' : 'rgba(255,255,255,.3)'; g.lineWidth = 1.5; g.strokeRect(x, 4, 72, 36); g.fillStyle = '#fff'; g.font = '800 13px Outfit, sans-serif'; g.textAlign = 'center'; if (sc.frames[f] != null) g.fillText(String(sc.frames[f]), x + 36, 34); }
      // marques X / /
      let i = 0; g.font = '700 11px Outfit, sans-serif';
      for (let f = 0; f < FRAMES && i < p.rolls.length; f++) {
        const x = 8 + f * 77, marks = [], max = f < FRAMES - 1 ? 2 : 3; let left = 10;
        for (let k = 0; k < max && i < p.rolls.length; k++) {
          const r = p.rolls[i++];
          if (r === left) { marks.push(left === 10 ? 'X' : '/'); left = 10; if (f < FRAMES - 1) break; } else { marks.push(r || '-'); left -= r; }
          if (f === FRAMES - 1 && k === 1 && marks.join('') !== 'XX' && !marks.includes('/') && marks[0] !== 'X') break;
        }
        marks.forEach((m, k) => g.fillText(String(m), x + 14 + k * 20, 17));
      }
      // schéma des quilles debout
      if (phase === 'aim') { g.fillStyle = 'rgba(10,8,30,.7)'; g.fillRect(LW - 92, 52, 84, 70); for (const q of SPOTS) { const st = pins.find((pp) => pp.sx === q.x && pp.sy === q.y && !pp.down && !pp.gone); g.fillStyle = st ? '#fff' : 'rgba(255,255,255,.15)'; g.beginPath(); g.arc(LW - 50 + q.x * 0.9, 112 - (q.y - HEAD) * 0.75, 5, 0, 7); g.fill(); } }
      if (msgT > 0) { g.fillStyle = msg.includes('STRIKE') ? '#ffd23f' : '#fff'; g.font = '900 38px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText(msg, LW / 2, LH / 2); }
      F.end(g);
    };
    rack(); hud();
    const stop = loop((dt) => { if (phase === 'roll' || phase === 'aim') step(dt); else t += dt, msgT -= dt; draw(); }); ctx.onCleanup(stop);
  },
};
