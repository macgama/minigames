/**
 * Mode Fête : décors des questions du grand écran (quiz, capitales, calcul, sondages…).
 * pupitre(genre, …contenu) pose le texte sur un décor ; tout le reste du dessin est dans la feuille de style ou dans ART.
 * Équité : un décor de question ne change jamais selon la bonne réponse. Seules les fonctions de résultat la connaissent.
 */
import '../styles/fete-decors-quiz.css';
import { h } from '../core/dom.js';
import { lang } from '../core/i18n.js';
import { avatar } from './fete-ui.js';
import { deco } from './fete-decors.js';

const svg = (box, body) => `<svg viewBox="0 0 ${box}" aria-hidden="true">${body}</svg>`;

// ——— Dessins ———
const SPOT = svg('140 170', '<path d="M70 0v26" stroke="#7d86ad" stroke-width="8"/><path d="M34 62 88 22l26 34-54 40z" fill="#2a2f55" stroke="#8a93c4" stroke-width="4" stroke-linejoin="round"/><path d="m60 96 54-40 8 11-54 40z" fill="#ffe27a"/><circle cx="72" cy="28" r="9" fill="#8a93c4"/><path d="M18 128h30M22 146h18M96 134h26" stroke="#ff4fa3" stroke-width="7" stroke-linecap="round"/>');
const GLOBE = svg('160 170', '<path d="M34 24a72 72 0 1 0 98 98" fill="none" stroke="#c98f2f" stroke-width="8" stroke-linecap="round"/><path d="M82 148v12M50 164h64" stroke="#8a5a14" stroke-width="9" stroke-linecap="round"/><circle cx="84" cy="74" r="54" fill="#2f86ff"/><path d="M50 40c14-14 30-18 42-14 4 8-8 12-4 20 6 6-6 14-14 12-8 0-6 12-14 12-10 0-16-14-10-30zM92 70c12-6 28-2 34 8 0 18-10 34-22 40-8-6-4-16-10-22-8-6-12-20-2-26zM58 92c8-2 14 6 14 14 0 8 0 12-4 14-8-4-18-16-10-28z" fill="#35b45c"/><path d="M52 32a54 54 0 0 0-16 62" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".45"/>');
const CASE = svg('170 160', '<path d="M60 36V20c0-6 4-10 10-10h30c6 0 10 4 10 10v16" fill="none" stroke="#5d2f12" stroke-width="9"/><rect x="12" y="34" width="146" height="112" rx="16" fill="#b85c26"/><path d="M38 34h14v112H38zM118 34h14v112h-14z" fill="#8a3f14"/><circle cx="84" cy="66" r="17" fill="#ffe600"/><path d="m84 54 4 8 9 1-7 6 2 9-8-4-8 4 2-9-7-6 9-1z" fill="#e8112d"/><rect x="62" y="96" width="44" height="28" rx="4" fill="#fff" transform="rotate(-8 84 110)"/><path d="m66 104 38-6v8l-38 6z" fill="#2f86ff"/><circle cx="146" cy="70" r="8" fill="#35d07f"/><circle cx="24" cy="112" r="8" fill="#ff8ad1"/>');
const COMPASS = svg('160 170', '<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"><path d="m16 150 60-118 60 118z" stroke-width="5"/><path d="m46 132 30-58 30 58z" stroke-width="4"/><path d="M28 164h10M52 164h10M76 164h10M100 164h10M124 164h10" stroke-width="4"/><circle cx="120" cy="38" r="24" stroke-width="4" stroke-dasharray="1 9"/><path d="M120 38h24" stroke-width="4"/></g>');
const FORMULA = svg('170 170', '<g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 22v28M6 36h28M60 24l22 24M82 24 60 48M112 36h28M126 24v1M126 48v1"/><path d="M12 150V84M12 150h130M20 138c26-4 30-40 52-40s22 26 60-28"/><path d="m118 74 16-6 2 17"/></g>');
const TICKET = svg('170 150', '<g transform="rotate(-10 85 75)"><path d="M10 34h150v24a16 16 0 0 0 0 34v24H10V92a16 16 0 0 0 0-34z" fill="#ffc53d" stroke="#b36b00" stroke-width="5"/><path d="M118 40v70" stroke="#b36b00" stroke-width="4" stroke-dasharray="7 8"/><path d="m64 48 9 17 19 3-14 13 4 19-18-9-17 9 3-19-14-13 19-3z" fill="#e8112d"/></g>');
const GLASSES = svg('170 150', '<path d="M12 60h146v20c0 26-18 40-38 40-16 0-26-10-30-26h-10c-4 16-14 26-30 26-20 0-38-14-38-40z" fill="#fff" stroke="#c4cbe4" stroke-width="4"/><path d="M26 70h46v12c0 16-10 26-23 26S26 98 26 82z" fill="#e8112d"/><path d="M98 70h46v12c0 16-10 26-23 26S98 98 98 82z" fill="#2f86ff"/><path d="M34 78h12M106 78h12" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>');
const CUP = svg('150 160', '<path d="M106 62h12c24 0 24 46 0 46h-14" fill="none" stroke="#fff" stroke-width="11"/><path d="M22 50h88v56c0 20-16 32-44 32s-44-12-44-32z" fill="#fff"/><ellipse cx="66" cy="50" rx="44" ry="13" fill="#5d3514"/><path d="M50 30c-8-10 8-14 0-26M76 30c-8-10 8-14 0-26" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/><ellipse cx="66" cy="148" rx="60" ry="9" fill="#dfe4f3"/>');
const LENS = svg('170 170', '<path d="m106 106 50 50" stroke="#14172e" stroke-width="24" stroke-linecap="round"/><path d="m112 112 42 42" stroke="#e8112d" stroke-width="13" stroke-linecap="round"/><circle cx="68" cy="68" r="52" fill="#cfeaff" fill-opacity=".45" stroke="#14172e" stroke-width="13"/><circle cx="68" cy="68" r="52" fill="none" stroke="#dfe4f3" stroke-width="5"/><path d="M36 60a34 34 0 0 1 28-26" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/>');
const URN = svg('180 170', '<path d="M64 4h54v56H64z" fill="#fff" stroke="#b9c2de" stroke-width="3" transform="rotate(8 91 32)"/><path d="m78 32 10 10 20-24" fill="none" stroke="#008a3e" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 62h152l-12 100H26z" fill="#2f6fd8"/><path d="M14 62h152l-4 34H18z" fill="#fff" opacity=".14"/><rect x="4" y="50" width="172" height="20" rx="8" fill="#1d4ea6"/><path d="M52 60h76" stroke="#0b1c44" stroke-width="7" stroke-linecap="round"/><path d="m90 92 8 16 18 2-13 12 3 18-16-8-16 8 3-18-13-12 18-2z" fill="#ffe600"/>');
const CROWD_ART = svg('200 170', '<g stroke-width="5" stroke-linecap="round"><path d="M40 170V92M100 170V70M160 170V98" stroke="#8a5a2b"/></g><rect x="8" y="46" width="64" height="50" rx="8" fill="#e8112d"/><rect x="66" y="16" width="68" height="56" rx="8" fill="#ffe600"/><rect x="128" y="52" width="64" height="50" rx="8" fill="#35d07f"/><path d="M40 58v14M40 82v2" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="M100 28c-6-9-20-2-15 9 3 7 15 15 15 15s12-8 15-15c5-11-9-18-15-9z" fill="#e8112d" transform="translate(0 4)"/><path d="m146 78 10 10 18-22" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>');
const FINGER = svg('190 120', '<path d="M4 34h34v66H4z" fill="#2f86ff"/><path d="M34 40h12v54H34z" fill="#fff"/><path d="M46 42c18-14 34-18 52-14h74c18 0 18 24 0 24h-52c10 4 8 18-2 19 7 5 4 16-6 17 4 6 0 14-9 14H74c-12 0-20-4-28-8z" fill="#ffc48a" stroke="#a8652a" stroke-width="4" stroke-linejoin="round"/><path d="M120 52H98M118 71H98M112 88H94" stroke="#a8652a" stroke-width="4" stroke-linecap="round"/>');
/** Balance : le fléau bascule au résultat seulement. */
const SCALE = (tilt) => svg('300 190', `<path d="M150 30v128" stroke="#ffd23f" stroke-width="10" stroke-linecap="round"/><path d="M104 170h92l-14-18h-64z" fill="#c98a12"/><g class="fleau" transform="rotate(${tilt} 150 34)"><path d="M34 34h232" stroke="#ffd23f" stroke-width="9" stroke-linecap="round"/><g transform="rotate(${-tilt} 40 34)"><path d="M40 34 8 104M40 34l32 70" stroke="#fff3c4" stroke-width="3"/><path d="M0 104h80c0 20-18 30-40 30S0 124 0 104z" fill="#2f86ff"/></g><g transform="rotate(${-tilt} 260 34)"><path d="m260 34-32 70M260 34l32 70" stroke="#fff3c4" stroke-width="3"/><path d="M220 104h80c0 20-18 30-40 30s-40-10-40-30z" fill="#ff8a1f"/></g></g><circle cx="150" cy="32" r="13" fill="#fff3c4" stroke="#c98a12" stroke-width="5"/>`);

