import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { passTo } from './kit.js';

const N = 8, FLEET = [4, 3, 3, 2, 2];

/** Flotte aléatoire sans bateaux collés. */
export function randomFleet(R) {
  for (;;) {
    const occ = Array(N * N).fill(-1), ships = []; let ok = true;
    for (const [si, len] of FLEET.entries()) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const hz = R.chance(0.5), x = R.int(0, hz ? N - len : N - 1), y = R.int(0, hz ? N - 1 : N - len);
        const cells = [...Array(len)].map((_, i) => (hz ? y * N + x + i : (y + i) * N + x));
        const near = (k) => { const cx = k % N, cy = Math.floor(k / N); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && occ[Y * N + X] >= 0) return true; } return false; };
        if (cells.some(near)) continue;
        cells.forEach((k) => (occ[k] = si)); ships.push({ cells, hits: 0, len }); placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return { occ, ships, shots: Array(N * N).fill(0) }; // shots : 0 rien, 1 eau, 2 touché
  }
}

/** Tir de l'ordi : chasse en damier, puis vise autour des touches. */
export function botShot(F, R) {
  const free = (k) => F.shots[k] === 0;
  const hits = F.shots.map((v, k) => (v === 2 && F.ships[F.occ[k]].hits < F.ships[F.occ[k]].len ? k : -1)).filter((k) => k >= 0);
  if (hits.length) {
    const cand = [];
    if (hits.length >= 2) { // dans l'axe
      const hz = hits.every((k) => Math.floor(k / N) === Math.floor(hits[0] / N));
      const ends = [Math.min(...hits), Math.max(...hits)];
      if (hz) { if (ends[0] % N > 0) cand.push(ends[0] - 1); if (ends[1] % N < N - 1) cand.push(ends[1] + 1); }
      else { if (ends[0] >= N) cand.push(ends[0] - N); if (ends[1] < N * N - N) cand.push(ends[1] + N); }
    }
    for (const k of hits) { const x = k % N; if (x > 0) cand.push(k - 1); if (x < N - 1) cand.push(k + 1); if (k >= N) cand.push(k - N); if (k < N * N - N) cand.push(k + N); }
    const c = cand.filter(free); if (c.length) return c[0] === cand[0] && hits.length >= 2 ? c[0] : R.pick(c);
  }
  // ne pas tirer à côté d'un bateau coulé
  const sunkNear = (k) => { const cx = k % N, cy = Math.floor(k / N); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = cx + dx, Y = cy + dy; if (X >= 0 && Y >= 0 && X < N && Y < N && F.shots[Y * N + X] === 2) return true; } return false; };
  const par = F.shots.map((v, k) => k).filter((k) => free(k) && !sunkNear(k) && (k % N + Math.floor(k / N)) % 2 === 0);
  const any = F.shots.map((v, k) => k).filter((k) => free(k) && !sunkNear(k));
  return R.pick(par.length ? par : any.length ? any : F.shots.map((v, k) => k).filter(free));
}

