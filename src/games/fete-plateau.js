/**
 * Mode Fête : jeux de plateau à deux équipes sur le grand écran.
 * À chaque tour, l'équipe vote sur ses téléphones entre les coups possibles, numérotés sur le plateau ; le coup le plus voté est joué.
 * Un jeu : { init(), turn(st) (0 rouge, 1 bleu, -1 fini), moves(st) [{ k, t }], play(st, k), draw(st, vote), score(st) [rouge, bleu], cols, ask }.
 */
import { h } from '../core/dom.js';
import { sfx } from '../core/sfx.js';
import '../styles/fete-direct.css';
import { TEAMS, faces } from './fete-ui.js';
import { tableOf, token, matches } from './fete-decors-plateau.js';
import { ROUGE, BLEU } from '../data/encres.js';

const VOTE = 'Votez à chaque tour : le coup le plus choisi est joué.';
export const EPREUVES_PLATEAU = [
  { id: 'quatre-en-ligne', icon: '🔴', name: 'Quatre en Ligne', how: `Deux équipes. ${VOTE} Alignez 4 pions, dans n’importe quel sens, pour gagner.`, min: 2 },
  { id: 'morpion-ultime', icon: '❌', name: 'Morpion Ultime', how: `Deux équipes, 9 petits morpions dans un grand. ${VOTE} La case jouée décide du morpion où l’autre équipe doit jouer. Gagnez 3 morpions alignés !`, min: 2 },
  { id: 'retournement', icon: '⚫', name: 'Retournement', how: `Deux équipes. ${VOTE} Encadrez les pions adverses pour les retourner. À la fin, la couleur la plus présente gagne.`, min: 2 },
  { id: 'awale', icon: '🌰', name: 'Awalé', how: `Deux équipes. ${VOTE} Les graines du trou choisi sont semées une par une. Si la dernière tombe en face et y fait 2 ou 3 graines, vous les gagnez.`, min: 2 },
  { id: 'points-carres', icon: '🟦', name: 'Points et Carrés', how: `Deux équipes. ${VOTE} Tracez un trait entre deux points. Fermer un carré le gagne et vous fait rejouer !`, min: 2 },
  { id: 'allumettes', icon: '🔥', name: 'Allumettes', how: `Deux équipes. ${VOTE} Prenez 1, 2 ou 3 allumettes. L’équipe qui prend la dernière a perdu ! 2 manches gagnantes.`, min: 2 },
];
const A_VOUS = ['Équipe Rouge, à vous de jouer !', 'Équipe Bleue, à vous de jouer !'];
const GAGNE = ['🔴 L’équipe Rouge gagne !', '🔵 L’équipe Bleue gagne !'];
const COTE = ['r', 'b'];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cells = (w, c, cls, kids) => h('div.fp-board', { translate: 'no', class: cls, style: { gridTemplateColumns: `repeat(${w}, var(--c))`, '--c': c } }, kids);
const numb = (n) => h('b.fp-num', String(n));
const TRIOS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const trio = (b) => { for (const l of TRIOS) if (b[l[0]] >= 0 && b[l[0]] < 2 && l.every((i) => b[i] === b[l[0]])) return b[l[0]]; return -1; };