/** Pas de retour à la ligne juste avant « ? », « ! » ou « : ». En français seulement : la traduction a besoin du texte d'origine. */
function insecable(el) {
  if (lang !== 'fr') return el;
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) { const n = walk.currentNode, t = n.data.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); if (t !== n.data) n.data = t; }
  return el;
}

/** Dessins posés à gauche et à droite de la question. */
const ART = {
  quiz: [SPOT, SPOT], capital: [GLOBE, CASE], calc: [COMPASS, FORMULA], film: [TICKET, GLASSES], fake: [CUP, LENS],
  poll: [URN, CROWD_ART], who: [FINGER, FINGER], zoom: [LENS, ''],
};
/** 🎤 Décor de question : le contenu au centre, un dessin de chaque côté. */
export const pupitre = (kind, ...kids) => deco('plateau', { class: `p-${kind}` },
  (ART[kind] || []).map((a, i) => (a ? h(`i.art.${i ? 'r' : 'l'}`, { html: a }) : '')), insecable(h('div.pupitre', ...kids)));

/** 🕵️ Le journal ; verdict : null pendant la question, puis true (vrai) ou false (fake). */
export const gazette = (text, verdict = null) => pupitre('fake', h('b.manchette', 'La Gazette'), h('div.titre', text),
  verdict == null ? '' : h('b.tampon', { class: verdict ? 'vrai' : 'faux' }, verdict ? 'Vrai' : 'Fake'));

