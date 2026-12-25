/**
 * Anti-répétition : chaque jeu à contenu (quiz, rébus, mimes…) retient sur
 * l'appareil ce qui a déjà été montré et propose d'abord du neuf. Quand tout
 * le stock a été vu, on reprend ce qui a été montré il y a le plus longtemps.
 *
 * Voisinage : deux questions différentes peuvent se ressembler (« la hauteur de la tour Eiffel »
 * et « les marches de la tour Eiffel »). On compare leurs mots rares pour éviter d'en tirer deux
 * proches dans la même manche, ou juste après une autre épreuve sur le même sujet.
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
/** Note un élément comme vu à l'instant : l'ordre de la liste va du plus ancien au plus récent. */
const touch = (seen, id) => { seen.delete(id); seen.add(id); };
/** Stock épuisé : oublie la moitié la plus ancienne. */
const forget = (seen) => [...seen].slice(0, Math.ceil(seen.size / 2)).forEach((id) => seen.delete(id));

const RARE = 2.5; // un mot compte s'il est dans moins de 8 % des questions du stock (logarithme de la rareté)
const LAST = 40; // questions récentes, tous jeux confondus, dont on évite les sujets
/** Mots d'une question, sans accents ni pluriels. Les champs 3 et suivants ne servent que pour le repère (champ 4). */
const wordsOf = (item) => {
  const parts = typeof item === 'string' ? [item] : Array.isArray(item) ? [0, 1, 2, 4].map((i) => item[i]) : Object.values(item);
  const txt = parts.filter((x) => typeof x === 'string').join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return [...new Set(txt.split(/[^a-z0-9]+/).filter((w) => w.length > 2).map((w) => w.replace(/[sx]$/, '')))];
};
/** Choisit n rangs parmi `list` (déjà mélangée) en écartant les questions voisines entre elles ou des dernières vues. */
function spread(pool, list, n) {
  const words = pool.map(wordsOf), count = new Map();
  words.forEach((l) => l.forEach((w) => count.set(w, (count.get(w) || 0) + 1)));
  const rare = (w) => { const v = Math.log(pool.length / count.get(w)); return v >= RARE ? v : 0; };
  const last = new Set((store.get('recent:mots') || []).flat()), now = new Set(), heads = new Set();
  const head = (i) => (Array.isArray(pool[i]) ? pool[i][0] : null); // même intitulé, ou même emoji (« quelle est la superficie… »)
  const left = [...list], out = [];
  while (out.length < n && left.length) {
    let best = 0, low = Infinity;
    for (let j = 0; j < left.length && low > 0; j++) {
      const i = left[j];
      let cost = heads.has(head(i)) ? 3 : 0;
      for (const w of words[i]) cost += now.has(w) ? 2 * rare(w) : last.has(w) ? rare(w) : 0;
      if (cost < low) { low = cost; best = j; }
    }
    const [i] = left.splice(best, 1);
    out.push(i); words[i].forEach((w) => now.add(w)); if (head(i)) heads.add(head(i));
  }
  return { picks: out, words: out.map((i) => words[i].filter(rare)) };
}

const usable = (ctx, R) => !!(ctx && ctx.fresh && (!R || R === ctx.rng));

/** Donne suivante d'un jeu (grand écran du Mode Fête) : même `base`, `n` avance à chaque partie. `skip` : ce que le grand écran vient de montrer. */
export function nextDeal(id) {
  const d = store.get('deal:' + id) || { base: (Math.random() * 2 ** 31) | 0, n: 0 };
  store.set('deal:' + id, { base: d.base, n: d.n + 1 });
  return { ...d, skip: store.get('recent:ids') || [] };
}
/**
 * Stock mélangé pour la donne, à partir de la carte `start` (en boucle). Parmi les `n` premières, celles que le grand écran
 * vient de montrer sont échangées avec la fin du paquet : les parties suivantes gardent leur tranche.
 */
function dealt(deal, key, pool, start, n) {
  const order = makeRng(`${deal.base}:${key}`).shuffle(pool), s = start % pool.length;
  const deck = [...order.slice(s), ...order.slice(0, s)], skip = new Set(deal.skip), shown = (i) => skip.has(idOf(deck[i]));
  for (let i = 0, j = deck.length - 1; skip.size && i < n; i++) {
    if (!shown(i)) continue;
    while (j >= n && shown(j)) j--;
    if (j < n) break;
    [deck[i], deck[j]] = [deck[j], deck[i]]; j--;
  }
  return deck;
}
const DEAL_DECK = 64; // cartes réservées par partie quand le jeu pioche au fil de l'eau

/**
 * Tire `n` éléments de `pool`, en privilégiant ceux jamais vus.
 * `ctx` : contexte du jeu (ou null pour forcer l'anti-répétition, ex. grand écran du Mode Fête).
 */
export function pickFresh(ctx, R, key, pool, n) {
  if (ctx !== null && !usable(ctx, R)) {
    const out = R.shuffle(ctx?.deal ? dealt(ctx.deal, key, pool, ctx.deal.n * n, n).slice(0, n) : pool).slice(0, n);
    const seen = load(key, pool.map(idOf));
    out.forEach((it) => touch(seen, idOf(it)));
    save(key, seen);
    return out;
  }
  const ids = pool.map(idOf), seen = load(key, ids), fresh = [], old = [];
  if (pool.length - seen.size < n) forget(seen);
  pool.forEach((it, i) => (seen.has(ids[i]) ? old : fresh).push(i));
  const { picks, words } = spread(pool, R.shuffle(fresh), n);
  if (picks.length < n) picks.push(...R.shuffle(old).slice(0, n - picks.length)); // stock plus petit que la demande
  store.set('recent:mots', [...(store.get('recent:mots') || []), ...words].slice(-LAST));
  if (ctx === null) store.set('recent:ids', [...(store.get('recent:ids') || []), ...picks.map((i) => ids[i])].slice(-60));
  for (const i of picks) touch(seen, ids[i]);
  save(key, seen);
  return R.shuffle(picks).map((i) => pool[i]);
}

/**
 * Paquet de cartes pour les jeux qui piochent au fil de l'eau (mimes, Qui suis-je…) :
 * les cartes jamais vues d'abord, puis les autres. `mark(carte)` la note comme vue.
 */
export function freshDeck(ctx, R, key, pool) {
  if (ctx?.deal) return { deck: dealt(ctx.deal, key, pool, ctx.deal.n * DEAL_DECK, DEAL_DECK), unseen: Math.min(DEAL_DECK, pool.length), mark() {} };
  if (ctx !== null && !usable(ctx, R)) return { deck: R.shuffle(pool), unseen: pool.length, mark() {} };
  const ids = pool.map(idOf);
  const seen = load(key, ids);
  if (seen.size >= pool.length) forget(seen);
  const fresh = [], old = [];
  pool.forEach((it, i) => (seen.has(ids[i]) ? old : fresh).push(it));
  const deck = [...R.shuffle(fresh), ...R.shuffle(old)];
  return {
    deck, unseen: fresh.length,
    mark(item) {
      touch(seen, idOf(item));
      if (seen.size >= pool.length) forget(seen);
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
