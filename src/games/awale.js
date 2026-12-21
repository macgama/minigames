import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { joinDuel, duelNames, duelEnd, opponentLeft } from '../core/duel-net.js';

/** Trous 0-5 : joueur 0 (en bas, de gauche à droite). 6-11 : joueur 1 (en haut, de droite à gauche). */
const side = (k) => (k < 6 ? 0 : 1);
const own = (p) => (p ? [6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5]);

/** Joue le trou k pour p. Renvoie { b, cap, path } ou null si interdit. */
export function sow(b0, k, p) {
  if (side(k) !== p || !b0[k]) return null;
  const b = b0.slice(); let n = b[k], i = k; b[k] = 0; const path = [];
  while (n) { i = (i + 1) % 12; if (i === k) continue; b[i]++; n--; path.push(i); }
  // récolte
  let cap = 0; const before = b.slice(); let j = i;
  while (side(j) !== p && (b[j] === 2 || b[j] === 3)) { cap += b[j]; b[j] = 0; j = (j + 11) % 12; }
  if (cap && own(1 - p).every((x) => !b[x])) return { b: before, cap: 0, path, grandSlam: true }; // pas le droit d'affamer
  return { b, cap, path };
}
/** Coups légaux (obligation de nourrir l'adversaire s'il n'a plus rien). */
export function legalMoves(b, p) {
  const ms = own(p).filter((k) => b[k]);
  if (own(1 - p).some((x) => b[x])) return ms;
  return ms.filter((k) => own(1 - p).some((x) => sow(b, k, p).b[x]));
}
function search(b, st, p, depth, alpha, beta) {
  const ms = legalMoves(b, p);
  if (!ms.length || depth === 0 || st[0] >= 25 || st[1] >= 25) {
    let s = st.slice(); if (!ms.length) { s[p] += b.reduce((a, c) => a + c, 0); }
    return (s[1] - s[0]) + (depth === 0 ? 0.1 * (own(1).reduce((a, k) => a + b[k], 0) - own(0).reduce((a, k) => a + b[k], 0)) : 0);
  }
  if (p === 1) { let v = -1e9; for (const k of ms) { const r = sow(b, k, 1), s = st.slice(); s[1] += r.cap; v = Math.max(v, search(r.b, s, 0, depth - 1, alpha, beta)); alpha = Math.max(alpha, v); if (alpha >= beta) break; } return v; }
  let v = 1e9; for (const k of ms) { const r = sow(b, k, 0), s = st.slice(); s[0] += r.cap; v = Math.min(v, search(r.b, s, 1, depth - 1, alpha, beta)); beta = Math.min(beta, v); if (alpha >= beta) break; } return v;
}
export function botPit(b, st, rnd, depth = 5) {
  let best = -1e9, pick = -1;
  for (const k of legalMoves(b, 1)) { const r = sow(b, k, 1), s = st.slice(); s[1] += r.cap; const v = search(r.b, s, 0, depth - 1, -1e9, 1e9) + rnd() * 0.3; if (v > best) { best = v; pick = k; } }
  return pick;
}