export default {
  async start(ctx) {
    const mode = ctx.mode || 'bot', duo = mode === 'duo', salve = mode === 'salve', R = ctx.rng;
    const area = h('div.center-stage', { style: { gap: '10px' } }); ctx.stage.append(area);
    const names = duo ? ['🔵 Joueur 1', '🔴 Joueur 2'] : ['Toi', 'Ordi'];
    const big = 'min(calc((92vw - 20px) / 8), calc((100dvh - 420px) / 8), 54px)', small = 'min(calc((40vw) / 8), 16px)';

    /** Grille. fleet = flotte affichée ; showShips = on voit ses bateaux. */
    const gridEl = (F, cs, showShips, onTap) => h('div', { style: { display: 'grid', gridTemplateColumns: `repeat(8, ${cs})`, gap: '2px', padding: '5px', background: '#0d3b66', borderRadius: '10px' } },
      F.shots.map((s, k) => {
        const ship = F.occ[k] >= 0, sunk = ship && F.ships[F.occ[k]].hits >= F.ships[F.occ[k]].len;
        return h('button', { 'aria-label': `Case ${String.fromCharCode(65 + (k % N))}${Math.floor(k / N) + 1}`, disabled: !onTap || s !== 0, onclick: () => onTap?.(k),
          style: { aspectRatio: '1', border: 0, padding: 0, borderRadius: '3px', cursor: onTap && !s ? 'crosshair' : 'default', fontSize: `calc(${cs} * .6)`, lineHeight: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: sunk && (s || showShips) ? '#7a1020' : s === 2 ? '#ff3d5a' : showShips && ship ? '#8a9bb5' : s === 1 ? '#1a5b94' : '#1673c4' } }, s === 2 ? (sunk ? '💥' : '🔥') : s === 1 ? '·' : '');
      }));

    // Placement
    const place = async (who) => {
      let F = randomFleet(R);
      if (duo) { await passTo(area, { name: names[who], color: who ? '#ff5c7a' : '#4cc9f0', emoji: who ? '🔴' : '🔵' }, 'Place ta flotte en secret', 'Prêt'); if (!ctx.alive) return null; }
      return new Promise((res) => {
        const render = () => area.replaceChildren(h('h2', duo ? `${names[who]} : ta flotte` : 'Ta flotte'), h('p.muted', 'Mélange jusqu’à ce que la position te plaise.'), gridEl(F, big, true),
          h('div.btn-row', h('button.btn', { onclick: () => { F = randomFleet(R); tone(700, 0.04, { vol: 0.06 }); render(); } }, '🔀 Mélanger'), h('button.btn.btn-primary', { onclick: () => res(F) }, '⚓ C’est parti')));
        render();
      });
    };
    const fleets = [await place(0)]; if (!ctx.alive || !fleets[0]) return;
    fleets.push(duo ? await place(1) : randomFleet(R)); if (!ctx.alive || !fleets[1]) return;

    const stats = [{ shots: 0, streak: 0, best: 0 }, { shots: 0, streak: 0, best: 0 }];
    const allSunk = (F) => F.ships.every((s) => s.hits >= s.len);
    const sunkCount = (F) => F.ships.filter((s) => s.hits >= s.len).length;
    const fire = (F, k, who) => {
      const st = stats[who]; st.shots++;
      if (F.occ[k] >= 0) { F.shots[k] = 2; const s = F.ships[F.occ[k]]; s.hits++; st.streak++; st.best = Math.max(st.best, st.streak);
        if (s.hits >= s.len) { sfx.boom(); vibrate([40, 30, 60]); return 'coulé'; } sfx.pop(); vibrate(20); return 'touché'; }
      F.shots[k] = 1; st.streak = 0; tone(220, 0.15, { type: 'sine', vol: 0.08, slide: -100 }); return 'eau';
    };
    const hud = () => ctx.hud({ a: `🎯 ${stats[0].shots} tir${stats[0].shots > 1 ? 's' : ''}`, b: duo ? `🔴 ${stats[1].shots}` : `🚢 ${5 - sunkCount(fleets[1])} restants` });

    /** Tour d'un humain : résout quand il a fini de tirer. */
    const humanTurn = (who) => new Promise((resolve) => {
      const enemy = fleets[1 - who], mine = fleets[who]; let left = salve ? 3 : 1, busy = false;
      const msg = h('div', { style: { fontWeight: 800, minHeight: '24px', fontSize: '18px' } }, salve ? 'Salve : 3 tirs !' : 'À toi de tirer');
      const render = () => area.replaceChildren(h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } }, duo ? `${names[who]} · FLOTTE ADVERSE` : 'FLOTTE DE L’ORDI'), msg,
        gridEl(enemy, big, false, (k) => {
          if (busy) return; const r = fire(enemy, k, who); hud();
          msg.textContent = r === 'coulé' ? '💥 Touché… coulé !' : r === 'touché' ? '🔥 Touché !' : '💧 À l’eau';
          if (allSunk(enemy)) { render(); busy = true; return ctx.timeout(() => resolve('win'), 900); }
          if (salve) left--; else if (r === 'eau') left = 0;
          render();
          if (left <= 0) { busy = true; ctx.timeout(() => resolve('next'), 900); }
          else if (salve) msg.textContent += ` · encore ${left}`; else msg.textContent += ' · rejoue !';
        }),
        h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, h('span.faint', { style: { fontSize: '13px' } }, duo ? 'Ta flotte' : 'Ta flotte'), gridEl(mine, small, true)));
      render();
    });
    const botTurn = () => new Promise((resolve) => {
      let left = salve ? 3 : 1;
      const msg = h('div', { style: { fontWeight: 800, minHeight: '24px', fontSize: '18px' } }, 'L’ordi vise…');
      const shoot = () => {
        const k = botShot(fleets[0], R), r = fire(fleets[0], k, 1); hud();
        msg.textContent = r === 'coulé' ? '💥 L’ordi a coulé un de tes bateaux !' : r === 'touché' ? '🔥 L’ordi te touche !' : '💧 L’ordi tire dans l’eau';
        area.replaceChildren(h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } }, 'TA FLOTTE'), msg, gridEl(fleets[0], big, true));
        if (allSunk(fleets[0])) return ctx.timeout(() => resolve('lose'), 1100);
        if (salve) left--; else if (r === 'eau') left = 0;
        ctx.timeout(left > 0 ? shoot : () => resolve('next'), left > 0 ? 750 : 1100);
      };
      area.replaceChildren(h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } }, 'TA FLOTTE'), msg, gridEl(fleets[0], big, true));
      ctx.timeout(shoot, 700);
    });

    hud();
    let turn = 0;
    for (;;) {
      if (duo) { await passTo(area, { name: names[turn], color: turn ? '#ff5c7a' : '#4cc9f0', emoji: turn ? '🔴' : '🔵' }, 'L’autre ne regarde pas 👀', 'Feu !'); if (!ctx.alive) return; }
      const r = duo || turn === 0 ? await humanTurn(turn) : await botTurn(); if (!ctx.alive) return;
      if (r === 'win' || r === 'lose') {
        const winner = r === 'win' ? turn : 1 - turn;
        if (duo) return ctx.end({ multi: true, win: true, emoji: '🚢', display: `${names[winner]}`, title: `${names[winner]} gagne !`, label: `En ${stats[winner].shots} tirs` });
        const won = winner === 0, shots = stats[0].shots; won ? sfx.win() : sfx.lose();
        return ctx.end({ score: won ? 100 - shots : 0, display: won ? `${shots} tirs` : `${sunkCount(fleets[1])}/5 coulés`, emoji: won ? '🏆' : '🚢', win: won, record: won, board: salve ? 'salve' : null,
          title: won ? 'Amiral victorieux !' : 'Ta flotte est au fond', label: won ? `Flotte adverse coulée en ${shots} tirs` : 'L’ordi a été plus précis',
          feats: [won && shots <= 40 && 'sniper', won && sunkCount(fleets[0]) === 0 && 'intact', stats[0].best >= 5 && 'serie'].filter(Boolean) });
      }
      turn = 1 - turn;
    }
  },
};
