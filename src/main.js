import './core/freeze.js'; // en premier : les jeux doivent utiliser ses minuteurs
import './styles/base.css';
import './styles/app.css';
import { byId } from './games/index.js';
import { mountGame } from './shell.js';
import { home, soloPage, premiumPage, profilePage, setRerender } from './pages.js';
import { defiPage } from './defi-page.js';
import { claimDefi, REWARDS } from './core/defi-jour.js';
import { setupPWA, installPrompt } from './pwa.js';
import { isPremium, setupShop, refreshShop, onShopChange, handleReturn } from './core/premium.js';
import { onAccountChange } from './core/compte.js';
import { toast, confetti } from './core/fx.js';
import { setupAccount } from './core/compte.js';
import { initI18n } from './core/i18n.js';
import { setupLeave, setHome, setGame } from './core/leave.js';
import { ensureStyles } from './core/styles.js';
import { framed, tellFrame } from './core/frame.js';

ensureStyles();
const root = document.getElementById('app');
let unmount = null, turn = 0;

function route() {
  unmount?.(); unmount = null; setGame(null); setHome(false);
  const mine = ++turn; // page changée pendant un chargement : la première ne s'affiche plus
  const hash = location.hash.replace(/^#\/?/, '');
  const [page, arg] = hash.split(/[/?]/);
  // Mode Fête sur un seul appareil : sortir d'un des deux cadres, c'est sortir de la page entière
  if (framed && page !== 'jeu' && page !== 'manette') { tellFrame({ phase: 'quit', to: location.hash }); return; }
  window.scrollTo(0, 0);
  if (page === 'jeu' && byId(arg)) { unmount = mountGame(root, byId(arg)); return; }
  if (page === 'manette') { import('./games/mode-fete.js').then((m) => { if (mine === turn) unmount = m.controller(root, new URLSearchParams(hash.split('?')[1] || '')); }); return; }
  if (page === 'distance') { import('./games/fete-distance.js').then((m) => { if (mine === turn) unmount = m.distance(root, new URLSearchParams(hash.split('?')[1] || '')); }); return; }
  if (page === 'solo') return soloPage(root);
  if (page === 'premium') return premiumPage(root);
  if (page === 'stats' || page === 'profil') return profilePage(root);
  if (page === 'defi') { unmount = defiPage(root); return; }
  if (page === 'admin' || page === 'moderation') { import('./admin-page.js').then((m) => { if (mine === turn) m.adminPage(root); }); return; }
  setHome(true); home(root);
}
initI18n().catch(() => {}).then(start);

function start() {
  setRerender(route);
  setupLeave();
  addEventListener('hashchange', route);
  setupPWA(isPremium);
  route();
  const rerender = () => { if (!/^#\/?(jeu|manette|distance)\b/.test(location.hash)) route(); };
  // Chrome Android propose l'installation après quelques secondes et un toucher : ni un jeu ni une manette ne doivent repartir de zéro
  installPrompt.onChange(rerender);
  setupAccount(rerender);
  // offres : droits lus sur le serveur des comptes, relus à chaque connexion ou déconnexion
  setupShop();
  onShopChange(rerender);
  let lastAcc;
  onAccountChange(() => { const id = window.ManiGames?.account?.id || null; if (id !== lastAcc) { lastAcc = id; refreshShop(); } });
  // récompenses du Défi du jour : au lancement puis à chaque retour sur l'accueil ou la page du défi
  const claim = () => {
    if (/^#\/?(jeu|manette|distance)\b/.test(location.hash)) return;
    claimDefi().then((got) => {
      if (!got.length) return;
      const { rank, game } = got[got.length - 1], r = REWARDS[rank - 1];
      rerender(); confetti();
      toast(rank === 1 ? `🥇 Tu as gagné le Défi du jour, ${game.title} ! +${r.xp} XP` : `${r.icon} Tu finis ${rank}e du Défi du jour, ${game.title} ! +${r.xp} XP`, 6000);
    }).catch(() => {});
  };
  claim(); addEventListener('hashchange', claim);
  // appareil de l'admin : scores qui attendent une vérification (#/admin)
  if (localStorage.getItem('manigames.moderation.minigames')) setTimeout(() => { if (!/^#\/?(jeu|manette|distance|admin|moderation)\b/.test(location.hash)) import('./admin-page.js').then((m) => m.remindReview()).catch(() => {}); }, 4000);
  // retour de la page de paiement Stripe
  if (new URLSearchParams(location.search).has('achat')) {
    const wait = setTimeout(() => toast('Paiement reçu, activation en cours…'), 600);
    (window.ManiGames?.ready || Promise.resolve()).then(handleReturn).then((r) => {
      clearTimeout(wait);
      if (r === 'ok') { confetti(); toast('Merci ! C’est activé sur ton compte ManiGames.'); }
      else if (r === 'pending') toast('Paiement reçu. L’activation prend un peu plus de temps que prévu : recharge la page dans une minute.');
      else if (r === 'cancel') toast('Paiement annulé : rien n’a été débité.');
      rerender();
    });
  }
}
