/**
 * Mode Fête, « La mine d'or » : le décor du grand écran.
 * À gauche, dehors : ceux qui sont rentrés et leur or, à l'abri. À droite, la galerie : les mineurs, le wagon (l'or que chacun
 * a dans son sac), les 3 poutres qui tiennent le plafond et, au fond, l'or à gagner en creusant encore.
 */
import '../styles/fete-mine.css';
import { h } from '../core/dom.js';
import { avatar } from './fete-ui.js';

export const BEAMS = 3;

const HELMET = '<svg viewBox="0 0 60 34" aria-hidden="true"><path d="M8 28C8 11 18 3 30 3s22 8 22 25z" fill="#ffb01f"/><path d="M26 3.4C28 3 32 3 34 3.4V28h-8z" fill="#ffd257"/><rect x="2" y="26" width="56" height="7" rx="3.5" fill="#e08a00"/><circle cx="30" cy="16" r="7.5" fill="#fffbe0" stroke="#8a5a00" stroke-width="2.5"/></svg>';
const WOOD = 'fill="#b9793f" stroke="#5d3514" stroke-width="3" stroke-linejoin="round"';
const BEAM_OK = `<svg viewBox="0 0 120 200" preserveAspectRatio="none" aria-hidden="true"><g ${WOOD}><rect x="16" y="20" width="18" height="180"/><rect x="86" y="20" width="18" height="180"/><path d="M34 62 62 24h14L34 82zM86 62 58 24H44l42 58z"/><rect x="3" y="4" width="114" height="22" rx="4"/></g><g stroke="#8a5526" stroke-width="2.5" stroke-linecap="round"><path d="M14 12h38M66 17h36M25 50v44M95 90v60M25 130v40"/></g></svg>`;
const BEAM_KO = `<svg viewBox="0 0 120 200" preserveAspectRatio="none" aria-hidden="true"><path d="M8 0 22 14 12 24 34 40M112 0 96 16l10 10-20 18M60 0v18l-9 9 14 14" fill="none" stroke="#120a08" stroke-width="5" stroke-linejoin="round"/><g ${WOOD}><path d="M16 200V128l7 8 5-13 6 9v68zM86 200v-46l6 7 6-12 6 6v45z"/><path d="M2 176 50 160l-4 9 9 3-5 8-44 13zM118 182l-44-19 3 8-9 4 6 7 38 16z"/></g></svg>`;
const NUGGET = '<svg viewBox="0 0 40 34" aria-hidden="true"><path d="M5 22 11 8l12-5 12 8 2 13-9 8H13z" fill="#ffc928" stroke="#9a6200" stroke-width="2.5" stroke-linejoin="round"/><path d="m12 11 10-4 6 5-8 5z" fill="#fff0a8"/><path d="m20 17-6 12h13l8-6z" fill="#f0a400"/></svg>';
const CART = '<svg viewBox="0 0 150 80" aria-hidden="true"><path d="M8 6h134l-18 52H26z" fill="#6f7c98" stroke="#2c3347" stroke-width="5" stroke-linejoin="round"/><path d="M4 6h142" stroke="#a9b5cf" stroke-width="8" stroke-linecap="round"/><g fill="#3a4259" stroke="#1d2233" stroke-width="4"><circle cx="45" cy="64" r="12"/><circle cx="105" cy="64" r="12"/></g></svg>';
const CABIN = '<svg viewBox="0 0 140 110" aria-hidden="true"><path d="M22 48h96v58H22z" fill="#c98a4b" stroke="#6b3f18" stroke-width="4"/><path d="M22 66h96M22 86h96" stroke="#a96d33" stroke-width="3"/><path d="M8 52 70 8l62 44z" fill="#d8452f" stroke="#7d1f12" stroke-width="4" stroke-linejoin="round"/><path d="M56 106V72h28v34z" fill="#5d3514"/><rect x="92" y="60" width="18" height="18" fill="#ffe27a" stroke="#6b3f18" stroke-width="3"/></svg>';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Décor d'une manche. `players` : tous les joueurs ; ils commencent tous dans la mine. */
export function mineScene(players) {
  const n = players.length, narrow = innerWidth <= 700;
  const size = narrow ? (n > 8 ? 24 : n > 4 ? 32 : 42) : n > 12 ? 40 : n > 8 ? 46 : n > 5 ? 56 : 68;
  const men = new Map(players.map((p) => {
    const gold = h('small.gold', '');
    return [p, h('div.mine-man', { style: { '--s': size + 'px' } }, h('div.body', avatar(p, size), h('span.helmet', { html: HELMET }), h('span.pick', '⛏️')), h('b', { translate: 'no' }, p.name), gold)];
  }));
  const beams = Array.from({ length: BEAMS }, () => h('div.mine-beam', { html: BEAM_OK }));
  const crew = h('div.mine-crew', [...men.values()]), safe = h('div.mine-safe');
  const pile = h('span.pile'), bag = h('b', '0'), cart = h('div.mine-cart', h('div.load', pile, h('span', { html: CART })), h('div.tag', { translate: 'no' }, bag, ' 🪙'), h('small', 'dans chaque sac'));
  const prize = h('b', ''), vein = h('div.mine-vein', h('div.rocks'), h('div.tag', { translate: 'no' }, prize), h('small', 'si on creuse'));
  const inside = h('div.mine-in', h('div.mine-roof'), h('div.mine-beams', beams), h('div.mine-floor'), h('div.mine-row', cart, crew, vein));
  const el = h('div.mine', { class: n > 8 ? 'crowd' : '' }, h('div.mine-out', h('div.sun'), h('b.sign', '🏠 À l’abri'), safe, h('span.cabin', { html: CABIN })), inside);
  const nuggets = (box, k) => { box.innerHTML = NUGGET.repeat(k); };
  const move = (node, frames, opt) => (still() ? null : node.animate(frames, opt));
  let left = BEAMS;

  return {
    el,
    /** Or de chaque sac, et or promis au prochain coup de pioche (0 : on cache le filon). */
    show(gold, next) {
      bag.textContent = String(gold); nuggets(pile, Math.min(7, Math.ceil(gold / 4)));
      prize.textContent = next ? `+${next} 🪙` : ''; nuggets(vein.firstChild, Math.min(7, Math.ceil(next / 2)));
      vein.classList.toggle('empty', !next);
    },
    digging(on) { el.classList.toggle('digging', on); },
    /** Les pépites volent du filon vers le wagon. */
    collect(gold) {
      const z = el.getBoundingClientRect().width / el.offsetWidth || 1, a = vein.getBoundingClientRect(), b = cart.getBoundingClientRect(), o = inside.getBoundingClientRect();
      if (still()) return;
      for (let i = 0; i < Math.min(8, gold); i++) {
        const c = h('span.mine-fly', { html: NUGGET, style: { left: `${(a.left + a.width / 2 - o.left) / z}px`, top: `${(a.top + a.height / 3 - o.top) / z}px` } });
        inside.append(c);
        const dx = (b.left + b.width / 2 - a.left - a.width / 2) / z, dy = (b.top - a.top) / z;
        c.animate([{ transform: 'translate(-50%,-50%)' }, { transform: `translate(calc(-50% + ${dx / 2}px), calc(-50% + ${dy / 2 - 70}px)) scale(1.3)` }, { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.8)` }], { duration: 600, delay: i * 55, easing: 'ease-in', fill: 'both' }).onfinish = () => c.remove();
      }
      move(cart, [{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 350, delay: 620 });
    },
    /** Une poutre casse, de l'entrée vers le fond. */
    crack() {
      const b = beams[BEAMS - left]; if (!b) return;
      left--; b.innerHTML = BEAM_KO; b.classList.add('ko');
      el.dataset.left = left;
      move(inside, [0, -9, 9, -7, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 500 });
      for (let i = 0; i < 6; i++) dust(b, i);
    },
    /** Des mineurs sortent avec leur or et rejoignent l'abri. */
    leave(list, gold) {
      const z = el.getBoundingClientRect().width / el.offsetWidth || 1, from = new Map(players.map((p) => [p, men.get(p).getBoundingClientRect()]));
      list.forEach((p) => { const m = men.get(p); m.classList.add('home'); m.querySelector('.gold').textContent = `+${gold} 🪙`; safe.append(m); });
      from.forEach((a, p) => { const m = men.get(p), b = m.getBoundingClientRect(); move(m, [{ transform: `translate(${(a.left - b.left) / z}px, ${(a.top - b.top) / z}px)` }, { transform: 'none' }], { duration: list.includes(p) ? 900 : 400, easing: 'ease-in-out' }); });
    },
    /** Tout s'écroule : ceux qui sont encore dedans perdent leur sac. */
    collapse() {
      el.classList.add('fallen');
      for (let i = 0; i < 16; i++) {
        const s = 46 + Math.random() * 60, r = h('span.mine-rock', { style: { left: `${(i % 8) * 12.5 + Math.random() * 6}%`, width: `${s}px`, height: `${s * 0.8}px`, bottom: `${i < 8 ? -6 : 14 + Math.random() * 14}%` } });
        inside.append(r);
        move(r, [{ transform: 'translateY(-420px) rotate(0)' }, { transform: `translateY(0) rotate(${Math.round(Math.random() * 80 - 40)}deg)` }], { duration: 420, delay: Math.random() * 450, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'both' });
      }
      move(el, [0, -12, 12, -10, 9, -6, 4, 0].map((x) => ({ transform: `translate(${x}px, ${-x / 2}px)` })), { duration: 800 });
    },
  };

  function dust(b, i) {
    if (still()) return;
    const d = h('span.mine-dust', { style: { left: `${10 + i * 15}%` } }); b.append(d);
    d.animate([{ transform: 'translateY(0)', opacity: 1 }, { transform: `translateY(${120 + i * 14}px)`, opacity: 0 }], { duration: 700 + i * 60, easing: 'ease-in', fill: 'both' }).onfinish = () => d.remove();
  }
}

/** Les 3 poutres en petit, pour la phrase au-dessus du décor. */
export const beamMeter = (left) => h('span.mine-meter', { role: 'img', 'aria-label': `Poutres : ${left}/${BEAMS}` }, Array.from({ length: BEAMS }, (_, i) => h('i', { class: i < BEAMS - left ? 'ko' : '', html: i < BEAMS - left ? BEAM_KO : BEAM_OK })));

/** Les règles en trois images. */
export const mineRules = () => h('div.mine-rules', [
  [h('span', '⛏️🪙'), 'Creuse : ton sac se remplit d’or'],
  [beamMeter(1), 'Attention : 3e poutre cassée, tout s’écroule et ton sac est perdu'],
  [h('span', '🏠🪙'), 'Rentre à temps : ton or est gardé'],
].map(([pic, txt]) => h('div', h('div.pic', pic), h('span', txt))));
