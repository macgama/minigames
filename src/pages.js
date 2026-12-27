/** Pages : accueil (hub), offres, statistiques. */
import { h, clear } from './core/dom.js';
import { GAMES, byId } from './games/index.js';
import { themeOf, themesIn, playableAlone, partyCount } from './games/themes.js';
import { getBest, store } from './core/store.js';
import { icon } from './icons.js';
import { OFFERS, PRODUCT, PARTY_FREE, salesOpen, testMode, isPremium, hasPremium, hasPass, passUntil, premiumUntil, me, checkout, managePremium, trialState, trialLeft } from './core/premium.js';
import { toast, confetti } from './core/fx.js';
import { installPrompt } from './pwa.js';
import { profile, saveProfile, streak, dailyQuests, questLabel, questGoal, bestMedal, MEDALS, medalCount, ACHIEVEMENTS, unlockedAchievements, AVATARS } from './core/progress.js';
import { account, accountStatus, accountReady, openAccount } from './core/compte.js';
import { isAdmin } from './core/admin.js';
import { lang, setLang, t } from './core/i18n.js';
import { crown, defiDuJour, trophies, DEFI_AVATARS, defiAvatarOpen, REWARDS } from './core/defi-jour.js';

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
  const admin = h('a.btn', { href: '#/admin', style: { display: 'none' } }, '🛡️ Espace admin');
  isAdmin().then((yes) => { if (yes) admin.style.display = ''; });
  return h('section.panel', { style: { padding: '20px', display: 'grid', gap: '10px', marginBottom: '18px' } },
    h('h2', { style: { fontSize: '22px' } }, 'Compte ManiGames'),
    h('p.muted', a
      ? `Connecté en tant que ${a.name}. ${st === 'offline' ? 'Ta progression sera sauvegardée en ligne au retour de la connexion.' : 'Ta progression (XP, records, médailles, succès) est sauvegardée en ligne et te suit sur tous tes appareils et dans tous les jeux ManiGames.'}`
      : 'Tu joues sans compte : ta progression reste dans ce navigateur. Avec un compte ManiGames (gratuit, sans e-mail), elle est sauvegardée en ligne et tu es connecté dans tous les jeux ManiGames.'),
    h('div.btn-row', { style: { justifyContent: 'flex-start' } },
      h('button.btn.btn-primary', { onclick: openAccount }, a ? 'Gérer mon compte' : 'Se connecter ou créer un compte'),
      h('a.btn', { href: 'https://manigames.online/compte/', target: '_blank', rel: 'noopener' }, 'Tous mes jeux et stats'), admin));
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

/** Jeux du catalogue : le Mode Fête a sa propre entrée, il n'est pas dans la grille. */
const CATALOGUE = GAMES.filter((g) => g.id !== 'mode-fete');
const SOLO = CATALOGUE.filter(playableAlone);
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Recherche, filtres par thème et grille. key : où retenir le thème choisi. */
function gameBrowser(games, key) {
  const themes = themesIn(games);
  let theme = store.get(key, null);
  if (!themes.includes(theme)) theme = null;
  const grid = h('div.games-grid');
  const search = h('input.input.game-search', { type: 'search', placeholder: '🔎 Chercher un jeu', 'aria-label': 'Chercher un jeu', oninput: () => { if (search.value && theme) pick(null); else paint(); } });
  const paint = () => {
    const q = plain(search.value.trim());
    // en anglais, on cherche aussi dans le titre et l'accroche traduits
    const list = games.filter((g) => (!theme || themeOf(g) === theme) && (!q || plain([g.title, g.tagline, t(g.title), t(g.tagline)].join(' ')).includes(q)));
    grid.replaceChildren(...(list.length ? list.map(gameCard) : [h('p.muted', 'Aucun jeu ne correspond.')]));
  };
  // une recherche porte sur tous les thèmes
  const pick = (name) => { theme = name; store.set(key, name); [...filters.children].forEach((b, i) => b.setAttribute('aria-pressed', String([null, ...themes][i] === name))); paint(); };
  const filters = h('div.filters', { role: 'toolbar', 'aria-label': 'Filtrer les jeux par thème' }, [null, ...themes].map((name) => h('button', {
    'aria-pressed': String(name === theme), onclick: () => pick(name),
  }, name || 'Tous')));
  paint();
  return [search, filters, grid];
}

