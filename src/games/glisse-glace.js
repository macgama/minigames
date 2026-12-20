import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { daySeed } from './kit.js';
import { keyHint, padName } from '../core/keys.js';

const LEVELS = 8;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const EMPTY = 0, ROCK = 1, WATER = 2;

/** Glissade depuis (x,y) : renvoie { x, y, path, home, fall }. */
export function slide(lv, x, y, dx, dy) {
  const path = [];
  for (;;) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= lv.n || ny >= lv.n || lv.cells[ny * lv.n + nx] === ROCK) return { x, y, path };
    x = nx; y = ny; path.push([x, y]);
    if (x === lv.goal[0] && y === lv.goal[1]) return { x, y, path, home: true };
    if (lv.cells[y * lv.n + x] === WATER) return { x, y, path, fall: true };
  }
}

/** Nombre minimal de glissades pour rentrer à l'igloo (BFS), ou -1. */
export function solve(lv) {
  const seen = new Map([[lv.start[1] * lv.n + lv.start[0], 0]]), q = [lv.start];
  while (q.length) {
    const [x, y] = q.shift(), d = seen.get(y * lv.n + x);
    for (const [dx, dy] of Object.values(DIRS)) {
      const r = slide(lv, x, y, dx, dy);
      if (r.home) return d + 1;
      if (r.fall || !r.path.length) continue;
      const k = r.y * lv.n + r.x; if (!seen.has(k)) { seen.set(k, d + 1); q.push([r.x, r.y]); }
    }
  }
  return -1;
}

