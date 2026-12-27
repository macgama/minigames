/** Pages : accueil (hub), offres, statistiques. */
import { h, clear } from './core/dom.js';
import { GAMES, CATS } from './games/index.js';
import { getBest, store, totalPlays } from './core/store.js';
import { icon } from './icons.js';
import { OFFERS, PRODUCT, PARTY_FREE, salesOpen, testMode, isPremium, hasPremium, hasPass, passUntil, premiumUntil, me, checkout, managePremium, trialState, trialLeft } from './core/premium.js';
import { dayNumber } from './core/rng.js';
import { toast, confetti } from './core/fx.js';
import { installPrompt } from './pwa.js';
import { profile, saveProfile, streak, dailyQuests, questLabel, questGoal, bestMedal, MEDALS, medalCount, ACHIEVEMENTS, unlockedAchievements, AVATARS } from './core/progress.js';
import { byId } from './games/index.js';
import { account, accountStatus, accountReady, openAccount } from './core/compte.js';
import { crown, trophies, DEFI_AVATARS, defiAvatarOpen, REWARDS } from './core/defi-jour.js';
import { lang, isEn, setLang } from './core/i18n.js';

export function topbar() {
  const prem = isPremium();
  return h('header.topbar', h('div.container',
    h('a.btn.btn-sm.btn-ghost.back-manigames', { href: 'https://manigames.online/', title: 'Retour à manigames.online', 'aria-label': 'Retour à manigames.online', html: icon('back', 18) + '<span class="hide-sm">ManiGames</span>' }),
    h('a.logo', { href: '#/' }, h('span.logo-mark', { html: icon('logo') }), h('span.name', 'Minigames', h('small.by', h('span.by-studio', 'par Manigames'), h('span.by-ea', 'Accès anticipé')))), h('span.ea.hide-sm', { title: 'Le jeu est jouable et continue d’évoluer : de nouveaux jeux et réglages arrivent régulièrement.' }, 'Accès anticipé'),
    h('div.spacer'),
    langButton(),
    installPrompt.available() && h('button.btn.btn-sm.hide-sm', { onclick: () => installPrompt.prompt(), html: icon('download', 18) + ' Installer' }),
    (() => { const p = profile(); const s = streak(); return h('a.btn.btn-sm.btn-ghost.tb-profile', { href: '#/profil', 'aria-label': `Mon profil, niveau ${p.lvl}` }, h('span', { class: crownClass(), style: { fontSize: '20px' } }, p.avatar), h('span', h('span.tb-niv', 'Niv. '), p.lvl), s.n > 0 && h('span.hide-sm', `🔥${s.n}`)); })(),
    accountButton(),
    salesOpen() && h('a.chip.chip-premium.tb-offres', { href: '#/premium', 'aria-label': prem ? 'Premium' : 'Offres', style: { textDecoration: 'none', height: '36px' } }, '★', h('span.tb-lbl', prem ? 'Premium' : 'Offres'))));
}

/** Couronne du Défi du jour sur l'avatar (24 h pour les 3 premiers). */
const crownClass = () => { const r = crown(); return r ? `crowned r${r}` : ''; };

/** Bascule de langue FR / EN (le texte du bouton n'est jamais traduit). */
function langButton() {
  const other = lang === 'en' ? 'fr' : 'en';
  return h('button.btn.btn-sm.btn-ghost.tb-lang', { translate: 'no', onclick: () => setLang(other), title: other === 'en' ? 'English' : 'Français', 'aria-label': other === 'en' ? 'Switch to English' : 'Passer en français' },
    other === 'en' ? 'EN' : 'FR');
}

/** Bouton du compte ManiGames (connexion partagée avec tous les jeux ManiGames). */
function accountButton() {
  if (!accountReady()) return null;
  const a = account();
  return h('button.btn.btn-sm.btn-ghost.tb-account', { onclick: openAccount, title: a ? `Connecté en tant que ${a.name}` : 'Compte ManiGames : sauvegarde en ligne, sur tous tes appareils', 'aria-label': 'Compte ManiGames' },
    h('span', { style: { width: '8px', height: '8px', borderRadius: '50%', background: a ? '#3ddc84' : '#ffb547', display: 'inline-block' } }),
    h('span.hide-sm', a ? a.name : 'Compte'), h('span', { 'aria-hidden': 'true' }, '👤'));
}

