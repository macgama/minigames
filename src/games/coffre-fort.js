import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { createCanvas, loop } from '../core/canvas.js';
import { daySeed } from './kit.js';
import { keyHint } from '../core/keys.js';

const N = 40, SAFES = 5;
const cdist = (a, b) => { const d = Math.abs(((a - b) % N + N) % N); return Math.min(d, N - d); };

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', silent = mode === 'silence';
    const R = mode === 'jour' ? makeRng(daySeed('coffre')) : ctx.rng;
    const combos = Array.from({ length: SAFES }, () => { const c = [R.int(0, N - 1)]; while (c.length < 3) { const v = R.int(0, N - 1); if (cdist(v, c[c.length - 1]) >= 6) c.push(v); } return c; });
    const view = createCanvas(ctx.stage); ctx.onCleanup(view.destroy);
    const { g, canvas } = view; canvas.style.touchAction = 'none';
    const okBtn = h('button.btn.btn-primary.btn-lg', { onclick: () => validate() }, '🔓 Valider ce chiffre');
    ctx.stage.append(h('div', { style: { position: 'absolute', bottom: '14px', left: 0, right: 0, display: 'grid', justifyItems: 'center', gap: '6px' } }, okBtn, keyHint(h('span', '← → : tourner (Maj = lent) · Espace : valider'))));
    let safe = 0, digit = 0, val = R.int(0, N - 1), last = Math.round(val), alarms = 0, score = 0, errsSafe = 0, totalErr = 0, t0 = performance.now(), quick = false, opened = 0;
    let jitter = 0, glow = 0, clunk = 0, busy = false, msg = '', msgT = 0, found = [];
    const paint = () => ctx.hud({ c: `🔐 ${safe + 1}/${SAFES}`, s: `${score} pts`, a: `🚨 ${'●'.repeat(alarms)}${'○'.repeat(3 - alarms)}` });
    const target = () => combos[safe][digit];
    const span = () => Math.max(3, 7 - safe); // plus le coffre est solide, plus les indices sont discrets
    const tickAt = (k) => {
      const d = cdist(k, target());
      if (d === 0) { clunk = 1; vibrate(silent ? 35 : 25); if (!silent) tone(140, 0.09, { type: 'square', vol: 0.18 }); }
      else if (!silent) tone(d <= span() ? 900 + (span() - d) * 80 : 700, 0.015, { type: 'square', vol: d <= span() ? 0.05 + (span() - d) * 0.012 : 0.025 });
      if (d <= span()) jitter = Math.max(jitter, (span() - d + 1) / (span() + 1));
    };
    const turn = (dv) => {
      if (busy) return; val = ((val + dv) % N + N) % N;
      const k = Math.round(val) % N;
      if (k !== last) { // passe par toutes les graduations intermédiaires
        const dir = Math.sign(dv) || 1; let x = last;
        for (let s = 0; s < N && x !== k; s++) { x = ((x + dir) % N + N) % N; tickAt(x); }
        last = k;
      }
    };
    const validate = () => {
      if (busy) return; const k = Math.round(val) % N;
      if (k === target()) {
        found.push(k); sfx.ok(); glow = 1; digit++;
        if (digit >= 3) {
          const secs = (performance.now() - t0) / 1000, pts = Math.max(150, 400 + Math.max(0, Math.round(500 - secs * 15)) - errsSafe * 150);
          score += pts; opened++; if (secs < 12) quick = true; sfx.win(); vibrate([30, 40, 30, 40, 80]); busy = true; msg = `Coffre ouvert ! +${pts}`; msgT = 1.6; paint();
          ctx.timeout(() => { safe++; digit = 0; errsSafe = 0; found = []; busy = false; t0 = performance.now(); if (safe >= SAFES) finish(); else paint(); }, 1600);
        }
      } else {
        alarms++; errsSafe++; totalErr++; sfx.bad(); ctx.shake(6); vibrate([90, 50, 90]); msg = alarms >= 3 ? 'ALARME ! La police arrive 🚓' : 'Mauvais chiffre… l’alarme monte'; msgT = 1.5; paint();
        if (alarms >= 3) { busy = true; ctx.timeout(finish, 1500); }
      }
    };
    const finish = () => ctx.end({ score, display: `${score} pts`, emoji: alarms >= 3 ? '🚓' : '🔐', board: mode === 'classic' ? null : mode,
      title: alarms >= 3 ? 'Pris la main dans le coffre !' : totalErr === 0 ? 'Gentleman cambrioleur !' : 'Butin récupéré', label: `${opened}/${SAFES} coffres ouverts · ${totalErr} erreur${totalErr > 1 ? 's' : ''}`,
      feats: [opened === SAFES && totalErr === 0 && 'gentleman', quick && 'eclair', silent && opened === SAFES && 'silence'].filter(Boolean) });
    // Molette : on tourne en glissant autour du centre
    let drag = null;
    const center = () => ({ x: view.w / 2, y: view.h * 0.4 });
    ctx.on(canvas, 'pointerdown', (e) => { const p = view.pos(e), c = center(); drag = Math.atan2(p.y - c.y, p.x - c.x); canvas.setPointerCapture?.(e.pointerId); });
    ctx.on(canvas, 'pointermove', (e) => {
      if (drag == null) return; const p = view.pos(e), c = center(), a = Math.atan2(p.y - c.y, p.x - c.x);
      let d = a - drag; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; drag = a;
      turn(-d / (2 * Math.PI) * N);
    });
    const endDrag = () => { drag = null; val = Math.round(val) % N; };
    ctx.on(canvas, 'pointerup', endDrag); ctx.on(canvas, 'pointercancel', endDrag);
    ctx.on(window, 'keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowDown') { e.preventDefault(); turn(-1); }
      else if (e.code === 'ArrowRight' || e.code === 'ArrowUp') { e.preventDefault(); turn(1); }
      else if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); validate(); }
    });
    const draw = (dt) => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.clearRect(0, 0, view.w, view.h);
      const c = center(), r = Math.min(view.w * 0.36, view.h * 0.24);
      jitter = Math.max(0, jitter - dt * 1.5); glow = Math.max(0, glow - dt); clunk = Math.max(0, clunk - dt * 4); msgT = Math.max(0, msgT - dt);
      // porte du coffre
      g.fillStyle = '#3a4258'; g.beginPath(); g.roundRect?.(c.x - r * 1.25, c.y - r * 1.25, r * 2.5, r * 3.05, 26); g.fill();
      g.strokeStyle = '#596482'; g.lineWidth = 4; g.stroke();
      // cadran
      const rot = -(val / N) * Math.PI * 2;
      g.save(); g.translate(c.x, c.y);
      g.fillStyle = '#1e2433'; g.beginPath(); g.arc(0, 0, r * 1.08, 0, 7); g.fill();
      g.rotate(rot);
      const grad = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r); grad.addColorStop(0, '#e9edf5'); grad.addColorStop(1, '#9aa4c6');
      g.fillStyle = grad; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
      g.fillStyle = '#1e2433'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI * 2 - Math.PI / 2, big = k % 5 === 0;
        g.save(); g.rotate(a + Math.PI / 2); g.fillRect(-1.5, -r + 4, 3, big ? 16 : 8);
        if (big) { g.font = `800 ${r * 0.13}px system-ui`; g.fillText(String(k), 0, -r + 32); }
        g.restore();
      }
      g.fillStyle = '#596482'; g.beginPath(); g.arc(0, 0, r * 0.32, 0, 7); g.fill();
      g.fillStyle = '#c8cfe0'; g.beginPath(); g.arc(0, 0, r * 0.12, 0, 7); g.fill();
      g.restore(); g.textAlign = 'center'; g.textBaseline = 'middle';
      // repère
      g.fillStyle = '#ff3d5a'; g.beginPath(); g.moveTo(c.x, c.y - r - 4); g.lineTo(c.x - 10, c.y - r - 22); g.lineTo(c.x + 10, c.y - r - 22); g.fill();
      // stéthoscope : aiguille qui tremble près du bon chiffre
      const gx = c.x, gy = c.y + r * 1.6, gr = r * 0.4;
      g.fillStyle = '#1e2433'; g.beginPath(); g.arc(gx, gy, gr, Math.PI, 0); g.fill();
      const lvl = Math.min(1, jitter * 0.85 + clunk * 0.6), shake = (Math.random() - 0.5) * jitter * 0.35;
      const na = Math.PI + 0.15 + lvl * (Math.PI - 0.3) + shake;
      g.strokeStyle = clunk > 0.3 ? '#3ddc97' : '#ffd23f'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + Math.cos(na) * gr * 0.9, gy + Math.sin(na) * gr * 0.9); g.stroke();
      g.fillStyle = '#9aa4c6'; g.font = '700 12px system-ui'; g.fillText(silent ? '🤫 écoute avec les yeux' : '🩺 écoute', gx, gy + 14);
      // chiffres trouvés
      for (let i = 0; i < 3; i++) {
        const x = c.x + (i - 1) * 54, y = Math.max(24, c.y - r * 1.25 - 30);
        g.fillStyle = i < found.length ? 'rgba(61,220,151,.3)' : i === digit ? 'rgba(255,210,63,.25)' : 'rgba(255,255,255,.08)';
        g.beginPath(); g.roundRect?.(x - 22, y - 18, 44, 36, 10); g.fill();
        g.fillStyle = '#fff'; g.font = '900 20px system-ui'; g.fillText(i < found.length ? String(found[i]) : i === digit ? String(Math.round(val) % N) : '?', x, y + 1);
      }
      if (glow > 0) { g.fillStyle = `rgba(61,220,151,${glow * 0.25})`; g.fillRect(0, 0, view.w, view.h); }
      if (msgT > 0) { g.globalAlpha = Math.min(1, msgT * 2); g.fillStyle = alarms >= 3 ? '#ff3d5a' : '#fff'; g.font = '900 22px system-ui'; g.fillText(msg, c.x, c.y); g.globalAlpha = 1; }
    };
    paint(); const stop = loop(draw); ctx.onCleanup(stop);
  },
};
