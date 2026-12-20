/**
 * Offres payantes, vendues par le serveur des comptes ManiGames (Stripe Checkout) :
 * - Minigames Premium (CHF 3.90 / mois ou 29.90 / an) : jeux hors ligne, salons privés, stats, défis exclusifs et archives, Mode Fête inclus.
 * - Pass Soirée (CHF 4.90, 24 h) : Mode Fête multi-écrans pour l'hôte (invités gratuits).
 *
 * Les droits sont rattachés au compte ManiGames et lus sur le serveur (GET /minigames/shop/status) ; une copie reste
 * sur l'appareil pour le jeu hors ligne. Tant que la boutique est fermée (pas de clé Stripe, ou clé de test et
 * visiteur qui n'est pas testeur), les offres sont « bientôt disponibles » et tout est offert à tous.
 */
import { store } from './store.js';
import { enableOffline, disableOffline } from '../pwa.js';

export const OFFERS = {
  premium: { name: 'Minigames Premium', monthly: 'CHF 3.90', yearly: 'CHF 29.90', saving: '−36 %',
    perks: ['Tous les jeux téléchargés pour jouer hors ligne', 'Salons privés pour défier tes amis', 'Statistiques détaillées et historique', 'Défis exclusifs et archives du Défi du jour', 'Mode Fête inclus, sans limite'] },
  pass: { name: 'Pass Soirée', price: 'CHF 4.90', duration: '24 h',
    perks: ['Mode Fête multi-écrans débloqué 24 h', 'Jusqu’à 8 manettes (les téléphones des invités)', 'Invités : rien à payer, rien à installer', 'Paiement unique, sans abonnement'] },
};
export const PRODUCT = { month: 'mg_premium_month', year: 'mg_premium_year', pass: 'mg_pass_soiree' };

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
export const isPremium = () => !salesOpen() || premiumUntil() > Date.now();
/** vrai Premium payé (pas l'accès offert pendant que la boutique est fermée) */
export const hasPremium = () => premiumUntil() > Date.now();
export const hasPass = () => passUntil() > Date.now();
export const canParty = () => isPremium() || hasPass();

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
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
  if (r !== 'ok') return 'cancel';
  const before = { p: premiumUntil(), s: passUntil() };
  for (let i = 0; i < 15; i++) {
    await refreshShop();
    if (premiumUntil() > before.p || passUntil() > before.s) return 'ok';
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