/** Une des trois grandes entrées de l'accueil. */
const entry = ({ href, emoji, title, text, info, c1, c2 }) => h('a.entry-card', { href, style: { '--c1': c1, '--c2': c2 } },
  h('span.entry-emoji', { 'aria-hidden': 'true' }, emoji),
  h('div.entry-body', h('h2', title), h('p', text), h('span.entry-info', info)));

function dailyEntry() {
  const d = defiDuJour();
  return entry({ href: d.href, emoji: d.game.emoji, title: 'Défi du jour', c1: '#0c8f6a', c2: '#0b5fa8',
    text: `Aujourd’hui : ${d.game.title}. ${d.reward}`, info: d.played ? `Ton résultat : ${d.played.display}` : 'Un jeu différent chaque jour' });
}

export function home(root) {
  document.title = 'Minigames · Mini-jeux gratuits et sans pub · par Manigames';
  clear(root).append(
    topbar(),
    h('div.container',
      h('section.hero',
        h('h1', h('span.grad-text', `${partyCount()} mini-jeux`), ' à lancer tout de suite.'),
        h('p', 'Seul, à deux ou à toute une bande. C’est gratuit, sans pub et sans compte obligatoire.')),
      h('nav.entries', { 'aria-label': 'Choisir comment jouer' },
        entry({ href: '#/jeu/mode-fete', emoji: '🎉', title: 'Mode Fête', c1: '#7c3cff', c2: '#d6247f',
          text: 'La partie sur un écran, vos téléphones comme manettes. Rien à installer.', info: `${partyCount()} jeux · ${byId('mode-fete').players} joueurs` }),
        entry({ href: '#/solo', emoji: '🎯', title: 'Mode solo', c1: '#d9480f', c2: '#c2185b',
          text: 'Vise le record du monde, gagne des médailles et monte de niveau.', info: `${SOLO.length} jeux à jouer seul` }),
        dailyEntry()),
      dashboard(),
      h('section',
        h('div.section-head', h('h2', `${CATALOGUE.length} jeux à lancer ici`),
          h('p.muted', h('a', { href: '#/jeu/mode-fete' }, `Et ${partyCount() - CATALOGUE.length} autres dans le Mode Fête`))),
        gameBrowser(CATALOGUE, 'theme')),
      h('section',
        h('div.section-head', h('h2', 'Aller plus loin'), h('p.muted', salesOpen() ? 'Zéro pub, pour toujours. Tous les jeux restent gratuits en ligne.' : 'Zéro pub, pour toujours. Les offres arrivent bientôt : en attendant, tout est offert, Mode Fête et jeu hors ligne compris.')),
        offers()),
      h('footer.footer', h('p', 'Minigames, une plateforme ', h('a', { href: 'https://manigames.online/' }, 'ManiGames'), ' · ', h('a', { href: '#/premium' }, 'Offres'), ' · ', h('a', { href: '#/profil' }, 'Profil')))));
}

/** Mode solo : les jeux jouables seul, par thème. */
export function soloPage(root) {
  document.title = 'Mode solo · Minigames';
  clear(root).append(topbar(), h('div.container.page',
    h('a.back-link', { href: '#/', html: icon('back', 18) + ' Accueil' }),
    h('h1', 'Mode solo'),
    h('p.muted.solo-lead', `${SOLO.length} jeux à jouer seul, contre le chrono, l’ordi ou ton propre record.`),
    gameBrowser(SOLO, 'theme-solo')));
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
    h('p.muted', { style: { marginBottom: '28px', maxWidth: '60ch' } }, PARTY_FREE ? `Les ${CATALOGUE.length} jeux restent gratuits en ligne, et le Mode Fête l’est aussi en ce moment. ${salesOpen() ? 'Premium (achat unique) ajoute le jeu hors ligne et les archives du Code du Jour.' : 'Les offres arrivent bientôt.'}` : `Les ${CATALOGUE.length} jeux restent gratuits en ligne. Deux options pour aller plus loin : Premium (achat unique : jeu hors ligne, archives…) pour les joueurs réguliers, et le Pass Soirée pour un soir de fête avec le Mode Fête multi-écrans. ${salesOpen() ? 'Sans pub, pour toujours.' : 'Les offres arrivent bientôt. En attendant, tout est offert : Mode Fête, jeu hors ligne et archives du Code du Jour.'}`),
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
