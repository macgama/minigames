/** Stockage local tolérant (navigation privée, quotas…). */
const P = 'mg:';
const watchers = new Set();
/** Prévient le compte ManiGames qu'une donnée a changé (pour la sauvegarde en ligne). */
export const onStoreChange = (f) => { watchers.add(f); return () => watchers.delete(f); };
const changed = (key) => watchers.forEach((f) => { try { f(key); } catch { /* ignore */ } });
export const STORE_PREFIX = P;
export const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(P + key); return v == null ? fallback : JSON.parse(v); } catch { return fallback; }
  },
  set(key, value) { try { localStorage.setItem(P + key, JSON.stringify(value)); } catch { /* ignore */ } changed(key); },
  del(key) { try { localStorage.removeItem(P + key); } catch { /* ignore */ } changed(key); },
};

/** Meilleurs scores : { score, display, at } par jeu. */
export function getBest(id) { return store.get('best:' + id); }
/** replay : partie d'un défi (déjà vue par quelqu'un), le record reste personnel et ne part pas au classement mondial. */
export function submitScore(id, score, display, lowerIsBetter = false, replay = false) {
  const prev = getBest(id);
  const better = !prev || (lowerIsBetter ? score < prev.score : score > prev.score);
  if (better) store.set('best:' + id, { score, display, at: Date.now(), ...(lowerIsBetter ? { low: true } : {}), ...(replay ? { replay: true } : {}) });
  const plays = store.get('plays:' + id, 0) + 1;
  store.set('plays:' + id, plays);
  return { isRecord: better && !!prev, isFirst: !prev, prev, plays };
}
export const totalPlays = (ids) => ids.reduce((n, id) => n + store.get('plays:' + id, 0), 0);