function accountPanel() {
  if (!accountReady()) return null;
  const a = account(); const st = accountStatus();
  return h('section.panel', { style: { padding: '20px', display: 'grid', gap: '10px', marginBottom: '18px' } },
    h('h2', { style: { fontSize: '22px' } }, 'Compte ManiGames'),
    h('p.muted', a
      ? `Connecté en tant que ${a.name}. ${st === 'offline' ? 'Ta progression sera sauvegardée en ligne au retour de la connexion.' : 'Ta progression (XP, records, médailles, succès) est sauvegardée en ligne et te suit sur tous tes appareils et dans tous les jeux ManiGames.'}`
      : 'Tu joues sans compte : ta progression reste dans ce navigateur. Avec un compte ManiGames (gratuit, sans e-mail), elle est sauvegardée en ligne et tu es connecté dans tous les jeux ManiGames.'),
    h('div.btn-row', { style: { justifyContent: 'flex-start' } },
      h('button.btn.btn-primary', { onclick: openAccount }, a ? 'Gérer mon compte' : 'Se connecter ou créer un compte'),
      h('a.btn', { href: 'https://manigames.online/compte/', target: '_blank', rel: 'noopener' }, 'Tous mes jeux et stats')));
}

function gameCard(g, i) {
  const best = getBest(g.id);
  return h('a.game-card', { href: `#/jeu/${g.id}`, style: { '--c1': g.c1, '--c2': g.c2, animationDelay: `${Math.min(i, 12) * 30}ms` } },
    h('div.game-art',
      h('span.num', String(g.num).padStart(2, '0')),
      h('div.badges', g.isNew && h('span.chip', '✨', h('span.lbl', ' Nouveau')), g.premium === 'pass' && !PARTY_FREE && h('span.chip', '🎟️', h('span.lbl', ' Pass')), g.cat.includes('enligne') && h('span.chip', '🛰️', h('span.lbl', ' En ligne'))),
      h('span.emoji', { 'aria-hidden': 'true' }, g.emoji),
      bestMedal(g.id) > 0 && h('span.medal-mini', { title: 'Meilleure médaille' }, MEDALS[bestMedal(g.id) - 1].icon)),
    h('div.game-body',
      h('h3', g.title), h('p', g.tagline),
      h('div.game-meta', h('span.chip', '⏱ ' + g.duration), h('span.chip', '👤 ' + g.players), best && h('span.chip.game-best', '★ ' + best.display))));
}

