/** « Qui se cache là ? » : une photo ou un personnage, déformé puis de plus en plus net. */
const S = 240, G = 5; // taille du dessin, cases du puzzle par côté

/** Dessine le joueur (photo ou emoji) sur un fond neutre : la couleur du joueur trahirait la réponse. */
async function portrait(p) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = S;
  g.fillStyle = '#3b3f63'; g.fillRect(0, 0, S, S);
  if (p.photo) {
    const img = new Image(); img.src = p.photo;
    try { await img.decode(); const m = Math.min(img.width, img.height); g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S); return c; } catch { /* photo illisible : on montre le personnage */ }
  }
  g.font = `${S * 0.72}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.emoji, S / 2, S * 0.54);
  return c;
}

/** Chaque effet dessine la source avec une force s, de 1 (méconnaissable) à 0 (net). */
const EFFECTS = {
  pixels(g, src, tmp) {
    const t = tmp.getContext('2d');
    return (s) => { const k = Math.round(5 + 45 * (1 - s) ** 2); t.clearRect(0, 0, S, S); t.drawImage(src, 0, 0, k, k); g.imageSmoothingEnabled = false; g.drawImage(tmp, 0, 0, k, k, 0, 0, S, S); };
  },
  puzzle(g, src) {
    const swaps = Array.from({ length: G * G }, (_, i) => [i, Math.floor(Math.random() * G * G)]), c = S / G;
    return (s) => {
      const at = Array.from({ length: G * G }, (_, i) => i); swaps.slice(0, Math.round(s * swaps.length)).forEach(([a, b]) => { [at[a], at[b]] = [at[b], at[a]]; });
      at.forEach((from, to) => g.drawImage(src, (from % G) * c, Math.floor(from / G) * c, c, c, (to % G) * c, Math.floor(to / G) * c, c, c));
    };
  },
  vagues(g, src, tmp) {
    const t = tmp.getContext('2d');
    return (s, time) => {
      const a = s * S * 0.42, w = time / 500;
      for (let y = 0; y < S; y += 2) { const d = Math.sin(y / 17 + w) * a; for (const o of [-S, 0, S]) t.drawImage(src, 0, y, S, 2, d + o, y, S, 2); }
      for (let x = 0; x < S; x += 2) { const d = Math.sin(x / 23 - w) * a; for (const o of [-S, 0, S]) g.drawImage(tmp, x, 0, 2, S, x, d + o, 2, S); }
    };
  },
  tourbillon(g, src) {
    const from = new Uint32Array(src.getContext('2d').getImageData(0, 0, S, S).data.buffer), out = g.createImageData(S, S), to = new Uint32Array(out.data.buffer), m = S / 2;
    return (s) => {
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const dx = x - m, dy = y - m, r = Math.hypot(dx, dy) / m, a = r < 1 ? s * 11 * (1 - r) ** 1.3 : 0, ca = Math.cos(a), sa = Math.sin(a);
        to[y * S + x] = from[Math.max(0, Math.min(S - 1, Math.round(m + dx * sa + dy * ca))) * S + Math.max(0, Math.min(S - 1, Math.round(m + dx * ca - dy * sa)))];
      }
      g.putImageData(out, 0, 0);
    };
  },
};
export const EFFETS = Object.keys(EFFECTS);

/** Renvoie { el, draw(force, temps) }. */
export async function deforme(p, kind) {
  const src = await portrait(p), el = document.createElement('canvas'), tmp = document.createElement('canvas'); el.width = el.height = tmp.width = tmp.height = S; el.className = 'fete-mystere';
  const paint = EFFECTS[kind](el.getContext('2d'), src, tmp);
  // les couleurs reviennent à la fin : un renard orange se reconnaîtrait tout de suite
  return { el, draw: (s, time) => { paint(s, time); el.style.filter = `grayscale(${Math.min(1, s / 0.4)})`; } };
}
