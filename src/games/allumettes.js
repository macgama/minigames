import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { keyHint } from '../core/keys.js';
import { joinDuel, duelEnd, opponentLeft } from '../core/duel-net.js';

const ROUNDS = 5;
/** Coup parfait (Nim « misère ») : [tas, combien] ou null si la position est perdante. */
export function bestMove(heaps, maxTake = Infinity) {
  if (maxTake !== Infinity) { // une seule rangée, 1 à maxTake : laisser k ≡ 1 (mod maxTake + 1)
    const n = heaps[0], t = (n - 1) % (maxTake + 1);
    return t >= 1 && t <= maxTake ? [0, t] : null;
  }
  const big = heaps.filter((x) => x > 1).length, x = heaps.reduce((a, b) => a ^ b, 0);
  if (big === 0) { const ones = heaps.filter((v) => v === 1).length; return ones % 2 === 0 ? [heaps.findIndex((v) => v === 1), 1] : null; }
  if (big === 1) { // on règle le gros tas pour laisser un nombre impair de tas à 1
    const i = heaps.findIndex((v) => v > 1), ones = heaps.filter((v) => v === 1).length;
    return [i, ones % 2 === 1 ? heaps[i] : heaps[i] - 1];
  }
  if (!x) return null;
  for (let i = 0; i < heaps.length; i++) { const t = heaps[i] ^ x; if (t < heaps[i]) return [i, heaps[i] - t]; }
  return null;
}
export const winning = (heaps, maxTake) => !!bestMove(heaps, maxTake) && heaps.some((v) => v > 0);

