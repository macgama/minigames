import { h } from '../core/dom.js';
import { ONE, kbd, sideBySide } from '../core/keys.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { makeRng } from '../core/rng.js';
import { joinDuel, duelEnd, opponentLeft } from '../core/duel-net.js';

const FAKES = ['PAF', 'PIN', 'PAS', 'BAN', '🌵', 'PFF', 'PANG ?'];

export default {
  async start(ctx) {
    // En ligne : chacun mesure son temps de réaction chez soi (même délai pour les deux), puis on compare.
    const net = ctx.mode === 'online' ? await joinDuel(ctx) : null;
    if (!ctx.alive) return;
    const mode = ctx.mode === 'online' ? (net ? 'online' : 'bot') : ctx.mode || 'duo', bot = mode === 'bot', piege = mode === 'piege', R = net ? makeRng(net.seed) : ctx.rng;
    const wide = sideBySide() && !net;
    const names = net ? ['Toi', net.opp] : bot ? ['Toi', 'Le shérif'] : wide ? ['Joueur gauche', 'Joueur droite'] : ['Joueur bas', 'Joueur haut'];
    const mineR = {}, oppR = {}; let over = false, autoT = null;
    const wins = [0, 0];
    let state = 'idle', drawAt = 0, best = Infinity, early = 0, roundN = 0, botTimer = null;
    const half = (k) => h('div', { style: { flex: 1, display: 'grid', placeItems: 'center', position: 'relative', touchAction: 'none', transform: k === 1 && !wide && !net ? 'rotate(180deg)' : '', background: k === 1 ? 'linear-gradient(0deg,rgba(255,92,122,.12),transparent)' : 'linear-gradient(180deg,rgba(76,201,240,.12),transparent)' } });
    const H = [half(0), half(1)];
    const info = [h('div', { style: { textAlign: 'center' } }), h('div', { style: { textAlign: 'center' } })];
    H.forEach((el, k) => el.append(info[k], ((!bot && !net) || k === 0) ? h('div.key-hint', { style: { marginTop: '8px' } }, h('span', 'Ta touche : ', kbd(ONE[k][0]), bot ? h('span', ' ou ', kbd('Space')) : '')) : ''));
    const sign = h('div', { style: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', fontSize: 'clamp(40px,14vw,84px)', fontWeight: 900, zIndex: 3, pointerEvents: 'none', textShadow: '0 6px 0 rgba(0,0,0,.35)', whiteSpace: 'nowrap' } });
    const wrap = h('div', { style: { position: 'absolute', inset: 0, display: 'flex', flexDirection: wide ? 'row' : 'column-reverse' } }, H[0], h('div', { style: { [wide ? 'width' : 'height']: '4px', background: wide ? 'repeating-linear-gradient(0deg,#c8762c 0 12px,transparent 12px 20px)' : 'repeating-linear-gradient(90deg,#c8762c 0 12px,transparent 12px 20px)' } }), H[1], sign);
    ctx.stage.append(wrap);
    const paint = (k, big, sub) => info[k].replaceChildren(h('div', { style: { fontSize: '56px' } }, k === 0 ? '🤠' : bot ? '⭐' : '🤠'), h('div', { style: { fontWeight: 900, fontSize: '22px' } }, big), h('div.faint', sub || `${names[k]} · ${wins[k]} manche${wins[k] > 1 ? 's' : ''}`));
    const say = (t, c = '#fff', anim = true) => { sign.textContent = t; sign.style.color = c; if (anim) sign.animate([{ transform: 'translate(-50%,-50%) scale(1.6)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 220 }); };
    const hud = () => ctx.hud({ score: `${wins[0]} – ${wins[1]}` });

    const round = async () => {
      roundN++; state = 'ready'; say('Prêts ?', '#ffd23f');
      [0, 1].forEach((k) => paint(k, 'Pose ton doigt…', null));
      if (bot) paint(1, 'Le shérif attend', null);
      if (net) paint(1, `${net.opp} attend`, null);
      await ctx.wait(1100); if (!ctx.alive || state !== 'ready') return;
      state = 'wait'; say('…', '#fff');
      const delay = R.float(1.4, 4.2);
      // Faux signaux en mode Piège
      if (piege) { let t = 0.5; while (t < delay - 0.4) { const at = t; ctx.timeout(() => { if (state === 'wait') { say(R.pick(FAKES), '#ff9f43'); tone(300, 0.08, { type: 'square', vol: 0.08 }); } }, at * 1000); t += R.float(0.5, 1.2); } }
      ctx.timeout(() => {
        if (state !== 'wait') return;
        state = 'draw'; drawAt = performance.now(); say('PAN !', '#ff3d5a'); sfx.go(); vibrate(30); ctx.flash('rgba(255,255,255,.35)');
        if (net) autoT = ctx.timeout(() => state === 'draw' && shoot(0), 3000);
        if (bot) { const react = Math.max(190, 400 - roundN * 18 - wins[0] * 25 + R.float(-50, 80)); botTimer = ctx.timeout(() => shoot(1), react); }
      }, delay * 1000);
    };
    // en ligne : mon résultat (ms, ou -1 si trop tôt) part chez l'autre ; la manche se règle quand on a les deux
    const shootNet = () => {
      if (state !== 'wait' && state !== 'ready' && state !== 'draw') return;
      const ms = state === 'draw' ? Math.round(performance.now() - drawAt) : -1;
      if (ms < 0) { early++; say('Trop tôt !', '#ff5c7a'); sfx.bad(); vibrate([50, 30, 50]); } else { best = Math.min(best, ms); say(`${ms} ms`, '#4cc9f0'); tone(140, 0.25, { type: 'sawtooth', vol: 0.2, slide: -80 }); }
      state = 'sent'; clearTimeout(autoT); mineR[roundN] = ms; net.send({ r: roundN, ms });
      paint(0, ms < 0 ? '💥 Trop tôt' : `${ms} ms`, `⏳ ${net.opp}…`); settle();
    };
    const settle = () => {
      const a = mineR[roundN], b = oppR[roundN];
      if (a == null || b == null || state !== 'sent') return;
      state = 'over';
      const w = a < 0 && b < 0 ? -1 : a < 0 ? 1 : b < 0 ? 0 : a === b ? -1 : a < b ? 0 : 1;
      if (w >= 0) wins[w]++;
      const txt = (v) => (v < 0 ? '💥 Trop tôt' : `${v} ms`);
      paint(0, `${w === 0 ? '🏆' : w === 1 ? '💀' : '🤝'} ${txt(a)}`, `Toi · ${wins[0]}`); paint(1, `${w === 1 ? '🏆' : w === 0 ? '💀' : '🤝'} ${txt(b)}`, `${net.opp} · ${wins[1]}`);
      if (w === 0) { sfx.ok(); ctx.shake(4); } else if (w === 1) { sfx.bad(); ctx.shake(8); }
      say(w === 0 ? 'Gagné !' : w === 1 ? 'Touché…' : 'Égalité', w === 0 ? '#3ddc97' : w === 1 ? '#ff5c7a' : '#ffd23f');
      next();
    };
    const shoot = (k) => {
      if (net) { if (k === 0) shootNet(); return; }
      if (state === 'wait' || state === 'ready') {
        // Trop tôt !
        if (k === 0) early++;
        state = 'over'; wins[1 - k]++; sfx.bad(); vibrate([50, 30, 50]); ctx.shake(8);
        say('Trop tôt !', '#ff5c7a'); paint(k, '💥 Trop tôt', `${names[k]} · ${wins[k]}`); paint(1 - k, '🏆 Manche gagnée', `${names[1 - k]} · ${wins[1 - k]}`);
        return next();
      }
      if (state !== 'draw') return;
      state = 'over'; const ms = Math.round(performance.now() - drawAt);
      if (k === 0) best = Math.min(best, ms);
      wins[k]++; tone(140, 0.25, { type: 'sawtooth', vol: 0.2, slide: -80 }); ctx.shake(6); vibrate(40);
      say(`${ms} ms`, k === 0 ? '#4cc9f0' : '#ff5c7a');
      paint(k, `🏆 ${ms} ms`, `${names[k]} · ${wins[k]}`); paint(1 - k, '💀 Touché', `${names[1 - k]} · ${wins[1 - k]}`);
      next();
    };
    const next = async () => {
      hud(); await ctx.wait(1800); if (!ctx.alive) return;
      if (wins[0] >= 3 || wins[1] >= 3) return finish();
      round();
    };
    H.forEach((el, k) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); if ((bot || net) && k === 1) return; shoot(k); }));
    // Clavier : J1 S (ou Espace), J2 L (ou Entrée). Contre le shérif, Entrée tire aussi pour toi.
    ctx.on(window, 'keydown', (e) => {
      if (e.repeat) return;
      const k = ONE[0].includes(e.code) || ((bot || net) && ONE[1].includes(e.code)) ? 0 : ONE[1].includes(e.code) ? 1 : -1;
      if (k >= 0) { e.preventDefault(); shoot(k); }
    });
    const finish = () => {
      const w = wins[0] > wins[1] ? 0 : 1;
      if (net) { over = true; return duelEnd(ctx, net, { win: w === 0, emoji: '🤠', display: `${wins[0]} – ${wins[1]}`, label: best < Infinity ? `meilleure réaction ${best} ms` : 'premier à 3 manches' }); }
      if (!bot) return ctx.end({ multi: true, win: true, emoji: '🤠', display: `${wins[0]} – ${wins[1]}`, title: `${names[w]} est le plus rapide !`, label: best < Infinity ? `Réaction la plus rapide du bas : ${best} ms` : 'Premier à 3 manches' });
      const score = w === 0 ? (wins[0] - wins[1]) * 100 + Math.max(0, Math.round(400 - best)) : 0;
      ctx.end({
        score, record: true, win: w === 0, emoji: w === 0 ? '🤠' : '⭐', display: `${wins[0]} – ${wins[1]}`,
        title: w === 0 ? (wins[1] === 0 ? 'Nouveau shérif en ville' : 'Plus rapide que le shérif') : 'Le shérif a dégainé avant toi',
        label: best < Infinity ? `Meilleure réaction : ${best} ms` : 'Aucun tir réussi',
        feats: [best < 250 && 'eclair', w === 0 && early === 0 && 'sangfroid', w === 0 && wins[1] === 0 && 'sherif'].filter(Boolean),
      });
    };
    if (net) {
      net.onMove((m) => { if (m.r != null) { oppR[m.r] = m.ms | 0; if (m.r === roundN) settle(); } });
      net.onLeft((m) => { if (!over && ctx.alive) { over = true; state = 'over'; opponentLeft(ctx, m.name, () => duelEnd(ctx, net, { win: true, label: 'forfait' })); } });
    }
    hud(); round();
  },
};
