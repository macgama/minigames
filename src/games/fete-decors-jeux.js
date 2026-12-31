/**
 * Mode Fête : décors dessinés des jeux de fete-jeux.js (village, théâtre, taverne, île au trésor…) et ambiances de la course en direct.
 * Même style et mêmes règles que fete-decors.js : aucun point ni aucune règle ici, et rien ne trahit une information cachée.
 * Les paysages fixes sont dans la feuille de style : une partie à distance n'a que les personnages et les objets à recopier.
 */
import { h } from '../core/dom.js';
import { avatar } from './fete-ui.js';
import { deco, move, sizeFor, ART } from './fete-decors.js';
import '../styles/fete-direct.css';
import '../styles/fete-decors-jeux.css'; // après les autres : elle les précise

const K = '#14172e';
const draw = (box, body, more = '') => `<svg viewBox="0 0 ${box}" aria-hidden="true"${more}>${body}</svg>`;
const named = (p) => h('b.who-name', { translate: 'no' }, p.name);
const art = (cls, svg) => h(`span.${cls}`, { html: svg });

// ——— Dessins ———
/** Vus de dessus, tournés vers la droite. */
const SUMO = (c) => draw('100 100', `<g fill="#f2b98a" stroke="${K}" stroke-width="3"><circle cx="82" cy="20" r="11"/><circle cx="82" cy="80" r="11"/><ellipse cx="48" cy="50" rx="36" ry="47"/></g><path d="M17 26c-7 15-7 33 0 48l13-5c-5-12-5-26 0-38z" fill="${c}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`);
const MOTO = (c) => draw('120 60', `<rect x="2" y="21" width="32" height="18" rx="8" fill="${K}"/><rect x="88" y="22" width="30" height="16" rx="8" fill="${K}"/><path d="M14 30c0-10 12-15 30-15h36c14 0 24 6 26 15-2 9-12 15-26 15H44c-18 0-30-5-30-15z" fill="${c}" stroke="#fff" stroke-width="3"/><path d="M90 8v44" stroke="#c9cfe6" stroke-width="6" stroke-linecap="round"/><circle cx="110" cy="30" r="5" fill="#fffbe0"/>`);
const HOUSE = (c) => draw('120 116', `<path d="M84 14h15v30H84z" fill="#8a4f22" stroke="${K}" stroke-width="3"/><path d="M16 52h88v60H16z" fill="#f6dfb5" stroke="${K}" stroke-width="3"/><path d="M16 78h88M38 52v60M82 52v60" stroke="#a8682c" stroke-width="5"/><path d="M60 6 116 56H4z" fill="${c}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M60 6 116 56H92z" fill="#000" opacity=".16"/><circle cx="60" cy="68" r="31" fill="#fff3c4" stroke="#8a4f22" stroke-width="5"/>`);
const GHOST = draw('60 66', `<path d="M8 60V28C8 12 18 4 30 4s22 8 22 24v32l-8-7-7 8-7-8-7 8-7-8z" fill="#f3f5ff" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><g fill="${K}"><ellipse cx="22" cy="28" rx="4" ry="6"/><ellipse cx="38" cy="28" rx="4" ry="6"/><ellipse cx="30" cy="42" rx="5" ry="6"/></g>`);
const WOLF = draw('120 120', `<path d="M96 4 84 24 62 30 50 50C34 58 24 74 24 92l-18 8 20 6h70l-8-10 4-26 6-16-4-18z" fill="#0a0d22"/>`);
const MIMER = draw('120 90', `<path d="M22 90c0-32 14-48 38-48s38 16 38 48z" fill="#fff" stroke="${K}" stroke-width="3"/><path d="M27 66h66M23 80h74M37 53h46" stroke="${K}" stroke-width="6"/><path d="M42 40c10 8 26 8 36 0l-6 14H48z" fill="#e8112d"/><g fill="#fff" stroke="${K}" stroke-width="3"><path d="M4 40c-4-10 0-16 4-15l4 7 2-10c5-2 7 1 6 8l5-4c4 1 3 6-1 11-5 8-16 10-20 3z"/><path d="M116 40c4-10 0-16-4-15l-4 7-2-10c-5-2-7 1-6 8l-5-4c-4 1-3 6 1 11 5 8 16 10 20 3z"/></g>`);
const TALKER = draw('120 90', `<path d="M22 90c0-32 14-48 38-48s38 16 38 48z" fill="#3b2a86" stroke="${K}" stroke-width="3"/><path d="M48 42 60 62l12-20z" fill="#fff"/><path d="m56 48 4-3 4 3 3 26-7 8-7-8z" fill="#e8112d"/><g transform="rotate(-18 104 44)"><path d="M98 36h12l-3 46h-6z" fill="#59607c" stroke="${K}" stroke-width="3"/><circle cx="104" cy="26" r="14" fill="#c9cfe6" stroke="${K}" stroke-width="3"/><path d="M92 22h24M91 29h26M100 13v26M108 13v26" stroke="#59607c" stroke-width="2"/></g>`);
const PLAIN = draw('120 90', `<path d="M22 90c0-32 14-48 38-48s38 16 38 48z" fill="#b9793f" stroke="${K}" stroke-width="3"/><path d="M44 42 60 60l16-18-6 48H50z" fill="#fff4dc"/><path d="M60 58v32" stroke="${K}" stroke-width="2.5"/>`);
const NOSE = draw('130 34', `<path d="M4 5 112 11c9 2 9 11 0 13L4 29c5-8 5-16 0-24z" fill="#e0a55f" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="m22 12 56 3M30 22l64-3" stroke="#a8682c" stroke-width="2.5" stroke-linecap="round"/><path d="M88 11C94-2 108-1 114 6c-8 6-17 8-26 5z" fill="#36b35c" stroke="${K}" stroke-width="2.5"/>`);
const FIRE = draw('140 130', `<path d="M12 118 118 92M128 118 22 92" stroke="#5d3514" stroke-width="16" stroke-linecap="round"/><path d="M12 118 118 92" stroke="#a8682c" stroke-width="8" stroke-linecap="round"/><g class="flame"><path d="M70 4c8 24 42 38 36 74-4 22-20 32-36 32s-34-10-36-32c-2-18 10-24 14-40 8 6 10 12 10 20 10-14 14-32 12-54z" fill="#ff5a1f"/><path d="M72 44c4 16 20 24 18 42-2 14-12 20-20 20s-20-6-20-20c0-12 8-16 10-26 6 4 8 8 8 12 4-8 6-16 4-28z" fill="#ffd23f"/></g>`);
/** Patate piégée : sa mèche ne raccourcit pas, seule l'étincelle brille. */
const SPUD = draw('130 130', `<path d="M78 30c4-14 14-16 24-12" fill="none" stroke="#c99a5b" stroke-width="6" stroke-linecap="round"/><g class="spark"><path d="m103 0 4 11 11-4-5 11 9 7-12 2 1 12-9-8-9 7 2-12-11-4 11-5-3-11 9 6z" fill="#ffb01f"/><circle cx="104" cy="19" r="6" fill="#fff6c2"/></g><path d="M24 58c8-26 38-36 60-28 26 8 36 32 28 56-8 26-36 42-62 34C22 112 14 86 24 58z" fill="#d9a05b" stroke="${K}" stroke-width="4"/><path d="M30 92c14 20 44 26 76 6-10 20-34 30-56 22-12-3-20-14-20-28z" fill="#000" opacity=".16"/><g fill="#8a5a2a"><ellipse cx="92" cy="58" rx="4" ry="3"/><ellipse cx="36" cy="72" rx="4" ry="3"/><ellipse cx="80" cy="108" rx="4" ry="3"/></g><g fill="#fff"><ellipse cx="54" cy="70" rx="10" ry="12"/><ellipse cx="80" cy="72" rx="10" ry="12"/></g><g fill="${K}"><circle cx="56" cy="73" r="5"/><circle cx="78" cy="75" r="5"/></g><path d="M56 98q12-10 24 1" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round"/>`);
const CRATE = draw('200 150', `<path d="M10 34h180v110H10z" fill="#c98a45" stroke="${K}" stroke-width="4"/><path d="M10 62h180M10 90h180M10 118h180" stroke="#8a5526" stroke-width="4"/><path d="M10 34h22v110H10zM168 34h22v110h-22z" fill="#a8682c" stroke="${K}" stroke-width="4"/><g class="lid"><path d="M2 14h196v24H2z" fill="#e0a55f" stroke="${K}" stroke-width="4"/><path d="M22 20v12M178 20v12" stroke="${K}" stroke-width="5" stroke-linecap="round"/></g>`);
const GAVEL = draw('120 110', `<path d="M58 52 108 98" stroke="#5d3514" stroke-width="14" stroke-linecap="round"/><path d="M58 52 108 98" stroke="#c98a45" stroke-width="8" stroke-linecap="round"/><g transform="rotate(-48 46 40)"><path d="M10 22h72v36H10z" fill="#a8682c" stroke="${K}" stroke-width="4"/><path d="M4 18h16v44H4zM72 18h16v44H72z" fill="#ffc928" stroke="${K}" stroke-width="4"/></g>`);
const PURSE = draw('60 60', `<path d="M20 18C6 28 2 40 6 50c4 8 44 8 48 0 4-10 0-22-14-32z" fill="#c98a45" stroke="${K}" stroke-width="3"/><path d="m18 6 6 5 6-5 6 5 6-5-3 13H21z" fill="#e0a55f" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><circle cx="30" cy="38" r="10" fill="#ffd23f" stroke="#8a5a00" stroke-width="2.5"/>`);
const CUP = (c) => draw('100 96', `<path d="M16 6h68l12 80c-20 10-72 10-92 0z" fill="#8a4f22" stroke="${K}" stroke-width="4" stroke-linejoin="round"/><path d="M13 28h74l3 20H10z" fill="${c}" stroke="${K}" stroke-width="3"/><path d="M26 12 20 80" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".35"/>`);
const DOTS = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
const DIE = (n) => draw('60 60', `<rect x="3" y="3" width="54" height="54" rx="12" fill="#fff" stroke="${K}" stroke-width="3"/>${DOTS[n].map(([x, y]) => `<circle cx="${16 + x * 14}" cy="${16 + y * 14}" r="${n === 1 ? 8 : 6}" fill="${n === 1 ? '#e8112d' : K}"/>`).join('')}`);
const PALM = draw('100 130', `<path d="M46 126c-4-30-2-56 10-82l8 4c-10 26-12 50-8 78z" fill="#a8682c" stroke="${K}" stroke-width="3"/><g fill="#1f9a4c" stroke="${K}" stroke-width="3" stroke-linejoin="round"><path d="M58 44C44 20 22 18 4 34c18-4 32 0 54 10z"/><path d="M58 44C70 16 88 18 98 32c-16-2-26 2-40 12z"/><path d="M58 44C40 40 22 50 16 72c12-14 24-20 42-28z"/><path d="M58 44c18 0 32 12 36 34-10-16-20-24-36-34z"/><path d="M58 44C50 28 54 10 68 2c-2 14-2 26-10 42z"/></g><g fill="#6b3a18"><circle cx="54" cy="50" r="6"/><circle cx="65" cy="51" r="6"/></g>`);
const CHEST = draw('120 100', `<path d="M12 46h96v46H12z" fill="#a8682c" stroke="${K}" stroke-width="4"/><path d="M12 44C12 14 28 6 60 6s48 8 48 38z" fill="#6b3a18" stroke="${K}" stroke-width="4"/><g fill="#ffd23f" stroke="#8a5a00" stroke-width="2"><circle cx="32" cy="42" r="10"/><circle cx="50" cy="36" r="11"/><circle cx="70" cy="36" r="11"/><circle cx="88" cy="42" r="10"/><circle cx="60" cy="44" r="11"/></g><path d="M12 52h96v12H12zM52 52h16v24H52z" fill="#ffc928" stroke="${K}" stroke-width="3"/><path d="m24 18 3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#fff"/>`);
const DIAL = draw('200 200', `<circle cx="100" cy="100" r="92" fill="#8a93b8" stroke="${K}" stroke-width="5"/><circle cx="100" cy="100" r="74" fill="#c9cfe6" stroke="${K}" stroke-width="3"/>${Array.from({ length: 24 }, (_, i) => `<path d="M100 30v${i % 6 ? 7 : 13}" stroke="${K}" stroke-width="${i % 6 ? 2 : 4}" transform="rotate(${i * 15} 100 100)"/>`).join('')}<g class="wheel"><path d="M100 42v116M42 100h116" stroke="${K}" stroke-width="20" stroke-linecap="round"/><path d="M100 42v116M42 100h116" stroke="#ffc928" stroke-width="12" stroke-linecap="round"/><circle cx="100" cy="100" r="24" fill="#ffc928" stroke="${K}" stroke-width="4"/><circle cx="100" cy="100" r="9" fill="${K}"/></g>`);
/** Bateau vu de dessus, long de n cases. */
const SHIP = (n, down) => { const L = n * 40, body = `<path d="M4 20C4 9 10 7 18 7h${L - 46}q16 2 24 13-8 11-24 13H18C10 33 4 31 4 20z" fill="#c3c9e6" stroke="${K}" stroke-width="2.5"/><path d="M12 20c0-6 4-7 8-7h${L - 52}q9 2 14 7-5 5-14 7H20c-4 0-8-1-8-7z" fill="#8a93b8"/>${Array.from({ length: n - 1 }, (_, i) => `<circle cx="${30 + i * 38}" cy="20" r="6" fill="#59607c" stroke="${K}" stroke-width="2"/><path d="M${30 + i * 38} 20h15" stroke="${K}" stroke-width="4" stroke-linecap="round"/>`).join('')}`; return down ? draw(`40 ${L}`, `<g transform="translate(40 0) rotate(90)">${body}</g>`) : draw(`${L} 40`, body); };
const FLAME = draw('60 70', `<path d="M32 2c4 14 24 22 24 42 0 14-12 24-26 24S4 58 4 44c0-10 6-16 10-24 6 4 6 8 6 14 8-8 12-18 12-32z" fill="#ff5a1f" stroke="${K}" stroke-width="2.5"/><path d="M32 30c2 8 12 12 12 22 0 8-6 12-14 12s-14-4-14-12 6-8 8-14c4 2 4 4 4 8 2-4 4-10 4-16z" fill="#ffd23f"/>`);
const SPLASH = draw('60 60', `<ellipse cx="30" cy="46" rx="25" ry="9" fill="none" stroke="#fff" stroke-width="3" opacity=".75"/><path d="M30 6c8 14 11 20 11 27a11 11 0 0 1-22 0c0-7 3-13 11-27z" fill="#bfe6ff" stroke="#fff" stroke-width="2.5"/>`);
Object.assign(ART, { SUMO, MOTO, HOUSE, SPUD, CHEST, DIE, CUP, FLAME });

