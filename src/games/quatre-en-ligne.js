import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { keyHint } from '../core/keys.js';
import { joinDuel, duelNames, duelEnd, opponentLeft } from '../core/duel-net.js';

const COLS = 7, ROWS = 6;

/** Ligne gagnante passant par (c, r) pour le joueur p, ou null. */
export function winLine(b, c, r, p) {
  for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const line = [[c, r]];
    for (const s of [1, -1]) { let x = c + dx * s, y = r + dy * s; while (x >= 0 && y >= 0 && x < COLS && y < ROWS && b[x][y] === p) { line.push([x, y]); x += dx * s; y += dy * s; } }
    if (line.length >= 4) return { line, diag: dx && dy };
  }
  return null;
}
const drop = (b, c) => b[c].indexOf(0);
const ORDER = [3, 2, 4, 1, 5, 0, 6];

function scoreWindow(cells, p) {
  const mine = cells.filter((v) => v === p).length, theirs = cells.filter((v) => v === 3 - p).length, empty = 4 - mine - theirs;
  if (mine === 4) return 1000; if (mine === 3 && empty === 1) return 6; if (mine === 2 && empty === 2) return 2;
  if (theirs === 3 && empty === 1) return -5; return 0;
}
function evaluate(b, p) {
  let s = 0;
  for (let r = 0; r < ROWS; r++) if (b[3][r] === p) s += 3;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const ex = c + 3 * dx, ey = r + 3 * dy; if (ex >= COLS || ey < 0 || ey >= ROWS) continue;
    s += scoreWindow([0, 1, 2, 3].map((i) => b[c + i * dx][r + i * dy]), p);
  }
  return s;
}
function negamax(b, depth, alpha, beta, p) {
  const opts = ORDER.filter((c) => drop(b, c) >= 0);
  if (!opts.length) return 0;
  for (const c of opts) { const r = drop(b, c); b[c][r] = p; const w = winLine(b, c, r, p); b[c][r] = 0; if (w) return 10000 + depth; }
  if (depth === 0) return evaluate(b, p) - evaluate(b, 3 - p);
  let best = -1e9;
  for (const c of opts) {
    const r = drop(b, c); b[c][r] = p; const v = -negamax(b, depth - 1, -beta, -alpha, 3 - p); b[c][r] = 0;
    if (v > best) best = v; if (best > alpha) alpha = best; if (alpha >= beta) break;
  }
  return best;
}
export function botCol(b, expert, rnd) {
  const opts = ORDER.filter((c) => drop(b, c) >= 0);
  for (const p of [2, 1]) for (const c of opts) { const r = drop(b, c); b[c][r] = p; const w = winLine(b, c, r, p); b[c][r] = 0; if (w) return c; }
  if (!expert) {
    // évite de donner la victoire en jouant sous une case gagnante adverse
    const safe = opts.filter((c) => { const r = drop(b, c); if (r + 1 >= ROWS) return true; b[c][r] = 2; b[c][r + 1] = 1; const w = winLine(b, c, r + 1, 1); b[c][r + 1] = 0; b[c][r] = 0; return !w; });
    const pool = safe.length ? safe : opts;
    return rnd() < 0.35 ? pool[Math.floor(rnd() * pool.length)] : pool.reduce((a, c) => (Math.abs(c - 3) + rnd() * 2 < Math.abs(a - 3) + rnd() * 2 ? c : a), pool[0]);
  }
  let best = -1e9, pick = opts[0];
  for (const c of opts) { const r = drop(b, c); b[c][r] = 2; const v = -negamax(b, 4, -1e9, 1e9, 1) + rnd(); b[c][r] = 0; if (v > best) { best = v; pick = c; } }
  return pick;
}

