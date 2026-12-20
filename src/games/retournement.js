import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';

const N = 8, D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const W = [
  100, -20, 10, 5, 5, 10, -20, 100, -20, -50, -2, -2, -2, -2, -50, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 1, 1, 1, 1, -2, 10, -20, -50, -2, -2, -2, -2, -50, -20, 100, -20, 10, 5, 5, 10, -20, 100];

/** Pions retournés si `p` joue en k (tableau d'indices). */
export function flips(b, k, p) {
  if (b[k]) return [];
  const x0 = k % N, y0 = Math.floor(k / N), out = [];
  for (const [dx, dy] of D8) {
    const line = []; let x = x0 + dx, y = y0 + dy;
    while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === 3 - p) { line.push(y * N + x); x += dx; y += dy; }
    if (line.length && x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === p) out.push(...line);
  }
  return out;
}
export const moves = (b, p) => b.map((_, k) => k).filter((k) => flips(b, k, p).length);
const apply = (b, k, p) => { const c = b.slice(), f = flips(b, k, p); c[k] = p; for (const i of f) c[i] = p; return c; };
const evalB = (b) => b.reduce((s, v, k) => s + (v === 2 ? W[k] : v === 1 ? -W[k] : 0), 0) + 3 * (moves(b, 2).length - moves(b, 1).length);

export function botMove(b, expert, rnd) {
  const ms = moves(b, 2); if (!ms.length) return -1;
  if (!expert) { // gourmand, avec un peu de bon sens pour les coins
    let best = -1e9, pick = ms[0];
    for (const k of ms) { const v = flips(b, k, 2).length + (W[k] === 100 ? 8 : 0) + rnd() * 1.5; if (v > best) { best = v; pick = k; } }
    return pick;
  }
  let best = -1e9, pick = ms[0];
  for (const k of ms) {
    const b1 = apply(b, k, 2), rep = moves(b1, 1);
    let worst = 1e9;
    if (!rep.length) worst = evalB(b1) + 20;
    for (const r of rep) {
      const b2 = apply(b1, r, 1), mine = moves(b2, 2);
      let bestMine = mine.length ? -1e9 : evalB(b2);
      for (const m of mine) bestMine = Math.max(bestMine, evalB(apply(b2, m, 2)));
      worst = Math.min(worst, bestMine);
    }
    worst += rnd();
    if (worst > best) { best = worst; pick = k; }
  }
  return pick;
}

export default {
  start(ctx) {
    const mode = ctx.mode || 'bot', duo = mode === 'duo', expert = mode === 'expert';
    const names = duo ? ['⚫ Noir', '⚪ Blanc'] : ['⚫ Toi', '⚪ Ordi'];
    let b = Array(N * N).fill(0); b[27] = b[36] = 2; b[28] = b[35] = 1;
    let turn = 1, busy = false, over = false, maxFlip = 0, last = -1;
    const info = h('div', { style: { fontWeight: 800, minHeight: '24px' } });
    const size = 'min(calc((92vw - 20px) / 8), calc((100dvh - 250px) / 8), 62px)';
    const grid = h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(8, ${size})`, gap: '2px', padding: '8px', background: '#1d4d32', borderRadius: '14px', boxShadow: '0 8px 0 #12301f' } });
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, info, grid));
    const cells = [...Array(N * N)].map((_, k) => { const c = h('button', { 'aria-label': `Case ${k + 1}`, style: { aspectRatio: '1', border: 0, padding: 0, background: '#2d8f5a', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }, onclick: () => tap(k) }); grid.append(c); return c; });
    const count = (p) => b.filter((v) => v === p).length;
    const render = () => {
      const legal = new Set(over || (!duo && turn === 2) ? [] : moves(b, turn));
      cells.forEach((c, k) => {
        const v = b[k];
        c.replaceChildren(v ? h('div', { style: { width: '82%', height: '82%', borderRadius: '50%', background: v === 1 ? 'radial-gradient(circle at 35% 30%, #555, #111 60%)' : 'radial-gradient(circle at 35% 30%, #fff, #d8d8d8 60%)', boxShadow: k === last ? '0 0 0 3px #ffd23f' : '0 2px 3px rgba(0,0,0,.5)', transition: 'background .25s' } })
          : legal.has(k) ? h('div', { style: { width: '26%', height: '26%', borderRadius: '50%', background: turn === 1 ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.45)' } }) : '');
      });
      ctx.hud({ a: `⚫ ${count(1)}`, b: `⚪ ${count(2)}` });
      if (!over) info.textContent = `À ${names[turn - 1]} de jouer`;
    };
    const play = (k, p) => {
      const f = flips(b, k, p); if (!f.length) return false;
      b = apply(b, k, p); last = k; if (p === 1) maxFlip = Math.max(maxFlip, f.length);
      tone(p === 1 ? 420 : 560, 0.06, { type: 'triangle', vol: 0.12 }); if (f.length >= 5) ctx.pop(`×${f.length}`, ...posOf(k), '#ffd23f', 24); vibrate(8);
      return true;
    };
    const posOf = (k) => { const r = cells[k].getBoundingClientRect(), s = ctx.stage.getBoundingClientRect(); return [r.left - s.left + r.width / 2, r.top - s.top]; };
    const next = () => {
      turn = 3 - turn;
      if (!moves(b, turn).length) {
        if (!moves(b, 3 - turn).length) return finish();
        info.textContent = `${names[turn - 1]} ne peut pas jouer : il passe`; turn = 3 - turn; sfx.bad();
      }
      render();
      if (!duo && turn === 2) { busy = true; ctx.timeout(botTurn, 650); }
    };
    const botTurn = () => { const k = botMove(b, expert, ctx.rng.float); busy = false; if (k >= 0) play(k, 2); next(); };
    const tap = (k) => { if (busy || over || (!duo && turn === 2)) return; if (!play(k, turn)) { tone(180, 0.05, { type: 'square', vol: 0.05 }); return; } next(); };
    const finish = () => {
      over = true; render(); const a = count(1), w = count(2), diff = a - w;
      info.textContent = 'Partie terminée';
      if (duo) return ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '⚫', display: `${a} – ${w}`, title: diff === 0 ? 'Égalité !' : `${diff > 0 ? names[0] : names[1]} gagne !`, label: 'Plus de coups possibles' }), 900);
      diff > 0 ? sfx.win() : sfx.lose();
      const corners = [0, 7, 56, 63].every((k) => b[k] === 1);
      ctx.timeout(() => ctx.end({ score: diff, display: `${a} – ${w}`, emoji: diff > 0 ? '🏆' : '⚪', win: diff > 0, record: diff > 0, board: expert ? 'expert' : null,
        title: diff > 0 ? (expert ? 'L’ordi malin est battu !' : 'Victoire !') : diff === 0 ? 'Égalité' : 'L’ordi a retourné la partie',
        label: diff > 0 ? `+${diff} pions d’avance` : 'Vise les coins, évite les cases à côté !',
        feats: [diff > 0 && corners && 'coins', diff > 0 && expert && 'expert', maxFlip >= 6 && 'raz'].filter(Boolean) }), 900);
    };
    render();
  },
};
