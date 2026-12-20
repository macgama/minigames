import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint } from '../core/keys.js';

const SIZES = [4, 4, 5, 5, 6, 6, 7, 7], TIME = 150;
const NB = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/** Chemin hamiltonien aléatoire (Warnsdorff) : les cases non visitées deviennent des murs. */
function makePath(R, n) {
  for (let tries = 0; tries < 200; tries++) {
    const seen = new Set(), path = [];
    let cur = [R.int(0, n - 1), R.int(0, n - 1)];
    const key = ([r, c]) => r * n + c, free = ([r, c]) => r >= 0 && r < n && c >= 0 && c < n && !seen.has(r * n + c);
    while (cur) {
      seen.add(key(cur)); path.push(cur);
      const opts = NB.map(([dr, dc]) => [cur[0] + dr, cur[1] + dc]).filter(free);
      if (!opts.length) break;
      const deg = (p) => NB.map(([dr, dc]) => [p[0] + dr, p[1] + dc]).filter(free).length;
      const m = Math.min(...opts.map(deg)); cur = R.pick(opts.filter((p) => deg(p) === m || R.chance(0.15)));
    }
    if (path.length >= n * n * (n <= 5 ? 0.85 : 0.8) && path.length < n * n + 1) return path.map(key);
  }
  return null;
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', nums = mode === 'numeros';
    const R = mode === 'jour' ? makeRng(daySeed('trait-unique')) : ctx.rng;
    let gi = 0, n, sol, walls, path, marks, score = 0, timeLeft = TIME, backs = 0, clean = false, fastBig = false, busy = false, t0 = 0, done = 0, over = false;
    const head = h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } });
    const gridEl = h('div', { style: { display: 'grid', width: 'min(92vw, calc(100dvh - 280px), 460px)', aspectRatio: '1', gap: '4px', touchAction: 'none', userSelect: 'none' } });
    const msg = h('div', { style: { minHeight: '22px', fontWeight: 800 } });
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, head, gridEl, msg, h('div.btn-row', h('button.btn', { onclick: () => { if (!busy) { path = [sol[0]]; paint(); } } }, '↺ Effacer')), keyHint(h('span', 'Flèches pour tracer, ou pour revenir en arrière'))));
    const adj = (a, b) => Math.abs(Math.floor(a / n) - Math.floor(b / n)) + Math.abs((a % n) - (b % n)) === 1;
    const tryMove = (i) => {
      if (busy || i == null) return;
      const last = path[path.length - 1];
      if (path.length >= 2 && i === path[path.length - 2]) { path.pop(); backs++; tone(300, 0.03, { type: 'square', vol: 0.04 }); return paint(); }
      if (walls.has(i) || path.includes(i) || !adj(last, i)) return;
      path.push(i); tone(400 + path.length * 12, 0.04, { type: 'triangle', vol: 0.08 }); vibrate(3); paint();
      if (path.length === n * n - walls.size) check();
    };
    const check = () => {
      if (nums) { let k = 0; for (const c of path) if (marks.has(c)) { if (marks.get(c) !== ++k) { msg.textContent = 'Les numéros doivent être dans l’ordre !'; sfx.bad(); return; } } }
      busy = true; done++; const secs = (performance.now() - t0) / 1000;
      if (!backs) clean = true; if (n >= 6 && secs < 10) fastBig = true;
      const pts = 100 + n * n * 8; score += pts; sfx.win(); ctx.flash('rgba(255,79,163,.2)'); msg.textContent = `Bravo ! +${pts} pts`; ctx.hud({ pts: `${score} pts` });
      ctx.timeout(() => { gi++; if (gi >= SIZES.length) finish(); else load(); }, 900);
    };
    const cellOf = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); const i = el?.closest?.('[data-i]')?.dataset.i; return i == null ? null : +i; };
    let dragging = false;
    gridEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (busy) return; const i = cellOf(e); if (i == null) return; dragging = true; const k = path.indexOf(i); if (k >= 0 && k < path.length - 1) { path = path.slice(0, k + 1); backs++; paint(); } else tryMove(i); });
    gridEl.addEventListener('pointermove', (e) => { if (dragging) tryMove(cellOf(e)); });
    ctx.on(window, 'pointerup', () => (dragging = false));
    const paint = () => {
      const pos = new Map(path.map((c, k) => [c, k]));
      gridEl.style.gridTemplateColumns = `repeat(${n},1fr)`;
      gridEl.replaceChildren(...Array.from({ length: n * n }, (_, i) => {
        const k = pos.get(i), isEnd = k === path.length - 1, isWall = walls.has(i);
        const prev = k > 0 ? path[k - 1] : null, next = k != null && k < path.length - 1 ? path[k + 1] : null;
        const link = (o) => (o == null ? '' : o === i - 1 ? 'L' : o === i + 1 ? 'R' : o === i - n ? 'U' : 'D');
        const dirs = link(prev) + link(next);
        const bar = (d) => h('div', { style: { position: 'absolute', background: '#fff', borderRadius: '4px', ...(d === 'L' ? { left: 0, right: '50%', top: '40%', bottom: '40%' } : d === 'R' ? { left: '50%', right: 0, top: '40%', bottom: '40%' } : d === 'U' ? { top: 0, bottom: '50%', left: '40%', right: '40%' } : { top: '50%', bottom: 0, left: '40%', right: '40%' }) } });
        return h('div', { 'data-i': i, style: { position: 'relative', borderRadius: '10px', background: isWall ? 'transparent' : k != null ? `hsl(${300 + (k / (n * n)) * 120} 80% 55% / .75)` : 'rgba(255,255,255,.08)', border: isWall ? '2px dashed rgba(255,255,255,.08)' : '0', display: 'grid', placeItems: 'center', fontWeight: 900, fontSize: `clamp(14px, ${30 / n}vw, 26px)` } },
          [...dirs].map(bar), i === sol[0] && h('div', { style: { position: 'absolute', width: '38%', height: '38%', borderRadius: '50%', background: '#fff' } }), isEnd && i !== sol[0] && h('div', { style: { position: 'absolute', width: '30%', height: '30%', borderRadius: '50%', background: '#ffd23f', boxShadow: '0 0 12px #ffd23f' } }),
          marks.has(i) && h('span', { style: { position: 'relative', color: k != null ? '#1b1450' : '#ffd23f' } }, String(marks.get(i))));
      }));
    };
    const load = () => {
      n = SIZES[gi]; sol = makePath(R, n);
      walls = new Set([...Array(n * n).keys()].filter((i) => !sol.includes(i)));
      marks = new Map(); if (nums) { const step = Math.max(3, Math.floor(sol.length / (3 + gi))); let k = 0; for (let j = step; j < sol.length; j += step) marks.set(sol[j], ++k); marks.set(sol[sol.length - 1], ++k); }
      path = [sol[0]]; backs = 0; busy = false; t0 = performance.now();
      head.textContent = `GRILLE ${gi + 1}/${SIZES.length} · ${n}×${n}${nums ? ' · ÉTAPES DANS L’ORDRE' : ''}`; msg.textContent = 'Pars du point blanc ●';
      paint();
    };
    ctx.on(window, 'keydown', (e) => {
      const d = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.code]; if (!d || busy) return; e.preventDefault();
      const last = path[path.length - 1], nx = last + d; if (Math.abs(d) === 1 && Math.floor(nx / n) !== Math.floor(last / n)) return; if (nx < 0 || nx >= n * n) return; tryMove(nx);
    });
    const finish = () => {
      if (over) return; over = true; score += Math.max(0, timeLeft) * 5;
      ctx.end({ score, display: `${score} pts`, emoji: '〰️', board: mode === 'classic' ? null : mode, title: done === SIZES.length ? 'Fil d’Ariane !' : 'Le temps est écoulé', label: `${done}/${SIZES.length} grilles`,
        feats: [done === SIZES.length && 'huit', clean && 'sans', fastBig && 'eclair'].filter(Boolean) });
    };
    ctx.interval(() => { if (over || busy) return; timeLeft--; ctx.hud({ t: `⏱️ ${timeLeft} s` }); if (timeLeft <= 0) finish(); }, 1000);
    ctx.hud({ pts: '0 pts', t: `⏱️ ${TIME} s` });
    load();
  },
};