/** 🤼 Sumo : le corps tourne avec la direction, la photo reste droite. */
export const sumoBody = (p) => art('sumo-body', SUMO(p.color));
/** 🏍️ Moto vue de dessus. */
export const bike = (p) => art('moto', MOTO(p.color));

/**
 * 🎭 🤐 🤔 La scène où passe le groupe. kind : theatre (mime), plateau (mots interdits), cabaret (qui suis-je).
 * word : la réponse, une fois la manche finie.
 */
export function stageScene(kind, group, word = '') {
  const body = { theatre: MIMER, plateau: TALKER, cabaret: PLAIN }[kind], size = group.length > 3 ? 74 : group.length > 1 ? 92 : 112;
  return deco('stage', { class: `${kind} ${word ? 'told' : ''}` }, h('i.beam'), h('i.curtain.l'), h('i.curtain.r'), h('i.valance'), h('i.boards'),
    h('div.sign', word ? h('b', word) : h('b', { translate: 'no' }, '? ? ?')),
    h('div.cast', { style: { '--n': group.length } }, group.map((p) => h('div.actor', { style: { '--s': `${size}px` } }, avatar(p, size), art('body', body), kind === 'cabaret' ? h('span.postit', { translate: 'no' }, word ? '!' : '?') : '', named(p)))));
}

