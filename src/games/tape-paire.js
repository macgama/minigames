import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { playerSetup, PCOLORS, PEMOJI } from '../core/players.js';
import { ONE, keyHint, keyName, sideBySide } from '../core/keys.js';
import { ROUGE, BLEU, VERT, JAUNE, SUR_JAUNE } from '../data/encres.js';

const GOAL = 7;
const SYMS = ['🍎', '⭐', '🐸', '🎈', '🍀', '🐟', '🌙', '🎲'];
const COLS = [ROUGE, BLEU, VERT, JAUNE];
const RULES = {
  paire: { txt: 'Deux symboles pareils de suite', test: (a, b) => a && a.s === b.s },
  couleur: { txt: 'Deux couleurs pareilles de suite', test: (a, b) => a && a.c === b.c },
  dix: { txt: 'Deux nombres qui font 10', test: (a, b) => a && a.n + b.n === 10 },
  sandwich: { txt: 'Sandwich : comme l’avant-dernière', test: (a, b, z) => z && z.s === b.s },
};

export default {
  async start(ctx) {
    const mode = ctx.mode || 'bot', bot = mode === 'bot', folle = mode === 'regles', R = ctx.rng;
    let players;
    if (mode === '4') { players = await playerSetup(ctx.stage, { min: 3, max: 4 }); if (!ctx.alive) return; }
    else players = [0, 1].map((i) => ({ name: bot ? (i ? 'Ordi' : 'Toi') : `Joueur ${i + 1}`, color: PCOLORS[i], emoji: bot && i ? '🤖' : PEMOJI[i] }));
    const P = players.map((p, i) => ({ ...p, i, pts: 0, wrong: 0, lock: 0 }));
    const n = P.length, side = sideBySide();
    // Zones : 2 joueurs → haut/bas (ou gauche/droite sur grand écran) ; 3-4 → coins
    const root = h('div', { style: { position: 'absolute', inset: 0, display: 'grid', gap: '6px', padding: '6px',
      gridTemplateColumns: n > 2 || side ? '1fr 1fr' : '1fr', gridTemplateRows: n > 2 || !side ? '1fr 1fr' : '1fr' } });
    const center = h('div', { style: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%,-50%)', display: 'grid', justifyItems: 'center', gap: '6px', pointerEvents: 'none', zIndex: 2 } });
    const ruleEl = h('div', { style: { fontWeight: 800, fontSize: '14px', background: 'rgba(0,0,0,.6)', padding: '4px 10px', borderRadius: '10px', maxWidth: '70vw', textAlign: 'center' } });
    const cardEl = h('div', { style: { width: 'clamp(110px,30vmin,170px)', aspectRatio: '0.72', borderRadius: '18px', background: '#fff', boxShadow: '0 10px 30px rgba(0,0,0,.5)', display: 'grid', placeItems: 'center', position: 'relative', color: '#111' } });
    center.append(ruleEl, cardEl);
    ctx.stage.append(root, center, h('div', { style: { position: 'absolute', bottom: '4px', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 3 } },
      keyHint(h('span', P.map((p) => `${p.emoji} ${keyName(ONE[p.i][0])}`).join(' · ')))));
    const zone = (p) => {
      const flip = !side && n === 2 && p.i === 1 && !bot;
      const order = n === 2 && !side ? (p.i === 1 ? 0 : 1) : n === 2 ? p.i : [2, 3, 1, 0][p.i]; // J1 en bas
      p.score = h('div', { style: { fontSize: 'clamp(28px,8vw,48px)', fontWeight: 900 } });
      p.el = h('button', { 'aria-label': `Zone de ${p.name}`, style: { order, border: 0, borderRadius: '20px', background: `${p.color}33`, boxShadow: `inset 0 0 0 3px ${p.color}`, color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: n > 2 ? (p.i < 2 ? 'flex-end' : 'flex-start') : 'center', padding: '12px', touchAction: 'manipulation', transform: flip ? 'rotate(180deg)' : 'none', cursor: 'pointer', fontWeight: 800 },
        onpointerdown: (e) => { e.preventDefault(); if (!(bot && p.i === 1)) slap(p); } }, h('div', { style: { fontSize: '22px' } }, `${p.emoji} ${p.name}`), p.score);
      root.append(p.el);
    };
    P.forEach(zone);
    let hist = [], rule = folle ? R.pick(Object.keys(RULES)) : 'paire', live = false, matchAt = 0, over = false, nextT = null, delay = 1000, botT = null, quick = false;
    const paint = () => { P.forEach((p) => (p.score.textContent = `${p.pts}`)); if (bot) ctx.live(P[0].pts - P[1].pts, `${P[0].pts} – ${P[1].pts}`); ruleEl.textContent = `Tape si : ${RULES[rule].txt}`; };
    const newCard = () => {
      const prev = hist[hist.length - 1], prev2 = hist[hist.length - 2];
      let c;
      if (R.chance(0.3) && prev) { // provoquer une occasion
        if (rule === 'paire') c = { s: prev.s, c: R.pick(COLS), n: R.int(1, 9) };
        else if (rule === 'couleur') c = { s: R.pick(SYMS), c: prev.c, n: R.int(1, 9) };
        else if (rule === 'dix') c = { s: R.pick(SYMS), c: R.pick(COLS), n: Math.min(9, Math.max(1, 10 - prev.n)) };
        else c = prev2 ? { s: prev2.s, c: R.pick(COLS), n: R.int(1, 9) } : null;
      }
      if (!c) c = { s: R.pick(SYMS), c: R.pick(COLS), n: R.int(1, 9) };
      hist.push(c); if (hist.length > 3) hist.shift();
      live = RULES[rule].test(prev, c, prev2); matchAt = performance.now();
      // Chiffre sur une pastille pleine : la couleur se voit mieux que sur un chiffre fin, et le jaune reste lisible sur la carte blanche
      const num = { fontSize: '22px', lineHeight: '36px', width: '36px', borderRadius: '50%', textAlign: 'center', background: c.c, color: c.c === JAUNE ? SUR_JAUNE : '#fff' };
      cardEl.replaceChildren(h('div', { style: { fontSize: 'clamp(54px,15vmin,84px)', lineHeight: 1 } }, c.s),
        h('b', { style: { position: 'absolute', top: '14px', left: '14px', ...num } }, String(c.n)),
        h('b', { style: { position: 'absolute', bottom: '14px', right: '14px', ...num, transform: 'rotate(180deg)' } }, String(c.n)));
      cardEl.style.boxShadow = `0 10px 30px rgba(0,0,0,.5), inset 0 0 0 8px ${c.c}`;
      cardEl.animate([{ transform: `translateX(${R.int(-40, 40)}px) rotate(${R.int(-12, 12)}deg) scale(1.1)`, opacity: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 140 });
      tone(700, 0.03, { type: 'triangle', vol: 0.06 });
      if (bot && live && R.chance(0.85)) { clearTimeout(botT); const d = Math.max(330, 700 - P[0].pts * 35) + R.int(0, 250); botT = ctx.timeout(() => slap(P[1]), d); }
      nextT = ctx.timeout(newCard, delay); delay = Math.max(620, delay - 12);
    };
    const slap = (p) => {
      if (over || p.lock > performance.now()) return;
      if (live) {
        live = false; clearTimeout(botT); const ms = performance.now() - matchAt;
        p.pts++; if (p.i === 0 && ms < 300) quick = true; sfx.ok(); vibrate(25);
        p.el.animate([{ background: `${p.color}aa` }, { background: `${p.color}33` }], { duration: 400 });
        ctx.pop(`+1 ${p.emoji}`, ctx.stage.clientWidth / 2, ctx.stage.clientHeight / 2 - 90, p.color, 30);
        clearTimeout(nextT); hist = [];
        if (p.pts >= GOAL) return finish(p);
        if (folle) rule = R.pick(Object.keys(RULES).filter((k) => k !== rule));
        paint(); cardEl.replaceChildren(h('div', { style: { fontSize: '40px' } }, '✋')); nextT = ctx.timeout(newCard, 1100);
      } else {
        p.pts = Math.max(0, p.pts - 1); p.wrong++; p.lock = performance.now() + 600; sfx.bad(); vibrate([40, 30, 40]);
        p.el.animate([{ transform: `${p.el.style.transform} translateX(-6px)` }, { transform: `${p.el.style.transform} translateX(6px)` }, { transform: p.el.style.transform }], { duration: 180 });
      }
      paint();
    };
    const finish = (w) => {
      over = true; clearTimeout(nextT); clearTimeout(botT); paint(); sfx.win();
      if (!bot) return ctx.timeout(() => ctx.end({ multi: true, win: true, emoji: '🖐️', display: P.map((p) => `${p.emoji} ${p.pts}`).join(' · '), title: `${w.name} gagne !`, label: `Premier à ${GOAL}` }), 800);
      const diff = P[0].pts - P[1].pts, won = w.i === 0;
      if (!won) sfx.lose();
      ctx.timeout(() => ctx.end({ score: diff, display: `${P[0].pts} – ${P[1].pts}`, emoji: won ? '🏆' : '🤖', win: won, record: won,
        title: won ? 'Main la plus rapide !' : 'L’ordi a été plus vif', label: won ? `+${diff} point${diff > 1 ? 's' : ''}` : 'Garde l’œil sur la carte d’avant',
        feats: [quick && 'eclair', won && P[0].wrong === 0 && 'propre', won && P[1].pts === 0 && 'blanc'].filter(Boolean) }), 800);
    };
    ctx.on(window, 'keydown', (e) => { if (e.repeat) return; P.forEach((p) => { if (!(bot && p.i === 1) && ONE[p.i]?.includes(e.code)) { e.preventDefault(); slap(p); } }); });
    paint(); cardEl.replaceChildren(h('div', { style: { fontSize: '40px' } }, '🂠'));
    await ctx.countdown(3); if (!ctx.alive) return;
    newCard();
  },
};