export default {
  async start(ctx) {
    let mode = ctx.mode || 'classic';
    const net = mode === 'online' ? await joinDuel(ctx) : null;
    if (!ctx.alive) return;
    if (mode === 'online' && !net) mode = 'classic';
    const tas = mode === 'tas', duo = mode === 'duo' || !!net, R = ctx.rng;
    let remoteTake = null, ended = false;
    const area = h('div.center-stage', { style: { gap: '14px' } }); ctx.stage.append(area);
    let round = 0, wins = 0, results = [], keyH = null;
    ctx.on(window, 'keydown', (e) => keyH?.(e));

    const game = (strength) => new Promise((resolve) => {
      let heaps, maxTake = tas ? Infinity : 3;
      if (tas) { do heaps = Array.from({ length: R.int(3, 4) }, () => R.int(1, 7)); while (!winning(heaps) || heaps.reduce((a, b) => a + b, 0) < 10); }
      else if (duo) heaps = [21];
      else { let n; do n = R.int(13, 25); while ((n - 1) % 4 === 0); heaps = [n]; }
      let turn = 0, busy = false, hoverH = -1, hoverK = -1;
      const msg = h('div', { style: { fontWeight: 800, minHeight: '26px', fontSize: '18px' } });
      const board = h('div', { style: { display: 'grid', gap: '14px', justifyItems: 'center' } });
      const btns = h('div.btn-row');
      const who = () => (net ? (turn === net.side ? '🙂 À toi' : `⏳ ${net.opp}`) : duo ? (turn ? '🔴 Joueur 2' : '🔵 Joueur 1') : turn ? '🤖 Ordi' : '🙂 Toi');
      const stick = (lit, hl) => h('div', { style: { width: 'clamp(9px,2.4vw,14px)', height: 'clamp(54px,13vw,80px)', borderRadius: '5px', position: 'relative', background: hl ? '#ff5c3a' : 'linear-gradient(90deg,#f3d29a,#d9a75a)', opacity: lit ? 1 : 0.15, transition: 'opacity .3s, transform .3s', transform: hl ? 'translateY(-8px)' : 'none' } },
        h('div', { style: { position: 'absolute', top: '-6px', left: '50%', transform: 'translateX(-50%)', width: '150%', height: '16px', borderRadius: '50%', background: hl ? '#ffd23f' : '#c0392b' } }));
      const render = () => {
        board.replaceChildren(...heaps.map((n, i) => h('div', { style: { display: 'flex', gap: 'clamp(4px,1.4vw,9px)', padding: '10px 12px', borderRadius: '14px', background: tas ? 'rgba(255,255,255,.05)' : 'transparent', flexWrap: 'wrap', justifyContent: 'center', maxWidth: '92vw', minHeight: '70px' } },
          [...Array(n)].map((_, k) => { const el = stick(true, tas ? hoverH === i && k >= hoverK : !turn && !busy && hoverK >= 0 && k >= n - hoverK); if (tas) { el.style.cursor = 'pointer'; el.onpointerenter = () => { hoverH = i; hoverK = k; render(); }; el.onclick = () => humanTake(i, n - k); } return el; }))));
        btns.replaceChildren(...(tas ? [] : [1, 2, 3].map((t) => h('button.btn.btn-lg', { disabled: busy || (!duo && turn === 1) || (net && turn !== net.side) || t > heaps[0], onpointerenter: () => { hoverK = t; render(); }, onpointerleave: () => { hoverK = -1; render(); }, onclick: () => humanTake(0, t) }, `Prendre ${t}`))));
        const total = heaps.reduce((a, b) => a + b, 0);
        msg.textContent = `${who()} · ${total} allumette${total > 1 ? 's' : ''}`;
      };
      const take = (i, t) => {
        heaps[i] -= t; tone(300, 0.08, { type: 'sawtooth', vol: 0.05, slide: -120 }); vibrate(10);
        hoverH = hoverK = -1;
        if (heaps.every((v) => v === 0)) { busy = true; render(); return resolve(turn); } // celui qui prend la dernière perd
        turn = 1 - turn; render();
        if (!duo && turn === 1) { busy = true; render(); ctx.timeout(botTurn, 750); }
      };
      const humanTake = (i, t) => { if (busy || (!duo && turn === 1) || (net && turn !== net.side) || t < 1 || t > heaps[i] || t > maxTake) return; net?.send({ i, t }); take(i, t); };
      remoteTake = (m) => { if (!busy && net && turn !== net.side && m.t >= 1 && m.t <= heaps[m.i] && m.t <= maxTake) take(m.i, m.t); };
      const botTurn = () => {
        busy = false; let m = R.float() < strength ? bestMove(heaps, maxTake) : null;
        if (!m) { const opts = heaps.map((v, i) => i).filter((i) => heaps[i] > 0), i = R.pick(opts); m = [i, R.int(1, Math.min(heaps[i], maxTake))]; }
        // ne pas se suicider bêtement s'il reste d'autres choix
        if (heaps.reduce((a, b) => a + b, 0) - m[1] === 0 && heaps.reduce((a, b) => a + b, 0) > 1) m[1] = Math.max(1, m[1] - 1);
        take(m[0], m[1]);
      };
      keyH = (e) => { const t = ['Digit1', 'Digit2', 'Digit3', 'Numpad1', 'Numpad2', 'Numpad3'].indexOf(e.code); if (t >= 0 && !tas) humanTake(0, (t % 3) + 1); };
      area.replaceChildren(h('div.faint', { style: { fontWeight: 800, letterSpacing: '.08em', fontSize: '13px' } }, duo ? 'CELUI QUI PREND LA DERNIÈRE PERD' : `MANCHE ${round + 1}/${ROUNDS} · CELUI QUI PREND LA DERNIÈRE PERD`), msg, board, btns,
        tas ? h('p.muted', 'Touche une allumette : tu prends celle-ci et toutes celles à sa droite dans le même tas.') : keyHint(h('span', 'Touches 1 2 3')));
      render();
    });

    const run = async () => {
      if (net) {
        net.onMove((m) => remoteTake?.(m));
        net.onLeft((m) => { if (ctx.alive && !ended) { ended = true; opponentLeft(ctx, m.name, () => duelEnd(ctx, net, { win: true, label: 'forfait' })); } });
        const loser = await game(1); if (!ctx.alive || ended) return; ended = true;
        const won = loser !== net.side; won ? sfx.win() : sfx.lose();
        return ctx.timeout(() => duelEnd(ctx, net, { win: won, emoji: '🔥', label: won ? `${net.opp} a dû prendre la dernière` : 'tu as dû prendre la dernière' }), 600);
      }
      if (duo) {
        const loser = await game(1); if (!ctx.alive) return; sfx.win();
        const winner = loser ? '🔵 Joueur 1' : '🔴 Joueur 2';
        return ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '🔥', display: winner, title: `${winner} gagne !`, label: `${loser ? '🔴 Joueur 2' : '🔵 Joueur 1'} a dû prendre la dernière` }), 600);
      }
      for (round = 0; round < ROUNDS; round++) {
        ctx.hud({ r: `🔥 ${round + 1}/${ROUNDS}`, w: `🏆 ${wins}` });
        const loser = await game([0.45, 0.6, 0.75, 0.9, 1][round]); if (!ctx.alive) return;
        const won = loser === 1; results.push(won); if (won) wins++;
        won ? sfx.win() : sfx.lose(); ctx.hud({ r: `🔥 ${round + 1}/${ROUNDS}`, w: `🏆 ${wins}` });
        await new Promise((res) => area.replaceChildren(h('div.card', { style: { textAlign: 'center' } }, h('div', { style: { fontSize: '54px' } }, won ? '🏆' : '🔥'),
          h('h2', won ? 'Manche gagnée !' : 'Tu as pris la dernière…'),
          h('p.muted', round === 0 ? (tas ? 'Indice : pense en binaire… et garde un tas à 1 pour la fin.' : 'Indice : essaie de laisser 1, 5, 9, 13… allumettes à l’ordi.') : round < ROUNDS - 1 ? `L’ordi devient plus fort (${round + 2}/${ROUNDS}).` : ''),
          h('button.btn.btn-primary.btn-lg.btn-block', { onclick: res }, round < ROUNDS - 1 ? 'Manche suivante' : 'Résultats'))));
        if (!ctx.alive) return;
      }
      ctx.end({ score: wins, display: `${wins}/5 manches`, emoji: '🔥', board: tas ? 'tas' : null, win: wins >= 3,
        title: wins === 5 ? 'Imbattable !' : wins >= 3 ? 'Tournoi gagné' : 'L’ordi a le dernier mot', label: wins === 5 ? 'Tu as percé le secret' : `${wins} manche${wins > 1 ? 's' : ''} sur 5`,
        feats: [wins === 5 && 'parfait', tas && wins >= 4 && 'tas', !results[0] && !results[1] && wins >= 3 && 'remontada'].filter(Boolean) });
    };
    run();
  },
};
