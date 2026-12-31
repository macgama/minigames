/**
 * Mode Fête : décors du grand écran pour les épreuves au gros bouton (fusées, ballons, bombes, chrono, rythme…).
 * Chaque fonction renvoie { el, … } : el va dans la scène, les autres fonctions animent le décor. Aucune règle ni aucun point ici.
 * Équité : rien dans un décor ne doit trahir une information cachée. Pas de mèche qui raccourcit (l'explosion est secrète),
 * et rien qui bouge à intervalle régulier quand il faut compter ou tenir le tempo de tête.
 */
import '../styles/fete-decors.css';
import { h } from '../core/dom.js';
import { avatar } from './fete-ui.js';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const move = (el, frames, opt) => (still() ? null : el.animate(frames, opt));
/** Taille des photos selon le nombre de joueurs et la largeur de l'écran. */
export const sizeFor = (n, [few, some, many]) => Math.round((n > 8 ? many : n > 5 ? some : few) * (innerWidth <= 700 ? 0.62 : 1));
export const deco = (cls, ...kids) => { const { class: more = '' } = kids[0]?.constructor === Object ? kids.shift() : {}; return h('div.fete-field.deco', { class: `${cls} ${more}` }, ...kids); };
const mark = (s) => h('i.badge', s);

// ——— Dessins ———
const ROCKET = (c) => `<svg viewBox="0 0 130 64" aria-hidden="true"><path d="M44 14 18 0l4 24zM44 50 18 64l4-24z" fill="${c}" stroke="#10132b" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 32c0-14 26-22 58-20 22 1 40 11 50 20-10 9-28 19-50 20-32 2-58-6-58-20z" fill="#f3f5ff" stroke="#10132b" stroke-width="2.5"/><path d="M96 15c14 4 25 11 32 17-7 6-18 13-32 17 5-11 5-23 0-34z" fill="${c}"/><path d="M26 40c14 8 40 11 66 8-20 5-54 6-66-8z" fill="#c3c9e6"/></svg>`;
const BALLOON = (c) => `<svg viewBox="0 0 80 100" aria-hidden="true"><path d="M40 2c22 0 36 17 36 39 0 24-20 43-36 47C24 84 4 65 4 41 4 19 18 2 40 2z" fill="${c}"/><path d="M40 88C24 84 4 65 4 41c0-6 1-12 3-17 0 26 14 48 38 61z" fill="#000" opacity=".16"/><ellipse cx="25" cy="27" rx="8" ry="13" transform="rotate(24 25 27)" fill="#fff" opacity=".6"/><path d="m40 86-8 11h16z" fill="${c}"/></svg>`;
const BURST = (c) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="m50 2 9 24 21-15-7 25 25 2-21 14 19 18-26-2 5 26-21-16-10 21-9-24-23 12 9-25-20-6 21-12L5 24l26 2-3-20 16 15z" fill="${c}" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>`;
/** La bombe a un visage ; son étincelle brille sans jamais avancer. */
const BOMB = '<svg viewBox="0 0 120 130" aria-hidden="true"><path d="M74 34c4-14 14-18 26-14" fill="none" stroke="#c99a5b" stroke-width="6" stroke-linecap="round"/><g class="spark"><path d="m101 2 4 11 11-4-5 11 9 7-12 2 1 12-9-8-9 7 2-12-11-4 11-5-3-11 9 6z" fill="#ffb01f"/><circle cx="102" cy="21" r="6" fill="#fff6c2"/></g><rect x="50" y="26" width="30" height="16" rx="5" transform="rotate(14 65 34)" fill="#59607c"/><circle cx="56" cy="80" r="46" fill="#262a40"/><path d="M56 126a46 46 0 0 1-44-60c4 30 30 50 64 48a46 46 0 0 1-20 12z" fill="#000" opacity=".28"/><ellipse cx="38" cy="56" rx="13" ry="8" transform="rotate(-36 38 56)" fill="#fff" opacity=".5"/><g fill="#fff"><ellipse cx="42" cy="80" rx="9" ry="11"/><ellipse cx="70" cy="80" rx="9" ry="11"/></g><g fill="#14172e"><circle cx="44" cy="82" r="4.5"/><circle cx="68" cy="82" r="4.5"/></g><path d="M46 104q10-9 20 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>';
const BOOM = '<svg viewBox="0 0 200 200" aria-hidden="true"><path d="m100 4 18 44 38-32-10 50 50-4-38 34 40 24-50 4 20 46-46-24-12 50-24-44-38 36 8-50-52 6 38-36-38-24 50-4-22-46 46 24z" fill="#ff5a1f"/><path d="m100 40 12 28 26-18-6 32 32 0-24 20 24 18-32 2 8 28-28-14-12 30-14-28-26 20 6-30-32 0 24-20-24-18 32-2-10-28 28 14z" fill="#ffd23f"/><circle cx="100" cy="102" r="26" fill="#fff8d6"/></svg>';
const CLOUD = '<svg viewBox="0 0 120 50" aria-hidden="true"><path d="M20 48a16 16 0 0 1 2-32A24 24 0 0 1 66 12a18 18 0 0 1 28 10 13 13 0 0 1 6 26z" fill="#fff"/></svg>';
const TENT = (a, b) => `<svg viewBox="0 0 160 110" aria-hidden="true"><path d="M80 2v14" stroke="#5d3514" stroke-width="4"/><path d="m82 2 20 6-20 7z" fill="#ffe600"/><path d="M80 14 152 52H8z" fill="${a}"/><path d="M80 14 104 52H56z" fill="${b}"/><path d="M14 52h132v56H14z" fill="${b}"/><path d="M14 52h22v56H14zM58 52h44v56H58zM124 52h22v56h-22z" fill="${a}"/><path d="M66 108c0-26 6-38 14-44 8 6 14 18 14 44z" fill="#3a1420"/></svg>`;
const BUNKER = '<svg viewBox="0 0 240 150" preserveAspectRatio="none" aria-hidden="true"><path d="M8 150V62C8 26 60 6 120 6s112 20 112 56v88z" fill="#7d8794" stroke="#39404c" stroke-width="5"/><path d="M26 150V72c0-26 44-42 94-42s94 16 94 42v78z" fill="#20242e"/><path d="M20 58c14-22 52-38 100-40" fill="none" stroke="#a9b4c2" stroke-width="6" stroke-linecap="round" opacity=".7"/></svg>';
const CAR = (c) => `<svg viewBox="0 0 120 96" aria-hidden="true"><path d="M14 74h22v20H14zM84 74h22v20H84z" fill="#14172e"/><path d="M24 44 34 12c2-6 6-8 12-8h28c6 0 10 2 12 8l10 32z" fill="${c}"/><path d="M32 42 41 15c1-3 3-4 6-4h26c3 0 5 1 6 4l9 27z" fill="#172038"/><path d="M14 42h92c8 0 10 6 10 12v22c0 5-3 8-8 8H12c-5 0-8-3-8-8V54c0-6 2-12 10-12z" fill="${c}"/><path d="M4 66h112v10c0 5-3 8-8 8H12c-5 0-8-3-8-8z" fill="#000" opacity=".22"/><circle cx="22" cy="58" r="9" fill="#fffbe0"/><circle cx="98" cy="58" r="9" fill="#fffbe0"/><path d="M42 58h36M42 66h36" stroke="#14172e" stroke-width="5" stroke-linecap="round"/></svg>`;
const DRUM = '<svg viewBox="0 0 220 170" aria-hidden="true"><path d="M16 50v72c0 24 42 42 94 42s94-18 94-42V50z" fill="#d81f3a"/><path d="M16 50v72c0 24 42 42 94 42V50z" fill="#fff" opacity=".1"/><path d="m18 74 30 72 32-54 30 68 30-68 32 54 30-72" fill="none" stroke="#ffe9b0" stroke-width="5" stroke-linejoin="round"/><path d="M16 112c0 24 42 42 94 42s94-18 94-42v14c0 24-42 42-94 42s-94-18-94-42z" fill="#ffc928"/><ellipse cx="110" cy="50" rx="98" ry="38" fill="#ffc928"/><ellipse class="skin" cx="110" cy="47" rx="86" ry="30" fill="#fff7e3"/></svg>';
const STICK = '<svg viewBox="0 0 24 130" aria-hidden="true"><path d="M9 22h6l3 104H6z" fill="#d99a55" stroke="#6b3f18" stroke-width="2"/><ellipse cx="12" cy="14" rx="10" ry="13" fill="#f3c88c" stroke="#6b3f18" stroke-width="2"/></svg>';
export const CHAIR = '<svg viewBox="0 0 70 90" aria-hidden="true"><path d="M14 50v36M56 50v36M22 56v22M48 56v22" stroke="#a86a16" stroke-width="6" stroke-linecap="round"/><path d="M12 8c0-4 10-7 23-7s23 3 23 7v40H12z" fill="#ffc53d" stroke="#8a5a00" stroke-width="2.5"/><path d="M19 13c4-3 28-3 32 0v28H19z" fill="#d81f3a"/><path d="M35 17v20M27 27h16" stroke="#ff7a8c" stroke-width="3" stroke-linecap="round" opacity=".6"/><path d="M8 44h54l4 14H4z" fill="#d81f3a" stroke="#8a5a00" stroke-width="2.5" stroke-linejoin="round"/></svg>';
const BALL = '<svg viewBox="0 0 100 130" aria-hidden="true"><path d="M50 0v32" stroke="#c9cfe6" stroke-width="3"/><circle cx="50" cy="80" r="46" fill="#aab4d8"/><g fill="none" stroke="#5f6890" stroke-width="2"><path d="M50 34v92M4 80h92M10 58h80M10 102h80M20 45h60M20 115h60"/><ellipse cx="50" cy="80" rx="18" ry="46"/><ellipse cx="50" cy="80" rx="34" ry="46"/></g><g fill="#fff"><path d="M34 60h14v18H34zM18 82h12v16H18z" opacity=".9"/></g><path d="M68 82h12v16H68z" fill="#ff8fd0"/><path d="M52 60h12v16H52z" fill="#8fe3ff"/><path d="M52 104h12v10H52z" fill="#ffe600"/></svg>';
const ROBOT = '<svg viewBox="0 0 160 100" aria-hidden="true"><path d="M80 4v18" stroke="#8a93b8" stroke-width="6"/><circle class="lamp" cx="80" cy="8" r="8"/><rect x="18" y="20" width="124" height="90" rx="26" fill="#c6cde6" stroke="#4a5378" stroke-width="5"/><rect x="34" y="36" width="92" height="46" rx="20" fill="#141a38"/><g class="eyes"><circle cx="60" cy="59" r="10"/><circle cx="100" cy="59" r="10"/></g><rect x="4" y="48" width="14" height="30" rx="6" fill="#8a93b8"/><rect x="142" y="48" width="14" height="30" rx="6" fill="#8a93b8"/></svg>';
const TUFT = '<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M4 24C6 14 4 8 0 4c8 2 11 8 12 14 0-8 2-14 7-18 0 8 1 12 3 17 2-7 6-11 14-13-6 6-7 12-6 20z" fill="#1f7a3e"/></svg>';
const FLOWER = (c) => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="${c}"><circle cx="12" cy="5" r="4.5"/><circle cx="19" cy="11" r="4.5"/><circle cx="16" cy="19" r="4.5"/><circle cx="8" cy="19" r="4.5"/><circle cx="5" cy="11" r="4.5"/></g><circle cx="12" cy="12.5" r="4" fill="#ffd23f"/></svg>`;
const FENCE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><path d="M0 14h60M0 28h60" stroke="#c98f55" stroke-width="6"/><path d="M12 40V8l7-7 7 7v32zM42 40V8l7-7 7 7v32z" fill="#e6b47c" stroke="#8a5526" stroke-width="2"/></svg>');