function makeLevel(R, i, holes) {
  const n = Math.min(9, 6 + Math.floor(i / 2)), want = 3 + Math.floor(i / 2) + (i >= 6 ? 1 : 0);
  let best = null;
  for (let t = 0; t < 400; t++) {
    const cells = Array.from({ length: n * n }, () => (R.float() < 0.15 ? ROCK : holes && R.float() < 0.09 ? WATER : EMPTY));
    const free = cells.map((c, k) => (c === EMPTY ? k : -1)).filter((k) => k >= 0);
    if (free.length < 6) continue;
    const s = R.pick(free), gl = R.pick(free); if (s === gl) continue;
    const lv = { n, cells, start: [s % n, Math.floor(s / n)], goal: [gl % n, Math.floor(gl / n)], fish: [] };
    const m = solve(lv); if (m < 0) continue;
    if (!best || Math.abs(m - want) < Math.abs(best.min - want) || (m >= want && best.min < want)) { lv.min = m; best = lv; }
    if (m >= want && m <= want + 2) break;
  }
  // poissons sur des cases libres
  const free = best.cells.map((c, k) => (c === EMPTY ? k : -1)).filter((k) => k >= 0 && k !== best.start[1] * n + best.start[0] && k !== best.goal[1] * n + best.goal[0]);
  best.fish = R.shuffle(free).slice(0, 2 + (i % 2)).map((k) => [k % n, Math.floor(k / n)]);
  return best;
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'classic', holes = mode === 'trous';
    const R = mode === 'jour' ? makeRng(daySeed('glisse')) : ctx.rng;
    const levels = Array.from({ length: LEVELS }, (_, i) => makeLevel(R, i, holes));
    let li = 0, stars = 0, fishTot = 0, falls = 0, perfect = 0, moves = 0, busy = false, px = 0, py = 0, fishLeft = [];
    const info = h('div', { style: { fontWeight: 800, minHeight: '24px', textAlign: 'center' } });
    const board = h('div', { style: { position: 'relative', touchAction: 'none', borderRadius: '16px', overflow: 'hidden', boxShadow: '0 8px 30px rgba(0,0,0,.35)' } });
    const restart = h('button.btn', { onclick: () => !busy && reset() }, '↺ Recommencer');
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, info, board, h('div.btn-row', restart),
      keyHint(h('span', `Flèches ou ${padName(0)} · R pour recommencer`))));
    let size = 40, peng, fishEls = [];
    const paint = () => ctx.hud({ lvl: `🧊 ${li + 1}/${LEVELS}`, s: `⭐ ${stars}`, m: `👣 ${moves} (min ${levels[li].min})` });
    const place = (el, x, y) => { el.style.transform = `translate(${x * size}px, ${y * size}px)`; };
    const build = () => {
      const lv = levels[li];
      size = Math.floor(Math.min(window.innerWidth * 0.92, (window.innerHeight - 260), 560) / lv.n);
      board.style.width = board.style.height = `${size * lv.n}px`;
      board.style.display = 'grid'; board.style.gridTemplateColumns = `repeat(${lv.n}, ${size}px)`;
      const cell = (c, k) => h('div', { style: { width: `${size}px`, height: `${size}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: `${size * 0.7}px`, lineHeight: 1,
        background: c === WATER ? 'radial-gradient(circle, #0b3d91 40%, #1565c0 75%, #bfe6ff 76%)' : (k + Math.floor(k / lv.n)) % 2 ? '#dff3ff' : '#cbeaff' } }, c === ROCK ? '🪨' : '');
      board.replaceChildren(...lv.cells.map(cell));
      const abs = (txt, extra = {}) => h('div', { style: { position: 'absolute', left: 0, top: 0, width: `${size}px`, height: `${size}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: `${size * 0.72}px`, lineHeight: 1, pointerEvents: 'none', ...extra } }, txt);
      const igloo = abs('🏠'); place(igloo, ...lv.goal); board.append(igloo);
      fishEls = lv.fish.map(([x, y]) => { const f = abs('🐟', { fontSize: `${size * 0.55}px` }); place(f, x, y); board.append(f); return f; });
      peng = abs('🐧', { transition: 'transform .1s linear', zIndex: 2 }); board.append(peng);
      reset(true);
    };
    const reset = (first) => {
      const lv = levels[li]; px = lv.start[0]; py = lv.start[1]; moves = 0;
      fishLeft = lv.fish.map((p, i) => ({ p, i, on: true })); fishEls.forEach((f) => (f.style.opacity = 1));
      peng.style.transition = 'none'; place(peng, px, py); peng.style.opacity = 1; void peng.offsetWidth; peng.style.transition = '';
      info.textContent = first ? `Banquise ${li + 1} : rentre à l’igloo en ${lv.min} glissade${lv.min > 1 ? 's' : ''}` : 'On recommence !';
      paint();
    };
    const move = (dir) => {
      if (busy) return; const lv = levels[li], [dx, dy] = DIRS[dir];
      const r = slide(lv, px, py, dx, dy); if (!r.path.length) { tone(180, 0.05, { type: 'square', vol: 0.05 }); board.animate([{ transform: `translate(${dx * 4}px,${dy * 4}px)` }, { transform: 'none' }], { duration: 120 }); return; }
      busy = true; moves++; paint();
      const dur = 70 * r.path.length; peng.style.transition = `transform ${dur}ms cubic-bezier(.3,.1,.6,1)`; place(peng, r.x, r.y);
      tone(700, dur / 1000, { type: 'sine', vol: 0.05, slide: 400 });
      for (const f of fishLeft) if (f.on && r.path.some(([x, y]) => x === f.p[0] && y === f.p[1])) { f.on = false; fishTot++; ctx.timeout(() => { fishEls[f.i].style.opacity = 0; sfx.pop(); }, dur * 0.6); }
      ctx.timeout(() => {
        busy = false; px = r.x; py = r.y;
        if (r.fall) { falls++; sfx.bad(); vibrate(60); peng.style.opacity = 0.2; info.textContent = 'Plouf ! 💦'; busy = true; ctx.timeout(() => { busy = false; reset(); }, 800); return; }
        if (r.home) win();
      }, dur + 30);
    };
    const win = () => {
      const lv = levels[li], s = moves <= lv.min ? 3 : moves <= lv.min + 2 ? 2 : 1;
      stars += s; if (s === 3) perfect++; busy = true; sfx.win(); vibrate(30);
      info.textContent = `${'⭐'.repeat(s)}${'☆'.repeat(3 - s)}  en ${moves} glissade${moves > 1 ? 's' : ''}`;
      ctx.pop(`+${s} ⭐`, board.offsetWidth / 2, 80, '#ffd23f', 34); paint();
      ctx.timeout(() => { busy = false; li++; if (li >= LEVELS) finish(); else build(); }, 1400);
    };
    const finish = () => ctx.end({ score: stars, display: `${stars} ⭐`, emoji: '🐧', board: mode === 'classic' ? null : mode,
      title: stars >= 24 ? 'Roi de la banquise !' : stars >= 16 ? 'Belle glisse' : 'Le pingouin est rentré', label: `${perfect}/8 banquises parfaites · ${fishTot} 🐟`,
      feats: [perfect === LEVELS && 'parfait', fishTot >= 10 && 'poissons', holes && falls === 0 && 'trous'].filter(Boolean) });
    const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
    ctx.on(window, 'keydown', (e) => { if (KEYS[e.code]) { e.preventDefault(); move(KEYS[e.code]); } else if (e.code === 'KeyR') reset(); });
    let sw = null;
    ctx.on(board, 'pointerdown', (e) => { sw = { x: e.clientX, y: e.clientY }; });
    ctx.on(window, 'pointerup', (e) => {
      if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
      if (Math.hypot(dx, dy) < 18) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
    });
    build();
  },
};