/** 🤥 La rangée de suspects, chacun avec sa pancarte. txt(p) : ce qu'elle montre. */
export const lineup = (list, txt) => deco('lineup', { class: list.length > 8 ? 'many' : '' }, h('div.suspects', list.map((p) => h('div.suspect', avatar(p, sizeFor(list.length, [84, 70, 50])), h('b.placard', { translate: 'no' }, txt(p)), named(p)))));
/** Le menteur démasqué : son nez s'allonge. */
export const liarScene = (p) => deco('lineup', { class: 'solo' }, h('i.lamp'), h('div.liar', avatar(p, 130), art('nose', NOSE), named(p)));

/** 🎨 Le musée : les cadres sont accrochés au mur. */
export const museum = (gallery) => deco('museum', h('i.lamps'), gallery);

/** 🐺 Le village : une maison par joueur. off(p) : éliminé, role(p) : son rôle, montré une fois éliminé. */
export function villageScene(players, { night = false, off = () => false, role = () => '' } = {}) {
  const n = players.length;
  return deco('village', { class: night ? 'night' : 'day' }, h('i.orb'), h('i.hills'), night ? art('wolf', WOLF) : '',
    h('div.homes', { style: { '--w': `${n > 12 ? 92 : n > 8 ? 108 : n > 6 ? 126 : 142}px` } }, players.map((p) => { const o = off(p); return h('div.home', { class: o ? 'off' : '' }, h('div.hut', art('walls', HOUSE(o ? '#7d8794' : p.color)), avatar(p, 50), o ? art('ghost', GHOST) : ''), named(p), o && role(p) ? h('small', role(p)) : ''); })));
}

