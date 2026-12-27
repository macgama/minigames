/** Page « Défi du jour » (#/defi) : jeu du jour, classement, podium d'hier, récompenses. */
import { h, clear } from './core/dom.js';
import { LOCALE } from './core/i18n.js';
import { icon } from './icons.js';
import { topbar } from './pages.js';
import { account, accountReady, openAccount } from './core/compte.js';
import { todayKey } from './core/rng.js';
import { defiDuJour, defiGame, defiStandings, officialAt, trophies, REWARDS, REWARD_TEXT, DEFI_AVATARS, defiAvatarOpen } from './core/defi-jour.js';

const fmtOf = (g) => (v) => (g.fmt ? g.fmt(v, 'jour') : String(v));
const hour = (t) => new Date(t).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

function rows(v, game, n) {
  const list = v.top.slice(0, n);
  const out = list.map((r) => row(r.rank, h('span.defi-name', { translate: 'no' }, r.name), fmtOf(game)(r.value), r.me));
  if (v.me && !list.some((r) => r.me)) out.push(row(v.me.rank, h('span.defi-name', 'Toi'), fmtOf(game)(v.me.value), true));
  return out;
}
const row = (rank, name, value, me) => h('div.defi-row', { class: me ? 'me' : '' }, h('b', REWARDS[rank - 1]?.icon || String(rank)), name, h('span', value));

export function defiPage(root) {
  document.title = 'Défi du jour · Minigames';
  const { game, day, num, played } = defiDuJour();
  const y = new Date(); y.setDate(y.getDate() - 1);
  const yDay = todayKey(y), yGame = defiGame(y), over = Date.now() >= officialAt(yDay);
  const t = trophies();
  let alive = true;

  const left = h('b');
  const tick = () => {
    if (todayKey() !== day) { alive = false; stop(); return defiPage(root); }
    const end = new Date(); end.setHours(24, 0, 0, 0); const m = Math.ceil((end - Date.now()) / 60000);
    left.textContent = `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
  };
  const timer = setInterval(tick, 10000);
  const stop = () => { alive = false; clearInterval(timer); };

  const today = h('div.defi-list', h('p.muted', 'Chargement du classement…'));
  const yest = h('div.defi-list', h('p.muted', 'Chargement du classement…'));
  const fill = (box, g, d, n, empty) => { const show = (v) => {
    if (!alive) return;
    if (!v) return box.replaceChildren(h('p.muted', navigator.onLine ? 'Classement injoignable pour le moment.' : 'Hors ligne : le classement s’affichera au retour de la connexion.'));
    box.replaceChildren(...(v.total ? rows(v, g, n) : [h('p.muted', empty)]), v.total > n && h('p.faint', `${v.total} joueurs classés`) || '');
  }; return defiStandings(g, d, show).then(show); };

  clear(root).append(topbar(), h('div.container.page',
    h('a.back-link', { href: '#/', html: icon('back', 18) + ' Tous les jeux' }),
    h('section.defi-hero', { style: { '--c1': game.c1, '--c2': game.c2 } },
      h('span.defi-emoji', { 'aria-hidden': 'true' }, game.emoji),
      h('div.defi-main',
        h('span.kicker', `Défi du jour #${num}`),
        h('h1', game.title),
        h('p', game.tagline),
        h('div.btn-row', h('a.btn.btn-lg.defi-play', { href: `#/jeu/${game.id}?defi=1` }, played ? 'Rejouer pour le plaisir' : 'Relever le défi')),
        h('p.defi-info', played ? h('span', 'Ton résultat : ', h('b', played.display), '. ') : 'Ta première partie compte pour le classement. ', 'Prochain jeu dans ', left, '.'))),
    h('div.defi-cols',
      h('section.panel.defi-card', h('h2', 'Classement du jour'), today),
      h('section.panel.defi-card', h('h2', over ? 'Podium d’hier' : 'Podium d’hier, provisoire'),
        h('p.muted', `${yGame.emoji} `, h('span', yGame.title)), yest,
        !over && h('p.faint', `Définitif à ${hour(officialAt(yDay))}, quand la journée est finie partout dans le monde.`)),
      h('section.panel.defi-card', h('h2', 'À gagner'), h('p.muted', REWARD_TEXT),
        accountReady() && !account() && h('p.muted', 'Il faut un compte gratuit pour entrer au classement. ', h('button.btn', { style: { fontSize: '14px' }, onclick: openAccount }, 'Créer un compte gratuit')),
        h('div.defi-list', REWARDS.map((r, i) => h('div.defi-row', h('b', r.icon), h('span', r.name), h('span', `+${r.xp} XP`), t.counts[i] > 0 && h('span.defi-count', `×${t.counts[i]}`)))),
        h('div.defi-avatars', DEFI_AVATARS.map((a) => h('div', { class: defiAvatarOpen(a, t) ? 'on' : '' }, h('span', a.e), h('small', a.how)))),
        h('p.faint', 'La couronne s’affiche pendant 24 h à côté de ton avatar. Les personnages se choisissent dans ton profil.')))));
  tick();
  fill(today, game, day, 10, 'Personne n’a encore joué. À toi d’ouvrir le classement !');
  fill(yest, yGame, yDay, 3, 'Personne n’a joué hier.');
  return stop;
}