export function home(root) {
  document.title = 'Minigames · Mini-jeux de 30 secondes · par Manigames';
  let cat = store.get('cat', 'all');
  const grid = h('div.games-grid');
  const search = h('input.input', { type: 'search', placeholder: '🔎 Chercher un jeu', 'aria-label': 'Chercher un jeu', style: { maxWidth: '320px', marginBottom: '12px' }, oninput: () => paint() });
  const paint = () => {
    const q = search.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const list = GAMES.filter((g) => (cat === 'all' || (cat === 'new' ? g.isNew : g.cat.includes(cat))) && (!q || (g.title + ' ' + g.tagline).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)));
    grid.replaceChildren(...(list.length ? list.map(gameCard) : [h('p.muted', 'Aucun jeu ne correspond.')]));
  };
  const filters = h('div.filters', { role: 'toolbar', 'aria-label': 'Filtrer les jeux' }, CATS.map((c) => h('button', {
    'aria-pressed': String(c.id === cat), onclick: (e) => { cat = c.id; store.set('cat', cat); [...filters.children].forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget))); paint(); },
  }, c.label)));
  const plays = totalPlays(GAMES.map((g) => g.id));
  clear(root).append(
    topbar(),
    h('div.container',
      h('section.hero',
        h('h1', 'Des mini-jeux de ', h('span.grad-text', '30 secondes'), '.'),
        h('p', `Seul, à deux ou en soirée. Les ${GAMES.length} jeux sont gratuits, sans pub et sans compte obligatoire.`),
        h('div.btn-row',
          h('a.btn.btn-primary.btn-lg', { href: '#/jeu/daily-defi' }, `📅 Défi du jour #${dayNumber()}`),
          h('a.btn.btn-lg', { href: '#/jeu/mode-fete' }, '🎉 Mode Fête')),
        h('div.hero-stats', h('div', h('b', String(GAMES.length)), 'mini-jeux gratuits'), h('div', h('b', '0'), 'publicité'), h('div', h('b', plays), (isEn ? plays !== 1 : plays > 1) ? 'parties jouées' : 'partie jouée'))),
      dashboard(),
      h('div.featured',
        h('a.feature-card', { href: '#/jeu/dix-secondes', style: { background: 'linear-gradient(135deg,#ffb547,#ff4f4f 70%)' } },
          h('span.big-emoji', '⏱️'), h('span.kicker', 'Le plus partagé'), h('h3', '10 Secondes Pile'), h('p', 'Arrête le chrono à 10,00 s. Personne n’y arrive du premier coup.')),
        h('a.feature-card', { href: '#/jeu/qui-a-dessine', style: { background: 'linear-gradient(135deg,#ff4fa3,#7c5cff 75%)' } },
          h('span.big-emoji', '🎨'), h('span.kicker', 'En soirée'), h('h3', 'Qui A Dessiné Ça ?'), h('p', 'Un téléphone, 15 secondes chacun, des fous rires garantis.')),
        h('a.feature-card', { href: '#/jeu/tap-royale', style: { background: 'linear-gradient(135deg,#ffd23f,#ff3d77 75%)' } },
          h('span.big-emoji', '👑'), h('span.kicker', 'Battle royale'), h('h3', 'Tap Royale'), h('p', '100 joueurs, une épreuve toutes les 5 secondes. Un seul survivant.'))),
      h('section',
        h('div.section-head', h('h2', 'Tous les jeux')),
        search, filters, grid),
      h('section',
        h('div.section-head', h('h2', 'Aller plus loin'), h('p.muted', salesOpen() ? 'Zéro pub, pour toujours. Tous les jeux restent gratuits en ligne.' : 'Zéro pub, pour toujours. Les offres arrivent bientôt : en attendant, tout est offert, Mode Fête et jeu hors ligne compris.')),
        offers()),
      h('footer.footer', h('p', 'Minigames, une plateforme ', h('a', { href: 'https://manigames.online/' }, 'ManiGames'), ' · ', h('a', { href: '#/premium' }, 'Offres'), ' · ', h('a', { href: '#/profil' }, 'Profil')))));
  paint();
}