export default {
  async start(ctx) {
    let mode = ctx.mode || 'bot';
    const net = mode === 'online' ? await joinDuel(ctx) : null;
    if (!ctx.alive) return;
    if (mode === 'online' && !net) mode = 'bot';
    const duo = mode === 'duo' || !!net, expert = mode === 'expert', meP = net ? net.side + 1 : 0;
    const names = net ? duelNames(net, ['🔴', '🟡']) : duo ? ['🔴 Rouge', '🟡 Jaune'] : ['🔴 Toi', '🟡 Ordi'];
    const b = Array.from({ length: COLS }, () => Array(ROWS).fill(0));
    let turn = 1, busy = false, over = false, played = 0, hover = -1;
    const info = h('div', { style: { fontWeight: 800, minHeight: '24px' } });
    const cs = 'min(calc((92vw - 30px) / 7), calc((100dvh - 270px) / 6.6), 70px)';
    const arrows = h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(7, ${cs})`, gap: '4px', padding: '0 10px' } });
    const grid = h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(7, ${cs})`, gap: '4px', padding: '10px', background: '#1d4fd8', borderRadius: '16px', boxShadow: '0 8px 0 #0f2f8f' } });
    ctx.stage.append(h('div.center-stage', { style: { gap: '8px' } }, info, arrows, grid, keyHint(h('span', 'Touches 1 à 7'))));
    const holes = [];
    for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) {
      const d = h('div', { style: { aspectRatio: '1', borderRadius: '50%', background: '#0b1230', boxShadow: 'inset 0 3px 6px rgba(0,0,0,.6)', cursor: 'pointer', transition: 'background .1s' }, onclick: () => tap(c), onpointerenter: () => { hover = c; renderArrows(); } });
      holes[c * ROWS + r] = d; grid.append(d);
    }
    const COL = ['', 'radial-gradient(circle at 35% 30%, #ff8095, #ff1f45 60%, #b0001f)', 'radial-gradient(circle at 35% 30%, #fff0a0, #ffd23f 60%, #c99a1a)'];
    const renderArrows = () => arrows.replaceChildren(...[...Array(COLS)].map((_, c) => h('div', { style: { textAlign: 'center', fontSize: '18px', height: '22px', opacity: hover === c && !busy && !over ? 1 : 0.2, cursor: 'pointer' }, onclick: () => tap(c) }, turn === 1 ? '🔴' : '🟡')));
    const paint = () => { info.textContent = over ? info.textContent : `À ${names[turn - 1]} de jouer`; renderArrows(); };
    const play = (c, p) => {
      const r = drop(b, c); if (r < 0) return null;
      b[c][r] = p; if (p === 1) played++;
      const el = holes[c * ROWS + r]; el.style.background = COL[p];
      el.animate([{ transform: `translateY(${-(ROWS - r) * 110}%)` }, { transform: 'translateY(0)' }], { duration: 90 + (ROWS - r) * 45, easing: 'cubic-bezier(.5,0,1,1)' });
      tone(300 + r * 40, 0.06, { type: 'triangle', vol: 0.12 }); vibrate(6);
      return winLine(b, c, r, p) || (b.every((col) => col[ROWS - 1]) ? 'draw' : false);
    };
    const finish = (w, p) => {
      over = true; busy = true; paint();
      if (w !== 'draw') for (const [x, y] of w.line) holes[x * ROWS + y].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 400, iterations: 3 });
      info.textContent = w === 'draw' ? 'Grille pleine : égalité' : `${names[p - 1]} aligne 4 !`;
      if (net) return ctx.timeout(() => duelEnd(ctx, net, { win: p === meP, draw: w === 'draw', emoji: '🔴', label: `${b.flat().filter(Boolean).length} jetons joués` }), 1300);
      if (duo) return ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '🔴', display: w === 'draw' ? 'Égalité' : names[p - 1], title: w === 'draw' ? 'Égalité !' : `${names[p - 1]} gagne !`, label: `${b.flat().filter(Boolean).length} jetons joués` }), 1300);
      const won = w !== 'draw' && p === 1, score = won ? 100 + Math.max(0, 21 - played) * 10 : 0;
      won ? sfx.win() : sfx.lose();
      ctx.timeout(() => ctx.end({ score, display: won ? `${score} pts` : 'Perdu', emoji: won ? '🏆' : '🟡', win: won, record: won, board: expert ? 'expert' : null,
        title: won ? (expert ? 'Stratège !' : 'Quatre en ligne !') : w === 'draw' ? 'Égalité' : 'L’ordi a aligné 4',
        label: won ? `Gagné en ${played} jetons` : 'Garde le centre et surveille les diagonales',
        feats: [won && played <= 8 && 'eclair', won && expert && 'expert', won && w.diag && 'diag'].filter(Boolean) }), 1500);
    };
    const tap = (c, remote = false) => {
      if (busy || over || (!duo && turn === 2) || (net && !remote && turn !== meP)) return;
      const w = play(c, turn); if (w === null) { tone(180, 0.05, { type: 'square', vol: 0.05 }); return; }
      if (net && !remote) net.send({ c });
      if (w) return finish(w, turn);
      turn = 3 - turn; paint();
      if (!duo) { busy = true; ctx.timeout(() => { const bc = botCol(b, expert, ctx.rng.float); const w2 = play(bc, 2); busy = false; if (w2) return finish(w2, 2); turn = 1; paint(); }, 550); }
    };
    ctx.on(window, 'keydown', (e) => { const c = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7'].indexOf(e.code); const n = ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad7'].indexOf(e.code); if (c >= 0 || n >= 0) tap(c >= 0 ? c : n); });
    if (net) {
      net.onMove((m) => tap(m.c, true));
      net.onLeft((m) => { if (!over && ctx.alive) { over = true; opponentLeft(ctx, m.name, () => duelEnd(ctx, net, { win: true, label: 'forfait' })); } });
    }
    paint();
  },
};
