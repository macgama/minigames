/**
 * Le jeu complet Minigames (CHF 9.99, achat unique, à vie), vendu par le serveur des comptes ManiGames (Stripe Checkout).
 * Modèle décidé par Gaël (27.12.2026) :
 * - tous les jeux solo sont gratuits ; sans le jeu, un seul score par classement de records (le joueur choisit lequel) ;
 * - Mode Fête : rejoindre une partie est toujours gratuit ; sans le jeu, on crée une partie courte (10 jeux au hasard)
 *   une fois par 24 h (le serveur compte : POST /minigames/shop/party) ;
 * - le jeu complet : parties illimitées et tous les jeux au choix, meilleur score toujours gardé, jeu hors ligne, archives.
 * Le Pass Soirée (2.99, 24 h) n'est plus vendu ; un Pass déjà payé reste valable jusqu'à sa fin.
 *
 * Les droits sont rattachés au compte ManiGames et lus sur le serveur (GET /minigames/shop/status) ; une copie reste
 * sur l'appareil pour le jeu hors ligne. Tant que la boutique est fermée (pas de clé Stripe, ou clé de test et
 * visiteur qui n'est pas testeur), rien n'est limité : tout est offert à tous.
 */
import { store } from './store.js';
import { enableOffline, disableOffline } from '../pwa.js';

export const OFFERS = {
  premium: { name: 'Minigames, le jeu complet', price: 'CHF 9.99',
    /** n : nombre de jeux du Mode Fête (partyCount) */
    perks: (n) => [`Mode Fête sans limite : autant de parties que tu veux, les ${n} jeux au choix`, 'Classement mondial : ton meilleur score compte toujours', 'Tous les jeux téléchargés pour jouer hors ligne, les nouveaux aussi', 'Archives du Code du Jour', 'Paiement unique, sans abonnement'] },
};
export const PRODUCT = { premium: 'mg_premium' };
/** Partie gratuite du Mode Fête : nombre de jeux tirés au hasard (comme FREE_PARTY_GAMES sur le serveur) */
export const FREE_PARTY_GAMES = 10;

const DEFAULT_API = 'https://pixelsports.manigames.online/api';
const K = 'shop'; // copie locale : { mode, test, me, at, acc } (jamais envoyée avec la sauvegarde)
let state = store.get(K) || { mode: 'closed', test: false, me: null };
const listeners = new Set();
/** fn() quand l'état de la boutique ou des droits change */
export const onShopChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function session() {
  try { const st = JSON.parse(localStorage.getItem('manigames.compte') || 'null'); return st && st.token ? st : null; } catch { return null; }
}
const api = () => window.ManiGames?.api || DEFAULT_API;
function headers() {
  const s = session();
  return { 'Content-Type': 'application/json', ...(s ? { Authorization: 'Bearer ' + s.token } : {}) };
}

/** Boutique ouverte pour ce visiteur (sinon : « bientôt disponible », tout est offert). */
export const salesOpen = () => state.mode === 'stripe' || state.mode === 'demo';
/** Paiements de test Stripe (testeurs seulement, carte 4242…) */
export const testMode = () => salesOpen() && (state.test || state.mode === 'demo');
export const me = () => state.me;
export const premiumUntil = () => state.me?.premiumUntil || 0;
export const passUntil = () => state.me?.passUntil || 0;
/** Le jeu complet : acheté (ou offert), ou boutique fermée (tout est offert). */
export const isPremium = () => !salesOpen() || premiumUntil() > Date.now();
/** vrai jeu acheté (pas l'accès offert pendant que la boutique est fermée) */
export const hasPremium = () => premiumUntil() > Date.now();
/** Mode Fête sans limite : jeu complet, ou ancien Pass Soirée encore valable */
export const canParty = () => isPremium() || passUntil() > Date.now();
/** Sans le jeu complet : un seul score par classement de records */
export const limitedScores = () => !isPremium();
/** Heure de la prochaine partie gratuite du Mode Fête (0 : disponible) */
export const freePartyNext = () => (state.me?.freePartyNext > Date.now() ? state.me.freePartyNext : 0);

/**
 * Création d'une partie du Mode Fête sans le jeu : le serveur la compte (une par 24 h).
 * Renvoie { full: true } (jeu complet), { games, next } (partie gratuite accordée) ou { error, login?, next? }.
 */
