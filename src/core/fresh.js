/**
 * Anti-répétition : chaque jeu à contenu (quiz, rébus, mimes…) retient sur
 * l'appareil ce qui a déjà été montré et propose d'abord du neuf. Quand tout
 * le stock a été vu, un nouveau cycle commence (sans reprendre tout de suite
 * ce qui vient d'être joué).
 *
 * Les parties « rejouables à l'identique » (défi du jour, défi d'un ami, en ligne)
 * gardent le tirage fixé par la graine : `ctx.fresh` vaut false, on tire simplement
 * au hasard, mais on note quand même ce qui a été montré pour les parties libres.
 *
 * Mode Fête, jeu solo sur les téléphones : tout le monde doit avoir les mêmes questions.
 * Le grand écran envoie une « donne » { base, n } (voir nextDeal) : le stock est mélangé
 * une fois avec `base`, et la n-ième partie prend la tranche suivante, sans redite.
 */
import { store } from './store.js';
import { hashStr, makeRng } from './rng.js';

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

/** Donne suivante d'un jeu (grand écran du Mode Fête) : même `base`, `n` avance à chaque partie. */
export function nextDeal(id) {
  const d = store.get('deal:' + id) || { base: (Math.random() * 2 ** 31) | 0, n: 0 };
  store.set('deal:' + id, { base: d.base, n: d.n + 1 });
  return d;
}
/** Stock mélangé pour la donne, à partir de la carte `start` (en boucle). */
function dealt(deal, key, pool, start) {
  const order = makeRng(`${deal.base}:${key}`).shuffle(pool), s = start % pool.length;
  return [...order.slice(s), ...order.slice(0, s)];
}
const DEAL_DECK = 64; // cartes réservées par partie quand le jeu pioche au fil de l'eau

/**
 * Tire `n` éléments de `pool`, en privilégiant ceux jamais vus.
 * `ctx` : contexte du jeu (ou null pour forcer l'anti-répétition, ex. grand écran du Mode Fête).
 */
export function pickFresh(ctx, R, key, pool, n) {
  if (ctx !== null && !usable(ctx, R)) {
    const out = R.shuffle(ctx?.deal ? dealt(ctx.deal, key, pool, ctx.deal.n * n).slice(0, n) : pool).slice(0, n);
    const seen = load(key, pool.map(idOf));
    out.forEach((it) => seen.add(idOf(it)));
    save(key, seen);
    return out;
  }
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
  if (ctx?.deal) return { deck: dealt(ctx.deal, key, pool, ctx.deal.n * DEAL_DECK), unseen: Math.min(DEAL_DECK, pool.length), mark() {} };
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

/**
 * Rotation des épreuves d'une soirée à l'autre : on retient l'ordre dans lequel elles sont passées (la plus récente à la fin).
 * `rotated` mélange d'abord la moitié passée il y a le plus longtemps (ou jamais), puis le reste : les dernières jouées ne sortent
 * qu'en dernier recours. `need` : nombre d'épreuves demandées, pour garder du choix dans une petite sélection.
 */
export function rotated(R, key, ids, need = 1) {
  const last = new Map((store.get(KEY(key)) || []).map((id, i) => [id, i]));
  const order = R.shuffle([...new Set(ids)]).sort((a, b) => (last.get(a) ?? -1) - (last.get(b) ?? -1));
  const cut = Math.max(need + 2, Math.ceil(order.length / 2));
  const early = new Set(order.slice(0, cut));
  // les doublons de `ids` (épreuves favorisées) gardent leurs chances
  return [...R.shuffle(ids.filter((id) => early.has(id))), ...R.shuffle(ids.filter((id) => !early.has(id)))];
}
/** Note une épreuve jouée, ou seulement proposée au vote : dans ce cas elle recule à mi-chemin et reviendra plus tôt. */
export function rotate(key, id, played = true) {
  const list = (store.get(KEY(key)) || []).filter((x) => x !== id);
  list.splice(played ? list.length : list.length >> 1, 0, id);
  store.set(KEY(key), list);
}