/** 🧨 Veillée autour du feu : la patate piégée passe de main en main. */
export function campScene(players) {
  const n = players.length, size = sizeFor(n, [78, 66, 48]);
  const at = (i, rx, ry) => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return { left: `${50 + Math.cos(a) * rx}%`, top: `${52 + Math.sin(a) * ry}%` }; };
  const seats = players.map((p, i) => h('div.seat', { style: at(i, 40, 35) }, avatar(p, size))), inner = art('spud', SPUD), bomb = h('div.bomb', inner);
  const el = deco('camp', h('i.moon'), h('i.pines'), h('i.glow'), art('fire', FIRE), seats, bomb);
  return {
    el, inner,
    give(i) { seats.forEach((s, j) => s.classList.toggle('hot', i === j)); Object.assign(bomb.style, at(i, 26, 15)); },
    boom(i) { const s = seats[i]; s.classList.add('out'); s.classList.remove('hot'); bomb.hidden = true; el.append(h('div.boom', { html: ART.BOOM, style: { left: s.style.left, top: s.style.top } })); move(el, [0, -10, 10, -7, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 450 }); },
  };
}

/** 🔨 Salle des ventes. open : ce qu'il y avait dans la caisse ; tag(p) : texte sous un joueur ; win : celui qui l'emporte. */
export function auctionScene(players, { hint, open = '', price = '', tag, win = null }) {
  const cut = (s) => { const m = /^(\S+)\s+(.*)$/.exec(s); return m ? [m[1], m[2]] : ['📦', s]; };
  return deco('auction', { class: `${open ? 'open' : ''} ${players.length > 8 ? 'many' : ''}` }, h('i.drape.l'), h('i.drape.r'),
    h('div.lot', open ? h('span.thing.anim-pop', { translate: 'no' }, cut(open)[0]) : '', art('crate', CRATE), open ? '' : h('span.mark', { translate: 'no' }, cut(hint)[0])),
    price ? h('b.price', { translate: 'no' }, price) : '', art(win ? 'gavel.hit' : 'gavel', GAVEL),
    h('div.buyers', players.map((p) => h('div.buyer', { class: p === win ? 'win' : '' }, avatar(p, sizeFor(players.length, [58, 48, 38])), h('span.purse', { translate: 'no' }, art('bag', PURSE), h('b', tag(p)))))));
}

