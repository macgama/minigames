import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop, clamp, roundRect } from '../core/canvas.js';
import { makeRng } from '../core/rng.js';
import { fitField, daySeed } from './kit.js';
import { heldKeys, keyHint, GAME_KEYS } from '../core/keys.js';

const LW = 400, LH = 640, COLS = 8, BW = LW / COLS, BH = 22, TOP = 70;
const HP_COL = ['#00e5ff', '#ff3df0', '#ffd23f', '#9aa4c6'];
const POWERS = [{ k: 'multi', e: '🔱' }, { k: 'wide', e: '↔️' }, { k: 'fire', e: '🔥' }];

/** Tableau n : motif de briques (0 = vide, 1-3 = solidité, 9 = incassable). */
function layout(R, n) {
  const rows = Math.min(9, 4 + n);
  const pat = R.int(0, 4), grid = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
    const m = Math.min(c, COLS - 1 - c);
    let v = 1;
    if (pat === 0) v = 1 + ((r + n) % 3 === 0 ? 1 : 0);
    else if (pat === 1) v = (r + c) % 2 ? 1 + (r < 2 ? 1 : 0) : 0;
    else if (pat === 2) v = m >= r % 4 ? 1 + (r % 3 === 0 ? 1 : 0) : 0;
    else if (pat === 3) v = r % 2 === 0 ? 1 + (m === 0 ? 1 : 0) : (c % 3 === 1 ? 0 : 1);
    else v = R.chance(0.82) ? R.int(1, 2) : 0;
    if (v && n >= 2 && R.chance(0.08 * n)) v = Math.min(3, v + 1);
    if (v && n >= 3 && r === rows - 1 && c % 3 === 1 && R.chance(0.5)) v = 9;
    if (v) grid.push({ c, r, hp: v, max: v });
  }
  if (!grid.some((b) => b.hp !== 9)) grid.push({ c: 3, r: 0, hp: 1, max: 1 });
  return grid;
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', turbo = mode === 'turbo';
    const R = mode === 'jour' ? makeRng(daySeed('casse-neon')) : ctx.rng;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, LW, LH);
    const keys = heldKeys(ctx, { prevent: GAME_KEYS });
    const hint = keyHint(h('span', '← → pour bouger · Espace pour lancer')); hint.classList.add('floating'); ctx.stage.append(hint);
    let level = 0, bricks = [], balls = [], drops = [], parts = [], score = 0, lives = turbo ? 1 : 3, lostThisLevel = false, cleanLevel = false, maxBalls = 1, over = false, t = 0;
    const pad = { x: LW / 2, w: 80, wideT: 0, fireT: 0 };
    let targetX = null, held = true; // la balle attend sur la raquette
    const speed0 = () => (turbo ? 460 : 340) + level * 18;
    const newBall = () => ({ x: pad.x, y: LH - 52, vx: 0, vy: 0, r: 7 });
    const nextLevel = () => { bricks = layout(R, level); balls = [newBall()]; drops = []; held = true; lostThisLevel = false; };
    const launch = () => { if (!held || over) return; held = false; const b = balls[0], s = speed0(), a = -Math.PI / 2 + R.float(-0.4, 0.4); b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; sfx.whoosh(); };
    ctx.on(view.canvas, 'pointermove', (e) => { targetX = F.local(e).x; });
    ctx.on(view.canvas, 'pointerdown', (e) => { e.preventDefault(); targetX = F.local(e).x; launch(); });
    ctx.on(window, 'keydown', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') launch(); });
    const paint = () => ctx.hud({ score: `${score} pts`, vies: '❤️'.repeat(Math.max(0, lives)) || '💀' });
    const brickRect = (b) => ({ x: b.c * BW + 2, y: TOP + b.r * (BH + 4), w: BW - 4, h: BH });
    const burst = (x, y, col, n = 10) => { for (let i = 0; i < n; i++) parts.push({ x, y, vx: R.float(-160, 160), vy: R.float(-160, 100), life: R.float(0.3, 0.7), col }); };
    const hitBrick = (b, ball) => {
      if (b.hp === 9 && !(pad.fireT > 0)) { tone(180, 0.05, { type: 'square', vol: 0.06 }); return; }
      b.hp = pad.fireT > 0 ? 0 : b.hp - 1;
      const r = brickRect(b);
      score += 10 * (b.max === 9 ? 5 : b.max); tone(500 + b.max * 120 + R.int(0, 60), 0.05, { type: 'triangle', vol: 0.1 });
      if (b.hp <= 0) {
        burst(r.x + r.w / 2, r.y + r.h / 2, HP_COL[Math.min(3, (b.max === 9 ? 4 : b.max) - 1)]);
        if (R.chance(turbo ? 0.1 : 0.14)) drops.push({ x: r.x + r.w / 2, y: r.y, p: R.pick(POWERS) });
      }
      paint();
    };
    const step = (dt) => {
      t += dt;
      const dir = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
      if (dir) { targetX = null; pad.x += dir * 520 * dt; }
      else if (targetX != null) pad.x += (targetX - pad.x) * Math.min(1, dt * 18);
      pad.wideT = Math.max(0, pad.wideT - dt); pad.fireT = Math.max(0, pad.fireT - dt);
      pad.w = pad.wideT > 0 ? 130 : 80; pad.x = clamp(pad.x, pad.w / 2, LW - pad.w / 2);
      if (held) { balls[0].x = pad.x; balls[0].y = LH - 52; }
      for (const b of balls) {
        if (held) break;
        const n = Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 5);
        for (let k = 0; k < n; k++) {
          b.x += (b.vx * dt) / n; b.y += (b.vy * dt) / n;
          if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); } if (b.x > LW - b.r) { b.x = LW - b.r; b.vx = -Math.abs(b.vx); }
          if (b.y < b.r + 40) { b.y = b.r + 40; b.vy = Math.abs(b.vy); }
          // raquette : l'angle dépend du point d'impact
          if (b.vy > 0 && b.y + b.r >= LH - 44 && b.y < LH - 30 && Math.abs(b.x - pad.x) < pad.w / 2 + b.r) {
            const off = clamp((b.x - pad.x) / (pad.w / 2), -1, 1), s = Math.min(speed0() * 1.6, Math.hypot(b.vx, b.vy) * 1.012), a = -Math.PI / 2 + off * 1.1;
            b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; b.y = LH - 44 - b.r; tone(320, 0.04, { type: 'square', vol: 0.06 }); vibrate(4);
          }
          for (const br of bricks) {
            if (br.hp <= 0) continue; const r = brickRect(br);
            const cx = clamp(b.x, r.x, r.x + r.w), cy = clamp(b.y, r.y, r.y + r.h);
            if ((b.x - cx) ** 2 + (b.y - cy) ** 2 > b.r * b.r) continue;
            const fire = pad.fireT > 0 && br.hp !== 9;
            if (!fire) { const ox = Math.min(Math.abs(b.x - r.x), Math.abs(b.x - r.x - r.w)), oy = Math.min(Math.abs(b.y - r.y), Math.abs(b.y - r.y - r.h)); if (ox < oy && (b.x < r.x || b.x > r.x + r.w)) b.vx = -b.vx; else b.vy = -b.vy; b.x += Math.sign(b.vx) * 1; b.y += Math.sign(b.vy) * 1; }
            hitBrick(br, b); if (!fire) break;
          }
        }
      }
      bricks = bricks.filter((b) => b.hp > 0);
      const before = balls.length; balls = balls.filter((b) => b.y < LH + 20);
      if (!held && balls.length === 0 && before > 0) loseLife();
      for (const d of drops) {
        d.y += 150 * dt;
        if (d.y > LH - 50 && d.y < LH - 26 && Math.abs(d.x - pad.x) < pad.w / 2 + 12) {
          d.y = LH + 99; sfx.ok(); vibrate(15); ctx.pop(d.p.e, F.ox + d.x * F.s, F.oy + (LH - 80) * F.s, '#fff', 30);
          if (d.p.k === 'wide') pad.wideT = 12; else if (d.p.k === 'fire') pad.fireT = 7;
          else { const src = balls[0] || newBall(); const add = [-0.5, 0.5].map((a) => { const s = Math.hypot(src.vx, src.vy) || speed0(), ang = Math.atan2(src.vy || -1, src.vx) + a; return { x: src.x, y: src.y, vx: Math.cos(ang) * s, vy: Math.sin(ang) * s, r: 7 }; }); if (!held) balls.push(...add); maxBalls = Math.max(maxBalls, balls.length); }
        }
      }
      drops = drops.filter((d) => d.y < LH + 20);
      for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 400 * dt; p.life -= dt; } parts = parts.filter((p) => p.life > 0);
      if (!over && bricks.every((b) => b.hp === 9)) clearLevel();
    };
    const loseLife = () => {
      lives--; lostThisLevel = true; sfx.bad(); vibrate([40, 30, 40]); ctx.shake(6); paint();
      if (lives <= 0) return finish();
      balls = [newBall()]; held = true; pad.fireT = 0;
    };
    const clearLevel = () => {
      level++; if (!lostThisLevel) cleanLevel = true;
      const bonus = 200 + level * 50 + lives * 50; score += bonus; sfx.win(); ctx.flash('rgba(0,229,255,.25)');
      ctx.pop(`Tableau terminé ! +${bonus}`, view.w / 2, view.h * 0.4, '#00e5ff', 26); paint();
      if (level >= 8) return finish(true);
      over = true; ctx.timeout(() => { over = false; nextLevel(); }, 1100);
    };
    const finish = (all = false) => {
      if (ctx.alive === false) return; over = true;
      ctx.timeout(() => ctx.end({
        score, display: `${score} pts`, emoji: all ? '🏆' : '🧱', board: mode === 'classic' ? null : mode,
        title: all ? 'Tous les murs sont tombés !' : level >= 3 ? 'Beau carnage' : 'Le mur a résisté',
        label: `${level} tableau${level > 1 ? 'x' : ''} terminé${level > 1 ? 's' : ''}`,
        feats: [level >= 3 && 'trois', maxBalls >= 5 && 'multi', cleanLevel && 'sansfaute'].filter(Boolean),
      }), 700);
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#07061a'; g.fillRect(0, 0, view.w, view.h);
      F.begin(g);
      const bg = g.createLinearGradient(0, 0, 0, LH); bg.addColorStop(0, '#140b3a'); bg.addColorStop(1, '#050414'); g.fillStyle = bg; g.fillRect(0, 0, LW, LH);
      g.strokeStyle = 'rgba(0,229,255,.08)'; g.lineWidth = 1; for (let y = 40; y < LH; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(LW, y); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 38, LW, 2);
      g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '800 15px Outfit, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`Tableau ${level + 1} / 8${pad.fireT > 0 ? '  🔥' : ''}${pad.wideT > 0 ? '  ↔️' : ''}`, LW / 2, 20);
      for (const b of bricks) {
        const r = brickRect(b), col = b.hp === 9 ? HP_COL[3] : HP_COL[b.hp - 1];
        g.shadowColor = col; g.shadowBlur = 10; g.fillStyle = col; roundRect(g, r.x, r.y, r.w, r.h, 5); g.fill(); g.shadowBlur = 0;
        g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(r.x + 4, r.y + 3, r.w - 8, 3);
        if (b.hp === 9) { g.fillStyle = 'rgba(0,0,0,.3)'; g.font = '14px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🔩', r.x + r.w / 2, r.y + r.h / 2); }
      }
      for (const p of parts) { g.globalAlpha = Math.min(1, p.life * 2); g.fillStyle = p.col; g.fillRect(p.x - 2, p.y - 2, 4, 4); } g.globalAlpha = 1;
      g.font = '22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const d of drops) g.fillText(d.p.e, d.x, d.y);
      const pc = pad.fireT > 0 ? '#ff7a2f' : '#00e5ff'; g.shadowColor = pc; g.shadowBlur = 16; g.fillStyle = pc; roundRect(g, pad.x - pad.w / 2, LH - 44, pad.w, 12, 6); g.fill(); g.shadowBlur = 0;
      for (const b of balls) { g.fillStyle = pad.fireT > 0 ? '#ffb547' : '#fff'; g.shadowColor = g.fillStyle; g.shadowBlur = 14; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); g.shadowBlur = 0; }
      if (held && !over) { g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '800 17px Outfit, sans-serif'; g.fillText('Touche pour lancer la balle', LW / 2, LH * 0.62); }
      F.end(g);
    };
    nextLevel(); paint();
    const stop = loop((dt) => { if (!over) step(dt); else { for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } parts = parts.filter((p) => p.life > 0); } draw(); });
    ctx.onCleanup(stop);
  },
};
