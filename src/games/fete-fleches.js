/** Flèches folles : la même suite de flèches pour tout le monde, calculée à partir de la graine envoyée par le grand écran. */
import { makeRng } from '../core/rng.js';

export const DIRS = ['up', 'right', 'down', 'left'];
export const FLECHES = 24;

/** Dessin d'une flèche : jaune, on suit ; rouge, on fait l'inverse. */
export const ARROW = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 L92 52 H67 V94 H33 V52 H8Z" fill="currentColor" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>';

/** Renvoie [{ at, up, dir, red, want }] : instant et durée en ms, sens dessiné (0 à 3), inversée ou non, sens attendu. */
export function arrows(seed, slow = false) {
  const R = makeRng(seed), out = [], k = slow ? 1.7 : 1; let t = 600;
  for (let i = 0; i < FLECHES; i++) {
    const dir = R.pick([0, 1, 2, 3]), red = i > 2 && R.next() < 0.42, up = (2000 - (1200 * i) / (FLECHES - 1)) * k;
    out.push({ at: t, up, dir, red, want: red ? (dir + 2) % 4 : dir }); t += up + 260;
  }
  return out;
}
/** Durée totale de la suite, en ms. */
export const arrowsMs = (seq) => { const z = seq[seq.length - 1]; return z.at + z.up + 200; };