const fmtDate = (t) => new Date(t).toLocaleDateString('fr-CH', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = (t) => new Date(t).toLocaleString('fr-CH', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
let busy = '';

function offers() {
  const open = salesOpen();
  const m = me();
  const soon = () => h('button.btn.btn-lg.btn-block', { disabled: true }, 'Bientôt disponible');
  const premiumAction = () => {
    if (!open) return soon();
    if (m?.lifetime) return h('div.owned-box',
      h('p.owned', '✓ Premium à vie, merci !'),
      m?.manage && h('button.btn.btn-sm', { onclick: manage, disabled: !!busy }, 'Mes reçus'));
    // ancien abonnement de test (décembre 2026) : on l'affiche tant qu'il court
    if (hasPremium()) return h('div.owned-box',
      h('p.owned', `✓ Premium actif jusqu’au ${fmtDate(premiumUntil())}${m?.ending ? ' (résilié)' : ''}`),
      m?.manage && h('button.btn.btn-sm', { onclick: manage, disabled: !!busy }, 'Gérer mon abonnement'));
    return h('div.buy-row',
      h('button.btn.btn-primary.btn-lg.btn-block', { onclick: () => buy(PRODUCT.premium), disabled: !!busy }, busy === PRODUCT.premium ? 'Ouverture du paiement…' : `Acheter Premium · ${OFFERS.premium.price}`));
  };
  const passAction = () => {
    if (PARTY_FREE) return h('div.owned-box', h('p.owned', '✓ Gratuit pour tous en ce moment, sans limite de temps'), h('a.btn.btn-lg.btn-block', { href: '#/jeu/mode-fete' }, '🎉 Jouer au Mode Fête'));
    if (!open) return soon();
    if (hasPremium()) return h('p.owned', '✓ Inclus dans ton Premium');
    const t = trialState();
    return h('div.owned-box',
      hasPass() && h('p.owned', `✓ Pass actif jusqu’à ${fmtTime(passUntil())}`),
      !hasPass() && t !== 'over' && h('a.btn.btn-block', { href: '#/jeu/mode-fete' }, t === 'running' ? `Essai en cours · encore ${Math.ceil(trialLeft() / 60000)} min` : 'Essayer gratuitement 10 min'),
      h('button.btn.btn-lg.btn-block', { onclick: () => buy(PRODUCT.pass), disabled: !!busy, style: { background: 'linear-gradient(120deg,#4cc9f0,#3ddc97)', color: '#06281c', border: 0 } },
        busy === PRODUCT.pass ? 'Ouverture du paiement…' : hasPass() ? 'Prolonger de 24 h' : 'Acheter le Pass Soirée'));
  };
  return h('div',
    open && testMode() && h('p.panel.test-banner', '🧪 Paiements de test (réservés aux testeurs) : carte 4242 4242 4242 4242, date future, n’importe quel code. Aucun argent n’est débité.'),
    h('div.offers',
      h('div.offer.premium.panel',
        h('span.chip.chip-premium', { style: { alignSelf: 'flex-start' } }, '★ Achat unique'),
        h('h3', OFFERS.premium.name),
        h('div.price', OFFERS.premium.price, h('small', ' · une fois, à vie')),
        h('ul', OFFERS.premium.perks.map((p) => h('li', p))),
        premiumAction()),
      h('div.offer.party.panel',
        h('span.chip', { style: { alignSelf: 'flex-start' } }, PARTY_FREE ? '🎉 Offert' : '🎟️ Pour un soir'),
        h('h3', PARTY_FREE ? 'Mode Fête' : OFFERS.pass.name),
        h('div.price', PARTY_FREE ? 'Gratuit' : OFFERS.pass.price, h('small', PARTY_FREE ? ' · en ce moment' : ' · valable ' + OFFERS.pass.duration)),
        h('ul', (PARTY_FREE ? OFFERS.pass.perks.slice(2, 4) : OFFERS.pass.perks).map((p) => h('li', p))),
        passAction())),
    open && h('p.muted.small-print', 'Paiement sécurisé par Stripe (carte, TWINT, Apple Pay, Google Pay). Achats rattachés à ton compte ManiGames, valables sur tous tes appareils. Pas d’abonnement : tu paies une fois.'));
}

async function buy(productId) {
  if (busy) return;
  busy = productId; route();
  const r = await checkout(productId);
  if (!r) return; // redirection vers Stripe
  busy = ''; route();
  toast(r.error);
  if (r.login) openAccount();
}
async function manage() {
  if (busy) return;
  busy = 'portal'; route();
  const err = await managePremium();
  if (!err) return;
  busy = ''; route();
  toast(err);
}
let route = () => {};
export const setRerender = (f) => { route = f; };

export function premiumPage(root) {
  document.title = 'Offres · Minigames';
  clear(root).append(topbar(), h('div.container.page',
    h('a.back-link', { href: '#/', html: icon('back', 18) + ' Tous les jeux' }),
    h('h1', 'Jouer sans pub, ', h('span.grad-text', 'soutenir le projet')),
    h('p.muted', { style: { marginBottom: '28px', maxWidth: '60ch' } }, PARTY_FREE ? `Les ${GAMES.length} jeux restent gratuits en ligne, et le Mode Fête l’est aussi en ce moment. ${salesOpen() ? 'Premium (achat unique) ajoute le jeu hors ligne, les salons privés et les statistiques.' : 'Les offres arrivent bientôt.'}` : `Les ${GAMES.length} jeux restent gratuits en ligne. Deux options pour aller plus loin : Premium (achat unique : jeu hors ligne, salons privés, stats…) pour les joueurs réguliers, et le Pass Soirée pour un soir de fête avec le Mode Fête multi-écrans. ${salesOpen() ? 'Sans pub, pour toujours.' : 'Les offres arrivent bientôt. En attendant, tout est offert : Mode Fête, jeu hors ligne et archives du Code du Jour.'}`),
    offers(),
    salesOpen() && !account() && h('div.panel.lock-card', { style: { marginTop: '24px' } },
      h('span.icon', '👤'),
      h('div', { style: { flex: 1 } }, h('b', 'Un compte ManiGames pour acheter'), h('p.muted', { style: { fontSize: '14px' } }, 'Gratuit et sans e-mail : ton achat te suit sur tous tes appareils et ne se perd jamais.')),
      h('button.btn.btn-sm.btn-primary', { onclick: openAccount }, 'Se connecter'))));
}

/** Profil + quêtes du jour, en haut de l'accueil. */
function dashboard() {
  const p = profile(); const s = streak(); const q = dailyQuests(GAMES);
  const mc = medalCount(GAMES.map((g) => g.id));
  const doneN = q.list.filter((x) => x.done).length;
  return h('div.dash',
    h('a.panel.profile-card', { href: '#/profil', style: { textDecoration: 'none' } },
      h('div.profile-top', h('span.avatar', p.avatar), h('div.who', h('b', p.name || 'Choisis ton pseudo'), h('span.muted', `Niveau ${p.lvl} · ${p.title}`))),
      h('div', h('div.bar.xp-bar', h('i', { style: { width: (p.pct * 100) + '%' } })), h('small.faint', p.max ? `Niveau maximum atteint · ${p.xp} XP` : `${p.into} / ${p.need} XP avant le niveau ${p.lvl + 1}`)),
      h('div.stat-row', h('span.chip', s.n > 0 ? `🔥 ${s.n} jour${s.n > 1 ? 's' : ''} de suite` : '🔥 Lance ta série'), MEDALS.map((m, i) => h('span.chip', `${m.icon} ${mc[i]}`)))),
    h('div.panel.quests-card',
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '10px' } }, h('b', { style: { fontSize: '18px' } }, '📜 Quêtes du jour'), h('span.faint', `${doneN}/3`)),
      q.list.map((it) => h('div.quest', { class: it.done ? 'done' : '' }, h('span', questLabel(it, byId)), h('span.xp', it.done ? '✔' : `+${it.xp} XP`),
        h('div.bar', h('i', { style: { width: Math.min(100, (it.p / questGoal(it)) * 100) + '%' } })))),
      h('small.faint', s.playedToday ? 'Nouvelles quêtes demain à minuit.' : 'Joue aujourd’hui pour garder ta série 🔥')));
}

