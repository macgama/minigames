/** Tape-taupe : la même suite de taupes pour tout le monde, calculée à partir de la graine envoyée par le grand écran. */
import { makeRng } from '../core/rng.js';

export const TAUPE_MS = 25000;
export const TAUPE = { mole: ['🐹', 1], gold: ['👑', 3], bomb: ['💣', -2] };

/** Renvoie [{ at, hole, kind, up }] : instant, trou (0 à 8), sorte, durée hors du trou en ms. */
export function moles(seed, slow = false) {
  const R = makeRng(seed), out = [], last = [], k = slow ? 1.6 : 1;
  for (let t = 500; t < TAUPE_MS - 900;) {
    const hole = R.pick([0, 1, 2, 3, 4, 5, 6, 7, 8].filter((x) => !last.includes(x)));
    last.push(hole); if (last.length > 4) last.shift();
    const x = R.next(), done = t / TAUPE_MS;
    out.push({ at: t, hole, kind: x < 0.24 ? 'bomb' : x < 0.31 ? 'gold' : 'mole', up: (1150 - 450 * done) * k });
    t += (640 - 290 * done) * k;
  }
  return out;
}
