/**
 * Mode Fête : décors dessinés des jeux de plateau en équipes (fete-plateau.js). Le lieu est dans la feuille de style, les pièces sont ici.
 */
import { h } from '../core/dom.js';
import { deco } from './fete-decors.js';
import '../styles/fete-direct.css';
import '../styles/fete-decors-jeux.css';

const K = '#14172e';
/** Pose le plateau dans son lieu : plage, ardoise, jardin, savane, cahier ou atelier. */
export const tableOf = (place, board) => deco('lieu', { class: place }, h('i.fond'), h('i.objet.l'), h('i.objet.r'), board);

/** ❌ ⭕ tracés à la craie : croix rouge, rond bleu. La forme dit la même chose que la couleur. */
export const token = (side) => h('span.craie', { html: side
  ? '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M34 9C16 6 7 22 10 36c3 13 20 19 32 11 13-9 12-33-10-39" fill="none" stroke="#8fd0ff" stroke-width="8" stroke-linecap="round"/></svg>'
  : '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M12 11c12 13 24 26 37 38M48 10C36 22 24 36 11 50" fill="none" stroke="#ff8fa3" stroke-width="8" stroke-linecap="round"/></svg>' });

const MATCH = (tip) => `<svg viewBox="0 0 24 170" aria-hidden="true"><path d="M7 30h10l1 136H6z" fill="#e9c58a" stroke="${K}" stroke-width="2.5"/><path d="M12 34v128" stroke="#c98a45" stroke-width="2"/>${tip}</svg>`;
const RED = MATCH(`<ellipse cx="12" cy="21" rx="9" ry="15" fill="#e8112d" stroke="${K}" stroke-width="2.5"/><ellipse cx="9" cy="15" rx="2.5" ry="5" fill="#fff" opacity=".6"/>`);
const LIT = MATCH(`<path d="M12 0c2 8 10 14 10 24 0 8-4 12-10 12S2 32 2 24C2 14 10 8 12 0z" fill="#ff8a1f"/><path d="M12 14c1 5 5 8 5 13s-2 7-5 7-5-2-5-7 4-8 5-13z" fill="#fff3a8"/>`);
/** 🔥 n allumettes sur la table, et celles que l'équipe vient de prendre, qui brûlent. */
export const matches = (n, took) => h('div.fp-count', Array.from({ length: n + took }, (_, i) => h('span.match', { class: i >= n ? 'gone' : '', style: { '--r': `${((i * 37) % 7) - 3}deg` }, html: i >= n ? LIT : RED })));
