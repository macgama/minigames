import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { createCanvas, loop, clamp } from '../core/canvas.js';
import { fitField } from './kit.js';
import { keyHint, GAME_KEYS } from '../core/keys.js';

const LW = 400, LH = 680, HX = 200, HY = 150, HR = 72, SR = 12, START = { x: 200, y: 610 }, HOG = 430, BACK = 50, MU = 70, MU_SWEEP = 38, ENDS = 3, PER = 4;
const COL = ['#ff3d5a', '#ffd23f'];

export default {
  start(ctx) {
    const bot = (ctx.mode || 'bot') === 'bot', R = ctx.rng;
    const view = createCanvas(ctx.stage, { onResize: () => {} }); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, LW, LH);
    const hint = keyHint(h('span', '← → viser · Espace maintenu : force · Espace en glissade : balayer')); hint.classList.add('floating'); ctx.stage.append(hint);
    const names = bot ? ['Toi', 'L’ordi'] : ['🔴 Rouge', '🟡 Jaune'];
    let byTeam = [0, 0], stones = [], end = 0, thrown = 0, turn = 0, score = [0, 0], phase = 'aim', aim = 0, power = 0, charging = false, drag = null, sweepT = 0, msg = '', msgT = 0, t = 0, house3 = false, button = false, firstOfEnd = 0;
    const paint = () => { ctx.hud({ s: `${bot ? 'Toi' : '🔴'} ${score[0]} – ${score[1]} ${bot ? 'Ordi' : '🟡'}`, m: `Manche ${end + 1}/${ENDS}` }); ctx.live(score[0] - score[1], `${score[0]} – ${score[1]}`); };
    const launch = (ang, pw) => {
      if (phase !== 'aim') return;
      const v = 120 + pw * 330; // px/s
      const s = { x: START.x, y: START.y, vx: Math.sin(ang) * v, vy: -Math.cos(ang) * v, team: turn, thrownEnd: end, live: true, passedHog: false };
      stones.push(s); phase = 'slide'; thrown++; byTeam[turn]++; sfx.whoosh(); tone(120, 0.8, { type: 'sine', vol: 0.08 });
    };
    const sweep = () => { if (phase === 'slide' && (!bot || turn === 0)) { sweepT = 0.35; tone(2200 + R.int(0, 400), 0.03, { type: 'square', vol: 0.02 }); } };
    // Lance-pierre : tire vers l'arrière depuis la pierre, relâche pour lancer
    ctx.on(view.canvas, 'pointerdown', (e) => {
      e.preventDefault(); const p = F.local(e);
      if (phase === 'slide') { drag = { sweep: true, x: p.x, y: p.y }; sweep(); return; }
      if (phase !== 'aim' || (bot && turn === 1)) return;
      drag = { x: p.x, y: p.y };
    });
    ctx.on(window, 'pointermove', (e) => {
      if (!drag) return; const p = F.local(e);
      if (drag.sweep) { if (Math.hypot(p.x - drag.x, p.y - drag.y) > 18) { drag.x = p.x; drag.y = p.y; sweep(); } return; }
      const dx = drag.x - p.x, dy = drag.y - p.y; // direction opposée au geste
      if (dy < -10) aim = clamp(Math.atan2(dx, -dy), -0.35, 0.35);
      power = clamp(Math.hypot(dx, dy) / 220, 0, 1); drag.moved = true;
    });
    ctx.on(window, 'pointerup', () => { if (drag && !drag.sweep && drag.moved && power > 0.08) launch(aim, power); drag = null; if (phase !== 'aim') power = 0; });
    const keys = new Set();
    ctx.on(window, 'keydown', (e) => { if (GAME_KEYS.includes(e.code)) e.preventDefault(); keys.add(e.code); if (e.code === 'Space' && !e.repeat) { if (phase === 'slide') sweep(); else if (phase === 'aim' && !(bot && turn === 1)) { charging = true; power = 0; } } });
    ctx.on(window, 'keyup', (e) => { keys.delete(e.code); if (e.code === 'Space' && charging) { charging = false; launch(aim, power); } });
    const collide = (a, b) => {
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * SR || d === 0) return;
      const nx = dx / d, ny = dy / d, ov = 2 * SR - d; a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv > 0) return;
      const j = -(1 + 0.9) * rv / 2; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny; tone(500, 0.06, { type: 'square', vol: 0.1 }); vibrate(10);
    };
    const step = (dt) => {
      t += dt; msgT -= dt; sweepT -= dt;
      if (phase === 'aim' && !(bot && turn === 1)) {
        if (keys.has('ArrowLeft') || keys.has('KeyA')) aim = clamp(aim - dt * 0.4, -0.35, 0.35);
        if (keys.has('ArrowRight') || keys.has('KeyD')) aim = clamp(aim + dt * 0.4, -0.35, 0.35);
        if (charging) power = Math.min(1, power + dt / 1.6);
      }
      if (phase !== 'slide') return;
      const n = 6, d = dt / n;
      for (let k = 0; k < n; k++) {
        for (const s of stones) {
          if (!s.live) continue; const sp = Math.hypot(s.vx, s.vy); if (sp < 1) { s.vx = s.vy = 0; continue; }
          const mu = s === stones[stones.length - 1] && sweepT > 0 ? MU_SWEEP : MU, ns = Math.max(0, sp - mu * d);
          s.vx *= ns / sp; s.vy *= ns / sp; s.x += s.vx * d; s.y += s.vy * d;
          if (s.y < HOG) s.passedHog = true;
          if (s.x < SR || s.x > LW - SR || s.y < BACK) { s.live = false; }
        }
        for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) if (stones[i].live && stones[j].live) collide(stones[i], stones[j]);
      }
      if (stones.every((s) => !s.live || Math.hypot(s.vx, s.vy) < 1)) settle();
    };
    const settle = () => {
      const s = stones[stones.length - 1];
      if (s.live && !s.passedHog) { s.live = false; msg = 'Pas passée la ligne'; msgT = 1.2; }
      if (s.live && Math.hypot(s.x - HX, s.y - HY) < 5 && s.team === 0) button = true;
      stones = stones.filter((q) => q.live);
      phase = 'wait';
      ctx.timeout(() => {
        if (thrown >= PER * 2) return scoreEnd();
        turn = 1 - turn; phase = 'aim'; power = 0; aim = 0;
        if (bot && turn === 1) ctx.timeout(botThrow, 900);
      }, 700);
    };
    const botThrow = () => {
      if (phase !== 'aim') return;
      const dist = (s) => Math.hypot(s.x - HX, s.y - HY);
      const inHouse = stones.filter((s) => dist(s) < HR + SR).sort((a, b) => dist(a) - dist(b));
      let tx = HX, ty = HY, extra = 0;
      if (inHouse[0]?.team === 0 && R.chance(0.7)) { tx = inHouse[0].x; ty = inHouse[0].y; extra = 120; } // sortie
      else if (R.chance(0.3) && inHouse.length) { ty = HY + 20; } // garde
      const dx = tx - START.x, dy = START.y - ty, d = Math.hypot(dx, dy);
      const ang = Math.atan2(dx, dy) + R.float(-0.025, 0.025);
      const v = Math.sqrt(2 * MU * d) + extra + R.float(-14, 14);
      aim = ang; power = clamp((v - 120) / 330, 0, 1); launch(ang, power);
    };
    const scoreEnd = () => {
      const dist = (s) => Math.hypot(s.x - HX, s.y - HY);
      const inHouse = stones.filter((s) => dist(s) < HR + SR).sort((a, b) => dist(a) - dist(b));
      let pts = 0, team = -1;
      if (inHouse.length) { team = inHouse[0].team; const other = inHouse.find((s) => s.team !== team); for (const s of inHouse) { if (s.team !== team || (other && dist(s) >= dist(other))) break; pts++; } }
      if (team >= 0) { score[team] += pts; if (team === 0 && pts >= 3) house3 = true; msg = `${names[team]} marque ${pts}`; } else msg = 'Manche blanche';
      msgT = 2; (team === 0 || (!bot && team >= 0)) ? sfx.ok() : sfx.bad(); paint();
      ctx.timeout(() => {
        end++; if (end >= ENDS) return finish();
        stones = []; thrown = 0; byTeam = [0, 0]; firstOfEnd = team >= 0 ? team : 1 - firstOfEnd; turn = team >= 0 ? team : firstOfEnd; // l'équipe qui marque commence (sans le marteau)
        phase = 'aim'; paint(); if (bot && turn === 1) ctx.timeout(botThrow, 900);
      }, 2200);
    };
    const finish = () => {
      phase = 'over'; const [a, b] = score;
      if (!bot) return ctx.end({ multi: true, win: true, emoji: '🥌', display: `${a} – ${b}`, title: a === b ? 'Égalité !' : `${a > b ? names[0] : names[1]} gagne !`, label: `${ENDS} manches` });
      const diff = a - b;
      ctx.end({ score: diff, display: `${a} – ${b}`, emoji: diff > 0 ? '🏆' : '🥌', win: diff > 0, title: diff > 0 ? 'Victoire sur la glace !' : diff === 0 ? 'Égalité' : 'L’ordi glisse mieux…', label: diff > 0 ? `Gagné de ${diff} point${diff > 1 ? 's' : ''}` : 'Retente ta chance', record: diff > 0,
        feats: [house3 && 'maison', button && 'bouton', diff > 0 && b === 0 && 'blanchi'].filter(Boolean) });
    };
    const draw = () => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.fillStyle = '#cfe8f5'; g.fillRect(0, 0, view.w, view.h);
      F.begin(g);
      g.fillStyle = '#eef8ff'; g.fillRect(0, 0, LW, LH);
      for (const [r, c] of [[HR, '#3a8bff'], [HR * 0.66, '#fff'], [HR * 0.33, '#ff3d5a'], [8, '#fff']]) { g.fillStyle = c; g.beginPath(); g.arc(HX, HY, r, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(30,60,120,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(HX, 0); g.lineTo(HX, LH); g.moveTo(0, HY); g.lineTo(LW, HY); g.stroke();
      g.strokeStyle = '#ff3d5a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, HOG); g.lineTo(LW, HOG); g.stroke();
      g.strokeStyle = 'rgba(30,60,120,.5)'; g.beginPath(); g.moveTo(0, BACK); g.lineTo(LW, BACK); g.stroke();
      g.fillStyle = 'rgba(30,60,120,.5)'; g.font = '700 11px Outfit, sans-serif'; g.textAlign = 'left'; g.fillText('ligne de jeu', 6, HOG - 6);
      const drawStone = (s) => { g.fillStyle = '#777'; g.beginPath(); g.arc(s.x, s.y, SR, 0, 7); g.fill(); g.fillStyle = COL[s.team]; g.beginPath(); g.arc(s.x, s.y, SR * 0.7, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(s.x - 2, s.y - SR * 0.6, 4, SR * 1.2); };
      for (const s of stones) drawStone(s);
      if (phase === 'aim') {
        const st = { x: START.x, y: START.y, team: turn }; drawStone(st);
        g.setLineDash([6, 8]); g.strokeStyle = 'rgba(30,60,120,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(START.x, START.y); g.lineTo(START.x + Math.sin(aim) * 500, START.y - Math.cos(aim) * 500); g.stroke(); g.setLineDash([]);
        if (power > 0) { g.fillStyle = 'rgba(30,60,120,.2)'; g.fillRect(LW / 2 - 90, LH - 36, 180, 10); g.fillStyle = power > 0.75 ? '#ff3d5a' : '#3ddc97'; g.fillRect(LW / 2 - 90, LH - 36, 180 * power, 10); }
        g.fillStyle = '#1b1450'; g.font = '800 14px Outfit, sans-serif'; g.textAlign = 'center';
        g.fillText(bot && turn === 1 ? 'L’ordi vise…' : `${names[turn]} · tire vers l’arrière depuis la pierre, puis lâche`, LW / 2, LH - 48, LW - 16);
      }
      if (phase === 'slide' && (!bot || turn === 0)) { g.fillStyle = sweepT > 0 ? '#3ddc97' : '#1b1450'; g.font = '800 15px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText(sweepT > 0 ? '🧹 Balayage !' : 'Frotte l’écran pour balayer', LW / 2, LH - 40); }
      // pierres restantes
      for (let tm = 0; tm < 2; tm++) for (let k = 0; k < PER; k++) { g.fillStyle = k < byTeam[tm] ? 'rgba(0,0,0,.12)' : COL[tm]; g.beginPath(); g.arc(tm === 0 ? 14 + k * 16 : LW - 14 - k * 16, LH - 14, 6, 0, 7); g.fill(); }
      if (msgT > 0) { g.fillStyle = 'rgba(27,20,80,.85)'; g.fillRect(0, LH / 2 - 30, LW, 50); g.fillStyle = '#fff'; g.font = '900 24px Outfit, sans-serif'; g.textAlign = 'center'; g.fillText(msg, LW / 2, LH / 2 + 4); }
      F.end(g);
    };
    paint();
    const stop = loop((dt) => { if (phase !== 'over') step(dt); draw(); }); ctx.onCleanup(stop);
  },
};
