import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint } from '../core/keys.js';

const PLAN = [[5, 2, 2, 0], [5, 3, 2, 1], [6, 3, 3, 1], [6, 4, 3, 2], [6, 4, 4, 2], [7, 5, 4, 2], [7, 5, 5, 3], [7, 6, 5, 3]]; // taille, miroirs utiles, cristaux, bombes
const bounce = (m, [dr, dc]) => (m === '/' ? [-dc, -dr] : [dc, dr]);

function trace(n, src, cells) {
  let r = src.r, c = src.c, d = src.d; const pts = [[r + 0.5 - d[0] * 0.5, c + 0.5 - d[1] * 0.5]], lit = new Set(), seen = new Set(); let boom = false;
  for (let k = 0; k < 200; k++) {
    if (r < 0 || r >= n || c < 0 || c >= n) { pts.push([r + 0.5 - d[0] * 0.5, c + 0.5 - d[1] * 0.5]); break; }
    const cell = cells[r * n + c], key = `${r},${c},${d}`; if (seen.has(key)) break; seen.add(key);
    if (cell.t === 'wall') { pts.push([r + 0.5 - d[0] * 0.5, c + 0.5 - d[1] * 0.5]); break; }
    if (cell.t === 'bomb') { boom = true; pts.push([r + 0.5, c + 0.5]); break; }
    if (cell.t === 'gem') lit.add(r * n + c);
    if (cell.t === 'mirror') { pts.push([r + 0.5, c + 0.5]); d = bounce(cell.m, d); }
    r += d[0]; c += d[1];
  }
  return { pts, lit, boom };
}

