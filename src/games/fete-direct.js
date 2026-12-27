/**
 * Mode Fête : la course en direct. Chacun joue la même partie sur son téléphone,
 * le grand écran montre qui mène, à chaque instant, avec les dépassements annoncés et le temps qui reste.
 */
import '../styles/fete-direct.css';
import { h } from '../core/dom.js';
import { sfx } from '../core/sfx.js';
import { avatar, mix, faceOf } from './fete-ui.js';
import { ride } from './fete-decors-jeux.js';

/** Temps laissé à tous pour un jeu, en ms : assez pour s'amuser, jamais assez pour que les premiers finis s'ennuient. */
export const limitOf = (secs, fixed = 0) => (fixed || Math.min(110, Math.max(60, secs + 15))) * 1000;

/**
 * mood : ambiance de la piste (fete-decors-jeux.js) ; chaque joueur y avance avec son score, à l'échelle du premier.
 * players : joueurs avec un téléphone ; diff : le score peut être négatif.
 * set(p, v, txt) : score en cours ; end(p, v, txt, icon) : il a fini ; stop() arrête l'horloge.
 */
export function directScene({ icon, title, players, ms, diff = false, mood = 'stade' }) {
  const n = players.length, two = n > 8, H = two || n > 6 ? 58 : 74, rowsN = two ? Math.ceil(n / 2) : n;
  const st = new Map(players.map((p, i) => {
    const bar = h('i.trail'), run = h('div.run', ride(mood, p.color), avatar(p, H - 30)), txt = h('b.val', { translate: 'no' }, '–'), pos = h('span.pos'), tag = h('span.tag');
    const el = h('div.dr-row', { style: { '--pc': p.color } }, pos, h('span.nm', { translate: 'no' }, p.name), h('div.lane', bar, h('div.way', run)), tag, txt);
    return [p, { el, txt, pos, tag, v: null, done: false, i }];
  }));
  const clock = h('b.dr-clock', { translate: 'no' }), left = h('i'), news = h('div.dr-news', 'À vos téléphones ! Tout le monde joue la même partie.');
  const board = h('div.dr-board', { class: two ? 'two' : '', style: { height: `${rowsN * H}px` } }, [...st.values()].map((s) => s.el));
  const el = h('div.fete-direct', { class: `mood-${mood}` }, h('div.dr-head', h('span.ic', icon), h('div.big-msg', title), clock), h('div.dr-time', left), news, board);
  const t0 = performance.now(); let lead = null, quiet = 0, warned = false, over = false;
  const tell = (kids, ms2 = 2600) => { quiet = performance.now() + ms2; news.replaceChildren(...[kids].flat()); news.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 260 }); };
  const order = () => [...st].sort(([, a], [, b]) => (b.v ?? -1e9) - (a.v ?? -1e9) || a.i - b.i);
  const paint = () => {
    const list = order(), vals = list.map(([, s]) => s.v ?? 0), top = Math.max(1, ...vals), low = diff ? Math.min(0, ...vals) : 0;
    list.forEach(([, s], i) => {
      s.el.style.transform = `translate(${two && i >= rowsN ? '100%' : '0'}, ${(i % rowsN) * H}px)`; s.el.style.height = `${H - 8}px`;
      s.pos.textContent = s.v == null ? '·' : String(1 + vals.filter((v, j) => list[j][1].v != null && v > s.v).length);
      s.el.style.setProperty('--x', s.v == null ? 0 : Math.max(0, (s.v - low) / (top - low)).toFixed(3)); s.el.classList.toggle('go', s.v != null);
      s.el.classList.toggle('first', s.v != null && s.v === vals[0] && (diff || s.v > 0));
    });
    const [p, s] = list[0], alone = s.v != null && (diff || s.v > 0) && list[1]?.[1].v !== s.v;
    if (alone && p !== lead) { const was = lead; lead = p; if (n > 1) { tell(mix(was ? '🔥 {0} {1} passe en tête !' : '👑 {0} {1} mène !', ...faceOf(p, 38))); sfx.pop(); } }
  };
  paint();
  const tick = setInterval(() => {
    const r = Math.max(0, ms - (performance.now() - t0)), s = Math.ceil(r / 1000);
    clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; left.style.width = `${(r / ms) * 100}%`;
    el.classList.toggle('last', s <= 15);
    if (s <= 15 && !warned) { warned = true; tell('⏳ Plus que 15 secondes !'); sfx.count(); }
    if (s <= 5 && clock.last !== s && !over) sfx.tick(); clock.last = s;
    if (lead && !over && performance.now() > quiet + 1200) { quiet = Infinity; news.replaceChildren(...mix('👑 {0} {1} mène !', ...faceOf(lead, 38))); }
  }, 250);
  return {
    el,
    set(p, v, txt) { const s = st.get(p); if (!s || s.done) return; const up = s.v != null && v > s.v; s.v = v; s.txt.textContent = txt ?? String(v); if (up) s.txt.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 240 }); paint(); },
    end(p, v, txt, icon2 = '🏁') { const s = st.get(p); if (!s) return; s.done = true; s.v = v; s.txt.textContent = txt; s.tag.textContent = icon2; s.el.classList.add('done'); paint(); if (icon2 === '🏁') tell(mix('🏁 {0} {1} a fini !', ...faceOf(p, 38))); },
    stop() { over = true; clearInterval(tick); },
  };
}
