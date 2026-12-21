import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { joinDuel, duelNames, duelEnd, opponentLeft } from '../core/duel-net.js';

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
/** 1 ou 2 si gagné, 3 si plein (nul), 0 sinon. */
export const small = (c) => { for (const [a, b, d] of LINES) if (c[a] && c[a] === c[b] && c[a] === c[d]) return c[a]; return c.every(Boolean) ? 3 : 0; };
const bigWin = (w) => { for (const [a, b, d] of LINES) if (w[a] && w[a] < 3 && w[a] === w[b] && w[a] === w[d]) return w[a]; return w.every(Boolean) ? 3 : 0; };
const winsAt = (c, k, p) => { if (c[k]) return false; c[k] = p; const r = small(c) === p; c[k] = 0; return r; };

export function legal(B, W, target) {
  const boards = target >= 0 && !W[target] ? [target] : [...Array(9).keys()].filter((i) => !W[i]);
  return boards.flatMap((bi) => B[bi].map((v, k) => (v ? -1 : [bi, k])).filter((x) => x !== -1));
}

export function botMove(B, W, target, rnd) {
  const L = legal(B, W, target);
  let best = -1e9, pick = L[0];
  for (const [bi, k] of L) {
    let s = rnd() * 2;
    const wins = winsAt(B[bi], k, 2);
    if (wins) { const w2 = W.slice(); w2[bi] = 2; s += bigWin(w2) === 2 ? 10000 : 120; }
    if (winsAt(B[bi], k, 1)) s += 60; // bloque
    if (k === 4) s += 6; if ([0, 2, 6, 8].includes(k)) s += 3;
    // où j'envoie l'adversaire
    const sent = W[k] || (bi === k && wins) ? -1 : k;
    if (sent < 0) s -= 40; // choix libre pour lui
    else { const c = B[sent].slice(); if (bi === k) c[k] = 2; if (c.some((_, j) => winsAt(c, j, 1))) { const w2 = W.slice(); w2[sent] = 1; s -= bigWin(w2) === 1 ? 5000 : 70; } }
    if (s > best) { best = s; pick = [bi, k]; }
  }
  return pick;
}