/** 🚀 Course de fusées : la Lune au bout, une fusée par joueur avec sa photo au hublot. */
export function raceScene(players) {
  const n = players.length, lanes = new Map(players.map((p) => {
    const ship = h('div.ship', h('i.flame'), h('span', { html: ROCKET(p.color) }), avatar(p, 34));
    return [p, { ship, el: h('div.lane', { style: { '--pc': p.color } }, h('b.name', { translate: 'no' }, p.name), h('div.track', h('i.trail'), ship)) }];
  }));
  const el = deco('space', h('div.stars'), h('div.moon', h('i'), h('i'), h('i')), h('div.runs', { style: { '--n': n } }, [...lanes.values()].map((l) => l.el)));
  el.style.setProperty('--lane', `${n > 8 ? 27 : n > 5 ? 46 : innerWidth <= 700 ? 54 : 82}px`);
  return {
    el,
    /** x : de 0 à 1. */
    set(p, x) { const l = lanes.get(p); if (!l) return; l.el.style.setProperty('--x', x); l.el.classList.toggle('on', x > 0); l.el.classList.toggle('home', x >= 1); },
  };
}

/** 🎈 Ballon gourmand : fête foraine. La taille du ballon suit seulement les taps du joueur. */
export function balloonScene(players) {
  const n = players.length, small = innerWidth <= 700, k = n > 8 ? (small ? 0.3 : 0.44) : small ? 0.6 : 1;
  const lanes = new Map(players.map((p) => {
    const ball = h('span.gonfle', { html: BALLOON(p.color) }), note = h('small', '');
    return [p, { ball, note, el: h('div.kid', h('div.up', ball, h('i.string')), avatar(p, k < 1 ? 34 : 52), h('b', { translate: 'no' }, p.name), note) }];
  }));
  const size = (l, i) => l.ball.style.setProperty('--b', `${(40 + i * 4.6) * k}px`);
  lanes.forEach((l) => size(l, 0));
  return {
    el: deco('fair', h('span.cloud.a', { html: CLOUD }), h('span.cloud.b', { html: CLOUD }), h('span.tent.a', { html: TENT('#e8112d', '#fff4dc') }), h('span.tent.b', { html: TENT('#2f86ff', '#fff4dc') }), h('div.kids', { class: n > 8 ? 'many' : '', style: { '--up': `${232 * k}px` } }, [...lanes.values()].map((l) => l.el))),
    grow(p, taps) { size(lanes.get(p), taps); },
    shake(p, on) { lanes.get(p).ball.classList.toggle('shaky', on); },
    pop(p) { const l = lanes.get(p); l.ball.classList.remove('shaky'); l.ball.innerHTML = BURST(p.color); l.el.classList.add('popped'); },
    note(p, txt) { lanes.get(p).note.textContent = txt; },
  };
}

