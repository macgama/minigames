/**
 * Espace admin (#/admin, bouton dans le profil) : réservé au compte admin de ManiGames. Une section par outil.
 * En français seulement (translate="no", non lue par scripts/i18n-extract.mjs).
 * Vérification des scores : les scores très au-dessus des autres attendent ici ; un score classé peut aussi être supprimé, un tricheur exclu.
 */
import { h, clear } from './core/dom.js';
import { icon } from './icons.js';
import { topbar } from './pages.js';
import { toast } from './core/fx.js';
import { byId, GAMES } from './games/index.js';
import { todayKey } from './core/rng.js';
import { account, accountReady, openAccount } from './core/compte.js';
import { adminCall } from './core/admin.js';
import { boardsOf, gameOfBoard, hasWorld, worldOf } from './core/world-catalog.js';

const reviewScores = () => adminCall('minigames/scores'), reviewAct = (body) => adminCall('minigames/scores', body), reviewBoard = (id) => adminCall('minigames/board/' + encodeURIComponent(id));

const PANEL = { style: { padding: '18px', display: 'grid', gap: '10px', margin: 0 } };
const sec = (v) => `${(v / 100).toFixed(2).replace('.', ',')} s`;
/** Nom et mise en forme d'un classement. */
function describe(id) {
  const g = byId(gameOfBoard(id)), day = /\d{4}-\d{2}-\d{2}$/.exec(id)?.[0];
  const mode = id.startsWith('top.') ? id.split('.')[2] : null;
  const level = /^gravite-n(\d+)$/.exec(id)?.[1];
  const what = level ? `Niveau ${level}` : day ? `Défi du ${day.split('-').reverse().join('.')}` : (mode && g?.modes?.find((m) => m.id === mode)?.label) || 'Record du monde';
  const fmt = id.startsWith('gravite-') ? sec : /^defix?-/.test(id) ? (v) => `${v} essais` : id.startsWith('royale-') ? (v) => `#${v}` : (v) => (g?.fmt ? g.fmt(v, day ? 'jour' : mode) : String(v));
  return { title: `${g?.emoji || ''} ${g?.title || id}`, what, fmt };
}
/** Tous les classements ouverts d'un jeu : [id, nom]. */
function boardIds(g) {
  const day = todayKey(), w = worldOf(g);
  const ids = g.id === 'gravite-folle' ? [...Array.from({ length: 10 }, (_, i) => `gravite-n${i + 1}`), `gravite-${day}`]
    : g.id === 'daily-defi' ? [`defi-${day}`, `defix-${day}`]
      : [...w.boards.map((b) => `top.${g.id}${b ? '.' + b : ''}`), ...boardsOf(g, 'jour', day).filter((b) => b.kind === 'jour').map((b) => b.id)];
  return [...new Set(ids)].map((id) => [id, describe(id).what]);
}

const K_ADMIN = 'manigames.moderation.minigames'; // appareil de l'admin : prévenu à l'ouverture du site (voir main.js)
/** À l'ouverture du site sur l'appareil de l'admin : combien de scores attendent. */
export async function remindReview() {
  if (!account()) return;
  const n = (await reviewScores().catch(() => null))?.pending.length;
  if (n) toast(h('a', { href: '#/admin', translate: 'no', style: { color: 'inherit' } }, `🛡️ ${n} score${n > 1 ? 's' : ''} à vérifier`), 8000);
}