export default {
  async start(ctx) {
    let mode = ctx.mode || 'bot';
    const net = mode === 'online' ? await joinDuel(ctx) : null;
    if (!ctx.alive) return;
    if (mode === 'online' && !net) mode = 'bot';
    const duo = mode === 'duo' || !!net, meP = net ? net.side + 1 : 0;
    const names = net ? duelNames(net, ['❌', '⭕']) : duo ? ['❌ Joueur X', '⭕ Joueur O'] : ['❌ Toi', '⭕ Ordi'];
    const B = [...Array(9)].map(() => Array(9).fill(0)), W = Array(9).fill(0);
    let turn = 1, target = -1, busy = false, over = false;
    const info = h('div', { style: { fontWeight: 800, minHeight: '24px', textAlign: 'center' } });
    const cs = 'min(calc((94vw - 64px) / 9), calc((100dvh - 250px) / 9), 50px)';
    const big = h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, auto)', gap: '8px', padding: '8px', background: 'rgba(255,255,255,.08)', borderRadius: '16px' } });
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, info, big));
    const boardEls = [], cellEls = [];
    for (let bi = 0; bi < 9; bi++) {
      const bEl = h('div', { style: { position: 'relative', display: 'grid', gridTemplateColumns: `repeat(3, ${cs})`, gap: '3px', padding: '4px', borderRadius: '10px', transition: 'background .2s, box-shadow .2s' } });
      cellEls[bi] = [];
      for (let k = 0; k < 9; k++) { const c = h('button', { 'aria-label': `Morpion ${bi + 1}, case ${k + 1}`, style: { aspectRatio: '1', border: 0, padding: 0, borderRadius: '6px', background: 'rgba(255,255,255,.08)', fontSize: `calc(${cs} * .62)`, fontWeight: 900, lineHeight: 1, cursor: 'pointer', color: '#fff' }, onclick: () => tap(bi, k) }); cellEls[bi].push(c); bEl.append(c); }
      boardEls.push(bEl); big.append(bEl);
    }
    const SYM = ['', '✕', '◯'], COL = ['', '#4cc9f0', '#ff5c7a'];
    const render = () => {
      const active = new Set(legal(B, W, target).map(([bi]) => bi));
      for (let bi = 0; bi < 9; bi++) {
        const won = W[bi], on = !over && active.has(bi);
        boardEls[bi].style.background = won === 1 ? 'rgba(76,201,240,.25)' : won === 2 ? 'rgba(255,92,122,.25)' : on ? 'rgba(255,210,63,.18)' : 'transparent';
        boardEls[bi].style.boxShadow = on ? '0 0 0 2px #ffd23f' : 'none';
        boardEls[bi].querySelector('.big-mark')?.remove();
        if (won && won < 3) boardEls[bi].append(h('div.big-mark', { style: { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: `calc(${cs} * 2.6)`, fontWeight: 900, color: COL[won], pointerEvents: 'none', textShadow: '0 4px 12px rgba(0,0,0,.6)' } }, SYM[won]));
        B[bi].forEach((v, k) => { const c = cellEls[bi][k]; c.textContent = SYM[v]; c.style.color = COL[v]; c.style.opacity = won ? 0.35 : 1; });
      }
      const mine = W.filter((v) => v === 1).length, theirs = W.filter((v) => v === 2).length;
      ctx.hud({ a: `✕ ${mine}`, b: `◯ ${theirs}` });
      if (!over) info.textContent = `${names[turn - 1]} · ${target >= 0 && !W[target] ? `joue dans le morpion surligné` : 'joue où tu veux'}`;
    };
    const play = (bi, k, p) => {
      B[bi][k] = p; const r = small(B[bi]);
      tone(p === 1 ? 520 : 400, 0.05, { type: 'triangle', vol: 0.1 }); vibrate(5);
      if (r && !W[bi]) { W[bi] = r; if (r < 3) { (p === 1 || duo) ? sfx.ok() : sfx.bad(); } }
      target = k;
      const g = bigWin(W);
      if (g) { finish(g); return true; }
      if (!legal(B, W, target).length) { finish(3); return true; }
      return false;
    };
    const tap = (bi, k, remote = false) => {
      if (busy || over || (!duo && turn === 2) || (net && !remote && turn !== meP)) return;
      if (!legal(B, W, target).some(([a, b]) => a === bi && b === k)) { tone(180, 0.05, { type: 'square', vol: 0.05 }); boardEls[target]?.animate([{ transform: 'scale(1.04)' }, { transform: 'scale(1)' }], { duration: 200 }); return; }
      if (net && !remote) net.send({ bi, k });
      if (play(bi, k, turn)) return;
      turn = 3 - turn; render();
      if (!duo) { busy = true; ctx.timeout(() => { const [a, b] = botMove(B, W, target, ctx.rng.float); busy = false; if (play(a, b, 2)) return; turn = 1; render(); }, 600); }
    };
    const finish = (g) => {
      over = true; render();
      const mine = W.filter((v) => v === 1).length, theirs = W.filter((v) => v === 2).length;
      info.textContent = g === 3 ? 'Match nul !' : `${names[g - 1]} gagne le grand morpion !`;
      if (net) return ctx.timeout(() => duelEnd(ctx, net, { win: g === meP, draw: g === 3, emoji: '#️⃣', display: `${mine} – ${theirs}`, label: 'Morpions gagnés' }), 1200);
      if (duo) return ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '#️⃣', display: `${mine} – ${theirs}`, title: g === 3 ? 'Match nul !' : `${names[g - 1]} gagne !`, label: 'Morpions gagnés' }), 1200);
      const won = g === 1, score = won ? 100 + mine * 10 : 0; won ? sfx.win() : sfx.lose();
      ctx.timeout(() => ctx.end({ score, display: won ? `${score} pts` : `${mine} – ${theirs}`, emoji: won ? '🏆' : '⭕', win: won, record: won,
        title: won ? 'Grand maître du morpion !' : g === 3 ? 'Match nul' : 'L’ordi aligne 3 morpions', label: won ? `${mine} petits morpions gagnés` : 'Attention où tu envoies l’ordi !',
        feats: [mine >= 5 && 'cinq', won && theirs === 0 && 'blanc', W[4] === 1 && 'centre'].filter(Boolean) }), 1400);
    };
    if (net) {
      net.onMove((m) => tap(m.bi, m.k, true));
      net.onLeft((m) => { if (!over && ctx.alive) { over = true; opponentLeft(ctx, m.name, () => duelEnd(ctx, net, { win: true, label: 'forfait' })); } });
    }
    render();
  },
};