/** ⚖️ La balance : bien droite pendant la question ; good : 0 (gauche) ou 1 (droite) au résultat. */
export const balance = (text, good = null) => deco('plateau', { class: 'p-compare' }, h('div.pupitre', text), h('i.scale', { html: SCALE(good == null ? 0 : good ? 9 : -9) }));

/** 🎨 Le chevalet : toile sombre et décor sans couleur vive, pour ne donner aucune fausse piste. */
export const chevalet = (word, color, answer) => deco('plateau', { class: 'p-stroop' }, h('div.easel', h('i.leg'), h('i.leg.r'),
  h('div.toile', h('b.mot', { style: { color } }, word), answer ? h('span.rep', answer) : '')));

/** 🔍 La planche de l'intrus : les quatre coins portent la couleur et la flèche des touches du téléphone. */
export function planche(cells, cols, quads, found = -1) {
  return deco('plateau', { class: 'p-odd' }, quads.map((q) => h('i.quad', { style: { '--c': q.c } }, h('b', q.s))),
    h('div.grille', { style: { gridTemplateColumns: `repeat(${cols},1fr)` } }, cells.map((c, i) => h('span', { class: i === found ? 'eureka' : '' }, c))));
}

/** 🔀 La borne d'arcade autour de la flèche. */
export const borne = (arrow) => deco('fleches', { class: 'arcade' }, h('i.neon.l'), h('i.neon.r'), h('div.ecran', arrow));

/** 🗳️ Dépouillement : une colonne par réponse, haute selon ses voix, avec les photos des votants. */
export function depouillement(choices, voters, top) {
  const max = Math.max(1, ...voters.map((v) => v.length)), many = voters.some((v) => v.length > 5);
  return deco('plateau', { class: 'p-votes' }, h('div.cols', choices.map((c, i) => h('div.col', { class: top.includes(i) ? 'top' : '' },
    h('div.faces', voters[i].map((p) => avatar(p, many ? 30 : 40))),
    h('div.bar', { style: { background: c.c, color: c.f || '', '--v': voters[i].length / max } }, h('b', String(voters[i].length))),
    h('span', c.t)))));
}

/** 🫵 Les élus du vote, sous le projecteur. */
export const elus = (list) => deco('plateau', { class: 'p-elus' }, h('i.faisceau'), h('div.pupitre', list.map((p) => avatar(p, list.length > 4 ? 76 : 120))));

/** Résultat d'une image ou d'un son : l'objet en grand et son nom, dans le décor de l'épreuve. */
export const revelation = (kind, thing, name, sub) => deco('plateau', { class: ['p-rev', kind].join(' ') },
  kind === 'air' ? h('i.galette') : '', h('div.objet', { class: [...thing].length > 3 ? 'duo' : '' }, thing), h('div.nom', h('b', name), sub ? h('span', sub) : ''));

/** 📏 💰 📅 Réponse d'une estimation : l'objet et la réponse sur une étiquette, un mètre ou une page de calendrier. */
export const etiquette = (kind, emoji, text, note) => deco('plateau', { class: ['p-est', kind].join(' ') },
  h('div.objet', emoji), h('div.reponse', h('small', 'Réponse'), h('b', text)), note ? h('span.note', note) : '');
