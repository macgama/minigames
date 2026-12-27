/**
 * Met une partie en pause sans que les jeux aient à le prévoir : l'horloge, les minuteurs, les images et les animations s'arrêtent,
 * puis reprennent où ils en étaient. À importer avant les jeux (main.js), et jamais pendant une partie à plusieurs appareils.
 * Date.now() n'est pas touché : il sert aux dates et aux serveurs, pas au jeu.
 */
const raw = { set: window.setTimeout.bind(window), clear: window.clearTimeout.bind(window), every: window.setInterval.bind(window),
  frame: window.requestAnimationFrame.bind(window), unframe: window.cancelAnimationFrame.bind(window), now: performance.now.bind(performance) };
let frozen = false, at = 0, off = 0, n = 1e9, anims = []; // n : loin des numéros donnés par le navigateur
const timers = new Map(), frames = new Map();

const arm = (id, t) => { t.due = raw.now() + t.left; t.raw = raw.set(() => { timers.delete(id); t.fn(...t.args); }, t.left); };
const ask = (id, f) => { f.raw = raw.frame((ts) => { if (frozen) { f.raw = 0; return; } frames.delete(id); f.fn(ts - off); }); };

performance.now = () => (frozen ? at : raw.now()) - off;
window.setTimeout = (fn, ms, ...args) => {
  if (typeof fn !== 'function') return raw.set(fn, ms);
  const id = ++n, t = { fn, args, left: Math.max(0, Number(ms) || 0), raw: 0, due: 0 };
  timers.set(id, t); if (!frozen) arm(id, t);
  return id;
};
window.clearTimeout = (id) => { const t = timers.get(id); if (t) { raw.clear(t.raw); timers.delete(id); } else raw.clear(id); };
window.setInterval = (fn, ms, ...args) => raw.every(typeof fn === 'function' ? () => { if (!frozen) fn(...args); } : fn, ms);
window.clearInterval = window.clearTimeout;
window.requestAnimationFrame = (fn) => { const id = ++n, f = { fn, raw: 0 }; frames.set(id, f); if (!frozen) ask(id, f); return id; };
window.cancelAnimationFrame = (id) => { const f = frames.get(id); if (f) { raw.unframe(f.raw); frames.delete(id); } else raw.unframe(id); };

export function freeze() {
  if (frozen) return;
  frozen = true; at = raw.now();
  for (const t of timers.values()) { raw.clear(t.raw); t.left = Math.max(0, t.due - at); }
  anims = (document.getAnimations?.() || []).filter((a) => a.playState === 'running'); anims.forEach((a) => a.pause());
}
export function thaw() {
  if (!frozen) return;
  off += raw.now() - at; frozen = false;
  for (const [id, t] of timers) arm(id, t);
  for (const [id, f] of frames) if (!f.raw) ask(id, f);
  anims.forEach((a) => { if (a.playState === 'paused') a.play(); }); anims = [];
}