/** 🎲 La taverne. claim : [combien, face] ; dice(p) : dés dévoilés, sinon ils restent sous le gobelet ; tag(p) : étiquette. */
export function tavern(players, { claim = null, dice = null, face = 0, tag = () => '', best = () => false } = {}) {
  return deco('tavern', { class: `${players.length > 8 ? 'many' : ''} ${dice ? 'open' : ''}` }, h('i.candle.l'), h('i.candle.r'),
    claim ? h('div.claim', h('b', { translate: 'no' }, `${claim[0]} ×`), art('die', DIE(claim[1]))) : '',
    h('div.cups', players.map((p) => { const t = tag(p); return h('div.drinker', { class: best(p) ? 'best' : '' }, dice ? h('div.hand', dice(p).map((x) => h('span.die', { class: x === face ? 'yes' : '', html: DIE(x) }))) : art('mug', CUP(p.color)), avatar(p, sizeFor(players.length, [52, 44, 34])), named(p), t ? h('b.tag', { translate: 'no' }, t) : ''); })));
}
/** Dé dessiné, seul. */
export const dieArt = (n) => art('die', DIE(n));

/** 🔢 L'île au trésor : la mer monte et ne laisse au sec que les nombres encore possibles. */
export function islandScene(max) {
  const pc = (v) => 4 + ((v - 1) / (max - 1)) * 92, place = (l, r) => ({ left: `${pc(l) - 1.6}%`, width: `${pc(r) - pc(l) + 3.2}%` });
  const land = h('div.land', { style: place(1, max) }, art('palm', PALM)), lo = h('b.edge.a', { translate: 'no' }, '1'), hi = h('b.edge.b', { translate: 'no' }, String(max)), flags = h('div.flags'), gold = h('div.gold');
  return {
    el: deco('island', h('i.sun'), h('i.sea.back'), land, h('i.sea.front'), flags, gold, h('div.edges', lo, hi)),
    set(a, b) { requestAnimationFrame(() => requestAnimationFrame(() => { Object.assign(land.style, place(a, b)); lo.style.left = `${pc(a)}%`; hi.style.left = `${pc(b)}%`; lo.textContent = a; hi.textContent = b; })); },
    // drapeaux sur trois hauteurs : deux réponses proches restent visibles
    flags(list) { flags.replaceChildren(...list.map(([p, v], i) => h('span.flag', { style: { left: `${pc(v)}%`, '--h': i % 3, '--pc': p.color } }, avatar(p, 40)))); },
    treasure(n) { gold.replaceChildren(h('span.chest', { style: { left: `${Math.min(93, Math.max(7, pc(n)))}%` } }, art('box', CHEST), h('b', { translate: 'no' }, String(n)))); },
  };
}

