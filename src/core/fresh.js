/**
 * Anti-répétition : chaque jeu à contenu (quiz, rébus, mimes…) retient sur
 * l'appareil ce qui a déjà été montré et propose d'abord du neuf. Quand tout
 * le stock a été vu, un nouveau cycle commence (sans reprendre tout de suite
 * ce qui vient d'être joué).
 *
 * Les parties « rejouables à l'identique » (défi du jour, défi d'un ami,
 * manette du Mode Fête) gardent le tirage fixé par la graine : on ne passe
 * alors pas par ici, ou `ctx.fresh` vaut false et on tire simplement au hasard.
 */
import { store } from './store.js';
import { hashStr } from './rng.js';

const KEY = (k) => 'seen:' + k;
/** Identifiant court et stable d'un élément (texte ou tableau). */
export const idOf = (item) => hashStr(typeof item === 'string' ? item : JSON.stringify(Array.isArray(item) ? item.slice(0, 2) : item)).toString(36);

function load(key, ids) {
  const all = new Set(ids);
  const seen = (store.get(KEY(key)) || []).filter((x) => all.has(x));
  return new Set(seen);
}
function save(key, set) { store.set(KEY(key), [...set]); }

const usable = (ctx, R) => !!(ctx && ctx.fresh && (!R || R === ctx.rng));

/**
 * Tire `n` éléments de `pool`, en privilégiant ceux jamais vus.
 * `ctx` : contexte du jeu (ou null pour forcer l'anti-répétition, ex. grand écran du Mode Fête).
 */
export function pickFresh(ctx, R, key, pool, n) {
  if (ctx !== null && !usable(ctx, R)) return R.shuffle(pool).slice(0, n);
  const ids = pool.map(idOf);
  const seen = load(key, ids);
  const fresh = [], old = [];
  pool.forEach((it, i) => (seen.has(ids[i]) ? old : fresh).push(i));
  let picks = R.shuffle(fresh).slice(0, n);
  if (picks.length < n) {
    // Stock épuisé : nouveau cycle. On complète avec du « déjà vu », puis on
    // repart de zéro en ne gardant comme vu que ce qui vient d'être tiré.
    picks = picks.concat(R.shuffle(old).slice(0, n - picks.length));
    seen.clear();
  }
  for (const i of picks) seen.add(ids[i]);
  save(key, seen);
  return R.shuffle(picks).map((i) => pool[i]);
}

/**
 * Paquet de cartes pour les jeux qui piochent au fil de l'eau (mimes, Qui suis-je…) :
 * les cartes jamais vues d'abord, puis les autres. `mark(carte)` la note comme vue.
 */
export function freshDeck(ctx, R, key, pool) {
  if (ctx !== null && !usable(ctx, R)) return { deck: R.shuffle(pool), unseen: pool.length, mark() {} };
  const ids = pool.map(idOf);
  const seen = load(key, ids);
  if (seen.size >= pool.length) seen.clear();
  const fresh = [], old = [];
  pool.forEach((it, i) => (seen.has(ids[i]) ? old : fresh).push(it));
  const deck = [...R.shuffle(fresh), ...R.shuffle(old)];
  return {
    deck, unseen: fresh.length,
    mark(item) {
      seen.add(idOf(item));
      if (seen.size >= pool.length) seen.clear();
      save(key, seen);
    },
  };
}
