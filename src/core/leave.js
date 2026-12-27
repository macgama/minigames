/**
 * « Êtes-vous sûr de vouloir quitter ? » : pendant une partie, et avant de sortir de Minigames depuis l'accueil.
 *
 * Bouton ou geste « retour » : une étape d'historique en plus (guard) est posée sur la page à protéger. Revenir en arrière retombe
 * sur la même page, donc rien ne se ferme, et on demande. Les navigateurs ignorent une étape posée avant que la personne ait touché
 * la page : elle est donc posée au premier toucher.
 * history.state : { mg: rang de la page depuis l'arrivée sur Minigames, guard }.
 */
import { h } from './dom.js';
import { framed } from './frame.js';
import { freeze, thaw } from './freeze.js';
import { sfx } from './sfx.js';

const STUDIO = 'https://manigames.online/';
let cur = { mg: 0, guard: false, hash: '' };
let game = null, home = false, box = null, exiting = false;

const read = () => {
  const s = history.state;
  return { mg: s?.mg ?? 0, guard: !!s?.guard, hash: location.hash };
};
/** Ajoute une étape d'historique sur la page actuelle. */
export function pushStep(extra) {
  history.pushState({ ...extra, mg: cur.mg + 1 }, '');
  cur = read();
}
const guarded = () => !framed && (game || home);
function arm() {
  if (guarded() && !cur.guard && !exiting && navigator.userActivation?.isActive !== false) pushStep({ guard: true });
}

/** Partie en cours : { text, net() } (net : d'autres appareils jouent, pas de pause possible), ou null quand elle est finie. */
export function setGame(g) { game = g; closeAsk(); if (g) arm(); }
export function setHome(on) { home = on; }

export function closeAsk() { box?.close(); }

/** Fenêtre de confirmation. `yes` n'est appelé que si la personne confirme. */
export function askLeave({ title = 'Êtes-vous sûr de vouloir quitter ?', text, stay = 'Continuer à jouer', leave = 'Quitter', pause = false }, yes) {
  if (box) return;
  const before = document.activeElement;
  // les touches et les touchers ne doivent pas atteindre le jeu ; relâcher une touche, si
  const keys = (e) => { e.stopImmediatePropagation(); if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === stayBtn ? leaveBtn : stayBtn).focus(); } };
  const close = () => { if (!box) return; box = null; removeEventListener('keydown', keys, true); el.remove(); if (pause) { thaw(); sfx.hold(false); } before?.focus?.({ preventScroll: true }); };
  const stayBtn = h('button.btn.btn-primary.btn-lg.btn-block', { onclick: close }, stay);
  const leaveBtn = h('button.btn.btn-block', { onclick: () => { close(); yes(); } }, leave);
  const el = h('div.leave-ask', { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': title }, h('div.card', h('h2', title), text && h('p.muted', text), stayBtn, leaveBtn));
  for (const t of ['pointerdown', 'mousedown', 'touchstart', 'pointermove', 'touchmove', 'click', 'wheel']) el.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  if (pause) { freeze(); sfx.hold(true); }
  box = { close };
  addEventListener('keydown', keys, true);
  document.body.append(el); stayBtn.focus({ preventScroll: true });
}

const askGame = (yes) => askLeave({ text: game.text || 'La partie en cours sera perdue.', pause: !game.net?.() }, () => { game = null; yes(); });
const askApp = (yes) => askLeave({ title: 'Êtes-vous sûr de vouloir quitter Minigames ?', stay: 'Rester' }, yes);
/** Demande avant `yes` si une partie est en cours, sinon l'exécute tout de suite. */
export const leaveGame = (yes) => (game ? askGame(yes) : yes());

/** Retour à la page d'avant Minigames, ou à manigames.online s'il n'y en a pas. */
function exit() {
  exiting = true; home = false;
  history.go(-(cur.mg + 1));
  setTimeout(() => { if (exiting) location.href = STUDIO; }, 700);
}

function popped() {
  const prev = cur;
  if (exiting) { cur = read(); return; }
  if (history.state?.mg == null) history.replaceState({ ...history.state, mg: prev.mg + 1 }, ''); // lien suivi : nouvelle page
  cur = read();
  if (!(prev.guard && !cur.guard && cur.mg === prev.mg - 1 && cur.hash === prev.hash)) return;
  if (!guarded()) { history.back(); return; } // partie finie : l'étape en plus ne doit pas demander un deuxième « retour »
  pushStep({ guard: true });
  if (game) askGame(() => { if (cur.mg >= 2) history.go(-2); else location.hash = '#/'; });
  else askApp(exit);
}

/** Liens touchés pendant une partie, et liens qui sortent de Minigames. */
function clicked(e) {
  const a = e.target.closest?.('a[href]');
  if (!a || a.target === '_blank' || a.hasAttribute('download') || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const out = a.origin !== location.origin;
  if (!game && !out) return;
  e.preventDefault();
  const go = () => { location.href = a.href; };
  if (game) askGame(go); else askApp(go);
}

export function setupLeave() {
  if (history.state?.mg == null) history.replaceState({ ...history.state, mg: 0 }, '');
  cur = read();
  addEventListener('popstate', popped);
  addEventListener('pageshow', () => { exiting = false; });
  document.addEventListener('click', clicked);
  for (const t of ['click', 'pointerup', 'keydown']) addEventListener(t, arm, true);
}