/** 💣 Patate chaude : tout le monde autour de la table, la bombe vole de l'un à l'autre. */
export function bombScene(players) {
  const n = players.length, size = sizeFor(n, [84, 68, 50]);
  const at = (i, rx, ry) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return { left: `${50 + Math.cos(a) * rx}%`, top: `${50 + Math.sin(a) * ry}%` }; };
  const seats = new Map(players.map((p, i) => [p, h('div.seat', { style: at(i, 41, 36) }, avatar(p, size))]));
  const bomb = h('div.bomb', { html: BOMB });
  const el = deco('table', h('i.top'), [...seats.values()], bomb);
  return {
    el,
    /** La bombe passe à ce joueur : posée devant lui, elle ne cache pas sa photo. */
    give(p) { const s = seats.get(p); seats.forEach((x) => x.classList.toggle('hot', x === s)); Object.assign(bomb.style, at(players.indexOf(p), 24, 12)); },
    boom(p) {
      const s = seats.get(p); s.classList.add('out'); s.classList.remove('hot'); s.append(mark('💥'));
      const b = h('div.boom', { html: BOOM, style: { left: s.style.left, top: s.style.top } }); el.append(b); bomb.hidden = true;
      move(el, [0, -10, 10, -7, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 450 });
    },
    /** Manche suivante : les éliminés restent grisés. */
    again() { el.querySelector('.boom')?.remove(); bomb.hidden = false; },
  };
}

