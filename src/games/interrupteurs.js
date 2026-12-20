import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint } from '../core/keys.js';

const PLAN = [[3, 3], [3, 4], [4, 5], [4, 6], [5, 7], [5, 9]];

const neigh = (n, i, diag) => {
  const r = Math.floor(i / n), c = i % n, out = [i];
  const dirs = diag ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of dirs) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc); }
  return out;
};

/** Nombre minimal de coups (élimination de Gauss sur GF(2) + parcours du noyau). */
export function minMoves(n, state, diag) {
  const N = n * n, rows = [];
  for (let i = 0; i < N; i++) { const row = new Uint8Array(N + 1); for (let j = 0; j < N; j++) if (neigh(n, j, diag).includes(i)) row[j] = 1; row[N] = state[i] ? 1 : 0; rows.push(row); }
  const piv = []; let r = 0;
  for (let c = 0; c < N && r < N; c++) {
    let p = -1; for (let k = r; k < N; k++) if (rows[k][c]) { p = k; break; } if (p < 0) continue;
    [rows[r], rows[p]] = [rows[p], rows[r]];
    for (let k = 0; k < N; k++) if (k !== r && rows[k][c]) for (let j = c; j <= N; j++) rows[k][j] ^= rows[r][j];
    piv.push(c); r++;
  }
  for (let k = r; k < N; k++) if (rows[k][N]) return Infinity;
  const free = []; for (let c = 0; c < N; c++) if (!piv.includes(c)) free.push(c);
  let best = Infinity;
  const lim = Math.min(1 << free.length, 4096);
  for (let m = 0; m < lim; m++) {
    const x = new Uint8Array(N); free.forEach((f, k) => (x[f] = (m >> k) & 1));
    for (let k = r - 1; k >= 0; k--) { const c = piv[k]; let v = rows[k][N]; for (let j = c + 1; j < N; j++) if (rows[k][j]) v ^= x[j]; x[c] = v; }
    best = Math.min(best, x.reduce((a, b) => a + b, 0));
  }
  return best;
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', diag = mode === 'diag';
    const R = mode === 'jour' ? makeRng(daySeed('interrupteurs')) : ctx.rng;
    let gi = 0, total = 0, state, n, moves, opt, t0, cur = 0, optimal = false, fast = false, busy = false, initial;
    const head = h('div.faint', { style: { fontSize: '13px', fontWeight: 800, letterSpacing: '.08em' } });
    const info = h('div', { style: { fontWeight: 800, minHeight: '22px' } });
    const gridEl = h('div', { style: { display: 'grid', gap: '8px', width: 'min(90vw, calc(100dvh - 330px), 440px)', aspectRatio: '1' } });
    const btns = h('div.btn-row', h('button.btn', { onclick: () => { if (busy) return; state = initial.slice(); moves = 0; sfx.click(); paint(); } }, '↺ Recommencer'), h('button.btn.btn-ghost', { onclick: () => finish() }, 'Terminer'));
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, head, gridEl, info, btns, keyHint(h('span', 'Flèches pour choisir · Espace pour basculer'))));
    const paint = () => {
      head.textContent = `GRILLE ${gi + 1}/${PLAN.length} · ${n}×${n}${diag ? ' · DIAGONALES' : ''}`;
      info.textContent = `${moves} coup${moves > 1 ? 's' : ''} · minimum possible : ${opt}`;
      gridEl.style.gridTemplateColumns = `repeat(${n},1fr)`;
      gridEl.replaceChildren(...state.map((on, i) => h('button', { 'aria-label': `Case ${i + 1} ${on ? 'allumée' : 'éteinte'}`, style: {
        border: i === cur ? '3px solid #fff' : '3px solid transparent', borderRadius: '16px', cursor: 'pointer', fontSize: 'clamp(20px,6vw,36px)', transition: 'background .15s, box-shadow .15s',
        background: on ? 'radial-gradient(circle at 50% 40%, #fff6c2, #ffd23f 45%, #ff9f1a)' : 'rgba(255,255,255,.06)', boxShadow: on ? '0 0 22px rgba(255,210,63,.7)' : 'inset 0 0 0 1px rgba(255,255,255,.08)' },
        onclick: () => press(i) }, on ? '💡' : '')));
      ctx.hud({ pts: `${total} pts` });
    };
    const press = (i) => {
      if (busy) return; cur = i; moves++;
      for (const j of neigh(n, i, diag)) state[j] = !state[j];
      tone(state[i] ? 880 : 440, 0.05, { type: 'triangle', vol: 0.1 }); vibrate(5); paint();
      if (state.every((x) => !x)) solved();
    };
    const solved = () => {
      busy = true; const secs = (performance.now() - t0) / 1000;
      const pts = Math.max(100, Math.round(1000 - (moves - opt) * 30 - secs * 5));
      if (moves === opt) optimal = true; if (secs < 15) fast = true;
      total += pts; sfx.win(); ctx.flash('rgba(255,210,63,.2)'); info.textContent = `Éteint ! +${pts} pts${moves === opt ? ' · coups optimaux 🧠' : ''}`; ctx.hud({ pts: `${total} pts` });
      ctx.timeout(() => { gi++; if (gi >= PLAN.length) finish(true); else load(); }, 1300);
    };
    const load = () => {
      [n] = PLAN[gi]; const k = PLAN[gi][1];
      do { state = Array(n * n).fill(false); for (const i of R.shuffle([...Array(n * n).keys()]).slice(0, k)) for (const j of neigh(n, i, diag)) state[j] = !state[j]; opt = minMoves(n, state, diag); } while (opt < 2 || opt === Infinity);
      initial = state.slice(); moves = 0; cur = 0; t0 = performance.now(); busy = false; paint();
    };
    const finish = (all = false) => {
      if (!ctx.alive) return; busy = true;
      ctx.end({ score: total, display: `${total} pts`, emoji: '💡', board: mode === 'classic' ? null : mode, title: all ? 'Black-out total !' : gi >= 3 ? 'Bien éclairé' : 'Encore de la lumière…', label: `${gi} grille${gi > 1 ? 's' : ''} éteinte${gi > 1 ? 's' : ''}`,
        feats: [optimal && 'optimal', fast && 'rapide', all && 'tout'].filter(Boolean) });
    };
    ctx.on(window, 'keydown', (e) => {
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.code];
      if (mv) { e.preventDefault(); const nx = cur + mv; if (nx >= 0 && nx < n * n && !(Math.abs(mv) === 1 && Math.floor(nx / n) !== Math.floor(cur / n))) { cur = nx; paint(); } }
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); press(cur); }
    });
    load();
  },
};
