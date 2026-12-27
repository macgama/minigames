/** Compte admin de ManiGames (Gaël) : le serveur seul décide qui l'est et refuse les autres comptes sur /api/admin/*. */
import { api, headers } from './worldboard.js';
import { account } from './compte.js';

/** Appelle /api/admin/<path> avec le jeton du compte connecté ; lance une erreur { message, status } en cas de refus. */
export async function adminCall(path, body) {
  const r = await fetch(api().replace(/minigames$/, 'admin/') + path, { method: body ? 'POST' : 'GET', headers: headers(), body: body && JSON.stringify(body), cache: 'no-store' });
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(v.error || 'Serveur injoignable.'), { status: r.status });
  return v;
}

const known = new Map(); // compte → réponse du serveur, gardée jusqu'au rechargement
/** Le compte connecté est-il l'admin ? */
export async function isAdmin() {
  const id = account()?.id; if (!id || !navigator.onLine) return false;
  if (!known.has(id)) known.set(id, adminCall('hub/me').then((v) => !!v.admin).catch(() => { known.delete(id); return false; }));
  return known.get(id);
}
