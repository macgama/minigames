import { h } from '../core/dom.js';
import { sfx, vibrate, tone } from '../core/sfx.js';
import { playerSetup, PCOLORS, PEMOJI } from '../core/players.js';
import { t } from '../core/i18n.js';
import { store } from '../core/store.js';
import { ONE, keyHint, keyName, sideBySide } from '../core/keys.js';
import { ROUGE, BLEU, VERT, JAUNE, SUR_JAUNE } from '../data/encres.js';

const GOAL = 7;
const SYMS = ['🍎', '⭐', '🐸', '🎈', '🍀', '🐟', '🌙', '🎲'];
const COLS = [ROUGE, BLEU, VERT, JAUNE];
/**
 * txt : la consigne, écrite dans la zone de chaque joueur ; non : l'explication quand on tape à tort.
 * oui / ko : deux exemples montrés avant de jouer et à chaque changement de règle.
 */
const RULES = {
  paire: { txt: 'Même image que la carte d’avant ? Tape ici !', non: 'Ce n’était pas la même image', test: (a, b) => a && a.s === b.s,
    oui: [{ s: '🍎', c: ROUGE, n: 3 }, { s: '🍎', c: BLEU, n: 8 }], ko: [{ s: '🍎', c: ROUGE, n: 3 }, { s: '⭐', c: BLEU, n: 8 }] },
  couleur: { txt: 'Même couleur que la carte d’avant ? Tape ici !', non: 'Ce n’était pas la même couleur', test: (a, b) => a && a.c === b.c,
    oui: [{ s: '🍎', c: BLEU, n: 3 }, { s: '⭐', c: BLEU, n: 8 }], ko: [{ s: '🍎', c: BLEU, n: 3 }, { s: '🍎', c: ROUGE, n: 8 }] },
  dix: { txt: 'Les deux nombres font 10 ensemble ? Tape ici !', non: 'Ça ne faisait pas 10', test: (a, b) => a && a.n + b.n === 10,
    oui: [{ s: '🍎', c: ROUGE, n: 3 }, { s: '⭐', c: BLEU, n: 7 }], ko: [{ s: '🍎', c: ROUGE, n: 3 }, { s: '⭐', c: BLEU, n: 4 }] },
  sandwich: { txt: 'La 1re et la 3e image sont pareilles ? Tape ici !', non: 'La 1re et la 3e image étaient différentes', test: (a, b, z) => z && z.s === b.s,
    oui: [{ s: '🍎', c: ROUGE, n: 3 }, { s: '⭐', c: BLEU, n: 8 }, { s: '🍎', c: VERT, n: 5 }], ko: [{ s: '🍎', c: ROUGE, n: 3 }, { s: '🍎', c: BLEU, n: 8 }, { s: '⭐', c: VERT, n: 5 }] },
};
/** Texte traduit, sans « ! » ni « ? » tout seul en début de ligne. */
const line = (txt) => t(txt).replace(/ ([:!?])/g, '\u00a0$1');
const slots = (rule) => (rule === 'sandwich' ? 3 : 2);

