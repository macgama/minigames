import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint } from '../core/keys.js';

const PLAN = [[4, 1, 30], [5, 1, 30], [5, 2, 35], [6, 2, 40], [6, 3, 45], [7, 3, 50]];
const DIRS = [[-1, 0, 1, 4], [0, 1, 2, 8], [1, 0, 4, 1], [0, -1, 8, 2]]; // dr, dc, bit, bit opposé (N E S O)
const rot = (m, k) => { for (let i = 0; i < ((k % 4) + 4) % 4; i++) m = ((m << 1) | (m >> 3)) & 15; return m; };

function svgFor(mask, wet, flower) {
  const c = wet ? '#00c2ff' : '#8a94b8', seg = { 1: 'M50 50 L50 0', 2: 'M50 50 L100 50', 4: 'M50 50 L50 100', 8: 'M50 50 L0 50' };
  const d = [1, 2, 4, 8].filter((b) => mask & b).map((b) => seg[b]).join(' ');
  return `<svg viewBox="0 0 100 100" width="100%" height="100%"><path d="${d}" stroke="#1b1f3a" stroke-width="34" stroke-linecap="round" fill="none"/><path d="${d}" stroke="${c}" stroke-width="22" stroke-linecap="round" fill="none"/>${flower ? '' : `<circle cx="50" cy="50" r="13" fill="${c}"/>`}</svg>`;
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', zen = mode === 'zen';
    const R = mode === 'jour' ? makeRng(daySeed('tuyaux')) : ctx.rng;
    let gi = 0, total = 0, n, cells, start, flowers, timeLeft = 0, busy = false, rotations = 0, minRot = 0, t0 = 0, solvedCount = 0, fast = false, econome = false, cur = 0, timerId = 0;
    const head = h('div.faint', { style: { fontSize: '13px', fontWeight: 800, letterSpacing: '.08em' } });
    const info = h('div', { style: { fontWeight: 800, minHeight: '22px' } });
    const bar = h('div.bar', { style: { width: 'min(90vw, 440px)', display: zen ? 'none' : '' } }, h('i', { style: { width: '100%', background: 'linear-gradient(90deg,#00c2ff,#3ddc97)' } }));
    const gridEl = h('div', { style: { display: 'grid', width: 'min(90vw, calc(100dvh - 320px), 440px)', aspectRatio: '1', background: '#5b8c3a', borderRadius: '14px', padding: '6px', boxSizing: 'border-box', position: 'relative' } });
    ctx.stage.append(h('div.center-stage', { style: { gap: '10px' } }, head, bar, gridEl, info, keyHint(h('span', 'Flèches pour choisir · Espace pour tourner'))));
    const at = (r, c) => (r >= 0 && r < n && c >= 0 && c < n ? cells[r * n + c] : null);
    const flow = () => {
      for (const x of cells) x.wet = false;
      const s = cells[start * n]; if (!(rot(s.base, s.rot) & 8)) return;
      const q = [s]; s.wet = true;
      while (q.length) { const x = q.shift(), m = rot(x.base, x.rot); for (const [dr, dc, b, ob] of DIRS) { if (!(m & b)) continue; const y = at(x.r + dr, x.c + dc); if (y && !y.wet && rot(y.base, y.rot) & ob) { y.wet = true; q.push(y); } } }
    };
    const paint = () => {
      flow();
      head.textContent = `JARDIN ${gi + 1}/${PLAN.length} · ${flowers.length} fleur${flowers.length > 1 ? 's' : ''}`;
      info.textContent = zen ? `${rotations} rotation${rotations > 1 ? 's' : ''} · minimum ${minRot}` : `${Math.ceil(timeLeft)} s avant l’ouverture du robinet`;
      gridEl.style.gridTemplateColumns = `repeat(${n},1fr)`;
      gridEl.replaceChildren(...cells.map((x, i) => {
        const b = h('button', { 'aria-label': `Tuyau ${i + 1}`, style: { position: 'relative', border: 0, padding: 0, background: x.flower ? 'rgba(255,79,163,.18)' : 'rgba(0,0,0,.12)', outline: i === cur ? '3px solid #fff' : 'none', outlineOffset: '-3px', cursor: 'pointer', borderRadius: '6px', overflow: 'hidden' }, onclick: () => turn(i) });
        const inner = h('div', { style: { position: 'absolute', inset: 0, transform: `rotate(${x.rot * 90}deg)`, transition: 'transform .12s' }, html: svgFor(x.base, x.wet, x.flower) });
        b.append(inner);
        if (x.flower) b.append(h('span', { style: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: `clamp(16px, ${36 / n}vw, 34px)`, filter: x.wet ? 'none' : 'grayscale(.8)' } }, x.wet ? '🌷' : '🌱'));
        if (i === start * n) b.append(h('span', { style: { position: 'absolute', left: '-2px', top: '50%', transform: 'translateY(-50%)', fontSize: `clamp(12px, ${24 / n}vw, 22px)` } }, '🚰'));
        return b;
      }));
    };
    const turn = (i) => {
      if (busy) return; cur = i; const x = cells[i]; x.rot = (x.rot + 1) % 4; rotations++;
      tone(600, 0.03, { type: 'square', vol: 0.05 }); vibrate(4); paint();
      if (flowers.every((f) => cells[f].wet)) solved();
    };
    const solved = () => {
      busy = true; clearInterval(timerId); solvedCount++;
      const secs = (performance.now() - t0) / 1000; if (secs < 10) fast = true; if (rotations <= minRot) econome = true;
      const pts = zen ? Math.max(150, 1000 - (rotations - minRot) * 15) : Math.round(300 + timeLeft * 20 + flowers.length * 50);
      total += pts; sfx.win(); ctx.flash('rgba(0,194,255,.2)'); info.textContent = `Le jardin est arrosé ! +${pts} pts`; ctx.hud({ pts: `${total} pts` });
      ctx.timeout(next, 1400);
    };
    const flood = () => { busy = true; sfx.bad(); vibrate([40, 30, 40]); ctx.shake(5); info.textContent = '💦 Le robinet s’est ouvert… raté !'; ctx.timeout(next, 1500); };
    const next = () => { gi++; if (gi >= PLAN.length) finish(); else load(); };
    const load = () => {
      const [size, nf, secs] = PLAN[gi]; n = size;
      start = R.int(0, n - 1);
      // Labyrinthe (arbre couvrant) depuis le robinet
      const adj = Array.from({ length: n * n }, () => 0), seen = new Set([start * n]), stack = [start * n];
      while (stack.length) { const i = stack[stack.length - 1], r = Math.floor(i / n), c = i % n; const opts = DIRS.map((d, k) => [r + d[0], c + d[1], k]).filter(([rr, cc]) => rr >= 0 && rr < n && cc >= 0 && cc < n && !seen.has(rr * n + cc)); if (!opts.length) { stack.pop(); continue; } const [rr, cc, k] = R.pick(opts), j = rr * n + cc; adj[i] |= DIRS[k][2]; adj[j] |= DIRS[k][3]; seen.add(j); stack.push(j); }
      // Parents pour retrouver les chemins
      const par = new Map([[start * n, -1]]), q = [start * n], depth = new Map([[start * n, 0]]);
      while (q.length) { const i = q.shift(), r = Math.floor(i / n), c = i % n; for (const [dr, dc, b] of DIRS) if (adj[i] & b) { const j = (r + dr) * n + c + dc; if (!par.has(j)) { par.set(j, i); depth.set(j, depth.get(i) + 1); q.push(j); } } }
      const leaves = [...par.keys()].filter((i) => i !== start * n && [1, 2, 4, 8].filter((b) => adj[i] & b).length === 1).sort((a, b) => depth.get(b) - depth.get(a));
      flowers = R.shuffle(leaves.slice(0, Math.max(nf, Math.ceil(leaves.length / 2)))).slice(0, nf);
      const keep = new Set(); for (const f of flowers) { let i = f; while (i !== -1) { keep.add(i); i = par.get(i); } }
      cells = Array.from({ length: n * n }, (_, i) => {
        let base;
        if (keep.has(i)) { base = 0; const r = Math.floor(i / n), c = i % n; for (const [dr, dc, b] of DIRS) if (adj[i] & b && keep.has((r + dr) * n + c + dc)) base |= b; if (i === start * n) base |= 8; }
        else base = R.pick([5, 3, 6, 7, 1]);
        return { r: Math.floor(i / n), c: i % n, base, rot: R.int(0, 3), flower: flowers.includes(i), wet: false, needed: keep.has(i) };
      });
      // Rotations minimales (en tenant compte des symétries)
      minRot = 0; for (const x of cells) if (x.needed) { const target = x.base; let best = 4; for (let k = 0; k < 4; k++) if (rot(x.base, x.rot + k) === target) { best = k; break; } minRot += best; }
      if (flowers.every((f) => { flow(); return cells[f].wet; })) { cells[flowers[0]].rot = (cells[flowers[0]].rot + 1) % 4; minRot++; }
      rotations = 0; busy = false; cur = start * n; t0 = performance.now(); timeLeft = secs;
      clearInterval(timerId);
      if (!zen) { timerId = setInterval(() => { if (busy || !ctx.alive) return; timeLeft -= 0.1; bar.firstChild.style.width = `${Math.max(0, (timeLeft / secs) * 100)}%`; if (Math.abs(timeLeft - Math.round(timeLeft)) < 0.05) info.textContent = `${Math.ceil(timeLeft)} s avant l’ouverture du robinet`; if (timeLeft <= 0) flood(); }, 100); ctx.onCleanup(() => clearInterval(timerId)); }
      paint(); ctx.hud({ pts: `${total} pts` });
    };
    const finish = () => {
      busy = true; clearInterval(timerId);
      ctx.end({ score: total, display: `${total} pts`, emoji: '🚰', board: mode === 'classic' ? null : mode, title: solvedCount === PLAN.length ? 'Main verte !' : solvedCount >= 3 ? 'Jardin bien arrosé' : 'Ça fuit de partout', label: `${solvedCount}/${PLAN.length} jardins arrosés`,
        feats: [fast && 'eclair', econome && 'econome', solvedCount === PLAN.length && 'tout'].filter(Boolean) });
    };
    ctx.on(window, 'keydown', (e) => {
      if (!n) return; const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.code];
      if (mv) { e.preventDefault(); const nx = cur + mv; if (nx >= 0 && nx < n * n && !(Math.abs(mv) === 1 && Math.floor(nx / n) !== Math.floor(cur / n))) { cur = nx; paint(); } }
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); turn(cur); }
    });
    load();
  },
};