/** 🔐 Le coffre-fort et le tableau des essais. code : couleurs du code, une fois connu ; open : porte ouverte. */
export const vault = (lines, { code = null, open = false, wide = false } = {}) => deco('vault', { class: `${open ? 'open' : ''} ${wide ? 'wide' : ''}` }, h('div.door', art('dial', DIAL), h('div.lamps', { translate: 'no' }, [0, 1, 2, 3].map((i) => h('i', { class: code ? 'on' : '', style: code ? { background: code[i] } : {} }, code ? '' : '?')))), h('div.log', lines));

/** 🚢 La mer. N cases de côté ; cell(c) : contenu d'une case ; cls(c) : ses classes ; ships : bateaux visibles [{ at, sunk }]. */
export const seaScene = (N, { name, state, who = new Map(), ships = [] }) => deco('ocean', h('i.rose'), h('i.light'), h('div.fp-board.sea', { translate: 'no', style: { gridTemplateColumns: `repeat(${N}, var(--c))` } },
  Array.from({ length: N * N }, (_, c) => { const s = state(c); return h('span', { class: `${s} ${who.has(c) ? 'new' : ''}`, style: { gridArea: `${Math.floor(c / N) + 1} / ${(c % N) + 1}` } }, s === 'miss' ? art('mk', SPLASH) : s ? art('mk', FLAME) : h('small', name(c)), who.has(c) ? h('em', who.get(c).slice(0, 3).map((p) => avatar(p, 26))) : ''); }),
  ships.map(({ at, sunk }) => { const down = at[1] - at[0] === N, x = at[0] % N, y = Math.floor(at[0] / N); return h('div.ship', { class: sunk ? 'sunk' : '', style: { gridArea: `${y + 1} / ${x + 1} / span ${down ? at.length : 1} / span ${down ? 1 : at.length}` }, html: SHIP(at.length, down) }); })));
