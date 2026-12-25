import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { createCanvas, loop, roundRect } from '../core/canvas.js';
import { daySeed, fitField } from './kit.js';
import { h } from '../core/dom.js';
import { keyHint } from '../core/keys.js';

const N = 8, C = 40, GX = 20, GY = 16, LW = 360, LH = 560, TRAY_Y = 380;
const SHAPES = [
  [[0, 0]], [[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0], [0, 1], [0, 2], [0, 3]], [[0, 0], [1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]], [[0, 0], [0, 1], [1, 1]], [[1, 0], [0, 1], [1, 1]],
  [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[1, 0], [1, 1], [0, 2], [1, 2]], [[0, 0], [1, 0], [2, 0], [1, 1]], [[0, 0], [1, 0], [1, 1], [2, 1]], [[0, 0], [0, 1], [1, 1], [1, 2]],
  [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]],
];
const COLORS = ['#ff5c7a', '#ffb547', '#ffe600', '#0b9a45', '#4cc9f0', '#7c5cff', '#ff4fa3', '#00d1b2'];

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', chrono = mode === 'chrono';
    const R = mode === 'jour' ? makeRng(daySeed('blocs')) : ctx.rng;
    const view = createCanvas(ctx.stage); ctx.onCleanup(view.destroy);
    const { g } = view; const F = fitField(view, LW, LH);
    ctx.stage.append(h('div', { style: { position: 'absolute', bottom: '6px', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none' } }, keyHint(h('span', '1 2 3 : choisir · flèches : déplacer · Espace : poser'))));
    const grid = Array(N * N).fill(null);
    let tray = [], score = 0, placed = 0, combo = 0, maxLines = 0, cleared = false, over = false, time = 180, flashes = [];
    let drag = null, sel = -1, cur = [0, 0];
    const newTray = () => { tray = [0, 1, 2].map(() => { const s = SHAPES[R.int(0, SHAPES.length - 1)]; return { s, col: R.pick(COLORS), w: Math.max(...s.map((p) => p[0])) + 1, hh: Math.max(...s.map((p) => p[1])) + 1 }; }); };
    const fits = (p, gx, gy) => p.s.every(([x, y]) => { const X = gx + x, Y = gy + y; return X >= 0 && Y >= 0 && X < N && Y < N && !grid[Y * N + X]; });
    const anyFit = (p) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(p, x, y)) return true; return false; };
    const slotX = (i) => 20 + i * 110 + 55;
    const paint = () => ctx.hud({ s: `${score} pts`, c: combo > 1 ? `🔥 x${combo}` : null, t: chrono ? `⏱️ ${Math.ceil(time)} s` : null });
    const place = (i, gx, gy) => {
      const p = tray[i]; if (!p || !fits(p, gx, gy)) return false;
      for (const [x, y] of p.s) grid[(gy + y) * N + gx + x] = p.col;
      tray[i] = null; placed++; score += p.s.length; tone(500, 0.05, { type: 'triangle', vol: 0.1 });
      const rows = [], cols = [];
      for (let k = 0; k < N; k++) { if ([...Array(N).keys()].every((j) => grid[k * N + j])) rows.push(k); if ([...Array(N).keys()].every((j) => grid[j * N + k])) cols.push(k); }
      const lines = rows.length + cols.length;
      if (lines) {
        for (const r of rows) for (let j = 0; j < N; j++) { flashes.push({ x: j, y: r, col: grid[r * N + j], t: 0.4 }); grid[r * N + j] = null; }
        for (const c of cols) for (let j = 0; j < N; j++) { if (grid[j * N + c]) flashes.push({ x: c, y: j, col: grid[j * N + c], t: 0.4 }); grid[j * N + c] = null; }
        combo++; maxLines = Math.max(maxLines, lines);
        const pts = 100 * lines * (lines + 1) / 2 * Math.min(4, combo);
        score += pts; if (chrono) time += 4 * lines; sfx.combo(Math.min(8, combo + lines)); vibrate(20 * lines);
        const [px, py] = [F.ox + (GX + (gx + p.w / 2) * C) * F.s, F.oy + (GY + gy * C) * F.s];
        ctx.pop(`+${pts}${lines > 1 ? ` · ${lines} lignes !` : ''}`, px, py, '#ffd23f', lines > 1 ? 30 : 24);
        if (grid.every((c) => !c)) { cleared = true; score += 500; ctx.pop('Table rase ! +500', view.w / 2, view.h / 3, '#3ddc97', 32); sfx.win(); }
      } else combo = 0;
      if (tray.every((t) => !t)) newTray();
      paint();
      if (!tray.some((t) => t && anyFit(t))) ctx.timeout(() => finish('Plus de place !'), 600);
      return true;
    };
    const finish = (why) => {
      if (over) return; over = true; sfx.lose();
      ctx.end({ score, display: `${score} pts`, emoji: '🟪', board: mode === 'classic' ? null : mode, title: why, label: `${placed} pièces posées · meilleur coup ${maxLines} ligne${maxLines > 1 ? 's' : ''}`,
        feats: [maxLines >= 3 && 'combo', cleared && 'vide', placed >= 100 && 'cent'].filter(Boolean) });
    };
    const cellAt = (p, lx, ly) => [Math.round((lx - GX) / C - p.w / 2), Math.round((ly - GY) / C - p.hh / 2)];
    ctx.on(view.canvas, 'pointerdown', (e) => {
      if (over) return; const l = F.local(e);
      if (l.y < TRAY_Y - 10) return;
      const i = Math.max(0, Math.min(2, Math.floor((l.x - 20) / 110))); if (!tray[i]) return;
      drag = { i, x: l.x, y: l.y }; sel = -1; view.canvas.setPointerCapture?.(e.pointerId); tone(800, 0.03, { vol: 0.05 });
    });
    ctx.on(view.canvas, 'pointermove', (e) => { if (drag) { const l = F.local(e); drag.x = l.x; drag.y = l.y; } });
    ctx.on(view.canvas, 'pointerup', () => {
      if (!drag) return; const p = tray[drag.i], [gx, gy] = cellAt(p, drag.x, drag.y - 70);
      if (!place(drag.i, gx, gy)) tone(200, 0.06, { type: 'square', vol: 0.05 });
      drag = null;
    });
    ctx.on(window, 'keydown', (e) => {
      if (over) return; const d = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code);
      if (d >= 0) { const i = d % 3; if (tray[i]) { sel = i; cur = [Math.min(cur[0], N - tray[i].w), Math.min(cur[1], N - tray[i].hh)]; } return; }
      if (sel < 0 && /^Arrow|Space|Enter/.test(e.code)) { sel = tray.findIndex((t) => t); }
      const p = tray[sel]; if (!p) return;
      const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
      if (mv) { e.preventDefault(); cur = [Math.max(0, Math.min(N - p.w, cur[0] + mv[0])), Math.max(0, Math.min(N - p.hh, cur[1] + mv[1]))]; }
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (place(sel, cur[0], cur[1])) sel = tray.findIndex((t) => t); else tone(200, 0.06, { type: 'square', vol: 0.05 }); }
    });
    const block = (x, y, s, col, a = 1) => { g.globalAlpha = a; g.fillStyle = col; roundRect(g, x + 1.5, y + 1.5, s - 3, s - 3, s * 0.18); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; roundRect(g, x + 4, y + 4, s - 8, (s - 8) * 0.35, s * 0.1); g.fill(); g.globalAlpha = 1; };
    const draw = (dt) => {
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); g.clearRect(0, 0, view.w, view.h); F.begin(g);
      g.fillStyle = 'rgba(255,255,255,.05)'; roundRect(g, GX - 6, GY - 6, N * C + 12, N * C + 12, 14); g.fill();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const c = grid[y * N + x]; if (c) block(GX + x * C, GY + y * C, C, c); else { g.fillStyle = 'rgba(255,255,255,.06)'; roundRect(g, GX + x * C + 2, GY + y * C + 2, C - 4, C - 4, 6); g.fill(); }
      }
      flashes = flashes.filter((f) => (f.t -= dt) > 0); for (const f of flashes) { const k = f.t / 0.4; block(GX + f.x * C + (1 - k) * C / 2, GY + f.y * C + (1 - k) * C / 2, C * k, f.col, k); }
      // aperçu
      let ghost = null;
      if (drag) { const p = tray[drag.i], [gx, gy] = cellAt(p, drag.x, drag.y - 70); ghost = [p, gx, gy]; }
      else if (sel >= 0 && tray[sel]) ghost = [tray[sel], cur[0], cur[1]];
      if (ghost) { const [p, gx, gy] = ghost, ok = fits(p, gx, gy); if (ok || !drag) for (const [x, y] of p.s) { const X = gx + x, Y = gy + y; if (X >= 0 && Y >= 0 && X < N && Y < N) block(GX + X * C, GY + Y * C, C, ok ? p.col : '#ff3d5a', 0.35); } }
      // plateau de pièces
      for (let i = 0; i < 3; i++) {
        const p = tray[i]; if (!p) continue; const s = 26, cx = slotX(i), cy = TRAY_Y + 75;
        if (sel === i) { g.strokeStyle = '#ffd23f'; g.lineWidth = 3; roundRect(g, cx - 52, TRAY_Y + 5, 104, 140, 14); g.stroke(); }
        if (drag?.i === i) continue;
        const fit = anyFit(p);
        for (const [x, y] of p.s) block(cx - p.w * s / 2 + x * s, cy - p.hh * s / 2 + y * s, s, p.col, fit ? 1 : 0.3);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.font = '700 12px system-ui'; g.textAlign = 'center'; g.fillText(String(i + 1), cx, TRAY_Y + 158);
      }
      if (drag) { const p = tray[drag.i]; for (const [x, y] of p.s) block(drag.x - p.w * C / 2 + x * C, drag.y - 70 - p.hh * C / 2 + y * C, C, p.col, 0.9); }
      F.end(g);
    };
    newTray(); paint();
    const stop = loop((dt) => {
      if (chrono && !over) { const before = Math.ceil(time); time -= dt; if (Math.ceil(time) !== before) { paint(); if (time <= 5 && time > 0) sfx.tick(); } if (time <= 0) finish('Temps écoulé !'); }
      draw(dt);
    });
    ctx.onCleanup(stop);
  },
};