export default {
  async start(ctx) {
    let mode = ctx.mode || 'bot';
    const net = mode === 'online' ? await joinDuel(ctx) : null;
    if (!ctx.alive) return;
    if (mode === 'online' && !net) mode = 'bot';
    const duo = mode === 'duo' || !!net, flip = net?.side === 1; // en ligne, mes trous sont toujours en bas
    const names = net ? duelNames(net, ['🔵', '🔴']) : duo ? ['🔵 Joueur 1', '🔴 Joueur 2'] : ['🙂 Toi', '🤖 Ordi'];
    let b = Array(12).fill(4), st = [0, 0], turn = 0, busy = false, over = false, bestCap = 0, moves = 0, hl = -1;
    const info = h('div', { style: { fontWeight: 800, minHeight: '24px', fontSize: '18px', textAlign: 'center' } });
    const pit = 'min(calc((92vw - 40px) / 6), 78px)';
    const rows = [h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(6, ${pit})`, gap: '6px' } }), h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(6, ${pit})`, gap: '6px' } })];
    const stores = [h('div'), h('div')];
    const store = (p) => h('div', { style: { fontWeight: 900, fontSize: '18px', color: p ? '#ff9f43' : '#4cc9f0', textAlign: 'center' } }, `${names[p]} · 🧺 ${st[p]}`);
    const boardEl = h('div', { style: { display: 'grid', gap: '10px', padding: '12px', borderRadius: '26px', background: 'linear-gradient(#a0662a,#7a4a1a)', boxShadow: '0 8px 0 #4a2a0a, inset 0 2px 0 rgba(255,255,255,.2)' } }, rows[0], rows[1]);
    ctx.stage.append(h('div.center-stage', { style: { gap: '12px' } }, stores[1], boardEl, stores[0], info));
    const seeds = (n) => {
      const dots = Math.min(n, 14);
      return h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '2px', justifyContent: 'center', maxWidth: '80%' } }, [...Array(dots)].map((_, i) => h('i', { style: { width: '7px', height: '7px', borderRadius: '50%', background: ['#ffd23f', '#e8e0c8', '#c97b3a', '#7fbf5a'][i % 4], display: 'block' } })));
    };
    const render = () => {
      const legal = new Set(over || busy || (!duo && turn === 1) || (net && turn !== net.side) ? [] : legalMoves(b, turn));
      const cell = (k) => h('button', { 'aria-label': `Trou ${k + 1}, ${b[k]} graines`, onclick: () => tap(k),
        style: { aspectRatio: '1', border: 0, borderRadius: '50%', padding: '4px', cursor: legal.has(k) ? 'pointer' : 'default', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '2px',
          background: hl === k ? 'radial-gradient(#ffd23f55,#3a1f08 70%)' : 'radial-gradient(#2a1505,#4a2a10 75%)', boxShadow: legal.has(k) ? '0 0 0 3px #ffd23f, inset 0 4px 8px rgba(0,0,0,.6)' : 'inset 0 4px 8px rgba(0,0,0,.6)', color: '#fff' } },
        h('b', { style: { fontSize: 'clamp(14px,4vw,20px)' } }, String(b[k])), seeds(b[k]));
      rows[0].replaceChildren(...(flip ? [5, 4, 3, 2, 1, 0] : [11, 10, 9, 8, 7, 6]).map(cell));
      rows[1].replaceChildren(...(flip ? [6, 7, 8, 9, 10, 11] : [0, 1, 2, 3, 4, 5]).map(cell));
      stores[0].replaceChildren(store(flip ? 1 : 0)); stores[1].replaceChildren(store(flip ? 0 : 1));
      ctx.hud({ a: `${duo ? '🔵' : '🙂'} ${st[0]}`, b: `${duo ? '🔴' : '🤖'} ${st[1]}` });
      if (!over && !busy) info.textContent = `À ${names[turn]} de semer`;
    };
    const animate = (k, p) => new Promise((done) => {
      const r = sow(b, k, p); busy = true; const total = b.slice(); total[k] = 0; let i = 0;
      const step = () => {
        if (i < r.path.length) { const j = r.path[i++]; total[j]++; b = total.slice(); hl = j; tone(500 + (i % 6) * 60, 0.04, { type: 'triangle', vol: 0.08 }); render(); return ctx.timeout(step, 140); }
        b = r.b; hl = -1; st[p] += r.cap; moves++;
        if (r.cap) { if (p === 0) bestCap = Math.max(bestCap, r.cap); sfx.combo(Math.min(8, r.cap)); vibrate(25); info.textContent = `${names[p]} récolte ${r.cap} graine${r.cap > 1 ? 's' : ''} !`; }
        else if (r.grandSlam) info.textContent = 'Pas de récolte : il faut laisser des graines à l’autre !';
        render(); ctx.timeout(() => { busy = false; done(); }, r.cap || r.grandSlam ? 900 : 250);
      };
      render(); step();
    });
    const next = () => {
      if (st[0] >= 25 || st[1] >= 25) return finish();
      turn = 1 - turn;
      const ms = legalMoves(b, turn);
      if (!ms.length || moves >= 200) { // fin : chacun garde ce qui reste de son côté
        for (const p of [0, 1]) for (const k of own(p)) { st[p] += b[k]; b[k] = 0; }
        return finish();
      }
      render();
      if (!duo && turn === 1) { busy = true; info.textContent = 'L’ordi réfléchit…'; ctx.timeout(async () => { busy = false; await animate(botPit(b, st, ctx.rng.float), 1); if (ctx.alive) next(); }, 500); }
    };
    const tap = async (k, remote = false) => {
      if (busy || over || (!duo && turn === 1) || (net && !remote && turn !== net.side)) return;
      if (!legalMoves(b, turn).includes(k)) { tone(180, 0.05, { type: 'square', vol: 0.05 }); if (side(k) === turn && b[k]) info.textContent = 'Il faut nourrir l’adversaire : choisis un trou qui lui donne des graines'; return; }
      if (net && !remote) net.send({ k });
      await animate(k, turn); if (ctx.alive) next();
    };
    const finish = () => {
      over = true; render(); const [a, c] = st, diff = a - c;
      info.textContent = diff ? `${diff > 0 ? names[0] : names[1]} gagne !` : 'Égalité';
      if (net) { const me = st[net.side], op = st[1 - net.side]; return ctx.timeout(() => duelEnd(ctx, net, { win: me > op, draw: me === op, emoji: '🌰', display: `${me} – ${op}`, label: 'graines récoltées' }), 1000); }
      if (duo) return ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '🌰', display: `${a} – ${c}`, title: diff ? `${diff > 0 ? names[0] : names[1]} gagne !` : 'Égalité !', label: 'Graines récoltées' }), 1000);
      diff > 0 ? sfx.win() : sfx.lose();
      ctx.timeout(() => ctx.end({ score: diff, display: `${a} – ${c}`, emoji: diff > 0 ? '🏆' : '🌰', win: diff > 0, record: diff > 0,
        title: diff > 0 ? 'Belle récolte !' : diff === 0 ? 'Égalité' : 'L’ordi a mieux semé', label: diff > 0 ? `+${diff} graines d’avance` : 'Garde des graines en réserve pour la fin',
        feats: [bestCap >= 8 && 'recolte', a >= 30 && 'grenier', diff >= 10 && 'propre'].filter(Boolean) }), 1000);
    };
    if (net) {
      // un coup reçu pendant une animation attend la fin de celle-ci
      let chain = Promise.resolve();
      const idle = () => new Promise((res) => { const w = () => (!busy || !ctx.alive ? res() : setTimeout(w, 80)); w(); });
      net.onMove((m) => { chain = chain.then(idle).then(() => ctx.alive && tap(m.k, true)); });
      net.onLeft((m) => { if (!over && ctx.alive) { over = true; opponentLeft(ctx, m.name, () => duelEnd(ctx, net, { win: true, label: 'forfait' })); } });
    }
    render();
  },
};