export function adminPage(root) {
  document.title = 'Espace admin · Minigames';
  const body = h('div', { style: { display: 'grid', gap: '16px' } }, h('p.muted', 'Chargement…'));
  clear(root).append(topbar(), h('div.container.page', { translate: 'no' },
    h('a.back-link', { href: '#/profil', html: icon('back', 18) + ' Profil' }), h('h1', 'Espace admin'), body));
  const act = async (b, done, ask) => { if (ask && !confirm(ask)) return; try { await reviewAct(b); toast(done); load(); } catch (e) { toast(e.message); } };
  const line = (r, fmt, ...btns) => h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--border)' } },
    h('b', { translate: 'no' }, r.name), h('span', fmt(r.value)), h('small.faint', { style: { flex: 1 } }, new Date(r.at).toLocaleString('fr-CH', { dateStyle: 'short', timeStyle: 'short' })), ...btns);
  const exclude = (r) => h('button.btn', { onclick: () => act({ action: 'exclude', ref: r.ref }, 'Joueur exclu des classements', `Exclure ${r.name} de tous les classements de Minigames ?`) }, 'Exclure le joueur');

  const table = h('div'), modes = h('select.input', { 'aria-label': 'Classement', onchange: () => showBoard() });
  const games = h('select.input', { 'aria-label': 'Jeu', onchange: () => pick() }, GAMES.filter(hasWorld).map((g) => h('option', { value: g.id }, g.title)));
  const pick = () => { modes.replaceChildren(...boardIds(byId(games.value)).map(([id, n]) => h('option', { value: id }, n))); showBoard(); };
  async function showBoard() {
    const id = modes.value, { fmt } = describe(id);
    try {
      const { rows } = await reviewBoard(id); if (modes.value !== id) return;
      table.replaceChildren(...(rows.length ? rows.map((r) => line(r, fmt,
        h('button.btn', { onclick: () => act({ action: 'remove', board: id, ref: r.ref }, 'Score supprimé', `Supprimer le score de ${r.name} ?`) }, 'Supprimer'), exclude(r))) : [h('p.muted', 'Aucun score.')]));
    } catch (e) { table.replaceChildren(h('p.muted', e.message)); }
  }

  // Offrir le jeu complet à un compte inscrit (Gaël, 27.12.2026) : formulaire créé une seule fois, load() ne l'efface pas
  const q = h('input.input', { type: 'search', placeholder: 'Pseudo du joueur', 'aria-label': 'Pseudo du joueur', onkeydown: (e) => { if (e.key === 'Enter') find(); } });
  const found = h('div'), owners = h('div');
  const row = (...kids) => h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--border)' } }, ...kids);
  const gift = h('section.panel', PANEL, h('h2', '🎁 Offrir le jeu'),
    h('p.muted', 'Le jeu complet (à vie) sur le compte ManiGames d’un joueur inscrit : Mode Fête sans limite, meilleur score au classement, jeu hors ligne.'),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } }, q, h('button.btn.btn-primary', { onclick: () => find() }, 'Chercher')), found,
    h('h3', { style: { margin: '8px 0 0' } }, 'Ils ont le jeu'), owners);
  const has = new Map(); // compte → { gifted }
  async function holders() {
    try {
      const v = await adminCall('hub/subscriptions');
      has.clear();
      for (const r of v.holders) { const p = r.products.find((x) => x.id === 'mg_premium'); if (p) has.set(r.id, { name: r.name, gifted: p.gifted }); }
      owners.replaceChildren(...(has.size ? [...has].map(([id, o]) => row(h('b', { style: { flex: 1 } }, o.name), h('span.chip', o.gifted ? '🎁 Offert' : '💳 Acheté'),
        o.gifted ? h('button.btn', { onclick: () => take(id, o.name) }, 'Retirer') : '')) : [h('p.muted', 'Personne pour l’instant.')]));
    } catch (e) { owners.replaceChildren(h('p.muted', e.message)); }
  }
  async function find() {
    const t = q.value.trim(); if (!t) return;
    found.replaceChildren(h('p.muted', 'Recherche…'));
    try {
      const v = await adminCall('hub/users?filter=registered&q=' + encodeURIComponent(t));
      found.replaceChildren(...(v.users.length ? v.users.slice(0, 10).map((u) => row(h('b', { style: { flex: 1 } }, u.name),
        has.has(u.id) ? h('span.chip', '✓ A déjà le jeu') : h('button.btn.btn-primary', { onclick: () => give(u) }, 'Offrir le jeu'))) : [h('p.muted', 'Aucun joueur inscrit avec ce pseudo.')]));
    } catch (e) { found.replaceChildren(h('p.muted', e.message)); }
  }
  async function give(u) {
    if (!confirm(`Offrir le jeu complet à ${u.name} ?`)) return;
    try { await adminCall('hub/gift', { id: u.id, product: 'mg_premium' }); toast(`🎁 Jeu offert à ${u.name}`); await holders(); find(); } catch (e) { toast(e.message); }
  }
  async function take(id, name) {
    if (!confirm(`Retirer le jeu offert à ${name} ?`)) return;
    try { await adminCall('hub/cancel', { id, product: 'mg_premium' }); toast('Jeu retiré'); await holders(); if (q.value.trim()) find(); } catch (e) { toast(e.message); }
  }

  async function load() {
    let v;
    try { v = await reviewScores(); localStorage.setItem(K_ADMIN, '1'); } catch (e) {
      const no = e.status >= 400 && e.status < 500;
      body.replaceChildren(h('section.panel', PANEL, h('p', no ? 'Cette page est réservée au compte admin de ManiGames.' : e.message),
        no && accountReady() && !account() && h('button.btn.btn-primary', { onclick: openAccount }, 'Se connecter'))); return;
    }
    body.replaceChildren(
      h('section.panel', PANEL, h('h2', 'Scores à vérifier'), h('p.muted', 'Ces scores sont très au-dessus des autres. Ils restent cachés tant que tu ne les as pas validés.'),
        v.pending.length ? v.pending.map((r) => {
          const d = describe(r.board);
          return h('div', { style: { padding: '10px 0' } }, h('b', d.title), ' ', h('span.muted', d.what), h('div.muted', r.best ? `Meilleur score des autres : ${d.fmt(r.best.value)} (${r.best.name})` : 'Aucun autre score.', r.medal != null ? ` Médaille de platine : ${d.fmt(r.medal)}` : ''),
            line(r, d.fmt, h('button.btn.btn-primary', { onclick: () => act({ action: 'approve', id: r.id }, 'Score validé') }, 'Valider'),
              h('button.btn', { onclick: () => act({ action: 'reject', id: r.id }, 'Score supprimé') }, 'Supprimer'), exclude(r)));
        }) : h('p.muted', 'Rien à vérifier. 🎉')),
      h('section.panel', PANEL, h('h2', 'Scores classés'), h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px' } }, games, modes), table),
      gift,
      v.excluded.length ? h('section.panel', PANEL, h('h2', 'Joueurs exclus'), v.excluded.map((r) => h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', padding: '6px 0' } }, h('b', { translate: 'no', style: { flex: 1 } }, r.name), h('button.btn', { onclick: () => act({ action: 'include', ref: r.ref }, 'Joueur réintégré') }, 'Réintégrer')))) : '');
    if (modes.value) showBoard(); else pick();
    if (!owners.childElementCount) holders();
  }
  if (accountReady() || !navigator.onLine) load(); else (function wait(n) { if (accountReady() || !n) load(); else setTimeout(() => body.isConnected && wait(n - 1), 200); })(25);
}