/** 😬 Nerfs d'acier : la bombe à droite, l'abri à gauche. Rien n'annonce l'explosion. */
export function nervesScene(players) {
  const n = players.length, size = sizeFor(n, [72, 56, 40]);
  const men = new Map(players.map((p) => [p, h('span.man', avatar(p, size))]));
  const safe = h('div.crew.safe'), open = h('div.crew.open', [...men.values()]), bomb = h('div.bomb', { html: BOMB });
  const el = deco('desert', h('i.sun'), h('div.shelter', h('span', { html: BUNKER }), safe), open, bomb);
  return {
    el,
    hide(p) {
      const m = men.get(p); if (!m) return; const z = el.getBoundingClientRect().width / el.offsetWidth || 1, a = m.getBoundingClientRect(); safe.append(m); const b = m.getBoundingClientRect();
      move(m, [{ transform: `translate(${(a.left - b.left) / z}px, ${(a.top - b.top) / z}px)` }, { transform: 'none' }], { duration: 450, easing: 'ease-in-out' });
    },
    tremble() { move(bomb, [{ transform: 'rotate(-6deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }], { duration: 200 }); },
    boom() {
      el.classList.add('blown'); bomb.innerHTML = BOOM;
      move(bomb, [{ transform: 'scale(.5)' }, { transform: 'scale(1.9)', offset: 0.4 }, { transform: 'scale(1.6)' }], { duration: 500, fill: 'forwards' });
      move(el, [0, -14, 14, -10, 8, -4, 0].map((x) => ({ transform: `translate(${x}px, ${x / 2}px)` })), { duration: 600 });
    },
  };
}

/** Photos en ligne sous un décor, cochées quand le joueur a répondu. */
export function crewLine(players) {
  const all = new Map(players.map((p) => [p, h('span.one', avatar(p, sizeFor(players.length, [58, 48, 38])))]));
  return { el: h('div.deco-crew', [...all.values()]), done(p) { const s = all.get(p); if (s && !s.classList.contains('ok')) { s.classList.add('ok'); s.append(mark('✓')); } }, hop(p) { const s = all.get(p); if (s) move(s, [{ transform: 'none' }, { transform: 'translateY(-16px)' }, { transform: 'none' }], { duration: 220 }); } };
}

/** ⏱️ 10 secondes pile : l'aiguille et les chiffres disparaissent ensemble, puis plus rien ne bouge. */
export function watchScene(players) {
  const ticks = Array.from({ length: 60 }, (_, i) => `<path d="M100 ${i % 5 ? 16 : 14}v${i % 5 ? 5 : 11}" stroke="${i % 5 ? '#8f98bd' : '#14172e'}" stroke-width="${i % 5 ? 2 : 4}" transform="rotate(${i * 6} 100 100)"/>`).join('');
  const hand = h('i.hand'), txt = h('b.mono', { translate: 'no' }, '0,00'), crew = crewLine(players);
  const el = deco('watch', h('div.dial', h('i.crown'), h('i.push'), h('span', { html: `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="97" fill="#c9cfe6"/><circle cx="100" cy="100" r="90" fill="#fdfdff"/>${ticks}</svg>` }), hand, txt), crew.el);
  return {
    el, done: crew.done,
    /** Secondes écoulées, ou null quand le chrono se cache. L'aiguille fait un tour en 10 secondes. */
    set(s) { el.classList.toggle('blind', s == null); txt.textContent = s == null ? '?,??' : s.toFixed(2).replace('.', ','); if (s != null) hand.style.transform = `rotate(${s * 36}deg)`; },
  };
}

/** 🔢 Compteur aveugle : le nombre à atteindre, sur un panneau lumineux. */
export const boardScene = (target) => deco('board', h('div.panel-lights', { translate: 'no' }, String(target).split('').map((c) => h('b', c))));

/** 🥁 Dans le rythme : la scène d'un concert. Au 9e temps, les lumières s'éteignent et plus rien ne bouge. */
export function drumScene(players) {
  const crew = crewLine(players), sticks = [h('span.stick.l', { html: STICK }), h('span.stick.r', { html: STICK })], drum = h('div.drum', { html: DRUM });
  const el = deco('concert', h('i.beam.a'), h('i.beam.b'), h('i.beam.c'), h('i.curtain.l'), h('i.curtain.r'), h('i.floor'), h('div.kit', drum, sticks), crew.el);
  let k = 0;
  return {
    el, hop: crew.hop,
    beat() {
      const s = k++ % 2, r = s ? 32 : -32;
      sticks[s].animate([{ transform: `rotate(${r * 0.15}deg) translateY(26px)` }, { transform: `rotate(${r}deg)` }], { duration: 260, easing: 'ease-out' });
      drum.animate([{ transform: 'scale(1.09, .95)', filter: 'brightness(1.5)' }, { transform: 'none', filter: 'none' }], { duration: 300 });
    },
    dark() { el.classList.add('dark'); },
  };
}

/** 🎯 Stop la jauge : zone verte au milieu, une épingle par joueur. */
export function gaugeScene(zone) {
  const cursor = h('i.cursor'), marks = h('div.marks'); let n = 0;
  const el = deco('meter', h('div.case', h('div.bulbs', Array.from({ length: 12 }, () => h('i'))), h('div.bar', h('i.good', { style: { left: `${(0.5 - zone / 2) * 100}%`, width: `${zone * 100}%` } }), h('i.ticks'), marks, cursor)));
  return {
    el,
    set(x) { cursor.style.left = `${x * 100}%`; },
    // épingles sur trois hauteurs : deux joueurs au même endroit restent visibles
    pin(p, x) { marks.append(h('span', { style: { left: `${x * 100}%`, '--h': n++ % 3 } }, avatar(p, 42))); },
  };
}

/** ⚡ Réflexe : le feu et les voitures sur la ligne de départ. wins : manches déjà gagnées, en étoiles sur le pare-chocs (goal pour gagner). */
export function lightsScene(players, wins, goal) {
  const stars = new Map(players.map((p) => [p, h('span.stars', Array.from({ length: goal }, (_, i) => h('i', { class: i < wins.get(p) ? 'on' : '' }, '★')))]));
  const cars = new Map(players.map((p) => [p, h('div.car', h('span', { html: CAR(p.color) }), avatar(p, 40), stars.get(p))])), word = h('div.word', 'Attendez…');
  const el = deco('lights', h('div.road'), h('div.lamp', h('i.r'), h('i.o'), h('i.g')), word, h('div.grid', { class: players.length > 8 ? 'many' : '' }, [...cars.values()]));
  return {
    el,
    go(txt) { el.classList.add('go'); word.textContent = txt; },
    burn(p) { const c = cars.get(p); c.classList.add('burnt'); c.append(mark('💨')); },
    win(p, face, name, n) { el.classList.add('won'); const s = stars.get(p).children[n - 1]; s.classList.add('on'); move(s, [{ transform: 'scale(3)' }, { transform: 'none' }], { duration: 450 }); cars.get(p).classList.add('win'); word.replaceChildren(face, name); },
  };
}

/** 🙅 Ne tape PAS ! : un robot brandit sa pancarte. Rond vert ou octogone rouge, la forme dit la même chose que la couleur. */
export function robotScene(players) {
  const crew = new Map(players.map((p) => [p, h('span.one', avatar(p, sizeFor(players.length, [58, 48, 38])))])), sign = h('div.sign', h('b', 'Prêts ?'));
  const el = deco('robot', h('div.head', { html: ROBOT }), sign, h('div.deco-crew', [...crew.values()]));
  return {
    el,
    /** go : vrai pour taper, faux pour ne pas taper, null entre deux ordres. */
    show(go, txt = '') { sign.firstChild.textContent = txt; el.classList.toggle('yes', go === true); el.classList.toggle('no', go === false); if (go != null) move(sign, [{ transform: 'scale(.8)' }, { transform: 'scale(1.05)' }, { transform: 'none' }], { duration: 160 }); },
    out(list) { list.forEach((p) => { crew.get(p)?.classList.add('off'); crew.get(p)?.append(mark('✕')); }); },
  };
}

/** 🪑 Chaises musicales : la salle de bal, à mettre au fond du décor. */
export const ballroom = () => [h('i.parquet'), h('i.spot.a'), h('i.spot.b'), h('i.spot.c'), ['l', 'r'].map((x) => h('span.disco', { class: x, html: BALL })), ['🎵', '🎶', '🎵', '🎶'].map((n, i) => h('span.tune', { style: { left: `${8 + i * 27}%`, animationDelay: `${-i * 0.9}s` } }, n))];

/** 🐑 Compte les moutons : le pré. fog : deux bancs de brouillard, aussi larges et opaques l'un que l'autre. */
export function meadow(fog) {
  const spots = [[5, 12], [17, 62], [30, 30], [44, 78], [57, 16], [68, 52], [81, 26], [91, 72], [24, 88], [74, 86]];
  return deco('meadow', h('i.rail', { style: { backgroundImage: `url("${FENCE}")` } }), spots.map(([x, y], i) => h('span.herb', { style: { left: `${x}%`, top: `${y}%` }, html: i % 3 ? TUFT : FLOWER(['#fff', '#ff9ee6', '#ffe9a8'][(i / 3) | 0] || '#fff') })),
    fog ? [20, 58].map((x) => h('div.fog', { style: { left: `${x}%` } })) : '');
}

/** 🃏 Plus ou moins : tapis de jeu, carte actuelle et carte suivante, d'abord cachée. */
export function cardTable(names, players) {
  const RED = ['♥', '♦'], suits = ['♥', '♠', '♦', '♣'], FIG = { 1: null, 11: '🤵', 12: '👸', 13: '🤴' };
  const front = (v, s) => {
    const corner = (c) => h('span.corner', { class: c }, h('b', names[v]), h('i', s));
    const pips = v >= 2 && v <= 10 ? h('span.pips', { class: v > 6 ? 'small' : '' }, Array.from({ length: v }, () => h('i', s))) : h('span.big', FIG[v] || s);
    return h('div.face.front', { class: RED.includes(s) ? 'red' : '' }, corner('a'), pips, corner('b'));
  };
  const card = (v, s) => h('div.play-card', h('div.flip', h('div.face.back', '★'), v ? front(v, s) : ''));
  const crew = h('div.deco-crew'), deal = () => suits[Math.floor(Math.random() * 4)];
  let suit = deal(); // la carte retournée garde son enseigne au tour suivant
  return {
    /** Carte retournée si next est donné. */
    draw(cur, next, alive) {
      const then = deal(), a = card(cur, suit), b = card(next, then); if (next) suit = then; a.classList.add('open');
      if (next) requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('open')));
      crew.replaceChildren(...players.map((p) => h('span.one', { class: alive.includes(p) ? '' : 'off' }, avatar(p, sizeFor(players.length, [54, 46, 36])))));
      return deco('felt', h('div.cards', a, h('span.arrow', '→'), b), crew);
    },
  };
}

/** Dessins repris dans les règles en images (fete-regles.js). */
export const ART = { ROCKET, BALLOON, BURST, BOMB, BOOM, BUNKER, CAR, DRUM, ROBOT };

// ——— Épreuves d'action et de réflexion ———
const FLASK = '<svg viewBox="0 0 80 200" aria-hidden="true"><path d="M30 26h20v36c0 16 22 26 22 52v68c0 8-5 12-12 12H20c-7 0-12-4-12-12v-68c0-26 22-36 22-52z" fill="rgba(140,230,170,.28)" stroke="#0c5a34" stroke-width="6"/><path d="M27 24h26v20H27z" fill="#ffc928"/><path d="M12 128h56v40H12z" fill="#fff7e3"/><path d="m40 134 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#e8112d"/><path d="M18 118c0-10 6-16 10-22" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/></svg>';
const FOAM = '<svg viewBox="0 0 100 80" aria-hidden="true"><path d="M44 80C40 56 20 48 10 24c18 6 26 18 34 30C40 34 40 16 50 0c10 16 10 34 6 54 8-12 16-24 34-30-10 24-30 32-34 56z" fill="#fffbe0"/><g fill="#ffe27a"><circle cx="14" cy="10" r="5"/><circle cx="86" cy="10" r="6"/><circle cx="32" cy="16" r="4"/><circle cx="70" cy="18" r="4"/></g></svg>';
const SPOON = '<svg viewBox="0 0 120 190" aria-hidden="true"><path d="M51 100h18l5 78c0 14-28 14-28 0z" fill="#b9793f" stroke="#5d3514" stroke-width="3"/><ellipse cx="60" cy="60" rx="55" ry="56" fill="#d99a5b" stroke="#5d3514" stroke-width="4"/><ellipse cx="60" cy="63" rx="43" ry="44" fill="#a8682c"/></svg>';
const EGG = '<svg viewBox="0 0 60 76" aria-hidden="true"><path d="M30 3c15 0 27 24 27 42S45 73 30 73 3 63 3 45 15 3 30 3z" fill="#fff3e0" stroke="#c99a6b" stroke-width="3"/><ellipse cx="20" cy="28" rx="6" ry="10" transform="rotate(20 20 28)" fill="#fff"/><g fill="#14172e"><circle cx="22" cy="46" r="3.5"/><circle cx="38" cy="46" r="3.5"/></g><path d="M25 56q5 5 10 0" fill="none" stroke="#14172e" stroke-width="3" stroke-linecap="round"/></svg>';
const CRACKED = '<svg viewBox="0 0 90 76" aria-hidden="true"><path d="M8 46c-8-14 8-22 16-28s22-14 32-4 24 6 26 20-8 14-10 24-18 16-30 12S14 62 8 46z" fill="#fff"/><circle cx="46" cy="40" r="16" fill="#ffc53d"/><circle cx="41" cy="35" r="5" fill="#fff3a8"/></svg>';
const ARMS = '<svg viewBox="0 0 200 170" aria-hidden="true"><circle cx="164" cy="28" r="18" fill="#c9cfe6" stroke="#59607c" stroke-width="4"/><path d="M164 28 158 96l-34 28" fill="none" stroke="#eef1ff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="m130 112 10 12-18 12-9-11z" fill="#e8112d"/></svg>';
const HORN = '<svg viewBox="0 0 200 170" aria-hidden="true"><path d="M30 128h140v34H30z" fill="#a8682c" stroke="#5d3514" stroke-width="4"/><path d="M44 116h112v12H44z" fill="#14172e"/><path d="M96 118c-26-4-34-28-16-44" fill="none" stroke="#e08a00" stroke-width="12" stroke-linecap="round"/><path d="M84 84C62 62 50 38 62 6c42 2 74 14 92 38-14 28-40 42-70 40z" fill="#ffc53d" stroke="#8a5a00" stroke-width="4" stroke-linejoin="round"/><ellipse cx="110" cy="26" rx="52" ry="18" transform="rotate(22 110 26)" fill="#8a4a00" stroke="#ffe27a" stroke-width="4"/></svg>';

Object.assign(ART, { FLASK, FOAM, SPOON, EGG, CRACKED });

/** 🕳️ Le sol s'effondre : les quatre cases sont des dalles au-dessus de la lave. */
export const lava = (grid) => deco('lava', grid);

/** 🍾 Secoue la bouteille : la mousse monte dans la bouteille, puis le bouchon saute. */
export function bottleScene(players) {
  const all = new Map(players.map((p) => { const fill = h('i.foam'), b = h('div.flask', h('div.glass', fill), h('span', { html: FLASK }), h('i.cork')); return [p, { fill, b, el: h('div.shaker', b, avatar(p, sizeFor(players.length, [58, 48, 36])), h('b.who-name', { translate: 'no' }, p.name)) }]; }));
  return {
    el: deco('party', { class: players.length > 8 ? 'many' : '' }, [...all.values()].map((c) => c.el)),
    set(p, v) { const c = all.get(p); c.fill.style.height = `${v * 0.85}%`; c.b.animate([{ transform: 'rotate(-14deg)' }, { transform: 'rotate(14deg)' }, { transform: 'none' }], { duration: 160 }); },
    pop(p) { const c = all.get(p); c.el.classList.add('popped'); c.b.append(h('span.gush', { html: FOAM })); },
  };
}

/** 🥚 L'œuf sur la cuillère : un œuf par joueur, qui roule comme sur son téléphone. */
export function eggScene(players) {
  const all = new Map(players.map((p) => { const egg = h('span.shell', { html: EGG }); return [p, { egg, el: h('div.server', h('div.ladle', h('span', { html: SPOON }), egg), avatar(p, sizeFor(players.length, [56, 46, 34])), h('b.who-name', { translate: 'no' }, p.name)) }]; }));
  return {
    el: deco('kitchen', { class: players.length > 8 ? 'many' : '' }, [...all.values()].map((c) => c.el)),
    roll(p, x, y) { all.get(p).egg.style.transform = `translate(${x * 34}%, ${y * 34}%)`; },
    smash(p) { const c = all.get(p); c.egg.innerHTML = CRACKED; c.egg.style.transform = ''; c.el.classList.add('off'); },
  };
}

/** 🔢 Combien ? : un fond qui va avec les objets à compter, assez uni pour bien les voir. */
const PLACES = Object.fromEntries(Object.entries({
  picnic: '🍓🍩🍋🍪🍒🍕🥕🧁🍉🥨🍇🍀',
  night: '⭐🚀🎁👑💎🎃🔑🎲🧦',
  sea: '🐟🐧🐙🦆🐸',
  sky: '🎈🦋⛄',
  leaf: '🐞🌻🍄🐝🐌🦊',
  pitch: '⚽',
  sand: '🌵🐢🦀🚗',
}).flatMap(([place, list]) => [...list].map((e) => [e, place])));
export const guessField = (emoji) => deco('count-bg', { class: PLACES[emoji] || 'night' });

/** 👀 Qu'est-ce qui a disparu ? : une étagère, et un rideau qui tombe devant pendant qu'un objet s'en va. */
export function shelf(list, closed = false) {
  const per = list.length > 6 ? Math.ceil(list.length / 2) : list.length > 3 ? 4 : 3, rowsOf = [];
  for (let i = 0; i < list.length; i += per) rowsOf.push(list.slice(i, i + per));
  return deco('shelf', { class: closed ? 'closed' : '' }, rowsOf.map((r) => h('div.board-row', r.map((e) => h('span', e)))), closed ? [h('i.drape.l'), h('i.drape.r')] : '');
}

/** 🤫 Le nombre unique : dix boules de loto. at(n) : contenu affiché sous la boule n, win : boule gagnante, twice(n) : choisie plusieurs fois. */
export const lotto = ({ at = () => '', win = null, twice = () => false } = {}) => deco('lotto', { class: win || at(1) ? 'open' : '' }, Array.from({ length: 10 }, (_, i) => i + 1).map((n) => h('div.pick-n', { class: n === win ? 'win' : twice(n) ? 'twice' : '' }, h('b.boule', { style: { '--c': ['#e8112d', '#2f86ff', '#008a3e', '#ff8a00', '#a04dff'][n % 5] } }, h('span', n)), h('div.by', at(n)))));

/** 💰 📏 📅 Estimations : l'objet en vitrine, sous un projecteur. */
export const showcase = (emoji, kind) => deco('showcase', { class: kind }, h('i.ray'), h('span.thing', emoji), h('i.stand'));

/** 🎵 👂 Écoute : une platine pour les airs, un gramophone pour les bruits. */
export const player = (emoji, air) => deco('listen', { class: air ? 'air' : 'noise' }, [0, 1, 2].map((i) => h('i.wave', { style: { animationDelay: `${-i * 0.7}s` } })), air ? h('div.deck', h('div.vinyl', h('span', emoji)), h('span.arm', { html: ARMS })) : h('div.gramo', { html: HORN }));