// ——— 🔴 Quatre en ligne ———
const quatre = {
  ask: 'Quelle colonne ?', cols: 4,
  init: () => ({ g: Array(42).fill(-1), side: 0, win: -1, line: [], last: -1 }),
  turn: (s) => (s.win >= 0 || s.g.every((x) => x >= 0) ? -1 : s.side),
  moves: (s) => [0, 1, 2, 3, 4, 5, 6].filter((c) => s.g[c] < 0).map((c) => ({ k: c, t: String(c + 1) })),
  play(s, c) {
    let y = 5; while (s.g[y * 7 + c] >= 0) y--; const at = y * 7 + c, me = s.side; s.g[at] = me; s.last = at; s.side = 1 - me;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const l = [at]; for (const d of [1, -1]) for (let i = 1; ; i++) { const x = c + dx * i * d, z = y + dy * i * d; if (x < 0 || x > 6 || z < 0 || z > 5 || s.g[z * 7 + x] !== me) break; l.push(z * 7 + x); }
      if (l.length >= 4) { s.win = me; s.line = l; }
    }
  },
  draw: (s, vote) => tableOf('plage', cells(7, 'min(6.4vh, 11vw)', 'c4', [...Array.from({ length: 7 }, (_, c) => h('span', vote && s.g[c] < 0 ? numb(c + 1) : '')), ...s.g.map((x, i) => h('span.fp-hole', { class: `${COTE[x] || ''} ${i === s.last && !vote ? 'drop' : ''} ${i === s.last || s.line.includes(i) ? 'new' : ''}`, style: { '--row': Math.floor(i / 7) + 1 } }))])),
  score: (s) => [+(s.win === 0), +(s.win === 1)],
};
// ——— ❌ Morpion ultime ———
const morpion = {
  cols: 3,
  init: () => ({ b: Array.from({ length: 9 }, () => Array(9).fill(-1)), won: Array(9).fill(-1), next: 4, side: 0, last: null }),
  turn: (s) => (trio(s.won) >= 0 || s.won.every((x) => x >= 0) ? -1 : s.side),
  label: (s) => (s.next < 0 ? 'Choisissez un morpion' : 'Quelle case ?'),
  moves: (s) => (s.next < 0 ? s.won.map((x, i) => [x, i]).filter(([x]) => x < 0) : s.b[s.next].map((x, i) => [x, i]).filter(([x]) => x < 0)).map(([, i]) => ({ k: i, t: String(i + 1) })),
  all: 9,
  play(s, k) {
    if (s.next < 0) { s.next = k; return; } // l'équipe a le choix du morpion : elle vote ensuite pour la case
    const b = s.b[s.next]; b[k] = s.side; s.last = [s.next, k];
    const w = trio(b); if (w >= 0) s.won[s.next] = w; else if (b.every((x) => x >= 0)) s.won[s.next] = 2; // 2 : morpion nul
    s.next = s.won[k] < 0 ? k : -1; s.side = 1 - s.side;
  },
  draw: (s, vote) => tableOf('ardoise', h('div.fp-ultime', { translate: 'no' }, s.b.map((b, i) => h('div.fp-mini', { class: `${COTE[s.won[i]] || ''} ${vote && (s.next === i || (s.next < 0 && s.won[i] < 0)) ? 'on' : ''}` },
    s.won[i] >= 0 && s.won[i] < 2 ? h('b.over', token(s.won[i])) : vote && s.next < 0 && s.won[i] < 0 ? h('b.over', numb(i + 1)) : '',
    b.map((x, j) => h('span', { class: s.last?.[0] === i && s.last[1] === j ? 'new' : '' }, x >= 0 ? token(x) : vote && s.next === i ? h('small', String(j + 1)) : '')))))),
  score: (s) => { const w = trio(s.won); return w >= 0 && w < 2 ? [+(w === 0), +(w === 1)] : [0, 1].map((x) => s.won.filter((y) => y === x).length); },
};
// ——— ⚫ Retournement (6 × 6) ———
const N = 6, AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y])).filter(([x, y]) => x || y);
const flips = (g, at, me) => AROUND.flatMap(([dx, dy]) => { const l = []; let x = at % N + dx, y = Math.floor(at / N) + dy; while (x >= 0 && y >= 0 && x < N && y < N && g[y * N + x] === 1 - me) { l.push(y * N + x); x += dx; y += dy; } return x >= 0 && y >= 0 && x < N && y < N && g[y * N + x] === me ? l : []; });
const canFlip = (g, me) => g.map((x, i) => i).filter((i) => g[i] < 0 && flips(g, i, me).length);
const retourne = {
  ask: 'Quel numéro ?', cols: 4,
  init: () => { const g = Array(N * N).fill(-1); g[14] = g[21] = 1; g[15] = g[20] = 0; return { g, side: 0, last: [] }; },
  turn: (s) => (canFlip(s.g, s.side).length ? s.side : canFlip(s.g, 1 - s.side).length ? (s.side = 1 - s.side) : -1), // une équipe bloquée passe son tour
  moves: (s) => canFlip(s.g, s.side).map((k, i) => ({ k, t: String(i + 1) })),
  play(s, k) { const l = flips(s.g, k, s.side); s.last = [k, ...l]; s.last.forEach((i) => { s.g[i] = s.side; }); s.side = 1 - s.side; },
  draw(s, vote) { const m = vote ? canFlip(s.g, s.side) : []; return tableOf('jardin', cells(N, 'min(7.2vh, 13vw)', 'green', s.g.map((x, i) => (m.includes(i) ? h('span', numb(m.indexOf(i) + 1)) : h('span.fp-hole', { class: `${COTE[x] || 'none'} ${s.last.includes(i) ? 'new' : ''} ${!vote && s.last.indexOf(i) > 0 ? 'flip' : ''}` }))))); },
  score: (s) => [0, 1].map((x) => s.g.filter((y) => y === x).length),
};
// ——— 🌰 Awalé : trous 0 à 5 pour le rouge (en bas), 6 à 11 pour le bleu ———
const sow = (s, k) => {
  const g = [...s.g]; let n = g[k], i = k; g[k] = 0; while (n) { i = (i + 1) % 12; if (i === k) continue; g[i]++; n--; }
  const foe = 1 - s.side, take = []; let j = i; while (Math.floor(j / 6) === foe && (g[j] === 2 || g[j] === 3)) { take.push(j); j--; if (j < 0) break; }
  const foes = [0, 1, 2, 3, 4, 5].map((x) => x + foe * 6);
  if (take.length && foes.every((x) => !g[x] || take.includes(x))) take.length = 0; // on ne prend pas toutes les graines de l'autre
  const won = take.reduce((t, x) => t + g[x], 0); take.forEach((x) => { g[x] = 0; });
  return { g, won, end: i, feeds: foes.some((x) => g[x]) };
};
const graines = {
  ask: 'Quel trou ?', cols: 3,
  init: () => ({ g: Array(12).fill(4), side: 0, got: [0, 0], end: -1 }),
  moves(s) { const l = [0, 1, 2, 3, 4, 5].map((x) => x + s.side * 6).filter((x) => s.g[x]), ok = l.filter((x) => sow(s, x).feeds); return ok.map((k) => ({ k, t: String((k % 6) + 1) })); },
  turn: (s) => (s.got.some((x) => x >= 25) || !graines.moves(s).length ? -1 : s.side),
  play(s, k) { const r = sow(s, k); s.g = r.g; s.got[s.side] += r.won; s.end = r.end; s.side = 1 - s.side; },
  draw(s, vote) {
    const hole = (i) => h('div.pit', { class: `${i < 6 ? 'r' : 'b'} ${s.end === i ? 'new' : ''}` }, h('span.seeds', Array.from({ length: Math.min(14, s.g[i]) }, (_, j) => h('i', { style: { left: `${50 + Math.cos(j * 2.4) * Math.sqrt(j) * 10.5}%`, top: `${50 + Math.sin(j * 2.4) * Math.sqrt(j) * 10.5}%` } }))), h('b', String(s.g[i])), vote && Math.floor(i / 6) === s.side && s.g[i] ? numb((i % 6) + 1) : '');
    return tableOf('savane', h('div.fp-awale', { translate: 'no' }, h('div.store.b', h('small', '🌰'), String(s.got[1])), h('div.pits', [11, 10, 9, 8, 7, 6, 0, 1, 2, 3, 4, 5].map(hole)), h('div.store.r', h('small', '🌰'), String(s.got[0]))));
  },
  score: (s) => s.got,
};
// ——— 🟦 Points et carrés : 3 × 3 carrés, 24 traits ———
const EDGES = [...Array.from({ length: 12 }, (_, i) => ({ x: i % 3, y: Math.floor(i / 3), v: 0 })), ...Array.from({ length: 12 }, (_, i) => ({ x: i % 4, y: Math.floor(i / 4), v: 1 }))];
const BOX = Array.from({ length: 9 }, (_, i) => { const x = i % 3, y = Math.floor(i / 3); return [y * 3 + x, (y + 1) * 3 + x, 12 + y * 4 + x, 12 + y * 4 + x + 1]; });
const carres = {
  ask: 'Quel trait ?', cols: 6, all: 24,
  init: () => ({ e: Array(24).fill(-1), box: Array(9).fill(-1), side: 0, last: -1 }),
  turn: (s) => (s.e.every((x) => x >= 0) || [0, 1].some((x) => s.box.filter((y) => y === x).length > 4) ? -1 : s.side),
  moves: (s) => s.e.map((x, k) => ({ x, k, t: String(k + 1) })).filter((m) => m.x < 0),
  play(s, k) { s.e[k] = s.side; s.last = k; const done = BOX.map((b, i) => i).filter((i) => s.box[i] < 0 && BOX[i].every((e) => s.e[e] >= 0)); done.forEach((i) => { s.box[i] = s.side; }); if (!done.length) s.side = 1 - s.side; },
  draw: (s, vote) => tableOf('cahier', h('div.fp-dots', { translate: 'no', html: `<svg viewBox="-12 -12 324 324">${s.box.map((x, i) => (x < 0 ? '' : `<rect x="${(i % 3) * 100 + 6}" y="${Math.floor(i / 3) * 100 + 6}" width="88" height="88" rx="10" fill="${TEAMS[x].c}" opacity=".8"/><path d="M${(i % 3) * 100 + 14} ${Math.floor(i / 3) * 100 + 60}l46-46m-30 70 56-56m-26 60 26-26" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".45"/>`)).join('')}${EDGES.map((e, i) => { const x = e.x * 100, y = e.y * 100, x2 = x + (e.v ? 0 : 100), y2 = y + (e.v ? 100 : 0), on = s.e[i] >= 0; return `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${on ? (i === s.last ? '#ff8a00' : [ROUGE, BLEU][s.e[i]]) : 'rgba(20,23,46,.2)'}" stroke-width="${on ? 9 : 4}" stroke-linecap="round"/>${!on && vote ? `<circle cx="${(x + x2) / 2}" cy="${(y + y2) / 2}" r="13" fill="#ffd23f"/><text x="${(x + x2) / 2}" y="${(y + y2) / 2 + 5.5}" text-anchor="middle" font-size="16" font-weight="900" fill="#14172e">${i + 1}</text>` : ''}`; }).join('')}${Array.from({ length: 16 }, (_, i) => `<circle cx="${(i % 4) * 100}" cy="${Math.floor(i / 4) * 100}" r="8" fill="#14172e"/>`).join('')}</svg>` })),
  score: (s) => [0, 1].map((x) => s.box.filter((y) => y === x).length),
};
// ——— 🔥 Allumettes : 2 manches gagnantes ———
const feu = {
  ask: 'Combien d’allumettes ?', cols: 1,
  init: () => ({ n: 15 + Math.floor(Math.random() * 7), took: 0, side: 0, first: 0, w: [0, 0] }),
  turn: (s) => (s.w.some((x) => x >= 2) ? -1 : s.side),
  moves: (s) => [1, 2, 3].filter((k) => k <= s.n).map((k) => ({ k, t: '🔥'.repeat(k) + ` ${k}` })),
  play(s, k) { s.n -= k; s.took = k; s.side = 1 - s.side; if (!s.n) { s.w[s.side]++; s.first = 1 - s.first; s.side = s.first; if (Math.max(...s.w) < 2) { s.n = 15 + Math.floor(Math.random() * 7); s.took = 0; } } },
  draw: (s) => tableOf('atelier', h('div.fp-fire', { translate: 'no' }, matches(s.n, s.took), h('div.matchbox', h('b', String(s.n))))),
  score: (s) => s.w,
};

export function plateau(k) {
  const { ctx, scene, players, pause, banner, fin, calm, ask } = k;
  /** Deux équipes : celles de la soirée, sinon tirées au sort et de même taille. */
  function sides() {
    const all = [...players.values()].filter((p) => !p.gone);
    if (k.teams()) { const t = [0, 1].map((x) => all.filter((p) => p.team === x)); if (t[0].length && t[1].length) return t; }
    const l = shuffle(all); return [l.filter((_, i) => i % 2 === 0), l.filter((_, i) => i % 2 === 1)];
  }
  async function run(G, mark) {
    const T = sides(), s = G.init(), t0 = performance.now(), MAX = calm(5 * 60_000, 1.4);
    const bar2 = (on) => { const sc = G.score(s); return h('div.fp-sides', T.map((l, i) => h('div.fp-side', { class: on === i ? 'on' : '', style: { '--pc': TEAMS[i].c } }, h('span', TEAMS[i].e), faces(l, l.length > 5 ? 34 : 46), G === quatre || G === morpion ? '' : h('b', { translate: 'no' }, String(sc[i]))))); };
    pause('Regarde l’écran', Object.fromEntries(T.flatMap((l, i) => l.map((p) => [p.id, i ? '🔵 Tu es dans l’équipe Bleue' : '🔴 Tu es dans l’équipe Rouge']))));
    scene.replaceChildren(banner('Les équipes'), bar2(-1), G.draw(s, false)); sfx.go();
    await ctx.wait(calm(3400)); if (!ctx.alive) return [];
    let side;
    while ((side = G.turn(s)) >= 0 && performance.now() - t0 < MAX) {
      const moves = G.moves(s), team = T[side].filter((p) => !p.gone), color = side ? BLEU : ROUGE;
      let pickK = moves[0].k, votes = null;
      if (moves.length > 1 && team.length) {
        const label = `${TEAMS[side].e} ${G.label?.(s) || G.ask}`, full = G.all ? Array.from({ length: G.all }, (_, i) => ({ k: i, t: String(i + 1) })) : moves, open = new Set(moves.map((m) => m.k));
        const got = await ask({ label, choices: full.map((m) => ({ k: m.k, t: m.t, c: color })), cols: G.cols, cut: G.all ? { '*': full.filter((m) => !open.has(m.k)).map((m) => m.k) } : undefined, ms: 14000, only: team, out: k.except(team, '⏳ L’autre équipe réfléchit'),
          draw: (info, bar, loc) => scene.replaceChildren(bar2(side), banner(A_VOUS[side]), G.draw(s, true), bar, info, loc) });
        if (!ctx.alive) return [];
        votes = new Map(); got.forEach((a) => votes.set(a.k, (votes.get(a.k) || 0) + 1));
        const max = Math.max(0, ...votes.values()), best = max ? [...votes].filter(([, v]) => v === max).map(([x]) => x) : moves.map((m) => m.k);
        pickK = best[Math.floor(Math.random() * best.length)];
        pause('Regarde l’écran');
      }
      const icon = Array.isArray(mark) ? mark[side] : mark, name = moves.find((m) => m.k === pickK).t; G.play(s, pickK); sfx.pop();
      scene.replaceChildren(bar2(side), banner(!votes ? 'Un seul coup possible' : votes.size ? (icon === '🔥' ? name : `${icon} ${name}`) : '🎲 Pas de vote : coup au hasard'), G.draw(s, false));
      await ctx.wait(calm(1300)); if (!ctx.alive) return [];
    }
    const sc = G.score(s), w = sc[0] === sc[1] ? -1 : sc[0] > sc[1] ? 0 : 1;
    pause('Regarde l’écran'); w < 0 ? sfx.ok() : sfx.win();
    scene.replaceChildren(banner(w < 0 ? 'Égalité !' : GAGNE[w]), bar2(w), G.draw(s, false));
    await ctx.wait(calm(2800)); if (!ctx.alive) return [];
    const of = (p) => T.findIndex((l) => l.includes(p));
    return fin((p) => (of(p) >= 0 && (w < 0 || of(p) === w) ? 1 : null), (p) => (of(p) < 0 ? '' : TEAMS[of(p)].name));
  }
  return { 'quatre-en-ligne': () => run(quatre, ['🔴', '🔵']), 'morpion-ultime': () => run(morpion, ['❌', '⭕']), retournement: () => run(retourne, ['🔴', '🔵']), awale: () => run(graines, '🌰'), 'points-carres': () => run(carres, '🟦'), allumettes: () => run(feu, '🔥') };
}