/** Une carte. Ce qu'il faut comparer est en grand ; en mode simple (une seule règle), la carte ne montre que l'image. */
function cardOf(c, rule, w, simple = false) {
  const em = { fontSize: `calc(${w} / 10)`, width: '10em', height: '13.6em', borderRadius: '1.3em', position: 'relative', display: 'grid', placeItems: 'center', flex: 'none', boxSizing: 'border-box' };
  if (!c) return h('div', { style: { ...em, border: '2px dashed rgba(255,255,255,.35)' } });
  const ink = c.c === JAUNE ? SUR_JAUNE : '#fff', byColor = rule === 'couleur', byNumber = rule === 'dix';
  const corner = (pos, flip) => h('b', { style: { position: 'absolute', ...pos, transform: flip ? 'rotate(180deg)' : 'none', fontSize: '1.7em', lineHeight: '1.5em', width: '1.5em', borderRadius: '50%', textAlign: 'center', background: byNumber ? 'none' : c.c, color: ink } }, byNumber ? c.s : String(c.n));
  return h('div', { style: { ...em, background: byColor ? c.c : '#fff', color: '#111', boxShadow: `0 8px 24px rgba(0,0,0,.45), inset 0 0 0 .5em ${simple ? '#e4def5' : byColor ? '#fff' : c.c}` } },
    // nombre souligné : vu à l'envers par le joueur d'en face, un 6 ne passe pas pour un 9
    h('div', { style: { fontSize: '5.2em', lineHeight: 1.1, fontWeight: 900, textDecoration: byNumber ? 'underline' : 'none', textDecorationThickness: '.08em' } }, byNumber ? String(c.n) : c.s),
    !simple && corner({ top: '.5em', left: '.5em' }), !simple && corner({ bottom: '.5em', right: '.5em' }, true));
}
/** Un exemple « tape » et un exemple « ne tape pas ». */
const examples = (rule, simple) => h('div', { style: { display: 'grid', gap: '10px', justifyItems: 'center' } },
  [[RULES[rule].oui, '#3ddc97', '👆 Tape !'], [RULES[rule].ko, '#ff5c7a', '✋ Ne tape pas']].map(([cs, color, txt]) =>
    h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px', borderRadius: '16px', background: 'rgba(0,0,0,.35)', boxShadow: `inset 0 0 0 2px ${color}` } },
      cs.map((c) => cardOf(c, rule, '46px', simple)), h('b', { style: { color, fontSize: '16px', width: '104px', textAlign: 'center' } }, txt))));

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
    const titleEl = h('div', { style: { fontWeight: 800, fontSize: '15px', background: 'rgba(0,0,0,.75)', padding: '4px 12px', borderRadius: '10px', textAlign: 'center' } }); titleEl.hidden = true;
    const row = h('div', { style: { display: 'flex', alignItems: 'flex-end', gap: '8px' } });
    center.append(titleEl, row);
    ctx.stage.append(root, center, h('div', { style: { position: 'absolute', bottom: '4px', left: 0, right: 0, display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 3 } },
      keyHint(h('span', P.map((p) => `${p.emoji} ${keyName(ONE[p.i][0])}`).join(' · ')))));
    const zone = (p) => {
      const flip = !side && n === 2 && p.i === 1 && !bot;
      const order = n === 2 && !side ? (p.i === 1 ? 0 : 1) : n === 2 ? p.i : [2, 3, 1, 0][p.i]; // J1 et J2 en bas ; à trois, J3 a toute la largeur du haut
      const human = !(bot && p.i === 1), stacked = n === 2 && !side;
      p.score = h('div', { style: { fontSize: 'clamp(28px,8vw,48px)', lineHeight: 1.15, fontWeight: 900 } });
      p.note = human ? h('div', { translate: 'no', style: { textWrap: 'balance', fontSize: n > 2 ? '15px' : '18px', lineHeight: 1.25, minHeight: '3.8em', maxWidth: '300px', textAlign: 'center' } }) : null;
      // Les cartes sont au milieu de l'écran : le texte de chaque zone s'en écarte
      const away = stacked ? (human ? { paddingTop: '96px' } : { paddingBottom: '96px' }) : n === 2 ? { [p.i ? 'paddingLeft' : 'paddingRight']: 'clamp(130px,26vmin,230px)' } : {};
      p.el = h('button', { 'aria-label': `Zone de ${p.name}`, style: { order, gridColumn: n === 3 && p.i === 2 ? '1 / -1' : 'auto', border: 0, borderRadius: '20px', background: `${p.color}33`, boxShadow: `inset 0 0 0 3px ${p.color}`, color: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: n > 2 ? (p.i < 2 ? 'flex-end' : 'flex-start') : 'center', padding: '12px', ...away, touchAction: 'manipulation', transform: flip ? 'rotate(180deg)' : 'none', cursor: 'pointer', fontWeight: 800 },
        onpointerdown: (e) => { e.preventDefault(); if (!(bot && p.i === 1)) slap(p); } }, h('div', { style: { fontSize: '22px' } }, `${p.emoji} ${p.name}`), p.score, p.note);
      root.append(p.el);
    };
    P.forEach(zone);
    let hist = [], rule = folle ? R.pick(Object.keys(RULES)) : 'paire', live = false, matchAt = 0, over = false, nextT = null, delay = 1000, botT = null, quick = false, cardAt = 0, wasLive = false, started = false;
    const seen = new Set(), W = 'clamp(100px,27vmin,160px)', SMALL = 'clamp(72px,19vmin,116px)';
    /** Message dans la zone d'un joueur (dans son sens de lecture) ; sans message, la consigne revient. */
    const tell = (p, txt = null, color = '') => { if (!p.note) return; clearTimeout(p.noteT); p.note.textContent = line(txt || RULES[rule].txt); p.note.style.color = color; if (txt) p.noteT = ctx.timeout(() => tell(p), 1500); };
    /** Les cartes d'avant restent visibles, en plus petit, à gauche de la nouvelle. */
    const showCards = (glow = false) => {
      const k = slots(rule), list = Array.from({ length: k }, (_, i) => hist[hist.length - k + i]);
      row.replaceChildren(...list.map((c, i) => {
        const now = i === k - 1, el = cardOf(c, rule, now ? W : SMALL, !folle), match = glow && (now || k === 2 || i === 0);
        if (match) Object.assign(el.style, { outline: '5px solid #3ddc97', outlineOffset: '2px' }); else if (!now && !glow) el.style.opacity = 0.85;
        return h('div', { style: { display: 'grid', justifyItems: 'center', gap: '4px' } }, h('span', { style: { fontSize: '12px', fontWeight: 800, background: 'rgba(0,0,0,.6)', borderRadius: '8px', padding: '1px 8px' } }, k === 3 ? String(i + 1) : now ? 'Maintenant' : 'Avant'), el);
      }));
      return row.lastChild.lastChild;
    };
    const paint = () => { P.forEach((p) => (p.score.replaceChildren(String(p.pts), h('small', { style: { fontSize: '.45em', opacity: 0.7 } }, ` / ${GOAL}`)))); if (bot) ctx.live(P[0].pts - P[1].pts, `${P[0].pts} – ${P[1].pts}`); };
    const newCard = () => {
      if (live) P.forEach((p) => tell(p, 'Raté, il fallait taper !', '#ffd23f'));
      wasLive = live; titleEl.hidden = true;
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
      live = RULES[rule].test(prev, c, prev2); matchAt = cardAt = performance.now();
      const cardEl = showCards();
      cardEl.animate([{ transform: `translateX(${R.int(-40, 40)}px) rotate(${R.int(-12, 12)}deg) scale(1.1)`, opacity: 0.5 }, { transform: 'none', opacity: 1 }], { duration: 140 });
      tone(700, 0.03, { type: 'triangle', vol: 0.06 });
      if (bot && live && R.chance(0.85)) { clearTimeout(botT); const d = Math.max(330, 700 - P[0].pts * 35) + R.int(0, 250); botT = ctx.timeout(() => slap(P[1]), d); }
      nextT = ctx.timeout(newCard, delay); delay = Math.max(620, delay - 12);
    };
    /** Règles en folie : la nouvelle règle est montrée avec ses exemples avant que les cartes repartent. */
    const showRule = () => {
      const first = !seen.has(rule); seen.add(rule);
      titleEl.textContent = 'Nouvelle règle !'; titleEl.hidden = false; row.replaceChildren(examples(rule));
      P.forEach((p) => tell(p)); nextT = ctx.timeout(newCard, first ? 3500 : 2000);
    };
    const slap = (p) => {
      if (over || p.lock > performance.now() || !hist.length) return; // entre deux tours, taper ne coûte rien
      if (!live && wasLive && performance.now() - cardAt < 300) return; // juste trop tard : pas de point perdu
      if (live) {
        live = false; clearTimeout(botT); const ms = performance.now() - matchAt;
        p.pts++; if (p.i === 0 && ms < 300) quick = true; sfx.ok(); vibrate(25);
        p.el.animate([{ background: `${p.color}aa` }, { background: `${p.color}33` }], { duration: 400 });
        ctx.pop(`+1 ${p.emoji}`, ctx.stage.clientWidth / 2, ctx.stage.clientHeight / 2 - 90, p.color, 30);
        clearTimeout(nextT); showCards(true); hist = []; P.forEach((q) => tell(q, q === p ? 'Bien vu !' : 'Trop tard, un autre a tapé avant', q === p ? '#3ddc97' : '#ffd23f'));
        if (p.pts >= GOAL) return finish(p);
        paint();
        if (folle) rule = R.pick(Object.keys(RULES).filter((k) => k !== rule));
        nextT = ctx.timeout(folle ? showRule : newCard, 1300);
      } else {
        if (p.pts) ctx.pop(`−1 ${p.emoji}`, ctx.stage.clientWidth / 2, ctx.stage.clientHeight / 2 - 90, '#ff5c7a', 30);
        tell(p, hist.length < slots(rule) ? 'Attends la carte suivante pour comparer' : RULES[rule].non, '#ff9fb0');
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
    ctx.on(window, 'keydown', (e) => { if (e.repeat || !started) return; P.forEach((p) => { if (!(bot && p.i === 1) && ONE[p.i]?.includes(e.code)) { e.preventDefault(); slap(p); } }); });
    paint(); P.forEach((p) => tell(p)); showCards();
    // Exemple avant de jouer : les deux premières parties de chaque mode, et toujours en Mode Fête (là, il part tout seul)
    const key = `tape-paire:vu:${folle ? 'regles' : 'paire'}`, times = store.get(key, 0);
    if (ctx.party || times < 2) {
      store.set(key, times + 1); seen.add(rule);
      await new Promise((resolve) => {
        const go = () => { ov.remove(); resolve(); };
        const ov = ctx.overlay(h('h2', folle ? 'La règle change après chaque point' : 'Deux images pareilles de suite ? Tape !'),
          folle && h('p.muted', 'Elle est toujours écrite dans ta zone. Pour commencer :'), folle && h('b', { translate: 'no', style: { textAlign: 'center', textWrap: 'balance' } }, line(RULES[rule].txt)),
          examples(rule, !folle), h('p.muted', { style: { textAlign: 'center' } }, `Le plus rapide gagne 1 point. Taper à tort fait perdre 1 point. Premier à ${GOAL} !`),
          ctx.party ? null : h('button.btn.btn-primary.btn-lg.btn-block', { onclick: go }, 'Compris'));
        if (ctx.party) ctx.timeout(go, 4500);
      });
    }
    await ctx.countdown(3); if (!ctx.alive) return;
    started = true; newCard();
  },
};