export function profilePage(root) {
  document.title = 'Profil · Minigames';
  const p = profile(); const s = streak(); const ach = unlockedAchievements();
  const featDefs = store.get('featdefs', {});
  const all = [...ACHIEVEMENTS.map((a) => ({ ...a })), ...GAMES.flatMap((g) => Object.entries(g.feats || {}).map(([k, d]) => ({ id: g.id + ':' + k, ...d, game: g.title })))];
  void featDefs;
  const nameIn = h('input.input#pseudo', { value: p.name, maxLength: 16, placeholder: 'Ton pseudo', style: { flex: 1, minWidth: 0 } });
  const rows = GAMES.map((g) => ({ g, best: getBest(g.id), plays: store.get('plays:' + g.id, 0), m: bestMedal(g.id) }));
  const total = rows.reduce((n, r) => n + r.plays, 0);
  clear(root).append(topbar(), h('div.container.page',
    h('a.back-link', { href: '#/', html: icon('back', 18) + ' Tous les jeux' }),
    h('div.profile-top', { style: { marginBottom: '18px' } }, h('span.avatar', { class: crownClass(), style: { width: '84px', height: '84px', fontSize: '50px' } }, p.avatar),
      h('div.who', h('h1', { style: { margin: 0 } }, p.name || 'Joueur·se mystère'), h('span.muted', `Niveau ${p.lvl} · ${p.title} · ${p.xp} XP · ${total} parties · record de série ${s.best} jour${s.best > 1 ? 's' : ''}`))),
    accountPanel(),
    h('section.panel', { style: { padding: '20px', display: 'grid', gap: '14px' } },
      h('h2', { style: { fontSize: '22px' } }, 'Pseudo et avatar'),
      h('div', { style: { display: 'flex', gap: '8px' } }, nameIn, h('button.btn.btn-primary', { onclick: () => { saveProfile({ name: nameIn.value.trim() }); toast('Pseudo enregistré'); route(); } }, 'Enregistrer')),
      h('p.faint', 'Les avatars se débloquent en montant de niveau.'),
      h('div.avatar-grid', AVATARS.map((a) => h('button', { 'aria-pressed': String(a.e === p.avatar), disabled: p.lvl < a.lvl, 'data-lvl': 'Niv. ' + a.lvl, 'aria-label': p.lvl < a.lvl ? `Avatar verrouillé, niveau ${a.lvl}` : `Choisir ${a.e}`, onclick: () => { saveProfile({ avatar: a.e }); route(); } }, a.e))),
      h('p.faint', 'Personnages exclusifs : finis dans les 3 premiers du ', h('a', { href: '#/defi' }, 'Défi du jour'), '.'),
      h('div.avatar-grid', DEFI_AVATARS.map((a) => { const open = defiAvatarOpen(a); return h('button', { 'aria-pressed': String(a.e === p.avatar), disabled: !open, 'data-lvl': a.how, 'aria-label': open ? `Choisir ${a.e}` : `Avatar verrouillé : ${a.how}`, onclick: () => { saveProfile({ avatar: a.e }); route(); } }, a.e); })),
      trophies().podiums > 0 && h('div.stat-row', REWARDS.map((r, i) => h('span.chip', `${r.icon} ${trophies().counts[i]}`)), h('span.muted', 'Trophées du Défi du jour'))),
    h('section', h('div.section-head', h('h2', 'Médailles'), h('p.muted', 'Bronze, argent, or, platine : vise le sommet dans chaque jeu.')),
      h('div.games-grid', { style: { gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,230px),1fr))' } },
        rows.map(({ g, best, plays, m }) => h('a.panel', { href: '#/jeu/' + g.id, style: { padding: '14px', textDecoration: 'none', display: 'flex', gap: '12px', alignItems: 'center' } },
          h('span', { style: { fontSize: '32px' } }, g.emoji),
          h('div', { style: { flex: 1, minWidth: 0 } }, h('b', g.title), h('div.muted', { style: { fontSize: '13px' } }, best ? `Record ${best.display} · ${plays} partie${plays > 1 ? 's' : ''}` : plays ? `${plays} partie${plays > 1 ? 's' : ''}` : 'Pas encore joué')),
          h('span', { style: { fontSize: '26px', opacity: m ? 1 : 0.25 } }, m ? MEDALS[m - 1].icon : '🏅'))))),
    h('section', h('div.section-head', h('h2', `Succès (${all.filter((a) => ach[a.id]).length}/${all.length})`)),
      h('div.ach-grid', all.map((a) => h('div.ach', { class: ach[a.id] ? '' : 'locked' }, h('span', a.icon), h('div', h('b', a.name), h('small', a.desc + (a.game ? ` · ${a.game}` : ''))))))),
    salesOpen() && h('div.panel.lock-card', { style: { marginTop: '8px' } },
      h('span.icon', isPremium() ? '📈' : '🔒'),
      h('div', { style: { flex: 1 } }, h('b', 'Statistiques avancées'), h('p.muted', { style: { fontSize: '14px' } }, 'Courbes de progression et comparaison avec tes amis, avec Premium.')),
      !isPremium() && h('a.btn.btn-sm.btn-primary', { href: '#/premium' }, 'Débloquer'))));
}
