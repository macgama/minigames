import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint } from '../core/keys.js';

// Dessins vérifiés : chacun se résout ligne par ligne, sans deviner.
const P5 = {
  "un cœur": ['.#.#.','#####','#####','.###.','..#..'],
  "une maison": ['..#..','.###.','#####','.#.#.','.###.'],
  "une flèche": ['..#..','.###.','#.#.#','..#..','..#..'],
  "une tasse": ['.....','####.','#####','####.','.##..'],
  "un sapin": ['..#..','.###.','..#..','#####','..#..'],
  "un champignon": ['.###.','#####','#.#.#','.###.','.###.'],
  "un poisson": ['.....','.##.#','#####','.##.#','.....'],
  "une étoile": ['..#..','#####','.###.','.#.#.','#...#'],
  "une note": ['..###','..#.#','..#.#','###.#','##.##'],
};
const P8 = {
  "un chat": ['#......#','##....##','########','#.####.#','########','###..###','.######.','..####..'],
  "une fusée": ['...##...','..####..','..####..','..#..#..','..####..','.######.','########','##.##.##'],
  "un sablier": ['########','.######.','..####..','...##...','...##...','..#..#..','.######.','########'],
  "une maison": ['...##...','..####..','.######.','########','.######.','.##..##.','.##..##.','.######.'],
  "une couronne": ['#..##..#','##.##.##','########','########','.#.##.#.','.######.','.######.','........'],
  "un smiley": ['..####..','.######.','##.##.##','########','#.####.#','##....##','.######.','..####..'],
  "un cœur": ['.##..##.','########','########','########','.######.','..####..','...##...','........'],
  "une fleur": ['..####..','.##..##.','.##..##.','..####..','...##...','##.##.##','.######.','...##...'],
  "un robot": ['.######.','.#.##.#.','.######.','..####..','########','#.####.#','..#..#..','.##..##.'],
  "un parapluie": ['...##...','.######.','########','########','...##...','...##...','.#.##...','.###....'],
  "une tortue": ['........','..####..','.######.','#.#..#.#','########','.#.##.#.','.##..##.','........'],
};

const clues = (line) => { const o = []; let k = 0; for (const c of line) { if (c) k++; else if (k) { o.push(k); k = 0; } } if (k) o.push(k); return o.length ? o : [0]; };