/** Petits bateaux de la flotte, barrés une fois coulés. */
export const fleetLine = (list) => h('div.fleet', list.map(([n, sunk]) => h('span', { class: sunk ? 'sunk' : '', style: { '--l': n }, html: SHIP(n, false) })));

// ——— Course en direct : une monture par ambiance ———
const RIDES = {
  mer: (c) => draw('120 44', `<path d="M4 20c30 8 78 8 112-8-8 20-34 28-66 28C26 40 10 32 4 20z" fill="${c}" stroke="${K}" stroke-width="3"/><path d="M20 28c26 6 56 4 80-8" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`),
  circuit: (c) => draw('120 44', `<path d="M6 28c0-10 8-14 22-14h18l8-8h22l6 10 28 6c6 2 8 8 6 12z" fill="${c}" stroke="${K}" stroke-width="3"/><circle cx="30" cy="33" r="10" fill="${K}"/><circle cx="92" cy="33" r="10" fill="${K}"/><circle cx="30" cy="33" r="4" fill="#c9cfe6"/><circle cx="92" cy="33" r="4" fill="#c9cfe6"/>`),
  stade: (c) => draw('120 44', `<path d="M10 20h100c6 0 8 8 0 8H10c-8 0-6-8 0-8z" fill="${c}" stroke="${K}" stroke-width="3"/><circle cx="30" cy="35" r="8" fill="#ffc928" stroke="${K}" stroke-width="3"/><circle cx="90" cy="35" r="8" fill="#ffc928" stroke="${K}" stroke-width="3"/>`),
  ciel: (c) => draw('120 44', `<path d="M4 12 40 18h46c16 0 26 5 30 10-4 6-14 10-30 10H40C22 38 12 26 4 12z" fill="${c}" stroke="${K}" stroke-width="3"/><path d="M50 26h34l-22 14H46z" fill="#fff" stroke="${K}" stroke-width="2.5"/><path d="M116 14v28" stroke="${K}" stroke-width="5" stroke-linecap="round"/>`),
  livres: (c) => draw('120 44', `<path d="M4 14 116 6 78 40 56 28z" fill="#fff" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M56 28 116 6 50 40z" fill="${c}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`),
  rails: (c) => draw('120 44', `<path d="M8 12h72v20H8z" fill="${c}" stroke="${K}" stroke-width="3"/><path d="M78 6h22v14l12 12H78z" fill="#59607c" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><g fill="#ffc928" stroke="${K}" stroke-width="3"><circle cx="24" cy="35" r="7"/><circle cx="56" cy="35" r="7"/><circle cx="94" cy="35" r="7"/></g>`),
};
/** Ambiance de chaque famille de jeux (fete-catalogue.js). */
const MOODS = [['🧠', 'rails'], ['🏃', 'mer'], ['⚡', 'circuit'], ['🎳', 'stade'], ['👀', 'ciel'], ['🧩', 'livres']];
export const moodOf = (family = '') => MOODS.find(([e]) => family.startsWith(e))?.[1] || 'stade';
export const ride = (mood, color) => art('ride', RIDES[mood](color));
