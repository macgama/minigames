/**
 * Clavier partagé : plusieurs joueurs sur un même ordinateur.
 *
 * On écoute toujours `e.code` (position physique de la touche), puis on affiche
 * la lettre gravée selon la disposition du clavier : AZERTY (France, Belgique),
 * QWERTZ (Suisse, Allemagne) ou QWERTY. Ainsi « ZQSD » sur un clavier français
 * et « WASD » sur un clavier suisse désignent les mêmes touches.
 */
import { h } from './dom.js';

const lang = (navigator.languages?.[0] || navigator.language || '').toLowerCase();
let layout = /^fr(-(fr|be|lu|mc))?$/.test(lang) ? 'azerty' : /^(de|fr-ch|it-ch|rm|gsw)/.test(lang) ? 'qwertz' : 'qwerty';
let map = null; // libellés exacts fournis par le navigateur (Chrome, Edge)
navigator.keyboard?.getLayoutMap?.().then((m) => {
  map = m; const w = m.get('KeyW'), z = m.get('KeyZ');
  layout = w === 'z' ? 'azerty' : z === 'y' ? 'qwertz' : 'qwerty';
  document.dispatchEvent(new CustomEvent('mg-layout'));
}).catch(() => {});

const NAMES = {
  Space: 'Espace', Enter: 'Entrée', NumpadEnter: 'Entrée', ShiftLeft: 'Maj', ShiftRight: 'Maj ⇧', Backspace: '⌫', Tab: 'Tab',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ControlLeft: 'Ctrl', ControlRight: 'Ctrl',
};
const AZ = { KeyQ: 'A', KeyA: 'Q', KeyW: 'Z', KeyZ: 'W', KeyM: ',', Semicolon: 'M' };
const QZ = { KeyY: 'Z', KeyZ: 'Y' };

/** Libellé lisible d'une touche (selon la disposition du clavier). */
export function keyName(code) {
  if (NAMES[code]) return NAMES[code];
  const fromMap = map?.get(code);
  if (fromMap && fromMap.trim()) return fromMap.toUpperCase();
  if (layout === 'azerty' && AZ[code]) return AZ[code];
  if (layout === 'qwertz' && QZ[code]) return QZ[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return 'Pavé ' + code.slice(6);
  return code;
}
export const keysName = (codes, sep = ' ') => codes.map(keyName).join(sep);

/** Une seule touche par joueur (jeux « à un bouton »). Espace / Entrée restent des alias de J1 / J2. */
export const ONE = [['KeyS', 'Space'], ['KeyL', 'Enter', 'NumpadEnter'], ['KeyV'], ['KeyP']];

/** Croix directionnelles : J1 ZQSD (WASD), J2 flèches. `act` = touche d'action. */
export const PADS = [
  { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD', act: 'Space', alt: ['ShiftLeft'] },
  { up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight', act: 'Enter', alt: ['ShiftRight', 'NumpadEnter'] },
];
/** « ZQSD » ou « WASD » selon le clavier ; « flèches » pour J2. */
export const padName = (i) => (i === 1 ? '← ↑ → ↓' : keysName([PADS[0].up, PADS[0].left, PADS[0].down, PADS[0].right], ''));

/** Moitiés de clavier (jeux d'équipe où tout le monde tape). */
const LEFT_ROWS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'IntlBackslash', 'ShiftLeft', 'Tab', 'CapsLock', 'Backquote'];
const RIGHT_ROWS = ['Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'Enter', 'NumpadEnter', 'ShiftRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'BracketLeft', 'BracketRight', 'Quote', 'Backslash', 'Minus', 'Equal'];
export const HALVES = [new Set(LEFT_ROWS), new Set(RIGHT_ROWS)];

/** Vrai sur un appareil avec souris / pavé tactile (ordinateur) : on y affiche les touches. */
export const hasKeyboard = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
/** Écran large (ordinateur, tablette à l'horizontale) : les joueurs sont côte à côte, pas face à face. */
export const sideBySide = () => hasKeyboard() || matchMedia('(min-aspect-ratio: 4/3) and (min-width: 900px)').matches;

/** Petite touche dessinée, ex. kbd('KeyS') → [S]. */
export const kbd = (code) => h('kbd.key', keyName(code));

/**
 * Bandeau d'aide « 🔵 J1 : S · 🔴 J2 : L », visible seulement avec un clavier.
 * parts : éléments ou textes.
 */
export function keyHint(...parts) {
  return h('div.key-hint', ...parts);
}

/** Touches enfoncées en ce moment (pour les déplacements continus). Se vide si la fenêtre perd le focus. */
export function heldKeys(ctx, { prevent = [] } = {}) {
  const down = new Set();
  const block = new Set(prevent);
  ctx.on(window, 'keydown', (e) => { if (block.has(e.code)) e.preventDefault(); down.add(e.code); });
  ctx.on(window, 'keyup', (e) => down.delete(e.code));
  ctx.on(window, 'blur', () => down.clear());
  return down;
}

/** Axe (-1..1) d'une croix directionnelle selon les touches enfoncées. */
export function padAxis(down, pad) {
  return { x: (down.has(pad.right) ? 1 : 0) - (down.has(pad.left) ? 1 : 0), y: (down.has(pad.down) ? 1 : 0) - (down.has(pad.up) ? 1 : 0) };
}

/** Touches à ne pas laisser faire défiler la page pendant une partie. */
export const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