function generate(R, [n, nm, ng, nb]) {
  for (let tries = 0; tries < 400; tries++) {
    const cells = Array.from({ length: n * n }, () => ({ t: 'empty' }));
    const side = R.int(0, 3), k = R.int(1, n - 2);
    const src = side === 0 ? { r: 0, c: k, d: [1, 0] } : side === 1 ? { r: k, c: n - 1, d: [0, -1] } : side === 2 ? { r: n - 1, c: k, d: [-1, 0] } : { r: k, c: 0, d: [0, 1] };
    // Marche guidée : on pose des miroirs en chemin
    let r = src.r, c = src.c, d = src.d; const path = [], used = new Set(); let mirrors = 0;
    for (let steps = 0; steps < 60; steps++) {
      if (r < 0 || r >= n || c < 0 || c >= n) break; const i = r * n + c;
      if (used.has(i)) break; used.add(i); path.push(i);
      if (mirrors < nm && steps > 0 && R.chance(0.4)) { const m = R.pick(['/', '\\']); cells[i] = { t: 'mirror', m, sol: m }; mirrors++; d = bounce(m, d); }
      r += d[0]; c += d[1];
    }
    if (mirrors < nm) continue;
    const free = path.filter((i) => cells[i].t === 'empty');
    if (free.length < ng) continue;
    for (const i of R.shuffle(free).slice(0, ng)) cells[i] = { t: 'gem' };
    const off = R.shuffle([...Array(n * n).keys()].filter((i) => !used.has(i)));
    for (const i of off.slice(0, nb)) cells[i] = { t: 'bomb' };
    for (const i of off.slice(nb, nb + 2 + Math.floor(n / 3))) cells[i] = { t: 'mirror', m: R.pick(['/', '\\']), decoy: true };
    if (n >= 6) for (const i of off.slice(nb + 4, nb + 5)) cells[i] = { t: 'wall' };
    // Vérification puis mélange
    const ok = trace(n, src, cells); if (ok.boom || ng !== ok.lit.size) continue;
    let par = 0; for (const x of cells) if (x.t === 'mirror' && !x.decoy && R.chance(0.7)) { x.m = x.m === '/' ? '\\' : '/'; par++; }
    if (!par) { const x = cells.find((y) => y.t === 'mirror' && !y.decoy); x.m = x.m === '/' ? '\\' : '/'; par = 1; }
    const now = trace(n, src, cells); if (!now.boom && now.lit.size === ng) continue;
    return { n, cells, src, par, ng };
  }
  return null;
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', chrono = mode === 'chrono';
    const R = mode === 'jour' ? makeRng(daySeed('laser')) : ctx.rng;
    let li = 0, lvl, moves = 0, score = 0, solved = 0, econome = false, rapide = false, busy = false, t0 = 0, timeLeft = 120, over = false, cur = 0;
    const head = h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } });
    const wrap = h('div', { style: { position: 'relative', width: 'min(92vw, calc(100dvh - 290px), 460px)', aspectRatio: '1' } });
    const gridEl = h('div', { style: { position: 'absolute', inset: 0, display: 'grid', gap: '3px' } });
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); Object.assign(svg.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' });
    wrap.append(gridEl, svg);
    const msg = h('div', { style: { minHeight: '22px', fontWeight: 800 } });
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, head, wrap, msg, keyHint(h('span', 'Flèches pour choisir · Espace pour basculer'))));
    const paint = () => {
      const { n, cells, src } = lvl, tr = trace(n, src, cells);
      gridEl.style.gridTemplateColumns = `repeat(${n},1fr)`;
      gridEl.replaceChildren(...cells.map((x, i) => {
        const fs = `clamp(16px, ${34 / n}vw, 34px)`;
        const inner = x.t === 'mirror' ? h('div', { style: { width: '82%', height: '7px', borderRadius: '4px', background: 'linear-gradient(90deg,#c9f6ff,#fff,#9ad8ff)', boxShadow: '0 0 8px rgba(160,230,255,.8)', transform: `rotate(${x.m === '/' ? -45 : 45}deg)`, transition: 'transform .15s' } })
          : x.t === 'gem' ? h('span', { style: { fontSize: fs, filter: tr.lit.has(i) ? 'drop-shadow(0 0 10px #00e5ff)' : 'grayscale(1) brightness(.6)' } }, '💎')
          : x.t === 'bomb' ? h('span', { style: { fontSize: fs } }, '💣') : x.t === 'wall' ? h('span', { style: { fontSize: fs } }, '🧱') : null;
        return h('button', { 'aria-label': x.t === 'mirror' ? 'Miroir' : 'Case', style: { border: 0, padding: 0, borderRadius: '8px', display: 'grid', placeItems: 'center', cursor: x.t === 'mirror' ? 'pointer' : 'default', background: x.t === 'mirror' ? 'rgba(124,92,255,.22)' : 'rgba(255,255,255,.05)', outline: i === cur ? '2px solid #fff' : 'none', outlineOffset: '-2px' }, onclick: () => flip(i) }, inner);
      }));
      const s = 100 / n; svg.setAttribute('viewBox', '0 0 100 100');
      const pts = tr.pts.map(([r, c]) => `${c * s},${r * s}`).join(' ');
      svg.innerHTML = `<polyline points="${pts}" fill="none" stroke="rgba(255,61,90,.35)" stroke-width="${s * 0.28}" stroke-linejoin="round" stroke-linecap="round"/><polyline points="${pts}" fill="none" stroke="#ff3d5a" stroke-width="${s * 0.08}" stroke-linejoin="round"/>` +
        `<text x="${(src.c + 0.5 - src.d[1] * 0.5) * s}" y="${(src.r + 0.5 - src.d[0] * 0.5) * s + s * 0.14}" font-size="${s * 0.45}" text-anchor="middle">🔴</text>`;
      ctx.hud({ pts: chrono ? `✅ ${solved}` : `${score} pts`, m: `🪞 ${moves}` });
      return tr;
    };
    const flip = (i) => {
      if (busy) return; const x = lvl.cells[i]; if (x.t !== 'mirror') return; cur = i;
      x.m = x.m === '/' ? '\\' : '/'; moves++; tone(1000, 0.03, { type: 'triangle', vol: 0.08 }); vibrate(4);
      const tr = paint();
      if (tr.boom) { msg.textContent = '💥 Le laser touche une bombe !'; sfx.bad(); ctx.shake(3); return; }
      msg.textContent = `${tr.lit.size}/${lvl.ng} cristaux allumés`;
      if (tr.lit.size === lvl.ng) win();
    };
    const win = () => {
      busy = true; solved++; const secs = (performance.now() - t0) / 1000; if (moves <= lvl.par) econome = true; if (secs < 5) rapide = true;
      const pts = Math.max(150, Math.round(400 + lvl.ng * 60 - (moves - lvl.par) * 25 - secs * 4)); score += pts;
      sfx.win(); ctx.flash('rgba(0,229,255,.2)'); msg.textContent = chrono ? 'Allumé !' : `Allumé ! +${pts} pts`;
      ctx.timeout(() => { li++; if (!chrono && li >= PLAN.length) finish(); else load(); }, 900);
    };
    const load = () => {
      const p = PLAN[Math.min(li, PLAN.length - 1)]; lvl = generate(R, p) || generate(R, PLAN[0]);
      moves = 0; busy = false; t0 = performance.now(); cur = lvl.cells.findIndex((x) => x.t === 'mirror');
      head.textContent = chrono ? `TABLEAU ${li + 1}` : `TABLEAU ${li + 1}/${PLAN.length} · ${lvl.n}×${lvl.n}`;
      const tr = paint(); msg.textContent = tr.boom ? '💥 Le laser touche une bombe !' : `${tr.lit.size}/${lvl.ng} cristaux allumés`;
    };
    const finish = () => {
      if (over) return; over = true; busy = true;
      const res = chrono ? { score: solved, display: `${solved} tableau${solved > 1 ? 'x' : ''}`, board: 'chrono' } : { score, display: `${score} pts`, board: mode === 'jour' ? 'jour' : null };
      ctx.end({ ...res, emoji: '🔦', title: !chrono && solved === PLAN.length ? 'Physicien de génie' : 'Fin des expériences', label: chrono ? 'en 2 minutes' : `${solved}/${PLAN.length} tableaux`,
        feats: [!chrono && solved === PLAN.length && 'tout', econome && 'econome', rapide && 'rapide'].filter(Boolean) });
    };
    ctx.on(window, 'keydown', (e) => {
      if (!lvl) return; const n = lvl.n, mirrors = lvl.cells.map((x, i) => (x.t === 'mirror' ? i : -1)).filter((i) => i >= 0);
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); return flip(cur); }
      const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.code]; if (!d) return; e.preventDefault();
      // aller au miroir le plus proche dans cette direction
      const r0 = Math.floor(cur / n), c0 = cur % n; let best = null, bd = 1e9;
      for (const i of mirrors) { const r = Math.floor(i / n), c = i % n, dr = r - r0, dc = c - c0; if (dr * d[0] + dc * d[1] <= 0) continue; const dist = Math.abs(dr) + Math.abs(dc) + Math.abs(d[0] ? dc : dr) * 2; if (dist < bd) { bd = dist; best = i; } }
      if (best != null) { cur = best; paint(); }
    });
    if (chrono) ctx.interval(() => { if (over) return; timeLeft--; ctx.hud({ t: `⏱️ ${timeLeft} s` }); if (timeLeft <= 0) finish(); }, 1000);
    load();
  },
};