export async function claimFreeParty() {
  if (canParty()) return { full: true };
  if (!session()) return { login: true, error: 'Connecte-toi à ton compte ManiGames (gratuit) pour créer ta partie gratuite du jour.' };
  try {
    const r = await fetch(api() + '/minigames/shop/party', { method: 'POST', headers: headers(), body: '{}' });
    const d = await r.json().catch(() => ({}));
    if (r.ok) { if (d.next) setState({ ...state, me: state.me && { ...state.me, freePartyNext: d.next } }); return d; }
    if (r.status === 401) return { login: true, error: d.error || 'Reconnecte-toi à ton compte ManiGames.' };
    if (r.status === 429 && d.next) setState({ ...state, me: state.me && { ...state.me, freePartyNext: d.next } });
    return { error: d.error || 'Impossible de créer la partie pour le moment.', next: d.next || 0 };
  } catch {
    return { error: 'Pas de connexion internet : la partie gratuite se vérifie en ligne. Réessaie dans un instant.' };
  }
}

function setState(next) {
  const before = JSON.stringify(state);
  const wasPremium = isPremium();
  state = next;
  store.set(K, state);
  if (isPremium() !== wasPremium) (isPremium() ? enableOffline() : disableOffline());
  if (JSON.stringify(state) !== before) listeners.forEach((f) => { try { f(); } catch { /* ignore */ } });
}

/** Relit l'état de la boutique et les droits du compte sur le serveur. Hors ligne : on garde la copie locale. */
export async function refreshShop() {
  const acc = session()?.account?.id || null;
  try {
    const r = await fetch(api() + '/minigames/shop/status', { headers: headers(), cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    setState({ mode: d.mode, test: !!d.test, me: d.me, at: Date.now(), acc });
  } catch {
    // compte changé hors ligne : les droits de l'ancien compte ne suivent pas
    if (state.acc && state.acc !== acc) setState({ ...state, me: null, acc });
  }
  return state;
}

/** Ouvre la page de paiement Stripe. Renvoie un message d'erreur à afficher, ou null. */
export async function checkout(productId) {
  const s = session();
  if (!s) return { login: true, error: 'Connecte-toi à ton compte ManiGames (gratuit, sans e-mail) : ton achat sera valable sur tous tes appareils.' };
  if (!s.account?.registered) return { login: true, error: 'Sécurise d’abord ton compte (pseudo et mot de passe, ou Google) : ton achat ne pourra jamais se perdre.' };
  try {
    const r = await fetch(api() + '/minigames/shop/checkout', { method: 'POST', headers: headers(), body: JSON.stringify({ productId, returnTo: location.origin }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.url) { location.href = d.url; return null; }
    if (r.status === 401) return { login: true, error: d.error || 'Reconnecte-toi à ton compte ManiGames.' };
    return { error: d.error || 'Le paiement est indisponible pour le moment.' };
  } catch {
    return { error: 'Pas de connexion internet : réessaie dans un instant.' };
  }
}

/** Portail Stripe : changer de carte, voir les reçus, résilier. */
export async function managePremium() {
  try {
    const r = await fetch(api() + '/minigames/shop/portal', { method: 'POST', headers: headers(), body: JSON.stringify({ returnTo: location.origin }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok && d.url) { location.href = d.url; return null; }
    return d.error || 'Le portail de paiement est indisponible pour le moment.';
  } catch {
    return 'Pas de connexion internet : réessaie dans un instant.';
  }
}

/**
 * Retour de Stripe (?achat=ok ou ?achat=annule) : on nettoie l'adresse et, après un paiement, on attend que le
 * serveur ait reçu la confirmation de Stripe (quelques secondes au plus). Renvoie 'ok', 'pending', 'cancel' ou null.
 */
export async function handleReturn() {
  const q = new URLSearchParams(location.search);
  const r = q.get('achat');
  if (!r) return null;
  q.delete('achat');
  history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  if (r !== 'ok') return 'cancel';
  const before = premiumUntil();
  for (let i = 0; i < 15; i++) {
    await refreshShop();
    if (premiumUntil() > before) return 'ok';
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  return 'pending';
}

/** Au démarrage : copie locale tout de suite, puis le serveur ; à nouveau au retour en ligne et toutes les 10 min. */
export function setupShop() {
  refreshShop();
  addEventListener('online', refreshShop);
  setInterval(() => { if (document.visibilityState === 'visible') refreshShop(); }, 600_000);
}
