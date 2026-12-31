/**
 * Tableaux d'essais de Code Secret : une fiche par joueur, à sa couleur, et une ligne numérotée par essai.
 * Une fiche ne change jamais de place et les essais restent dans l'ordre : on retrouve tout de suite les siens.
 * Sert au grand écran et aux téléphones du Mode Fête, et au duel (code-secret.js).
 */
import { h } from '../core/dom.js';
import '../styles/essais.css';

/** Une ligne : numéro, couleurs, puis ✅ et 🟡 toujours au même endroit. essai : { g: [couleurs CSS], ok, near }, ou null si pas encore joué. */
export const essaiRow = (n, essai, { len = 4, fresh = false } = {}) => h('div.essai', { class: `${essai ? '' : 'empty'} ${fresh ? 'new' : ''} ${essai?.ok === len ? 'won' : ''}` },
  h('small', String(n)), h('span.pions', Array.from({ length: len }, (_, i) => h('i', { style: essai ? { background: essai.g[i] } : {} }))),
  h('span.note', essai ? [h('b', `✅${essai.ok}`), h('b', `🟡${essai.near}`)] : ''));

/** Fiche d'un joueur. who : son en-tête ; rows : lignes affichées (les vides réservent la place) ; fresh : numéro de l'essai à faire ressortir. */
export const essaiCard = ({ who, color, essais, rows = essais.length, len = 4, fresh = 0, on = false }, ...more) => h('div.essais-fiche', { class: on ? 'on' : '', style: { '--pc': color, '--len': len } },
  h('div.qui', who), h('div.lignes', { translate: 'no' }, Array.from({ length: Math.max(rows, essais.length) }, (_, i) => essaiRow(i + 1, essais[i], { len, fresh: fresh === i + 1 }))), more);

/** Toutes les fiches côte à côte. */
export const essaiBoard = (cards) => h('div.essais', { class: cards.length > 8 ? 'foule' : cards.length > 4 ? 'groupe' : '', style: { '--n': cards.length > 8 ? Math.ceil(cards.length / 2) : cards.length } }, cards);