export default {
  start(ctx) {
    const mode = ctx.mode || 'cinq';
    const R = mode === 'jour' ? makeRng(daySeed('pixel-logique')) : ctx.rng;
    const big = mode === 'huit', plan = big ? R.shuffle(Object.entries(P8)).slice(0, 3) : mode === 'jour' ? [...R.shuffle(Object.entries(P5)).slice(0, 2), R.pick(Object.entries(P8))] : R.shuffle(Object.entries(P5)).slice(0, 4);
    let gi = 0, total = 0, sol, n, cells, errors = 0, errGame = 0, t0, pen = 0, markMode = false, cur = 0, busy = false, done8 = 0, fast5 = false;
    const head = h('div.faint', { style: { fontSize: '13px', fontWeight: 800, letterSpacing: '.08em' } });
    const info = h('div', { style: { fontWeight: 800, minHeight: '22px' } });
    const board = h('div', { style: { display: 'grid', width: 'min(94vw, calc(100dvh - 300px), 460px)', aspectRatio: '1', userSelect: 'none' } });
    const modeBtn = h('button.btn', { onclick: () => { markMode = !markMode; paintMode(); } });
    const paintMode = () => { modeBtn.textContent = markMode ? '✖️ Marquer le vide' : '⬛ Noircir'; modeBtn.style.background = markMode ? 'rgba(255,61,90,.25)' : ''; };
    ctx.stage.append(h('div.center-stage', { style: { gap: '10px' } }, head, board, info, h('div.btn-row', modeBtn), keyHint(h('span', 'Flèches · Espace noircir · X marquer'))));
    paintMode();
    const act = (i, mark) => {
      if (busy) return; cur = i; const c = cells[i]; if (c.v) return;
      const filled = sol[i];
      if (mark) { if (filled) { c.v = 1; err(i); } else { c.v = -1; tone(300, 0.03, { type: 'square', vol: 0.04 }); } }
      else if (filled) { c.v = 1; tone(700 + (i % n) * 30, 0.04, { type: 'triangle', vol: 0.1 }); vibrate(4); }
      else { c.v = -1; err(i); }
      paint();
      if (sol.every((s, k) => !s || cells[k].v === 1)) solved();
    };
    const err = () => { errors++; errGame++; pen += 10; sfx.bad(); vibrate([30, 20, 30]); ctx.shake(4); info.textContent = '✗ Erreur · −10 s'; info.style.color = 'var(--bad)'; };
    let press = null;
    const paint = () => {
      const rows = Array.from({ length: n }, (_, r) => clues(sol.slice(r * n, r * n + n))), cols = Array.from({ length: n }, (_, c) => clues(Array.from({ length: n }, (_, r) => sol[r * n + c])));
      const rowDone = (r) => Array.from({ length: n }, (_, c) => r * n + c).every((k) => !sol[k] || cells[k].v === 1), colDone = (c) => Array.from({ length: n }, (_, r) => r * n + c).every((k) => !sol[k] || cells[k].v === 1);
      const fs = n > 5 ? 'clamp(9px,2.6vw,14px)' : 'clamp(12px,3.6vw,18px)';
      board.style.gridTemplateColumns = `minmax(0,1.6fr) repeat(${n}, minmax(0,1fr))`; board.style.gridTemplateRows = `minmax(0,1.6fr) repeat(${n}, minmax(0,1fr))`;
      const kids = [h('div')];
      for (let c = 0; c < n; c++) kids.push(h('div', { style: { display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', fontSize: fs, fontWeight: 800, lineHeight: 1.05, paddingBottom: '3px', color: colDone(c) ? 'var(--text-3, #667)' : '#fff' } }, cols[c].map((v) => h('span', v))));
      for (let r = 0; r < n; r++) {
        kids.push(h('div', { style: { display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '5px', fontSize: fs, fontWeight: 800, paddingRight: '5px', color: rowDone(r) ? 'var(--text-3, #667)' : '#fff' } }, rows[r].map((v) => h('span', v))));
        for (let c = 0; c < n; c++) {
          const i = r * n + c, v = cells[i].v;
          kids.push(h('button', { 'aria-label': `Case ligne ${r + 1} colonne ${c + 1}`, style: { border: 0, margin: 0, padding: 0, cursor: 'pointer', fontSize: fs, color: '#ff5c7a', touchAction: 'manipulation',
            background: v === 1 ? (busy ? '#ffd23f' : '#e8ecff') : i === cur ? 'rgba(255,255,255,.18)' : (Math.floor(r / (n > 5 ? 4 : 5)) + Math.floor(c / (n > 5 ? 4 : 5))) % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.09)',
            borderRight: c % 4 === 3 && n > 5 ? '2px solid rgba(255,255,255,.35)' : '1px solid rgba(255,255,255,.12)', borderBottom: r % 4 === 3 && n > 5 ? '2px solid rgba(255,255,255,.35)' : '1px solid rgba(255,255,255,.12)' },
            onpointerdown: (e) => { e.preventDefault(); press = { i, t: setTimeout(() => { press = null; act(i, true); }, 380) }; },
            onpointerup: () => { if (press && press.i === i) { clearTimeout(press.t); press = null; act(i, markMode); } },
            onpointerleave: () => { if (press && press.i === i) { clearTimeout(press.t); press = null; } },
            oncontextmenu: (e) => e.preventDefault() }, v === -1 ? '✖' : ''));
        }
      }
      board.replaceChildren(...kids);
      ctx.hud({ pts: `${total} pts` });
    };
    const solved = () => {
      busy = true; for (const c of cells) if (!c.v) c.v = -1; paint();
      const secs = (performance.now() - t0) / 1000 + pen, pts = n > 5 ? Math.max(150, Math.round(900 - secs * 3)) : Math.max(100, Math.round(600 - secs * 4));
      if (n > 5) done8++; else if (secs - pen < 20 && errGame === 0) fast5 = true;
      total += pts; sfx.win(); info.style.color = ''; info.textContent = `C’était ${plan[gi][0]} ! +${pts} pts`; ctx.hud({ pts: `${total} pts` });
      ctx.timeout(() => { gi++; if (gi >= plan.length) finish(); else load(); }, 1800);
    };
    const load = () => {
      const pic = plan[gi][1]; n = pic.length; sol = pic.flatMap((row) => [...row].map((ch) => (ch === '#' ? 1 : 0)));
      cells = sol.map(() => ({ v: 0 })); pen = 0; errGame = 0; t0 = performance.now(); busy = false; cur = 0;
      head.textContent = `DESSIN ${gi + 1}/${plan.length} · ${n}×${n}`; info.textContent = 'Touche pour noircir, appui long pour marquer ✖'; info.style.color = '';
      paint();
    };
    const finish = () => ctx.end({ score: total, display: `${total} pts`, emoji: '🖼️', board: mode === 'cinq' ? null : mode, title: errors === 0 ? 'Logique implacable' : 'Tableaux terminés', label: `${plan.length} dessins · ${errors} erreur${errors > 1 ? 's' : ''}`,
      feats: [errors === 0 && 'sans', done8 >= 3 && 'huit', fast5 && 'eclair'].filter(Boolean) });
    ctx.on(window, 'keydown', (e) => {
      if (!n) return; const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n }[e.code];
      if (mv) { e.preventDefault(); const nx = cur + mv; if (nx >= 0 && nx < n * n && !(Math.abs(mv) === 1 && Math.floor(nx / n) !== Math.floor(cur / n))) { cur = nx; paint(); } }
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); act(cur, false); }
      if (e.code === 'KeyX') act(cur, true);
    });
    load();
  },
};
