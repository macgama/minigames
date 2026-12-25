/**
 * Mode Fête : emojis envoyés depuis les téléphones pour rigoler, à tout moment de la partie.
 * Message manette → écran : emo {id, e}. Ils montent sur les bords du grand écran, sans cacher l'épreuve et sans bruit
 * (le son gênerait les épreuves d'écoute et de rythme).
 */
import { h } from '../core/dom.js';
import { vibrate } from '../core/sfx.js';
import { avatar } from './fete-ui.js';

/** Toujours sous le pouce sur la manette ; les autres sont derrière le bouton « + ». */
const QUICK = ['😂', '😱', '😜', '👏', '🔥', '💩'];
const MORE = ['😍', '😎', '😡', '😭', '🤯', '😴', '🙈', '🤡', '👻', '👍', '👎', '💪', '🙏', '❤️', '🎉', '👀', '🐌', '🍀'];
const ALL = new Set([...QUICK, ...MORE]);
const GAP = 350; // ms entre deux envois d'un même téléphone
const MAX_SHOWN = 24;

/** Grand écran : renvoie show(joueur, emoji). */
export function reactionLayer(stage) {
  const box = h('div.fete-emos', { 'aria-hidden': 'true' });
  stage.append(box);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sent = new Map(); // id -> derniers envois : un joueur ne peut pas remplir l'écran à lui seul
  let side = 0;
  return (p, e) => {
    if (!ALL.has(e)) return;
    const now = Date.now(), recent = (sent.get(p.id) || []).filter((t) => now - t < 3000);
    if (recent.length >= 6 || box.childElementCount >= MAX_SHOWN) return;
    sent.set(p.id, [...recent, now]);
    side = 1 - side;
    const el = h('div.fete-emo', { translate: 'no', style: { '--pc': p.color, [side ? 'right' : 'left']: `${1 + Math.random() * 7}%` } }, h('span.e', e), h('span.by', avatar(p, 30), h('b', p.name)));
    box.append(el);
    const up = box.clientHeight * (0.55 + Math.random() * 0.25), sway = 14 + Math.random() * 16;
    const at = (k, x, s, opacity, offset) => ({ transform: calm ? `translateY(${-up / 2}px)` : `translate(${x}px, ${-up * k}px) scale(${s})`, opacity, offset });
    const a = el.animate([at(0, 0, 0.3, 0, 0), at(0.12, sway, 1.25, 1, 0.1), at(0.4, -sway, 1, 1, 0.4), at(0.75, sway, 1, 1, 0.75), at(1, 0, 0.9, 0, 1)], { duration: 3400, easing: 'linear' });
    a.onfinish = () => el.remove();
  };
}

/**
 * Manette : barre d'emojis en bas de l'écran. Pendant un jeu solo, un seul bouton dans l'en-tête du jeu.
 * show(on) : visible ou non ; inGame(header | null) : passe dans l'en-tête d'un jeu, ou revient en bas.
 */
export function reactionBar(root, send) {
  let last = 0, on = false, header = null;
  const fire = (e, b) => {
    const now = Date.now(); if (now - last < GAP) return; last = now;
    send(e); vibrate(10);
    b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.5) translateY(-8px)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
  };
  const btn = (e, after) => { const b = h('button', { onclick: () => { fire(e, b); after?.(); } }, e); return b; };
  const toggle = (open = panel.hidden) => { panel.hidden = !open; };
  const panel = h('div.fete-emo-panel', { onclick: (e) => { if (e.target === panel) toggle(false); } },
    h('div.panel', { role: 'group', 'aria-label': 'Emojis' }, [...QUICK, ...MORE].map((e) => btn(e, () => toggle(false)))));
  panel.hidden = true;
  const bar = h('div.fete-emo-bar', { role: 'group', 'aria-label': 'Emojis' }, QUICK.map((e) => btn(e)), h('button.more', { 'aria-label': 'Plus d’emojis', onclick: () => toggle() }, '＋'));
  const mini = h('button.btn.btn-icon.btn-ghost.fete-emo-mini', { 'aria-label': 'Envoyer un emoji', onclick: () => toggle() }, '😂');
  const paint = () => {
    bar.hidden = !on || !!header; root.classList.toggle('has-emos', !bar.hidden);
    if (!on) toggle(false);
    if (on && header) header.lastElementChild.before(mini); else mini.remove();
  };
  root.append(bar, panel); paint();
  return { show(v) { on = v; paint(); }, inGame(el) { if (el !== header) toggle(false); header = el; paint(); }, close() { root.classList.remove('has-emos'); } };
}
